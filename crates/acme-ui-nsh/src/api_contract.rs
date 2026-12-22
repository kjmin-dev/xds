//! Holds every NSH component's public options to the component contract
//! (`design/components.json`), in both directions and for both of the library's clients:
//! - `rust-nsh`, the builders of [`crate::components`]: every prop and event the contract expects
//!   must be a constructor parameter or a builder method, and every public one of those must be
//!   declared in the contract (or kept from the other clients by a `differences` entry of kind
//!   `only`);
//! - `ts-nsh`, the components of [`crate::native`] as TSX takes them: the same of the fields of
//!   a component's props and the variants of its events, under the names NSH gives them in JS,
//!   and the values of their enums spelled as the contract spells them.

use std::collections::{BTreeMap, BTreeSet};
use std::fs;
use std::path::Path;

use serde_json::Value;
use syn::{Fields, FnArg, Item, Pat, ReturnType, Type, Visibility};

const RUST: &str = "rust-nsh";
const TSX: &str = "ts-nsh";
/// The inputs both clients are designed for (`template.json`): the library takes the form of the
/// device it runs on, so what the contract says of the pointer clients and of the touch clients
/// both hold.
const INPUTS: [&str; 2] = ["pointer", "touch"];

/// Plumbing parameters shared across NSH constructors and builders rather than component options.
const PLUMBING: [&str; 2] = ["self", "id"];

/// Converts `camelCase` (`iconStart`, `maxLength`) to `snake_case` (`icon_start`, `max_length`).
fn to_snake_case(name: &str) -> String {
    let mut out = String::with_capacity(name.len() + 4);
    for (index, ch) in name.chars().enumerate() {
        if ch.is_ascii_uppercase() {
            if index > 0 {
                out.push('_');
            }
            out.push(ch.to_ascii_lowercase());
        } else {
            out.push(ch);
        }
    }
    out
}

/// The name `client` uses for a contract prop or event: the one the entry records for it, else
/// what the naming conventions in `design/components.json` make of the canonical one. TSX takes
/// the canonical names as they are.
fn client_name(client: &str, canonical: &str, entry: &Value) -> String {
    if let Some(name) = entry["names"].get(client).and_then(Value::as_str) {
        return name.to_owned();
    }
    match (client, canonical) {
        (TSX, name) => name.to_owned(),
        (_, "children") => "child".to_owned(),
        (_, other) => to_snake_case(other),
    }
}

/// Whether a `differences` entry applies to `client`.
fn applies_to(client: &str, difference: &Value) -> bool {
    if let Some(clients) = difference["clients"].as_array() {
        return clients.iter().any(|id| id.as_str() == Some(client));
    }
    difference["input"]
        .as_str()
        .is_some_and(|input| INPUTS.contains(&input))
}

/// Whether `option` is expected on `client`: always true unless one or more option-level
/// `differences` entries of kind `only` restrict it to other clients.
fn expected_on(client: &str, component: &Value, option: &str) -> bool {
    let restrictions: Vec<&Value> = component["differences"]
        .as_array()
        .into_iter()
        .flatten()
        .filter(|diff| {
            diff["kind"].as_str() == Some("only")
                && diff["option"].as_str() == Some(option)
                && diff["value"].is_null()
        })
        .collect();
    restrictions.is_empty() || restrictions.iter().any(|diff| applies_to(client, diff))
}

/// The option names `client` is expected to have for a component, from its `api` block.
fn expected_options(client: &str, component: &Value) -> BTreeSet<String> {
    let mut expected = BTreeSet::new();
    for section in ["props", "events"] {
        let Some(entries) = component["api"][section].as_object() else {
            continue;
        };
        for (canonical, entry) in entries {
            if expected_on(client, component, canonical) {
                expected.insert(client_name(client, canonical, entry));
            }
        }
    }
    expected
}

fn type_ident(ty: &Type) -> Option<String> {
    match ty {
        Type::Path(path) => path
            .path
            .segments
            .last()
            .map(|segment| segment.ident.to_string()),
        _ => None,
    }
}

fn fn_param_names(sig: &syn::Signature) -> Vec<String> {
    let mut names = Vec::new();
    for input in &sig.inputs {
        if let FnArg::Typed(typed) = input
            && let Pat::Ident(ident) = typed.pat.as_ref()
        {
            let name = ident.ident.to_string();
            if !PLUMBING.contains(&name.as_str()) {
                names.push(name);
            }
        }
    }
    names
}

