//! `xds a2ui`: the A2UI catalogs that describe the xds components to an agent (`catalog`,
//! including `--only` sub-catalog filtering), the example streams (`examples`), the check of an
//! agent's messages (`validate`, in `a2ui_validate`) and the page a server serves as an MCP App
//! (`mcp-app`).
//!
//! Built-in catalogs are compiled in from `a2ui/generated/v1/*.json`, so an agent gets the exact
//! published document without the network and without a project.

use std::collections::BTreeSet;
use std::fs;
use std::path::{Path, PathBuf};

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
    /// Write the page a server serves as an MCP App: `@xds/a2ui-react`'s, with its options set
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
    /// Draw only these components of the catalog (comma-separated or repeated)
    #[arg(long, value_delimiter = ',', value_name = "COMPONENT")]
    pub only: Vec<String>,
    /// The application's own ID for the catalog narrowed with `--only`
    /// (must not use `https://xds.studiocyf.app/a2ui/`)
    #[arg(long, value_name = "URI")]
    pub catalog_id: Option<String>,
    /// How a press on a surface reaches the agent: `auto` (a tool call where the host passes
    /// them on, a message where it does not), `tool` or `message` [default: auto]
    #[arg(long, value_name = "HOW")]
    pub actions: Option<String>,
    /// Document `<title>` of the page
    #[arg(long, default_value = "xds MCP App")]
    pub title: String,
    /// MCP Apps resource URI (`ui://...`) recorded in the JSON output
    #[arg(long, default_value = "ui://xds/app")]
    pub resource_uri: String,
    /// The project that installs `@xds/a2ui-react`, whose page is written [default: .]
    #[arg(long, value_name = "DIR")]
    pub project: Option<PathBuf>,
    /// Write a page for the app's own bundler instead: one that imports `@xds/a2ui-react/mcp-app`
    /// and is not a page a host can draw until it is bundled
    #[arg(long)]
    pub template: bool,
    /// Write the page to a file instead of stdout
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

/// The package whose page `xds a2ui mcp-app` writes.
const A2UI_REACT: &str = "@xds/a2ui-react";
/// Where the page keeps the app's options, as the package publishes it: empty.
const OPTIONS_SLOT: &str = r#"<script type="application/json" id="xds-a2ui-options">{}</script>"#;
const TITLE_SLOT: &str = "<title>xds MCP App</title>";

/// JSON for a `<script>` element of a page: the element ends at `</script`, wherever it is.
fn script_json(value: &Value) -> String {
    serde_json::to_string(value)
        .expect("a JSON value can be written")
        .replace("</", "<\\/")
}

/// The page `@xds/a2ui-react` publishes (`mcp-app.html`), from the package the project installs,
/// as Node finds it: the app and its stylesheets in one document, which a host can draw as it is.
fn installed_page(project: &Path) -> Result<(String, String)> {
    let start = std::path::absolute(project).context(project.display())?;
    let Some(package) = start
        .ancestors()
        .map(|directory| directory.join("node_modules").join(A2UI_REACT))
        .find(|directory| directory.join("package.json").is_file())
    else {
        return Err(Error::Message(format!(
            "{A2UI_REACT} is not installed in {}. Install it first (npm install {A2UI_REACT}), or \
             pass --template for a page to bundle with the app's own tools.",
            project.display()
        )));
    };
    let manifest: Value = serde_json::from_str(
        &fs::read_to_string(package.join("package.json")).context(package.display())?,
    )
    .context(package.display())?;
    let version = manifest["version"].as_str().unwrap_or("?").to_owned();
    let page = package.join("mcp-app.html");
    if !page.is_file() {
        return Err(Error::Message(format!(
            "{A2UI_REACT} {version} has no mcp-app.html: it was published before the package \
             shipped its MCP App as one page. Upgrade it, or pass --template."
        )));
    }
    Ok((fs::read_to_string(&page).context(page.display())?, version))
}

/// A page that imports the app from the package, for an app that bundles its own MCP App: a host
/// cannot draw it as it is, since a host fetches nothing the page names.
fn template_page(title: &str, options: &Value) -> String {
    format!(
        r#"<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>{title}</title>
  </head>
  <body>
    <div id="xds-mcp-app"></div>
    <script type="application/json" id="xds-a2ui-options">{options}</script>
    <script type="application/json" id="xds-a2ui-initial">[]</script>
    <script type="module">
      // Bundle this page into one file before a server serves it: a host draws an MCP App in a
      // sandbox, where these imports are not fetched.
      import "@xds/react/styles.css";
      import "@xds/a2ui-react/styles.css";
      import {{ mountXdsMcpApp }} from "@xds/a2ui-react/mcp-app";

      const container = document.getElementById("xds-mcp-app");
      if (container) mountXdsMcpApp(container);
    </script>
  </body>
</html>
"#,
        title = escape_html(title),
        options = script_json(options),
    )
}

