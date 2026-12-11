//! `xds a2ui`: the A2UI catalogs that describe the xds components to an agent (`catalog`,
//! including `--only` sub-catalog filtering) and MCP Apps host template generation (`mcp-app`).
//!
//! Built-in catalogs are compiled in from `a2ui/generated/v1/*.json`, so an agent gets the exact
//! published document without the network and without a project.

use std::collections::BTreeSet;
use std::fs;
use std::path::PathBuf;

use serde_json::{Map, Value, json};

use crate::a2ui_validate::{self, ValidateArgs};
use crate::error::{Context as _, Error, Result};
use crate::output::Out;
use crate::{say, variants};

/// The built-in core A2UI catalog document.
pub(crate) const CORE_CATALOG: &str = include_str!("../../a2ui/generated/v1/catalog.json");

/// The built-in pointer A2UI catalog document.
pub(crate) const POINTER_CATALOG: &str = include_str!("../../a2ui/generated/v1/pointer.json");

/// The streams an agent can write its own from: the recorded cases' messages, which the
/// renderer's tests replay and `xds a2ui validate` passes (`a2ui/cases`).
const EXAMPLES: &str = include_str!("../../a2ui/generated/v1/examples.json");

const BUILT_IN_A2UI_PREFIX: &str = "https://xds.studiocyf.app/a2ui/";
const MCP_APP_MIME: &str = "text/html;profile=mcp-app";

/// Each catalog: its name on the command line, what it holds, and the document.
pub(crate) const CATALOGS: [(&str, &str, &str); 3] = [
    ("core", "the components every client has", CORE_CATALOG),
    (
        "pointer",
        "the components only clients with a pointer have",
        POINTER_CATALOG,
    ),
    (
        "touch",
        "the components only clients for touch have",
        include_str!("../../a2ui/generated/v1/touch.json"),
    ),
];

#[derive(Debug, clap::Subcommand)]
pub enum Command {
    /// Describe a catalog: its ID and its components. With --json, print the document itself
    Catalog(CatalogArgs),
    /// Generate a self-contained MCP Apps host HTML template wired to `@xds/a2ui-react/mcp-app`
    McpApp(McpAppArgs),
    /// Check the messages an agent wrote against the catalogs and the design system's rules
    Validate(ValidateArgs),
    /// List the example streams to write an agent's messages from. With --json, print them
    Examples(ExamplesArgs),
}

#[derive(Debug, Default, clap::Args)]
pub struct CatalogArgs {
    /// `core`, `pointer` or `touch` [default: core]
    pub name: Option<String>,
    /// Keep only these components (comma-separated or repeated) to shrink LLM prompt tokens
    #[arg(long, value_delimiter = ',', value_name = "COMPONENT")]
    pub only: Vec<String>,
    /// Extend the core catalog with project-defined visual variants from this manifest
    #[arg(long, value_name = "FILE")]
    pub variants: Option<PathBuf>,
    /// Application-owned A2UI catalog URI, required with `--variants` and optional with `--only`
    /// (must not use `https://xds.studiocyf.app/a2ui/`)
    #[arg(long, value_name = "URI")]
    pub catalog_id: Option<String>,
    /// The project to read tokens from when validating `--variants`
    #[arg(long, value_name = "DIR")]
    pub project: Option<PathBuf>,
}

#[derive(Debug, Default, clap::Args)]
pub struct ExamplesArgs {
    /// One example, by its name
    pub name: Option<String>,
    /// Keep the examples that draw at least one of these components (comma-separated or repeated)
    #[arg(long, value_delimiter = ',', value_name = "COMPONENT")]
    pub only: Vec<String>,
}

#[derive(Debug, Default, clap::Args)]
pub struct McpAppArgs {
    /// `core`, `pointer` or `touch` [default: core]
    #[arg(long, default_value = "core")]
    pub name: String,
    /// Restrict the embedded catalog metadata to these components (comma-separated or repeated)
    #[arg(long, value_delimiter = ',', value_name = "COMPONENT")]
    pub only: Vec<String>,
    /// Document `<title>` of the generated MCP App HTML page
    #[arg(long, default_value = "xds MCP App")]
    pub title: String,
    /// MCP Apps resource URI (`ui://...`) recorded in the JSON output
    #[arg(long, default_value = "ui://xds/app")]
    pub resource_uri: String,
    /// Write the HTML host template to a file instead of stdout
    #[arg(long, short, value_name = "FILE")]
    pub out: Option<PathBuf>,
}