fn is_public(vis: &Visibility) -> bool {
    matches!(vis, Visibility::Public(_))
}

/// Extracts the public options of `symbol` from a parsed Rust source file using `syn`.
fn extract_nsh_options(file: &syn::File, symbol: &str) -> BTreeSet<String> {
    let mut options = BTreeSet::new();
    let mut builder_struct: Option<String> = None;

    // 1. Free constructor function (e.g. `button`, `icon`, `card`, `switch`, `checkbox`, `text`).
    for item in &file.items {
        if let Item::Fn(func) = item
            && is_public(&func.vis)
            && func.sig.ident == symbol
        {
            for param in fn_param_names(&func.sig) {
                options.insert(param);
            }
            if let ReturnType::Type(_, ret) = &func.sig.output
                && let Some(ident) = type_ident(ret)
            {
                builder_struct = Some(ident);
            }
        }
    }

    // Companion `icon_filled` constructor expresses Icon's `filled` flag.
    if symbol == "icon" {
        for item in &file.items {
            if let Item::Fn(func) = item
                && is_public(&func.vis)
                && func.sig.ident == "icon_filled"
            {
                options.insert("filled".to_owned());
            }
        }
    }

    // 2. If `symbol` is itself a struct (e.g. `TextField`, `Select`, `Accordion`), inspect it.
    if builder_struct.is_none() {
        let has_struct = file
            .items
            .iter()
            .any(|item| matches!(item, Item::Struct(s) if is_public(&s.vis) && s.ident == symbol));
        if has_struct {
            builder_struct = Some(symbol.to_owned());
        }
    }

    let Some(struct_name) = builder_struct else {
        return options;
    };

    // 3. Inherent `impl <Struct>` public constructors and builder methods.
    for item in &file.items {
        let Item::Impl(item_impl) = item else {
            continue;
        };
        if type_ident(&item_impl.self_ty).as_deref() != Some(struct_name.as_str()) {
            continue;
        }
        if item_impl.trait_.is_some() {
            continue;
        }
        for impl_item in &item_impl.items {
            let syn::ImplItem::Fn(method) = impl_item else {
                continue;
            };
            if !is_public(&method.vis) {
                continue;
            }
            let name = method.sig.ident.to_string();
            let has_receiver = method
                .sig
                .inputs
                .iter()
                .any(|arg| matches!(arg, FnArg::Receiver(_)));
            if has_receiver {
                if PLUMBING.contains(&name.as_str()) {
                    continue;
                }
                options.insert(name);
            } else {
                for param in fn_param_names(&method.sig) {
                    options.insert(param);
                }
                if name != "new" {
                    options.insert(name);
                }
            }
        }
    }

    options
}

#[test]
fn every_nsh_component_api_matches_the_contract() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
    let contract: Value = serde_json::from_str(
        &fs::read_to_string(root.join("design/components.json")).expect("contract is readable"),
    )
    .expect("contract is JSON");

    let mut parsed: BTreeMap<String, syn::File> = BTreeMap::new();
    let mut problems = Vec::new();
    let mut checked = 0usize;

    for component in contract["components"]
        .as_array()
        .expect("a list of components")
    {
        let Some(client) = component["clients"].get(RUST) else {
            continue;
        };
        checked += 1;
        let name = component["name"].as_str().expect("component name");
        let source = client["source"].as_str().expect("source path");
        let symbol = client["symbol"].as_str().expect("symbol");
        let file = parsed.entry(source.to_owned()).or_insert_with(|| {
            let code = fs::read_to_string(root.join(source))
                .unwrap_or_else(|error| panic!("{source}: {error}"));
            syn::parse_file(&code).unwrap_or_else(|error| panic!("{source}: {error}"))
        });

        let expected = expected_options(RUST, component);
        let actual = extract_nsh_options(file, symbol);

        let missing: Vec<&String> = expected.difference(&actual).collect();
        let extra: Vec<&String> = actual.difference(&expected).collect();
        if !missing.is_empty() || !extra.is_empty() {
            problems.push(format!(
                "{name} ({symbol}): missing={missing:?}, extra={extra:?}"
            ));
        }
    }

    // A project made for a TSX app alone has this crate and no `rust-nsh` in its contract.
    if checked == 0 {
        return;
    }
    assert!(
        problems.is_empty(),
        "NSH component APIs differ from design/components.json:\n  {}",
        problems.join("\n  ")
    );
}

