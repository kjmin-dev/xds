//! Holds every GPUI component's public constructor parameters and builder methods to the
//! component contract (`design/components.json`), in both directions:
//! - every prop and event the contract expects for `desktop-gpui` must exist on the builder;
//! - every public option on the builder must be declared in the contract (or excluded for other
//!   clients via a `differences` entry of kind `only`).

use std::collections::{BTreeMap, BTreeSet};
use std::fs;
use std::path::Path;

use serde_json::Value;
use syn::{FnArg, Item, Pat, ReturnType, Type, Visibility};

const CLIENT: &str = "desktop-gpui";
const INPUT: &str = "pointer";

/// Plumbing parameters shared across GPUI constructors and builders rather than component options.
const PLUMBING: [&str; 6] = ["id", "cx", "_cx", "window", "tokens", "self"];

/// What an app could call on [`crate::checkbox`] while that was GPUI Component's own type, and still
/// can. They are GPUI's and no part of the design system, which the contract describes.
const KEPT_ON_CHECKBOX: [&str; 5] = ["child", "on_change", "tab_index", "tab_stop", "tooltip"];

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

/// The name `desktop-gpui` uses for a contract prop or event, following the naming conventions
/// in `design/components.json` unless the entry records a per-client name.
fn client_name(canonical: &str, entry: &Value) -> String {
    if let Some(name) = entry["names"].get(CLIENT).and_then(Value::as_str) {
        return name.to_owned();
    }
    match canonical {
        "children" => "child".to_owned(),
        "onPress" => "on_click".to_owned(),
        other => to_snake_case(other),
    }
}

/// Whether a `differences` entry applies to `desktop-gpui`.
fn applies_to_gpui(difference: &Value) -> bool {
    if let Some(clients) = difference["clients"].as_array() {
        return clients.iter().any(|id| id.as_str() == Some(CLIENT));
    }
    difference["input"].as_str() == Some(INPUT)
}

/// Whether `option` is expected on `desktop-gpui`: always true unless one or more option-level
/// `differences` entries of kind `only` restrict it to other clients.
fn expected_on_gpui(component: &Value, option: &str) -> bool {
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
    restrictions.is_empty() || restrictions.iter().any(|diff| applies_to_gpui(diff))
}