pub fn run(command: &Command, out: Out) -> Result<Value> {
    match command {
        Command::Catalog(args) => catalog(args, out),
        Command::McpApp(args) => mcp_app(args, out),
        Command::Validate(args) => a2ui_validate::validate(args, out),
        Command::Examples(args) => examples(args, out),
    }
}

fn validate_custom_catalog_id(catalog_id: &str) -> Result<()> {
    if !(catalog_id.starts_with("http://") || catalog_id.starts_with("https://"))
        || catalog_id.chars().any(char::is_whitespace)
    {
        return Err(Error::Message(format!(
            "Invalid --catalog-id \"{catalog_id}\": supply a valid http(s) URI."
        )));
    }
    if catalog_id.starts_with(BUILT_IN_A2UI_PREFIX) {
        return Err(Error::Message(format!(
            "--catalog-id cannot reuse the built-in namespace \"{BUILT_IN_A2UI_PREFIX}\"."
        )));
    }
    Ok(())
}

/// Narrows `document` to the components asked for: its `components`, the `- <Component>:` lines
/// under `## Accessibility` in its instructions, and its definitions, as `subsetCatalogDocument`
/// of `@xds/a2ui-react` does. Both are held to `a2ui/fixtures/subset.json`.
fn filter_catalog(
    document: &mut Value,
    only: &[String],
    custom_catalog_id: Option<&str>,
) -> Result<()> {
    if only.is_empty() {
        return Ok(());
    }
    let Some(components_obj) = document["components"].as_object() else {
        return Err(Error::Message(
            "The A2UI catalog has no components object.".to_owned(),
        ));
    };
    let available: Vec<String> = components_obj.keys().cloned().collect();
    let mut selected: BTreeSet<String> = BTreeSet::new();
    for asked in only {
        let key = asked.replace('-', "").to_lowercase();
        let Some(matched) = available.iter().find(|name| name.to_lowercase() == key) else {
            return Err(Error::Message(format!(
                "There is no component \"{asked}\" in this A2UI catalog. Available: {}",
                available.join(", ")
            )));
        };
        selected.insert(matched.clone());
    }

    let mut filtered = Map::new();
    for (name, schema) in components_obj {
        if selected.contains(name) {
            filtered.insert(name.clone(), schema.clone());
        }
    }
    let kept_names: Vec<String> = filtered.keys().cloned().collect();
    let base_id = document["catalogId"]
        .as_str()
        .unwrap_or_default()
        .to_owned();

    if let Some(instructions) = document["instructions"].as_str() {
        let trimmed = trim_accessibility_instructions(instructions, &selected);
        document["instructions"] = Value::String(trimmed);
    }

    if let Some(definitions) = document["$defs"].as_object() {
        document["$defs"] = Value::Object(pruned_definitions(definitions, &filtered));
    }
    document["components"] = Value::Object(filtered);
    document["x-xds-subset"] = json!({
        "baseCatalogId": base_id,
        "components": kept_names,
    });

    if let Some(uri) = custom_catalog_id {
        validate_custom_catalog_id(uri)?;
        document["$id"] = Value::String(uri.to_owned());
        document["catalogId"] = Value::String(uri.to_owned());
    }
    Ok(())
}

/// The local definitions (`#/$defs/<name>`) that a part of a catalog document refers to.
fn local_references(value: &Value, found: &mut BTreeSet<String>) {
    match value {
        Value::Array(items) => {
            for item in items {
                local_references(item, found);
            }
        }
        Value::Object(map) => {
            for (key, inner) in map {
                if key == "$ref"
                    && let Some(name) = inner.as_str().and_then(|r| r.strip_prefix("#/$defs/"))
                {
                    found.insert(name.to_owned());
                } else {
                    local_references(inner, found);
                }
            }
        }
        _ => {}
    }
}