/// `snake_case` (`icon_start`, `use24_hour`) as NSH names a field in JS: `iconStart`, `use24Hour`.
fn to_camel_case(name: &str) -> String {
    let mut out = String::with_capacity(name.len());
    let mut upper = false;
    for ch in name.chars() {
        if ch == '_' {
            upper = true;
        } else if upper {
            out.push(ch.to_ascii_uppercase());
            upper = false;
        } else {
            out.push(ch);
        }
    }
    out
}

/// The name `#[prop(rename = "…")]` gives a field or a variant in JS, if it has one.
fn renamed(attrs: &[syn::Attribute]) -> Option<String> {
    let mut name = None;
    for attr in attrs.iter().filter(|attr| attr.path().is_ident("prop")) {
        // `default = …` and the other keys take values this does not read.
        let _ = attr.parse_nested_meta(|meta| {
            if meta.path.is_ident("rename") {
                name = Some(meta.value()?.parse::<syn::LitStr>()?.value());
            } else if meta.input.peek(syn::Token![=]) {
                meta.value()?.parse::<syn::Expr>()?;
            }
            Ok(())
        });
    }
    name
}

/// The innermost type of a prop's field: `ButtonVariant` of `Prop<Option<ButtonVariant>>`.
fn innermost(ty: &Type) -> Option<String> {
    let Type::Path(path) = ty else {
        return None;
    };
    let segment = path.path.segments.last()?;
    if let syn::PathArguments::AngleBracketed(args) = &segment.arguments
        && let Some(syn::GenericArgument::Type(inner)) = args.args.first()
    {
        return innermost(inner);
    }
    Some(segment.ident.to_string())
}

/// What TSX gives and hears of `symbol` in a file of [`crate::native`]: the fields of
/// `<symbol>Props` under their JS names, each with its innermost type, and `on<Variant>` for
/// every variant of `<symbol>Event`.
fn extract_tsx_options(file: &syn::File, symbol: &str) -> BTreeMap<String, Option<String>> {
    let mut options = BTreeMap::new();
    for item in &file.items {
        match item {
            Item::Struct(props) if props.ident == format!("{symbol}Props") => {
                let Fields::Named(fields) = &props.fields else {
                    continue;
                };
                for field in &fields.named {
                    let ident = field.ident.as_ref().expect("a named field").to_string();
                    let name = renamed(&field.attrs).unwrap_or_else(|| to_camel_case(&ident));
                    options.insert(name, innermost(&field.ty));
                }
            }
            Item::Enum(events) if events.ident == format!("{symbol}Event") => {
                for variant in &events.variants {
                    options.insert(format!("on{}", variant.ident), None);
                }
            }
            _ => {}
        }
    }
    options
}

/// The values of every enum that crosses to TSX (`#[derive(PropEnum)]`), as TSX spells them: a
/// variant in camel case, or as `#[prop(rename = "…")]` says.
fn tsx_enums(root: &Path) -> BTreeMap<String, Vec<String>> {
    let src = root.join("crates/acme-ui-nsh/src");
    let mut files = vec![src.join("variants.rs")];
    for dir in ["components", "native"] {
        for entry in fs::read_dir(src.join(dir)).expect("a directory of sources") {
            let path = entry.expect("a source file").path();
            // A component's enums are beside its builder; the parts it is drawn from have none.
            if path.is_file() {
                files.push(path);
            }
        }
    }
    let mut enums = BTreeMap::new();
    for path in files {
        let code = fs::read_to_string(&path).expect("a readable source file");
        let file = syn::parse_file(&code).unwrap_or_else(|error| panic!("{path:?}: {error}"));
        for item in &file.items {
            let Item::Enum(item) = item else {
                continue;
            };
            let crosses = item.attrs.iter().any(|attr| {
                attr.path().is_ident("derive")
                    && attr
                        .meta
                        .require_list()
                        .is_ok_and(|list| list.tokens.to_string().contains("PropEnum"))
            });
            if !crosses {
                continue;
            }
            let values = item
                .variants
                .iter()
                .map(|variant| {
                    renamed(&variant.attrs).unwrap_or_else(|| {
                        let name = variant.ident.to_string();
                        let mut chars = name.chars();
                        chars.next().map_or_else(String::new, |first| {
                            format!("{}{}", first.to_ascii_lowercase(), chars.as_str())
                        })
                    })
                })
                .collect();
            enums.insert(item.ident.to_string(), values);
        }
    }
    enums
}