/// `xds a2ui mcp-app`: the page a server serves as an MCP App (`text/html;profile=mcp-app`), which
/// draws the A2UI messages its tools answer with. It is the page `@xds/a2ui-react` publishes, of
/// the version the project installs, with the app's options written into it.
pub fn mcp_app(args: &McpAppArgs, out: Out) -> Result<Value> {
    if args.catalog_id.is_some() && args.only.is_empty() {
        return Err(Error::Message(
            "--catalog-id names the catalog narrowed with --only: the built-in catalogs keep \
             their published IDs"
                .to_owned(),
        ));
    }
    let actions = args.actions.as_deref().unwrap_or("auto");
    if !["auto", "tool", "message"].contains(&actions) {
        return Err(Error::Message(format!(
            "--actions is auto, tool or message, not \"{actions}\"."
        )));
    }
    let document = catalog(
        &CatalogArgs {
            name: Some(args.name.clone()),
            only: args.only.clone(),
            catalog_id: args.catalog_id.clone(),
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
    // What the page's app reads (`mountXdsMcpApp`): the catalog it registers is the one the
    // server's tools write their messages for.
    let mut options = Map::new();
    if !args.only.is_empty() {
        options.insert("only".to_owned(), json!(components));
        if args.catalog_id.is_some() {
            options.insert("catalogId".to_owned(), json!(catalog_id));
        }
    }
    if actions != "auto" {
        options.insert("actions".to_owned(), json!(actions));
    }
    let options = Value::Object(options);

    let (html, version) = if args.template {
        (template_page(&args.title, &options), None)
    } else {
        let project = args.project.clone().unwrap_or_else(|| PathBuf::from("."));
        let (page, version) = installed_page(&project)?;
        if !page.contains(OPTIONS_SLOT) || !page.contains(TITLE_SLOT) {
            return Err(Error::Message(format!(
                "The mcp-app.html of {A2UI_REACT} {version} is not one this version of xds can \
                 set the options of. Upgrade xds, or pass --template."
            )));
        }
        let html = page
            .replacen(
                TITLE_SLOT,
                &format!("<title>{}</title>", escape_html(&args.title)),
                1,
            )
            .replacen(
                OPTIONS_SLOT,
                &format!(
                    r#"<script type="application/json" id="xds-a2ui-options">{}</script>"#,
                    script_json(&options)
                ),
                1,
            );
        (html, Some(version))
    };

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

    let mut result = json!({
        "resourceUri": args.resource_uri,
        "mimeType": MCP_APP_MIME,
        "catalogId": catalog_id,
        "components": components,
        "options": options,
        "package": version.as_ref().map(|version| format!("{A2UI_REACT}@{version}")),
        "bundled": !args.template,
        "bytes": html.len(),
        "file": args.out.as_ref().map(|path| path.display().to_string()),
    });
    // The page itself, for a program that asked for no file. The bundled page is the whole app,
    // well over a megabyte: written to a file, it is not printed again beside the file's name.
    if args.out.is_none() {
        result["html"] = Value::String(html);
    }
    if !out.json
        && let Some(path) = &args.out
    {
        say!(
            out,
            "Wrote {} ({} components, {MCP_APP_MIME}{})",
            out.style.bold(&path.display().to_string()),
            components.len(),
            version.as_ref().map_or_else(
                || ", to bundle before it is served".to_owned(),
                |version| format!(", {A2UI_REACT} {version}")
            )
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

    /// A project that installs `@xds/a2ui-react`, with the page the package publishes.
    fn project_with_package(page: Option<&str>) -> tempfile::TempDir {
        let project = tempfile::tempdir().expect("a directory");
        let package = project.path().join("node_modules/@xds/a2ui-react");
        fs::create_dir_all(&package).expect("the package");
        fs::write(
            package.join("package.json"),
            r#"{"name": "@xds/a2ui-react", "version": "1.6.0"}"#,
        )
        .expect("its manifest");
        if let Some(page) = page {
            fs::write(package.join("mcp-app.html"), page).expect("its page");
        }
        project
    }

    const PAGE: &str = concat!(
        "<!doctype html><html><head><title>xds MCP App</title><style>.xds-card{}</style></head>",
        "<body><div id=\"xds-mcp-app\"></div>",
        "<script type=\"application/json\" id=\"xds-a2ui-options\">{}</script>",
        "<script type=\"application/json\" id=\"xds-a2ui-initial\">[]</script>",
        "<script type=\"module\">mount()</script></body></html>",
    );

    #[test]
    fn mcp_app_is_the_installed_packages_page_with_the_apps_options() {
        let project = project_with_package(Some(PAGE));
        let nested = project.path().join("server/src");
        fs::create_dir_all(&nested).expect("a directory");
        let file = project.path().join("dist/approval.html");
        let res = mcp_app(
            &McpAppArgs {
                name: "core".to_owned(),
                only: vec!["Button".to_owned(), "card".to_owned()],
                catalog_id: Some("https://shop.example.com/a2ui/v1/approval.json".to_owned()),
                actions: Some("tool".to_owned()),
                title: "Orders </title> & more".to_owned(),
                resource_uri: "ui://shop/orders".to_owned(),
                // Found as Node finds a package: here or above.
                project: Some(nested),
                template: false,
                out: Some(file.clone()),
            },
            Out::new(Style::plain(), true),
        )
        .expect("mcp app");
        assert_eq!(res["mimeType"], json!(MCP_APP_MIME));
        assert_eq!(res["resourceUri"], json!("ui://shop/orders"));
        assert_eq!(res["components"], json!(["Button", "Card"]));
        assert_eq!(res["package"], json!("@xds/a2ui-react@1.6.0"));
        assert_eq!(res["bundled"], json!(true));
        // Written to the file, and not printed again beside its name.
        assert!(res.get("html").is_none());
        let html = fs::read_to_string(&file).expect("the page");
        assert_eq!(res["bytes"], json!(html.len()));
        assert!(html.contains("<title>Orders &lt;/title&gt; &amp; more</title>"));
        assert!(html.contains(concat!(
            r#"<script type="application/json" id="xds-a2ui-options">"#,
            r#"{"only":["Button","Card"],"#,
            r#""catalogId":"https://shop.example.com/a2ui/v1/approval.json","actions":"tool"}"#,
            "</script>"
        )));
        // The rest of the page is the package's, as it published it.
        assert!(html.contains("<style>.xds-card{}</style>"));
        assert!(html.contains(r#"<script type="module">mount()</script>"#));

        // With nothing asked, the page keeps the package's own options, and is the result.
        let plain = mcp_app(
            &McpAppArgs {
                name: "core".to_owned(),
                title: "xds MCP App".to_owned(),
                resource_uri: "ui://xds/app".to_owned(),
                project: Some(project.path().to_path_buf()),
                ..McpAppArgs::default()
            },
            Out::new(Style::plain(), true),
        )
        .expect("mcp app");
        assert_eq!(plain["html"], json!(PAGE));
        assert_eq!(plain["options"], json!({}));
    }

    #[test]
    fn mcp_app_says_what_is_missing_and_what_it_was_given_wrongly() {
        let args = |project: &Path| McpAppArgs {
            name: "core".to_owned(),
            title: "xds MCP App".to_owned(),
            resource_uri: "ui://xds/app".to_owned(),
            project: Some(project.to_path_buf()),
            ..McpAppArgs::default()
        };
        let quiet = Out::new(Style::plain(), true);
        let message = |result: Result<Value>| result.expect_err("an error").to_string();

        let empty = tempfile::tempdir().expect("a directory");
        let error = message(mcp_app(&args(empty.path()), quiet));
        assert!(error.contains("npm install @xds/a2ui-react") && error.contains("--template"));

        let older = project_with_package(None);
        let error = message(mcp_app(&args(older.path()), quiet));
        assert!(
            error.contains("@xds/a2ui-react 1.6.0 has no mcp-app.html"),
            "{error}"
        );

        let other = project_with_package(Some("<html><title>Another</title></html>"));
        assert!(message(mcp_app(&args(other.path()), quiet)).contains("Upgrade xds"));

        let project = project_with_package(Some(PAGE));
        let error = message(mcp_app(
            &McpAppArgs {
                actions: Some("event".to_owned()),
                ..args(project.path())
            },
            quiet,
        ));
        assert!(error.contains("auto, tool or message"), "{error}");
        let error = message(mcp_app(
            &McpAppArgs {
                catalog_id: Some("https://shop.example.com/a2ui/v1/approval.json".to_owned()),
                ..args(project.path())
            },
            quiet,
        ));
        assert!(error.contains("--only"), "{error}");
        mcp_app(
            &McpAppArgs {
                only: vec!["Button".to_owned()],
                catalog_id: Some("https://xds.studiocyf.app/a2ui/v1/mine.json".to_owned()),
                ..args(project.path())
            },
            quiet,
        )
        .unwrap_err();
    }

    #[test]
    fn mcp_app_template_is_a_page_to_bundle_and_needs_no_package() {
        let empty = tempfile::tempdir().expect("a directory");
        let res = mcp_app(
            &McpAppArgs {
                name: "core".to_owned(),
                only: vec!["Button".to_owned(), "Card".to_owned()],
                title: "Order Approval".to_owned(),
                resource_uri: "ui://shop/orders".to_owned(),
                project: Some(empty.path().to_path_buf()),
                template: true,
                ..McpAppArgs::default()
            },
            Out::new(Style::plain(), true),
        )
        .expect("mcp app");
        assert_eq!(res["bundled"], json!(false));
        assert_eq!(res["package"], Value::Null);
        let html = res["html"].as_str().expect("html");
        assert!(html.contains(r#"import { mountXdsMcpApp } from "@xds/a2ui-react/mcp-app";"#));
        assert!(html.contains(r#"import "@xds/react/styles.css";"#));
        assert!(html.contains("<title>Order Approval</title>"));
        assert!(html.contains(r#"id="xds-a2ui-options">{"only":["Button","Card"]}</script>"#));
        assert_eq!(
            script_json(&json!({ "a": "</script>" })),
            r#"{"a":"<\/script>"}"#
        );
    }
}
