//! Holds every NSH component's public constructor parameters and builder methods to the
//! component contract (`design/components.json`), in both directions:
//! - every prop and event the contract expects for `rust-nsh` must exist on the builder;
//! - every public option on the builder must be declared in the contract (or excluded for other
//!   clients via a `differences` entry of kind `only`).

use std::collections::{BTreeMap, BTreeSet};
use std::fs;
use std::path::Path;

use serde_json::Value;
use syn::{FnArg, Item, Pat, ReturnType, Type, Visibility};

const CLIENT: &str = "rust-nsh";
/// The inputs this client is designed for (`template.json`): it takes the form of the device it
/// runs on, so what the contract says of the pointer clients and of the touch clients both hold.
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

/// The name `rust-nsh` uses for a contract prop or event, following the naming conventions
/// in `design/components.json` unless the entry records a per-client name.
fn client_name(canonical: &str, entry: &Value) -> String {
    if let Some(name) = entry["names"].get(CLIENT).and_then(Value::as_str) {
        return name.to_owned();
    }
    match canonical {
        "children" => "child".to_owned(),
        other => to_snake_case(other),
    }
}

/// Whether a `differences` entry applies to `rust-nsh`.
fn applies_to_nsh(difference: &Value) -> bool {
    if let Some(clients) = difference["clients"].as_array() {
        return clients.iter().any(|id| id.as_str() == Some(CLIENT));
    }
    difference["input"]
        .as_str()
        .is_some_and(|input| INPUTS.contains(&input))
}

/// Whether `option` is expected on `rust-nsh`: always true unless one or more option-level
/// `differences` entries of kind `only` restrict it to other clients.
fn expected_on_nsh(component: &Value, option: &str) -> bool {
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
    restrictions.is_empty() || restrictions.iter().any(|diff| applies_to_nsh(diff))
}

/// Expected NSH option names for a component from its `api` block.
fn expected_options(component: &Value) -> BTreeSet<String> {
    let mut expected = BTreeSet::new();
    for section in ["props", "events"] {
        let Some(entries) = component["api"][section].as_object() else {
            continue;
        };
        for (canonical, entry) in entries {
            if expected_on_nsh(component, canonical) {
                expected.insert(client_name(canonical, entry));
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
        let Some(client) = component["clients"].get(CLIENT) else {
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

        let expected = expected_options(component);
        let actual = extract_nsh_options(file, symbol);

        let missing: Vec<&String> = expected.difference(&actual).collect();
        let extra: Vec<&String> = actual.difference(&expected).collect();
        if !missing.is_empty() || !extra.is_empty() {
            problems.push(format!(
                "{name} ({symbol}): missing={missing:?}, extra={extra:?}"
            ));
        }
    }

    assert!(
        checked > 0,
        "no components registered for {CLIENT} in design/components.json"
    );
    assert!(
        problems.is_empty(),
        "NSH component APIs differ from design/components.json:\n  {}",
        problems.join("\n  ")
    );
}