/// A value without what only its spelling adds: `body-strong` and `bodyStrong` are `bodystrong`.
fn bare(value: &str) -> String {
    value
        .chars()
        .filter(char::is_ascii_alphanumeric)
        .map(|ch| ch.to_ascii_lowercase())
        .collect()
}

#[test]
fn every_component_tsx_takes_matches_the_contract() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
    let contract: Value = serde_json::from_str(
        &fs::read_to_string(root.join("design/components.json")).expect("contract is readable"),
    )
    .expect("contract is JSON");
    let enums = tsx_enums(&root);
    let registered =
        fs::read_to_string(root.join("crates/acme-ui-nsh/src/lib.rs")).expect("lib.rs is readable");

    let mut parsed: BTreeMap<String, syn::File> = BTreeMap::new();
    let mut problems = Vec::new();
    let mut absent = Vec::new();
    let mut checked = 0usize;

    for component in contract["components"]
        .as_array()
        .expect("a list of components")
    {
        let name = component["name"].as_str().expect("component name");
        let rust = component["clients"].get(RUST).is_some();
        let Some(client) = component["clients"].get(TSX) else {
            // One library, two front ends: what a Rust app has, a TSX app has.
            if rust {
                absent.push(name);
            }
            continue;
        };
        checked += 1;
        let source = client["source"].as_str().expect("source path");
        let symbol = client["symbol"].as_str().expect("symbol");
        let file = parsed.entry(source.to_owned()).or_insert_with(|| {
            let code = fs::read_to_string(root.join(source))
                .unwrap_or_else(|error| panic!("{source}: {error}"));
            syn::parse_file(&code).unwrap_or_else(|error| panic!("{source}: {error}"))
        });
        let module = Path::new(source)
            .file_stem()
            .and_then(|stem| stem.to_str())
            .expect("a source file's name");
        if !registered.contains(&format!(".register::<native::{module}::{symbol}>()")) {
            problems.push(format!(
                "{name}: not registered in the module `@acme/ui-nsh`"
            ));
        }

        let expected = expected_options(TSX, component);
        let actual = extract_tsx_options(file, symbol);
        let names: BTreeSet<String> = actual.keys().cloned().collect();
        let missing: Vec<&String> = expected.difference(&names).collect();
        let extra: Vec<&String> = names.difference(&expected).collect();
        if !missing.is_empty() || !extra.is_empty() {
            problems.push(format!(
                "{name} ({symbol}): missing={missing:?}, extra={extra:?}"
            ));
        }

        // A value TSX takes is the contract's own spelling of it: `"body-strong"`.
        for (option, ty) in &actual {
            let (Some(values), Some(listed)) = (
                ty.as_ref().and_then(|ty| enums.get(ty)),
                component["options"][option].as_array(),
            ) else {
                continue;
            };
            for value in values {
                let spelled = listed
                    .iter()
                    .filter_map(Value::as_str)
                    .find(|listed| bare(listed) == bare(value));
                if let Some(spelled) = spelled
                    && spelled != value
                {
                    problems.push(format!(
                        "{name}.{option}: TSX takes {value:?}, the contract says {spelled:?}"
                    ));
                }
            }
        }
    }

    // A project made for a Rust app alone has this crate and no `ts-nsh` in its contract.
    if checked == 0 {
        return;
    }
    assert!(absent.is_empty(), "on {RUST} and not on {TSX}: {absent:?}");
    assert!(
        problems.is_empty(),
        "what TSX takes differs from design/components.json:\n  {}",
        problems.join("\n  ")
    );
}

/// The TSX app of the `ts-nsh` target, where a project has it: one made for a Rust app alone
/// has this crate and no such directory.
fn tsx_app(root: &Path) -> Option<std::path::PathBuf> {
    let app = root.join("apps/nsh-ts");
    app.join("nsh.json").is_file().then_some(app)
}