/// A narrowed catalog's definitions: the union of its components names the ones it kept, and a
/// definition only the components left out referred to (the names of the icons, a tree's nodes)
/// is left out with them, so the catalog is no larger in a prompt than what it describes.
fn pruned_definitions(
    definitions: &Map<String, Value>,
    components: &Map<String, Value>,
) -> Map<String, Value> {
    let mut used = BTreeSet::new();
    for schema in components.values() {
        local_references(schema, &mut used);
    }
    // A definition may refer to another: a tree's node names an icon.
    let mut pending: Vec<String> = used.iter().cloned().collect();
    while let Some(name) = pending.pop() {
        let mut inner = BTreeSet::new();
        if let Some(definition) = definitions.get(&name) {
            local_references(definition, &mut inner);
        }
        for reference in inner {
            if used.insert(reference.clone()) {
                pending.push(reference);
            }
        }
    }
    let mut kept = Map::new();
    for (name, definition) in definitions {
        if name == "anyComponent" {
            let mut union = definition.clone();
            union["oneOf"] = components
                .keys()
                .map(|component| json!({ "$ref": format!("#/components/{component}") }))
                .collect();
            kept.insert(name.clone(), union);
        } else if name == "anyFunction" || used.contains(name) {
            kept.insert(name.clone(), definition.clone());
        }
    }
    kept
}

/// Keeps the `- <Component>: ...` lines under `## Accessibility` of the components in `selected`,
/// and the heading only while a line is left under it.
fn trim_accessibility_instructions(instructions: &str, selected: &BTreeSet<String>) -> String {
    let marker = "## Accessibility\n\n";
    let Some(pos) = instructions.find(marker) else {
        return instructions.to_owned();
    };
    let (head, tail) = instructions.split_at(pos);
    let kept_lines: Vec<&str> = tail[marker.len()..]
        .split('\n')
        .filter(|line| {
            let Some((component, _)) = line
                .strip_prefix("- ")
                .and_then(|rest| rest.split_once(':'))
            else {
                return true;
            };
            // A line whose first words are not a name is not the line of a component.
            let names_a_component = !component.is_empty()
                && component
                    .chars()
                    .all(|c| c.is_ascii_alphanumeric() || c == '_');
            !names_a_component || selected.contains(component)
        })
        .collect();
    let kept = kept_lines.join("\n");
    let kept = kept.trim();
    if kept.is_empty() {
        head.trim_end().to_owned()
    } else {
        format!("{head}{marker}{kept}")
    }
}

/// The catalog's document, which `--json` prints and an agent is given.
pub fn catalog(args: &CatalogArgs, out: Out) -> Result<Value> {
    let style = out.style;
    let name = args.name.as_deref().unwrap_or("core");
    let Some((_, holds, text)) = CATALOGS.iter().find(|(id, _, _)| *id == name) else {
        return Err(Error::Message(format!(
            "There is no A2UI catalog \"{name}\". Catalogs: {}",
            CATALOGS.map(|(id, _, _)| id).join(", ")
        )));
    };
    let mut document: Value = if let Some(variants_file) = &args.variants {
        if name != "core" && name != "pointer" {
            return Err(Error::Message(format!(
                "--variants extends the core or pointer catalog, not \"{name}\""
            )));
        }
        let Some(catalog_id) = args.catalog_id.as_deref() else {
            return Err(Error::Message(
                "--catalog-id is required with --variants: supply your application's own catalog URI"
                    .to_owned(),
            ));
        };
        variants::export_a2ui_catalog(variants_file, name, catalog_id, args.project.as_deref())?
    } else {
        if args.catalog_id.is_some() && args.only.is_empty() {
            return Err(Error::Message(
                "--catalog-id requires --variants or --only: built-in catalogs keep their \
                 published IDs"
                    .to_owned(),
            ));
        }
        serde_json::from_str(text).context("the A2UI catalog")?
    };

    if !args.only.is_empty() {
        // When --variants already set catalogId, don't re-overwrite it.
        let override_id = if args.variants.is_some() {
            None
        } else {
            args.catalog_id.as_deref()
        };
        filter_catalog(&mut document, &args.only, override_id)?;
    }

    let components = document["components"]
        .as_object()
        .map_or_default(|components| {
            components
                .iter()
                .map(|(component, schema)| {
                    (
                        component.as_str(),
                        schema["description"].as_str().unwrap_or_default(),
                    )
                })
                .collect::<Vec<_>>()
        });
    say!(
        out,
        "{}  {}",
        style.cyan(document["catalogId"].as_str().unwrap_or_default()),
        style.dim(&format!(
            "A2UI {}",
            document["protocolVersion"].as_str().unwrap_or("?")
        ))
    );
    say!(
        out,
        "{}",
        style.dim(&format!("The {name} catalog: {holds}."))
    );
    say!(out);
    let width = components
        .iter()
        .map(|(component, _)| component.len())
        .max()
        .unwrap_or(0);
    for (component, description) in &components {
        say!(
            out,
            "{}  {description}",
            style.cyan(&format!("{component:<width$}"))
        );
    }
    say!(out);
    say!(
        out,
        "{}",
        style.dim(&format!(
            "{} {}. `xds a2ui catalog {name} --json` prints the document to give an agent.",
            components.len(),
            if components.len() == 1 {
                "component"
            } else {
                "components"
            }
        ))
    );
    Ok(document)
}