/// Expected GPUI option names for a component from its `api` block.
fn expected_options(component: &Value) -> BTreeSet<String> {
    let mut expected = BTreeSet::new();
    for section in ["props", "events"] {
        let Some(entries) = component["api"][section].as_object() else {
            continue;
        };
        for (canonical, entry) in entries {
            if expected_on_gpui(component, canonical) {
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
fn extract_gpui_options(file: &syn::File, symbol: &str) -> BTreeSet<String> {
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
                && ident != "Div"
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

    // `switch` and `checkbox` return GPUI Component's own types; the compile-time test below
    // verifies that `.label`, `.disabled`, and `.on_click` exist on both.
    let local_struct = file
        .items
        .iter()
        .any(|item| matches!(item, Item::Struct(s) if s.ident == struct_name));
    if !local_struct && (symbol == "switch" || symbol == "checkbox") {
        options.extend(["label", "disabled", "on_click"].map(str::to_owned));
        return options;
    }

    // 3. Inherent `impl <Struct>` public constructors and builder methods, plus `ParentElement`.
    for item in &file.items {
        let Item::Impl(item_impl) = item else {
            continue;
        };
        if type_ident(&item_impl.self_ty).as_deref() != Some(struct_name.as_str()) {
            continue;
        }
        if let Some((_, trait_path, _)) = &item_impl.trait_ {
            let trait_name = trait_path
                .segments
                .last()
                .map(|segment| segment.ident.to_string());
            if trait_name.as_deref() == Some("ParentElement") {
                options.insert("child".to_owned());
            }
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
                // `icon_button` reuses `Button`'s builder struct, whose icon slot methods belong
                // to `Button` rather than `IconButton`.
                if symbol == "icon_button" && (name == "icon_start" || name == "icon_end") {
                    continue;
                }
                options.insert(name);
            } else {
                // Static constructor: `new(...)` supplies its parameters; named constructors such
                // as `TextField::multiline` and `Select::multiple` also name the option they set.
                for param in fn_param_names(&method.sig) {
                    options.insert(param);
                }
                if name != "new" {
                    options.insert(name);
                }
            }
        }
    }

    if symbol == "checkbox" {
        options.retain(|option| !KEPT_ON_CHECKBOX.contains(&option.as_str()));
    }
    options
}

#[test]
fn wrapped_gpui_component_controls_expose_contract_builders() {
    use gpui_kit::ParentElement as _;
    use gpui_kit::component::Disableable as _;

    // Compile-time check for the methods `extract_gpui_options` credits to `gpui_kit`'s
    // `Switch` and `Checkbox`, whose sources live outside this crate.
    fn assert_builders() {
        let _ = crate::switch("s", false)
            .label("Label")
            .disabled(true)
            .on_click(|_, _, _| {});
        let _ = crate::checkbox("c", false)
            .label("Label")
            .disabled(true)
            .on_click(|_, _, _| {});
        // `KEPT_ON_CHECKBOX`.
        let _ = crate::checkbox("c", false)
            .on_change(|_, _, _| {})
            .tooltip("Tooltip")
            .tab_index(1)
            .tab_stop(false)
            .child("Child");
    }
    let _ = std::hint::black_box(assert_builders as fn());
}

#[test]
fn every_gpui_component_api_matches_the_contract() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
    let contract: Value = serde_json::from_str(
        &fs::read_to_string(root.join("design/components.json")).expect("contract is readable"),
    )
    .expect("contract is JSON");

    let mut parsed: BTreeMap<String, syn::File> = BTreeMap::new();
    let mut problems = Vec::new();

    for component in contract["components"]
        .as_array()
        .expect("a list of components")
    {
        let Some(client) = component["clients"].get(CLIENT) else {
            continue;
        };
        let name = component["name"].as_str().expect("component name");
        let source = client["source"].as_str().expect("source path");
        let symbol = client["symbol"].as_str().expect("symbol");
        let file = parsed.entry(source.to_owned()).or_insert_with(|| {
            let code = fs::read_to_string(root.join(source))
                .unwrap_or_else(|error| panic!("{source}: {error}"));
            syn::parse_file(&code).unwrap_or_else(|error| panic!("{source}: {error}"))
        });

        let expected = expected_options(component);
        let actual = extract_gpui_options(file, symbol);

        let missing: Vec<&String> = expected.difference(&actual).collect();
        let extra: Vec<&String> = actual.difference(&expected).collect();
        if !missing.is_empty() || !extra.is_empty() {
            problems.push(format!(
                "{name} ({symbol}): missing={missing:?}, extra={extra:?}"
            ));
        }
    }

    assert!(
        problems.is_empty(),
        "GPUI component APIs differ from design/components.json:\n  {}",
        problems.join("\n  ")
    );
}

/// Every file of the design preview, without its comments.
fn preview_source() -> String {
    let source = Path::new(env!("CARGO_MANIFEST_DIR")).join("src");
    let mut files = vec![source.join("preview.rs")];
    for entry in fs::read_dir(source.join("preview")).expect("the preview's sections") {
        files.push(entry.expect("a section").path());
    }
    files
        .iter()
        .flat_map(|file| {
            let text = fs::read_to_string(file).expect("a section is readable");
            text.lines()
                .filter(|line| !line.trim_start().starts_with("//"))
                .map(str::to_owned)
                .collect::<Vec<_>>()
        })
        .collect::<Vec<_>>()
        .join("\n")
}

/// Whether `source` makes a `symbol`: `Symbol::new(`, or `symbol(` for one made by a function.
fn makes(source: &str, symbol: &str) -> bool {
    source.match_indices(symbol).any(|(start, _)| {
        let before = source[..start].chars().next_back();
        let after = &source[start + symbol.len()..];
        !before.is_some_and(|before| before.is_alphanumeric() || before == '_')
            && (after.starts_with('(') || after.starts_with("::"))
    })
}

#[test]
fn the_design_preview_shows_every_component() {
    let path = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../design/components.json");
    let contract: Value =
        serde_json::from_str(&fs::read_to_string(path).expect("contract")).expect("valid JSON");
    let source = preview_source();
    let missing: Vec<&str> = contract["components"]
        .as_array()
        .expect("components")
        .iter()
        .filter_map(|component| component["clients"][CLIENT]["symbol"].as_str())
        .filter(|symbol| !makes(&source, symbol))
        .collect();
    assert_eq!(
        missing,
        Vec::<&str>::new(),
        "no section of the preview makes these"
    );
}
