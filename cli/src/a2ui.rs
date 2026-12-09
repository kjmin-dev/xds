//! `xds a2ui catalog`: the A2UI catalogs that describe the xds components to an agent, as
//! `mise run tokens` writes them from the component contract. They are the documents published
//! at their catalog IDs, compiled in, so an agent gets the one its renderer registers without
//! the network and without a project.

use std::path::PathBuf;

use serde_json::Value;

use crate::error::{Context as _, Error, Result};
use crate::output::Out;
use crate::{say, variants};

/// The built-in core A2UI catalog document.
pub(crate) const CORE_CATALOG: &str = include_str!("../../a2ui/generated/v1/catalog.json");

/// The built-in pointer A2UI catalog document.
pub(crate) const POINTER_CATALOG: &str = include_str!("../../a2ui/generated/v1/pointer.json");

/// Each catalog: its name on the command line, what it holds, and the document.
const CATALOGS: [(&str, &str, &str); 3] = [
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
}

#[derive(Debug, Default, clap::Args)]
pub struct CatalogArgs {
    /// `core`, `pointer` or `touch` [default: core]
    pub name: Option<String>,
    /// Extend the core catalog with project-defined visual variants from this manifest
    #[arg(long, value_name = "FILE")]
    pub variants: Option<PathBuf>,
    /// Application-owned A2UI catalog URI, required with `--variants` (must not use
    /// `https://xds.studiocyf.app/a2ui/`)
    #[arg(long, value_name = "URI")]
    pub catalog_id: Option<String>,
    /// The project to read tokens from when validating `--variants`
    #[arg(long, value_name = "DIR")]
    pub project: Option<PathBuf>,
}

pub fn run(command: &Command, out: Out) -> Result<Value> {
    match command {
        Command::Catalog(args) => catalog(args, out),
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
    let document: Value = if let Some(variants_file) = &args.variants {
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
        if args.catalog_id.is_some() {
            return Err(Error::Message(
                "--catalog-id requires --variants: built-in catalogs keep their published IDs"
                    .to_owned(),
            ));
        }
        serde_json::from_str(text).context("the A2UI catalog")?
    };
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
}