/// `xds a2ui examples`: the recorded streams, to put beside a catalog in an agent's prompt.
pub fn examples(args: &ExamplesArgs, out: Out) -> Result<Value> {
    let style = out.style;
    let all: Vec<Value> = serde_json::from_str(EXAMPLES).context("the A2UI examples")?;
    let names = |list: &[Value]| {
        list.iter()
            .filter_map(|example| example["name"].as_str())
            .collect::<Vec<_>>()
            .join(", ")
    };
    let wanted: Vec<String> = args
        .only
        .iter()
        .map(|component| component.replace('-', "").to_lowercase())
        .collect();
    let draws = |example: &Value| {
        wanted.is_empty()
            || example["components"].as_array().is_some_and(|components| {
                components
                    .iter()
                    .filter_map(Value::as_str)
                    .any(|component| wanted.contains(&component.to_lowercase()))
            })
    };
    let kept: Vec<Value> = match &args.name {
        Some(name) => {
            let Some(example) = all.iter().find(|example| example["name"] == json!(name)) else {
                return Err(Error::Message(format!(
                    "There is no A2UI example \"{name}\". Examples: {}",
                    names(&all)
                )));
            };
            vec![example.clone()]
        }
        None => all
            .iter()
            .filter(|example| draws(example))
            .cloned()
            .collect(),
    };
    if kept.is_empty() {
        return Err(Error::Message(format!(
            "No A2UI example draws {}. Examples: {}",
            args.only.join(", "),
            names(&all)
        )));
    }
    let width = kept
        .iter()
        .filter_map(|example| example["name"].as_str().map(str::len))
        .max()
        .unwrap_or(0);
    for example in &kept {
        say!(
            out,
            "{}  {}",
            style.cyan(&format!(
                "{:<width$}",
                example["name"].as_str().unwrap_or_default()
            )),
            example["description"].as_str().unwrap_or_default()
        );
        let components: Vec<&str> = example["components"]
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(Value::as_str)
            .collect();
        say!(
            out,
            "{}  {}",
            " ".repeat(width),
            style.dim(&components.join(", "))
        );
    }
    say!(out);
    say!(
        out,
        "{}",
        style.dim(&format!(
            "{} {}. `xds a2ui examples <name> --json` prints one's messages to give an agent.",
            kept.len(),
            if kept.len() == 1 {
                "example"
            } else {
                "examples"
            }
        ))
    );
    Ok(Value::Array(kept))
}