#[test]
fn the_design_preview_shows_every_component() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR"));
    let contract: Value = serde_json::from_str(
        &fs::read_to_string(root.join("../../design/components.json"))
            .expect("contract is readable"),
    )
    .expect("contract is JSON");
    let mut sections = String::new();
    for entry in fs::read_dir(root.join("src/preview")).expect("the preview's sources") {
        let path = entry.expect("a file of the preview").path();
        sections.push_str(&fs::read_to_string(&path).expect("a readable source"));
    }
    let absent: Vec<&str> = contract["components"]
        .as_array()
        .expect("a list of components")
        .iter()
        .filter_map(|component| component["clients"][RUST]["symbol"].as_str())
        .filter(|symbol| {
            // `Name::new(` or, for the ones a function makes, `name(`: `switch(` is not in
            // `my_switch(`.
            !sections.match_indices(symbol).any(|(at, _)| {
                let within = sections[..at]
                    .chars()
                    .next_back()
                    .is_some_and(|before| before.is_alphanumeric() || before == '_');
                let after = &sections[at + symbol.len()..];
                !within && (after.starts_with("::") || after.starts_with('('))
            })
        })
        .collect();
    assert!(absent.is_empty(), "src/preview shows none of: {absent:?}");
}

#[test]
fn the_tsx_design_preview_shows_every_component() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
    let Some(app) = tsx_app(&root) else {
        return;
    };
    let contract: Value = serde_json::from_str(
        &fs::read_to_string(root.join("design/components.json")).expect("contract is readable"),
    )
    .expect("contract is JSON");
    // The sections, and what they share beside them.
    let design = app.join("src/design");
    let mut sections = String::new();
    for dir in [design.clone(), design.join("sections")] {
        for entry in fs::read_dir(dir).expect("the preview's sources") {
            let path = entry.expect("a file of the preview").path();
            if path.is_file() {
                sections.push_str(&fs::read_to_string(&path).expect("a readable source"));
            }
        }
    }
    let absent: Vec<&str> = contract["components"]
        .as_array()
        .expect("a list of components")
        .iter()
        .filter(|component| component["clients"].get(TSX).is_some())
        .filter_map(|component| component["name"].as_str())
        .filter(|name| {
            // `<Name`, then what ends a tag's name: `<Text>` is not `<TextField`.
            !sections
                .match_indices(&format!("<{name}"))
                .any(|(at, tag)| {
                    sections[at + tag.len()..]
                        .chars()
                        .next()
                        .is_some_and(|next| next.is_whitespace() || next == '>' || next == '/')
                })
        })
        .collect();
    assert!(
        absent.is_empty(),
        "apps/nsh-ts/src/design shows none of: {absent:?}"
    );
}

#[test]
fn the_tsx_app_takes_this_crate_and_the_nsh_tool_of_its_release() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
    let Some(app) = tsx_app(&root) else {
        return;
    };
    // `nsh` builds the app around the NSH crates of its own release, so the task that installs
    // it names the one the workspace pins them at.
    let workspace = fs::read_to_string(root.join("Cargo.toml")).expect("the workspace's manifest");
    let pinned = workspace
        .lines()
        .find(|line| line.starts_with("nsh-core ="))
        .and_then(|line| line.split('"').nth(1))
        .map(|version| version.trim_start_matches('='))
        .expect("the workspace pins nsh-core");
    let tasks = fs::read_to_string(app.join("mise.toml")).expect("the app's tasks");
    assert!(
        tasks.contains(&format!("NSH_VERSION=v{pinned} sh"))
            && tasks.contains(&format!("$env:NSH_VERSION = 'v{pinned}'")),
        "mise run //nsh-ts:setup installs another release than nsh-core {pinned}"
    );
    // The app imports the components by the name this crate gives its module, from the crate
    // `nsh.json` names.
    let module = fs::read_to_string(root.join("crates/acme-ui-nsh/src/lib.rs"))
        .expect("lib.rs is readable")
        .lines()
        .find_map(|line| {
            line.trim()
                .strip_prefix("#[nsh_core::prelude::native_module(\"")
                .and_then(|rest| rest.strip_suffix("\")]"))
                .map(str::to_owned)
        })
        .expect("the crate is an NSH module");
    let manifest = fs::read_to_string(app.join("nsh.json")).expect("the app's nsh.json");
    assert!(
        manifest.contains(&format!("\"{}\"", env!("CARGO_PKG_NAME"))),
        "{manifest}"
    );
    let entry = fs::read_to_string(app.join("App.tsx")).expect("the app's entry");
    assert!(
        entry.contains(&format!("from \"{module}\"")),
        "App.tsx imports no component from {module}"
    );
}