fn escape_html(text: &str) -> String {
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

/// `xds a2ui mcp-app`: emits an MCP Apps (`text/html;profile=mcp-app`) host HTML template wired to
/// `@xds/a2ui-react/mcp-app`.
pub fn mcp_app(args: &McpAppArgs, out: Out) -> Result<Value> {
    let document = catalog(
        &CatalogArgs {
            name: Some(args.name.clone()),
            only: args.only.clone(),
            ..CatalogArgs::default()
        },
        Out::new(out.style, true),
    )?;
    let catalog_id = document["catalogId"]
        .as_str()
        .unwrap_or_default()
        .to_owned();
    let components: Vec<String> = document["components"]
        .as_object()
        .map_or_default(|map| map.keys().cloned().collect());
    let subset_json = serde_json::to_string(&json!({
        "catalogId": catalog_id,
        "components": components,
    }))
    .expect("valid json");
    let only_option = if args.only.is_empty() {
        String::new()
    } else {
        format!(
            "\n        only: {},",
            serde_json::to_string(&components).expect("valid json")
        )
    };
    let html = format!(
        r#"<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>{title}</title>
    <link rel="stylesheet" href="@xds/react/styles.css" />
    <link rel="stylesheet" href="@xds/a2ui-react/styles.css" />
  </head>
  <body>
    <div id="xds-mcp-app"></div>
    <script type="application/json" id="xds-a2ui-catalog">{subset_json}</script>
    <script type="application/json" id="xds-a2ui-initial">[]</script>
    <script type="module">
      import {{ mountXdsMcpApp }} from "@xds/a2ui-react/mcp-app";

      const container = document.getElementById("xds-mcp-app");
      if (container) {{
        mountXdsMcpApp(container, {{{only_option}
        }});
      }}
    </script>
  </body>
</html>
"#,
        title = escape_html(&args.title),
    );

    if let Some(path) = &args.out {
        if let Some(parent) = path.parent()
            && !parent.as_os_str().is_empty()
        {
            fs::create_dir_all(parent).context(parent.display())?;
        }
        fs::write(path, &html).context(path.display())?;
    } else if !out.json {
        print!("{html}");
    }

    let result = json!({
        "resourceUri": args.resource_uri,
        "mimeType": MCP_APP_MIME,
        "catalogId": catalog_id,
        "components": components,
        "file": args.out.as_ref().map(|path| path.display().to_string()),
        "html": html,
    });
    if !out.json
        && let Some(path) = &args.out
    {
        say!(
            out,
            "Wrote {} ({} components, {MCP_APP_MIME})",
            out.style.bold(&path.display().to_string()),
            components.len()
        );
    }
    Ok(result)
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;
    use crate::style::Style;

    #[test]
    fn each_catalog_is_its_published_document() {
        for (name, _, _) in CATALOGS {
            let document = catalog(
                &CatalogArgs {
                    name: Some(name.to_owned()),
                    ..CatalogArgs::default()
                },
                Out::new(Style::plain(), true),
            )
            .expect("a catalog");
            let id = document["catalogId"].as_str().expect("an ID");
            assert_eq!(document["$id"].as_str(), Some(id));
            assert!(id.starts_with("https://xds.studiocyf.app/a2ui/v1/"), "{id}");
            assert_eq!(document["protocolVersion"], json!("1.0"));
            assert!(
                document["components"]
                    .as_object()
                    .is_some_and(|c| !c.is_empty())
            );
        }
    }

    #[test]
    fn the_core_catalog_is_the_default_and_an_unknown_one_is_refused() {
        let default = catalog(&CatalogArgs::default(), Out::new(Style::plain(), true))
            .expect("the core catalog");
        assert!(default["components"]["Button"].is_object());
        let error = catalog(
            &CatalogArgs {
                name: Some("mouse".to_owned()),
                ..CatalogArgs::default()
            },
            Out::new(Style::plain(), true),
        )
        .expect_err("no such catalog");
        assert!(
            error.to_string().contains("core, pointer, touch"),
            "{error}"
        );
    }

    #[test]
    fn sub_catalog_only_filters_components_and_accessibility_instructions() {
        let subset = catalog(
            &CatalogArgs {
                only: vec![
                    "Button".to_owned(),
                    "text-field".to_owned(),
                    "Card".to_owned(),
                ],
                ..CatalogArgs::default()
            },
            Out::new(Style::plain(), true),
        )
        .expect("subset catalog");
        let keys: Vec<&str> = subset["components"]
            .as_object()
            .expect("components")
            .keys()
            .map(String::as_str)
            .collect();
        assert_eq!(keys, ["Button", "Card", "TextField"]);
        assert_eq!(
            subset["catalogId"],
            json!("https://xds.studiocyf.app/a2ui/v1/catalog.json")
        );
        assert_eq!(
            subset["x-xds-subset"]["components"],
            json!(["Button", "Card", "TextField"])
        );
        let instructions = subset["instructions"].as_str().expect("instructions");
        assert!(instructions.contains("- Button:"));
        assert!(instructions.contains("- TextField:"));
        assert!(!instructions.contains("- Accordion:"));

        // Custom catalog-id is allowed with --only, but never under the built-in namespace.
        let custom = catalog(
            &CatalogArgs {
                only: vec!["Button".to_owned()],
                catalog_id: Some("https://shop.example.com/a2ui/v1/mini.json".to_owned()),
                ..CatalogArgs::default()
            },
            Out::new(Style::plain(), true),
        )
        .expect("custom id");
        assert_eq!(
            custom["catalogId"],
            json!("https://shop.example.com/a2ui/v1/mini.json")
        );
        catalog(
            &CatalogArgs {
                only: vec!["Button".to_owned()],
                catalog_id: Some("https://xds.studiocyf.app/a2ui/v1/fake.json".to_owned()),
                ..CatalogArgs::default()
            },
            Out::new(Style::plain(), true),
        )
        .unwrap_err();
        catalog(
            &CatalogArgs {
                only: vec!["NotARealWidget".to_owned()],
                ..CatalogArgs::default()
            },
            Out::new(Style::plain(), true),
        )
        .unwrap_err();
    }

    #[test]
    fn narrows_a_catalog_as_the_react_package_does() {
        let fixture: Value =
            serde_json::from_str(include_str!("../../a2ui/fixtures/subset.json")).expect("JSON");
        let narrow = |document: &Value, only: &Value, id: &Value| {
            let mut narrowed = document.clone();
            let only: Vec<String> =
                serde_json::from_value(only.clone()).expect("the components to keep");
            filter_catalog(&mut narrowed, &only, id.as_str()).expect("a narrowed catalog");
            narrowed
        };
        let cases = fixture["cases"].as_array().expect("cases");
        assert_eq!(cases.len(), 3);
        for case in cases {
            assert_eq!(
                narrow(&fixture["document"], &case["only"], &case["catalogId"]),
                case["expected"],
                "{}",
                case["name"]
            );
        }
        let bare = &fixture["bare"];
        assert_eq!(
            narrow(&bare["document"], &bare["only"], &Value::Null),
            bare["expected"]
        );
    }

    #[test]
    fn a_narrowed_catalog_names_the_components_it_kept_and_no_definition_they_do_not_use() {
        let subset = catalog(
            &CatalogArgs {
                only: vec!["Text".to_owned()],
                ..CatalogArgs::default()
            },
            Out::new(Style::plain(), true),
        )
        .expect("subset catalog");
        assert_eq!(
            subset["$defs"]["anyComponent"]["oneOf"],
            json!([{ "$ref": "#/components/Text" }])
        );
        let definitions: Vec<&str> = subset["$defs"]
            .as_object()
            .expect("definitions")
            .keys()
            .map(String::as_str)
            .collect();
        assert_eq!(definitions, ["anyComponent", "anyFunction"]);
    }

    #[test]
    fn the_examples_are_the_recorded_streams_and_each_one_is_valid() {
        let quiet = Out::new(Style::plain(), true);
        let all = examples(&ExamplesArgs::default(), quiet).expect("the examples");
        let all = all.as_array().expect("a list");
        assert!(all.len() > 15, "{}", all.len());
        for example in all {
            let messages: Vec<Value> =
                serde_json::from_value(example["messages"].clone()).expect("messages");
            let report = a2ui_validate::check(&messages, &[]).expect("a report");
            assert!(
                report.findings.is_empty(),
                "{}: {:#?}",
                example["name"],
                report.findings
            );
        }
        // By name, and by what they draw, whatever case the component is asked for in.
        let one = examples(
            &ExamplesArgs {
                name: Some("booking".to_owned()),
                ..ExamplesArgs::default()
            },
            quiet,
        )
        .expect("an example");
        assert_eq!(one[0]["name"], json!("booking"));
        let tables = examples(
            &ExamplesArgs {
                only: vec!["table".to_owned()],
                ..ExamplesArgs::default()
            },
            quiet,
        )
        .expect("the examples with a table");
        let tables = tables.as_array().expect("a list");
        assert!(!tables.is_empty() && tables.len() < all.len());
        assert!(tables.iter().all(|example| {
            example["components"]
                .as_array()
                .expect("components")
                .contains(&json!("Table"))
        }));
        for refused in [
            ExamplesArgs {
                name: Some("nothing".to_owned()),
                ..ExamplesArgs::default()
            },
            ExamplesArgs {
                only: vec!["Hologram".to_owned()],
                ..ExamplesArgs::default()
            },
        ] {
            examples(&refused, quiet).unwrap_err();
        }
    }

    #[test]
    fn mcp_app_emits_html_host_template_and_metadata() {
        let res = mcp_app(
            &McpAppArgs {
                name: "core".to_owned(),
                only: vec!["Button".to_owned(), "Card".to_owned()],
                title: "Order Approval".to_owned(),
                resource_uri: "ui://shop/orders".to_owned(),
                out: None,
            },
            Out::new(Style::plain(), true),
        )
        .expect("mcp app");
        assert_eq!(res["mimeType"], json!(MCP_APP_MIME));
        assert_eq!(res["resourceUri"], json!("ui://shop/orders"));
        assert_eq!(res["components"], json!(["Button", "Card"]));
        let html = res["html"].as_str().expect("html");
        assert!(html.contains("@xds/a2ui-react/mcp-app"));
        assert!(html.contains("Order Approval"));
        assert!(html.contains("mountXdsMcpApp"));
    }
}
