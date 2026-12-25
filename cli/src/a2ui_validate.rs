//! `xds a2ui validate`: checks the messages an agent wrote before an app draws them.
//!
//! A renderer checks a message as it takes it, and tells the app. An agent that is being written,
//! or a model that is being tried against a catalog, has no renderer at hand: this is the same
//! question asked from a terminal, and of a whole stream at once. It holds a stream to three
//! things, in the order an agent gets them wrong:
//!
//! 1. **The messages.** Each is one of A2UI 1.0's, for a surface that exists, and each component
//!    is one its catalog has, with the props the catalog's JSON Schema gives it.
//! 2. **The surface.** There is a `root`, every child named is there, no component holds itself,
//!    and every function called is one its catalog has.
//! 3. **The design system.** What a component's purpose asks, where a program can check it
//!    (`a2ui/generated/v1/rules.json`, written from the contract): one primary action a view,
//!    a value a person changes bound to a path, and so is what an action reports. These are warnings: such a surface is still drawn.
//!
//! The catalogs, A2UI's basic catalog and its common types are compiled in, so nothing is fetched.

use std::collections::{BTreeMap, BTreeSet};
use std::fmt::Write as _;
use std::fs;
use std::io::Read as _;
use std::path::PathBuf;
use std::sync::{Arc, LazyLock, Mutex, PoisonError};

use jsonschema::error::ValidationErrorKind;
use jsonschema::{Registry, Validator};
use serde_json::{Map, Value, json};

use crate::a2ui::CATALOGS;
use crate::error::{Context as _, Error, Result};
use crate::output::Out;
use crate::say;

/// A2UI's own types, which every catalog refers to (`common_types.json#/$defs/DynamicString`).
const COMMON_TYPES: &str = include_str!("../../a2ui/vendor/a2ui/v1_0/common_types.json");
/// A2UI's basic catalog, which lays out the xds components and has the functions.
const BASIC_CATALOG: &str = include_str!("../../a2ui/vendor/a2ui/v1_0/basic_catalog.json");
/// What the contract asks of a surface beyond the catalogs' schemas.
const RULES: &str = include_str!("../../a2ui/generated/v1/rules.json");

const COMMON_ID: &str = "https://a2ui.org/specification/v1_0/common_types.json";
/// Where the common types look for the functions a call may name
/// (`catalog.json#/$defs/anyFunction`, beside `common_types.json`).
const FUNCTIONS_ID: &str = "https://a2ui.org/specification/v1_0/catalog.json";
const DRAFT: &str = "https://json-schema.org/draft/2020-12/schema";
const PROTOCOL_VERSION: &str = "1.0";

/// What a message is exactly one of.
const MESSAGE_KINDS: [&str; 6] = [
    "createSurface",
    "updateComponents",
    "updateDataModel",
    "deleteSurface",
    "callRendererFunction",
    "agentFunctionResponse",
];

/// The basic catalog's own overlay, which opens a view of its own as the contract's do.
const BASIC_VIEW: &str = "Modal";
/// The slot of an overlay that stays in the view that opens it.
const TRIGGER: &str = "trigger";

#[derive(Debug, Default, clap::Args)]
pub struct ValidateArgs {
    /// The messages: a JSON array, one message a line (JSONL), or `-` for standard input
    /// [default: -]
    pub file: Option<PathBuf>,
    /// A catalog the surfaces may name beside the built-in ones: the document of an extended or
    /// a narrowed catalog (`xds a2ui catalog --only … --json`). Repeat for several
    #[arg(long, value_name = "FILE")]
    pub catalog: Vec<PathBuf>,
    /// Fail on a warning too
    #[arg(long)]
    pub strict: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Severity {
    /// The renderer refuses the message, or draws a surface with a part missing.
    Error,
    /// The surface is drawn, and is not what the design system asks.
    Warning,
}

impl Severity {
    const fn name(self) -> &'static str {
        match self {
            Self::Error => "error",
            Self::Warning => "warning",
        }
    }
}

/// One thing found in a stream.
#[derive(Debug, Clone)]
pub struct Finding {
    pub severity: Severity,
    /// What kind of finding it is, for a program: `schema`, `missing-child`, `rule`.
    pub code: &'static str,
    /// Where in the messages, as a JSON pointer from the list of them.
    pub path: String,
    pub surface: Option<String>,
    /// The component's ID and its name in its catalog.
    pub component: Option<(String, String)>,
    pub message: String,
}

impl Finding {
    fn to_json(&self) -> Value {
        json!({
            "severity": self.severity.name(),
            "code": self.code,
            "path": self.path,
            "surfaceId": self.surface,
            "componentId": self.component.as_ref().map(|(id, _)| id),
            "component": self.component.as_ref().map(|(_, name)| name),
            "message": self.message,
        })
    }
}

/// What a stream was held to, and what was found.
#[derive(Debug, Default)]
pub struct Report {
    pub findings: Vec<Finding>,
    pub messages: usize,
    pub surfaces: usize,
    pub components: usize,
}

impl Report {
    pub fn count(&self, severity: Severity) -> usize {
        self.findings
            .iter()
            .filter(|finding| finding.severity == severity)
            .count()
    }

    pub fn to_json(&self) -> Value {
        json!({
            "valid": self.count(Severity::Error) == 0,
            "errors": self.count(Severity::Error),
            "warnings": self.count(Severity::Warning),
            "messages": self.messages,
            "surfaces": self.surfaces,
            "components": self.components,
            "findings": self.findings.iter().map(Finding::to_json).collect::<Vec<_>>(),
        })
    }
}

// ------------------------------------------------------------------------------ the catalogs

/// A catalog a surface may name: its document, and where its schemas are registered.
struct Catalog {
    /// Where the document is registered. A catalog's ID need not be an address
    /// (`mycompany.com:catalog`), so each gets one of its own.
    uri: String,
    document: Value,
}

impl Catalog {
    fn component(&self, name: &str) -> Option<&Value> {
        self.document["components"].get(name)
    }

    fn has_function(&self, name: &str) -> bool {
        self.document["functions"].get(name).is_some()
    }
}

/// What the contract asks of a surface beyond the catalogs' schemas (`rules.json`).
struct Rules {
    /// The props a person changes, by component.
    bound: BTreeMap<String, Vec<String>>,
    /// The actions whose event has a value, by component, each with the prop that holds it: the
    /// component writes the value to the path the prop is bound to, and then sends the action.
    carried: BTreeMap<String, BTreeMap<String, String>>,
    /// The components that open a view of their own.
    views: BTreeSet<String>,
    by_component: BTreeMap<String, Vec<Value>>,
}

impl Rules {
    fn load() -> Result<Self> {
        let document: Value = serde_json::from_str(RULES).context("the A2UI rules")?;
        let mut views: BTreeSet<String> =
            serde_json::from_value(document["views"].clone()).context("the A2UI rules' views")?;
        views.insert(BASIC_VIEW.to_owned());
        Ok(Self {
            bound: serde_json::from_value(document["bound"].clone())
                .context("the A2UI rules' bound props")?,
            carried: serde_json::from_value(document["carried"].clone())
                .context("the A2UI rules' carried values")?,
            views,
            by_component: serde_json::from_value(document["rules"].clone())
                .context("the A2UI rules")?,
        })
    }
}

/// Makes every reference to A2UI's common types absolute. A catalog writes them beside itself
/// (`common_types.json#/…`), which is a different address for each catalog's own.
fn absolute_references(value: &mut Value) {
    match value {
        Value::Array(items) => items.iter_mut().for_each(absolute_references),
        Value::Object(map) => {
            for (key, inner) in map {
                if key == "$ref"
                    && let Some(fragment) = inner
                        .as_str()
                        .and_then(|reference| reference.strip_prefix("common_types.json"))
                {
                    *inner = Value::String(format!("{COMMON_ID}{fragment}"));
                } else {
                    absolute_references(inner);
                }
            }
        }
        _ => {}
    }
}

/// The catalogs by ID: the built-in ones, A2UI's basic catalog, and the ones given.
fn load_catalogs(extra: &[Value]) -> Result<BTreeMap<String, Catalog>> {
    let mut documents: Vec<Value> = Vec::new();
    documents.push(serde_json::from_str(BASIC_CATALOG).context("A2UI's basic catalog")?);
    for (name, _, text) in CATALOGS {
        documents.push(serde_json::from_str(text).context(format!("the {name} catalog"))?);
    }
    documents.extend(extra.iter().cloned());

    let mut catalogs = BTreeMap::new();
    for (index, mut document) in documents.into_iter().enumerate() {
        let Some(id) = document["catalogId"].as_str().map(str::to_owned) else {
            return Err(Error::Message(
                "A catalog document has no `catalogId`: give the document `xds a2ui catalog \
                 --json` prints."
                    .to_owned(),
            ));
        };
        if !document["components"].is_object() {
            return Err(Error::Message(format!(
                "The catalog {id} has no `components`."
            )));
        }
        let uri = format!("https://catalogs.xds.invalid/{index}.json");
        absolute_references(&mut document);
        document["$id"] = Value::String(uri.clone());
        // A later catalog with an ID already taken replaces it: a project's own document of a
        // catalog stands in for the one compiled in.
        catalogs.insert(id, Catalog { uri, document });
    }
    Ok(catalogs)
}

/// Everything a component's schema refers to, registered once for all of them.
fn registry(catalogs: &BTreeMap<String, Catalog>) -> Result<Registry<'static>> {
    let common: Value = serde_json::from_str(COMMON_TYPES).context("A2UI's common types")?;
    // The functions of every catalog: a call names its own catalog, and is checked to be one of
    // that catalog's apart from this (`unknown-function`).
    let functions = json!({
        "$schema": DRAFT,
        "$id": FUNCTIONS_ID,
        "$defs": {
            "anyFunction": {
                "anyOf": catalogs
                    .values()
                    .filter(|catalog| catalog.document["$defs"].get("anyFunction").is_some())
                    .map(|catalog| json!({ "$ref": format!("{}#/$defs/anyFunction", catalog.uri) }))
                    .collect::<Vec<_>>(),
            }
        }
    });
    let mut builder = Registry::new()
        .add(COMMON_ID, common)
        .and_then(|builder| builder.add(FUNCTIONS_ID, functions))
        .context("A2UI's common types")?;
    for (id, catalog) in catalogs {
        builder = builder
            .add(&catalog.uri, catalog.document.clone())
            .context(format!("the catalog {id}"))?;
    }
    builder.prepare().context("the A2UI catalogs")
}

/// What a stream is held to.
struct Rulebook {
    catalogs: BTreeMap<String, Catalog>,
    registry: Registry<'static>,
    rules: Rules,
    /// The compiled schema of each component, by the ID of its catalog and its name, from the
    /// first message that has one.
    validators: Mutex<BTreeMap<(String, String), Arc<Validator>>>,
}

impl Rulebook {
    fn load(extra_catalogs: &[Value]) -> Result<Self> {
        let catalogs = load_catalogs(extra_catalogs)?;
        Ok(Self {
            registry: registry(&catalogs)?,
            catalogs,
            rules: Rules::load()?,
            validators: Mutex::default(),
        })
    }

    /// The built-in catalogs', read once: that takes far longer than checking a stream does, and
    /// an agent asks `xds mcp` again after each correction.
    fn built_in() -> &'static Self {
        static BUILT_IN: LazyLock<Rulebook> = LazyLock::new(|| {
            // Compiled in, so failing to read them is a bug in this crate rather than something
            // the person running it can act on.
            Rulebook::load(&[]).expect("the built-in catalogs can be read")
        });
        &BUILT_IN
    }

    /// The schema of the component `name` of a catalog, with what every component may have.
    fn validator(
        &self,
        catalog_id: &str,
        name: &str,
    ) -> std::result::Result<Arc<Validator>, String> {
        let key = (catalog_id.to_owned(), name.to_owned());
        let kept = || {
            self.validators
                .lock()
                .unwrap_or_else(PoisonError::into_inner)
        };
        if let Some(validator) = kept().get(&key) {
            return Ok(Arc::clone(validator));
        }
        let uri = &self.catalogs[catalog_id].uri;
        let schema = json!({
            "$schema": DRAFT,
            "allOf": [
                { "$ref": format!("{COMMON_ID}#/$defs/ComponentCommon") },
                { "$ref": format!("{uri}#/components/{}", pointer_token(name)) },
            ],
            "unevaluatedProperties": false,
        });
        // A2UI's basic catalog tells a day from a time by `format`, which a validator leaves
        // alone unless asked: without it a day is every one of its three.
        let validator = jsonschema::options()
            .with_registry(&self.registry)
            .should_validate_formats(true)
            .build(&schema)
            .map(Arc::new)
            .map_err(|error| error.to_string())?;
        kept().insert(key, Arc::clone(&validator));
        Ok(validator)
    }
}

// ------------------------------------------------------------------------------ the stream

/// A component as the stream last sent it.
struct Component {
    /// Its name in its catalog (`Button`).
    name: String,
    /// The ID of the catalog it is one of.
    catalog: String,
    value: Value,
    /// Where it is in the messages.
    path: String,
}

#[derive(Default)]
struct Surface {
    /// The catalog of a component or a function call that names none.
    catalog: String,
    components: BTreeMap<String, Component>,
    /// The IDs of components that were sent and could not be kept, since no catalog has them. A
    /// component that names one of these is not missing a child: it was reported where it is.
    refused: BTreeSet<String>,
}

/// A child a component names: the prop it is in, where, and the child's ID.
struct ChildRef {
    slot: String,
    id: String,
}

struct Checker<'a> {
    rulebook: &'a Rulebook,
    catalogs: &'a BTreeMap<String, Catalog>,
    rules: &'a Rules,
    surfaces: BTreeMap<String, Surface>,
    /// Surfaces the stream deleted, which are checked as they were when it did.
    report: Report,
}

impl Checker<'_> {
    fn finding(
        &mut self,
        severity: Severity,
        code: &'static str,
        path: impl Into<String>,
        surface: Option<&str>,
        component: Option<(&str, &str)>,
        message: impl Into<String>,
    ) {
        self.report.findings.push(Finding {
            severity,
            code,
            path: path.into(),
            surface: surface.map(str::to_owned),
            component: component.map(|(id, name)| (id.to_owned(), name.to_owned())),
            message: message.into(),
        });
    }

    fn error(&mut self, code: &'static str, path: impl Into<String>, message: impl Into<String>) {
        self.finding(Severity::Error, code, path, None, None, message);
    }

    /// The catalogs that have a component or a function of this name, for a message that says
    /// where to find what the agent meant.
    fn where_is(&self, name: &str, function: bool) -> Option<String> {
        let found: Vec<&str> = self
            .catalogs
            .iter()
            .filter(|(_, catalog)| {
                if function {
                    catalog.has_function(name)
                } else {
                    catalog.component(name).is_some()
                }
            })
            .map(|(id, _)| id.as_str())
            .collect();
        (!found.is_empty()).then(|| found.join(", "))
    }

    // -------------------------------------------------------------------------- messages

    fn message(&mut self, index: usize, message: &Value) {
        let at = format!("/{index}");
        let Some(object) = message.as_object() else {
            self.error("envelope", at, "A message is a JSON object.");
            return;
        };
        if object.get("version").and_then(Value::as_str) != Some(PROTOCOL_VERSION) {
            self.error(
                "envelope",
                format!("{at}/version"),
                format!("A message has `\"version\": \"{PROTOCOL_VERSION}\"`."),
            );
        }
        let kinds: Vec<&str> = MESSAGE_KINDS
            .into_iter()
            .filter(|kind| object.contains_key(*kind))
            .collect();
        for key in object.keys() {
            if key != "version" && !MESSAGE_KINDS.contains(&key.as_str()) {
                self.error(
                    "envelope",
                    format!("{at}/{key}"),
                    format!(
                        "`{key}` is not a part of a message: one is {}.",
                        MESSAGE_KINDS.join(", ")
                    ),
                );
            }
        }
        let [kind] = kinds[..] else {
            self.error(
                "envelope",
                at,
                format!("A message is exactly one of {}.", MESSAGE_KINDS.join(", ")),
            );
            return;
        };
        let at = format!("{at}/{kind}");
        let Some(body) = object[kind].as_object() else {
            self.error("envelope", at, format!("`{kind}` is a JSON object."));
            return;
        };
        match kind {
            "createSurface" => self.create_surface(&at, body),
            "updateComponents" => self.update_components(&at, body),
            "updateDataModel" => self.update_data_model(&at, body),
            "deleteSurface" => self.delete_surface(&at, body),
            // The functions an agent and a renderer call on each other are the app's own: their
            // arguments are checked by whoever implements them.
            _ => {}
        }
    }

    /// The surface a message is for, if it names one that exists.
    fn surface_of(&mut self, at: &str, body: &Map<String, Value>) -> Option<String> {
        let Some(id) = body.get("surfaceId").and_then(Value::as_str) else {
            self.error(
                "envelope",
                format!("{at}/surfaceId"),
                "A message names its surface in `surfaceId`.",
            );
            return None;
        };
        if !self.surfaces.contains_key(id) {
            self.finding(
                Severity::Error,
                "unknown-surface",
                format!("{at}/surfaceId"),
                Some(id),
                None,
                format!(
                    "There is no surface \"{id}\": send `createSurface` for it first, and nothing \
                     after its `deleteSurface`."
                ),
            );
            return None;
        }
        Some(id.to_owned())
    }

    fn unknown_keys(&mut self, at: &str, body: &Map<String, Value>, known: &[&str]) {
        for key in body.keys() {
            if !known.contains(&key.as_str()) {
                self.error(
                    "envelope",
                    format!("{at}/{key}"),
                    format!("`{key}` is not one of {}.", known.join(", ")),
                );
            }
        }
    }

    fn create_surface(&mut self, at: &str, body: &Map<String, Value>) {
        self.unknown_keys(
            at,
            body,
            &[
                "surfaceId",
                "catalogId",
                "sendDataModel",
                "components",
                "dataModel",
                "metadata",
            ],
        );
        let Some(id) = body.get("surfaceId").and_then(Value::as_str) else {
            self.error(
                "envelope",
                format!("{at}/surfaceId"),
                "`createSurface` names the surface in `surfaceId`.",
            );
            return;
        };
        if self.surfaces.contains_key(id) {
            self.finding(
                Severity::Error,
                "duplicate-surface",
                format!("{at}/surfaceId"),
                Some(id),
                None,
                format!(
                    "There is already a surface \"{id}\": change it with `updateComponents` and \
                     `updateDataModel`, or delete it first."
                ),
            );
            return;
        }
        let catalog = body
            .get("catalogId")
            .and_then(Value::as_str)
            .unwrap_or_default();
        if body.contains_key("catalogId") && !self.catalogs.contains_key(catalog) {
            let known = self.catalogs.keys().cloned().collect::<Vec<_>>().join(", ");
            self.finding(
                Severity::Error,
                "unknown-catalog",
                format!("{at}/catalogId"),
                Some(id),
                None,
                format!(
                    "There is no catalog \"{catalog}\". The catalogs are {known}. Give another \
                     with --catalog."
                ),
            );
        }
        if body
            .get("dataModel")
            .is_some_and(|model| !model.is_object())
        {
            self.finding(
                Severity::Error,
                "envelope",
                format!("{at}/dataModel"),
                Some(id),
                None,
                "A surface's data model is a JSON object.",
            );
        }
        self.surfaces.insert(
            id.to_owned(),
            Surface {
                catalog: catalog.to_owned(),
                ..Surface::default()
            },
        );
        if let Some(components) = body.get("components") {
            self.components(&format!("{at}/components"), id, components);
        }
    }

    fn update_components(&mut self, at: &str, body: &Map<String, Value>) {
        self.unknown_keys(at, body, &["surfaceId", "components"]);
        let Some(id) = self.surface_of(at, body) else {
            return;
        };
        match body.get("components") {
            Some(components) => self.components(&format!("{at}/components"), &id, components),
            None => self.finding(
                Severity::Error,
                "envelope",
                at,
                Some(&id),
                None,
                "`updateComponents` has the components in `components`.",
            ),
        }
    }

    fn update_data_model(&mut self, at: &str, body: &Map<String, Value>) {
        self.unknown_keys(at, body, &["surfaceId", "path", "value"]);
        let Some(id) = self.surface_of(at, body) else {
            return;
        };
        if !body.contains_key("value") {
            self.finding(
                Severity::Error,
                "envelope",
                at,
                Some(&id),
                None,
                "`updateDataModel` has the data in `value`: `null` deletes what is at `path`.",
            );
        }
        if let Some(path) = body.get("path")
            && !path
                .as_str()
                .is_some_and(|path| path.is_empty() || path.starts_with('/'))
        {
            self.finding(
                Severity::Error,
                "envelope",
                format!("{at}/path"),
                Some(&id),
                None,
                "A path in the data model is a JSON pointer, which starts with `/`.",
            );
        }
    }

    fn delete_surface(&mut self, at: &str, body: &Map<String, Value>) {
        self.unknown_keys(at, body, &["surfaceId"]);
        if let Some(id) = self.surface_of(at, body) {
            // What it drew is checked as it was when it went.
            self.surface(&id);
            self.surfaces.remove(&id);
        }
    }

    // -------------------------------------------------------------------------- components

    fn components(&mut self, at: &str, surface: &str, components: &Value) {
        let Some(list) = components.as_array().filter(|list| !list.is_empty()) else {
            self.finding(
                Severity::Error,
                "envelope",
                at,
                Some(surface),
                None,
                "`components` is a list of at least one component.",
            );
            return;
        };
        let mut seen = BTreeSet::new();
        for (index, component) in list.iter().enumerate() {
            let at = format!("{at}/{index}");
            if let Some(id) = self.component(&at, surface, component)
                && !seen.insert(id.clone())
            {
                self.finding(
                    Severity::Error,
                    "duplicate-component",
                    format!("{at}/id"),
                    Some(surface),
                    None,
                    format!(
                        "Two components of one message have the ID \"{id}\": the second replaces \
                         the first."
                    ),
                );
            }
        }
    }

    /// Checks one component against its catalog and keeps it. Returns its ID, if it has one.
    fn component(&mut self, at: &str, surface: &str, component: &Value) -> Option<String> {
        let fail = |checker: &mut Self, code, path: String, message: String| {
            checker.finding(Severity::Error, code, path, Some(surface), None, message);
        };
        let Some(object) = component.as_object() else {
            fail(
                self,
                "envelope",
                at.to_owned(),
                "A component is a JSON object.".to_owned(),
            );
            return None;
        };
        let Some(id) = object.get("id").and_then(Value::as_str) else {
            fail(
                self,
                "envelope",
                format!("{at}/id"),
                "A component has an `id`, which the others name it by.".to_owned(),
            );
            return None;
        };
        if !is_identifier(id) {
            fail(
                self,
                "component-id",
                format!("{at}/id"),
                format!(
                    "\"{id}\" is not an ID the renderer takes: an ID is an identifier, of letters, \
                     digits and `_`, that does not start with a digit (`{}`).",
                    suggested_identifier(id)
                ),
            );
        }
        let Some(name) = object.get("component").and_then(Value::as_str) else {
            fail(
                self,
                "envelope",
                format!("{at}/component"),
                format!("The component \"{id}\" names what it is in `component`."),
            );
            return Some(id.to_owned());
        };
        let named = object.get("@catalogId").and_then(Value::as_str);
        let catalog_id =
            named.map_or_else(|| self.surfaces[surface].catalog.clone(), str::to_owned);
        let Some(catalog) = self.catalogs.get(&catalog_id) else {
            // A surface whose own catalog is unknown said so when it was created.
            if named.is_some() {
                let known = self.catalogs.keys().cloned().collect::<Vec<_>>().join(", ");
                self.finding(
                    Severity::Error,
                    "unknown-catalog",
                    format!("{at}/@catalogId"),
                    Some(surface),
                    Some((id, name)),
                    format!("There is no catalog \"{catalog_id}\". The catalogs are {known}."),
                );
            } else if catalog_id.is_empty() {
                self.finding(
                    Severity::Error,
                    "unknown-catalog",
                    at,
                    Some(surface),
                    Some((id, name)),
                    "The surface was created without a `catalogId`, so each component names its \
                     catalog in `@catalogId`.",
                );
            }
            self.refuse(surface, id);
            return Some(id.to_owned());
        };
        if catalog.component(name).is_none() {
            let elsewhere = self.where_is(name, false);
            let hint = elsewhere.as_deref().map_or_else(
                || "No catalog has a component of that name.".to_owned(),
                |found| {
                    format!(
                        "It is a component of {found}: give it `\"@catalogId\": \"{}\"`.",
                        found.split(", ").next().unwrap_or_default()
                    )
                },
            );
            self.finding(
                Severity::Error,
                "unknown-component",
                format!("{at}/component"),
                Some(surface),
                Some((id, name)),
                format!("The catalog {catalog_id} has no component `{name}`. {hint}"),
            );
            // Kept under the catalog that has it, when one does: the mistake is the catalog's
            // name, and the rest of the surface is still worth checking from this component down.
            match elsewhere
                .as_deref()
                .and_then(|found| found.split(", ").next())
            {
                Some(found) => self.keep(at, surface, id, name, found, component),
                None => self.refuse(surface, id),
            }
            return Some(id.to_owned());
        }
        self.schema(at, surface, id, name, &catalog_id, component);
        self.keep(at, surface, id, name, &catalog_id, component);
        Some(id.to_owned())
    }

    /// Keeps a component as the surface now has it, in place of one of the same ID.
    fn keep(
        &mut self,
        at: &str,
        surface: &str,
        id: &str,
        name: &str,
        catalog: &str,
        component: &Value,
    ) {
        if let Some(surface) = self.surfaces.get_mut(surface) {
            surface.refused.remove(id);
            surface.components.insert(
                id.to_owned(),
                Component {
                    name: name.to_owned(),
                    catalog: catalog.to_owned(),
                    value: component.clone(),
                    path: at.to_owned(),
                },
            );
        }
    }

    fn refuse(&mut self, surface: &str, id: &str) {
        if let Some(surface) = self.surfaces.get_mut(surface) {
            surface.components.remove(id);
            surface.refused.insert(id.to_owned());
        }
    }

    /// Holds a component to its definition in its catalog, with what every component may have.
    fn schema(
        &mut self,
        at: &str,
        surface: &str,
        id: &str,
        name: &str,
        catalog_id: &str,
        component: &Value,
    ) {
        let validator = match self.rulebook.validator(catalog_id, name) {
            Ok(validator) => validator,
            Err(error) => {
                self.finding(
                    Severity::Error,
                    "schema",
                    at,
                    Some(surface),
                    Some((id, name)),
                    format!("The catalog's definition of `{name}` cannot be read: {error}"),
                );
                return;
            }
        };
        let known = known_props(&self.catalogs[catalog_id].document["components"][name]);
        let found: Vec<(String, String)> = validator
            .iter_errors(component)
            .filter_map(|error| {
                let path = error.instance_path().to_string();
                let message = match error.kind() {
                    // Once another part of a definition fails, a validator no longer counts the
                    // props that part describes as described, and names every one of them. Only
                    // those no part of the definition has are props the component lacks.
                    ValidationErrorKind::UnevaluatedProperties { unexpected }
                    | ValidationErrorKind::AdditionalProperties { unexpected } => {
                        let unknown: Vec<String> = unexpected
                            .iter()
                            .filter(|prop| !path.is_empty() || !known.contains(prop.as_str()))
                            .map(|prop| format!("`{prop}`"))
                            .collect();
                        if unknown.is_empty() {
                            return None;
                        }
                        format!(
                            "`{name}` has no {} {}.",
                            if unknown.len() == 1 { "prop" } else { "props" },
                            unknown.join(", ")
                        )
                    }
                    ValidationErrorKind::Enum { options } => format!(
                        "{} is not one of {}.",
                        error.instance(),
                        options
                            .as_array()
                            .into_iter()
                            .flatten()
                            .map(Value::to_string)
                            .collect::<Vec<_>>()
                            .join(", ")
                    ),
                    ValidationErrorKind::OneOfNotValid { .. }
                    | ValidationErrorKind::AnyOf { .. } => {
                        match expected(error.schema_path().as_str()) {
                            Some(expected) => format!("{} is not {expected}.", error.instance()),
                            None => error.to_string(),
                        }
                    }
                    _ => error.to_string(),
                };
                Some((path, message))
            })
            .collect();
        for (path, message) in found {
            self.finding(
                Severity::Error,
                "schema",
                format!("{at}{path}"),
                Some(surface),
                Some((id, name)),
                message,
            );
        }
    }

    // -------------------------------------------------------------------------- surfaces

    /// The children a component names, read with its definition: a prop is a child where the
    /// catalog says it is, whatever it is called.
    fn children(&self, component: &Component) -> Vec<ChildRef> {
        let mut found = Vec::new();
        let catalog = &self.catalogs[&component.catalog];
        if let (Some(schema), Some(object)) = (
            catalog.component(&component.name),
            component.value.as_object(),
        ) {
            for (prop, value) in object {
                let mut ids = Vec::new();
                child_ids(
                    schema,
                    &[prop.as_str()],
                    value,
                    &catalog.document,
                    0,
                    &mut ids,
                );
                ids.sort();
                ids.dedup();
                found.extend(ids.into_iter().map(|id| ChildRef {
                    slot: prop.clone(),
                    id,
                }));
            }
        }
        found
    }

    /// Checks a surface as the stream left it: its tree, its function calls, and what the
    /// design system asks of it.
    fn surface(&mut self, id: &str) {
        let Some(surface) = self.surfaces.get(id) else {
            return;
        };
        self.report.surfaces += 1;
        self.report.components += surface.components.len();
        let mut findings: Vec<Finding> = Vec::new();
        let mut add =
            |severity, code, path: &str, component: Option<(&str, &str)>, message: String| {
                findings.push(Finding {
                    severity,
                    code,
                    path: path.to_owned(),
                    surface: Some(id.to_owned()),
                    component: component.map(|(id, name)| (id.to_owned(), name.to_owned())),
                    message,
                });
            };

        if surface.components.is_empty() && surface.refused.is_empty() {
            add(
                Severity::Warning,
                "missing-root",
                "",
                None,
                "The surface has no components, and draws nothing.".to_owned(),
            );
        } else if !surface.components.is_empty()
            && !surface.components.contains_key("root")
            && !surface.refused.contains("root")
        {
            add(
                Severity::Error,
                "missing-root",
                "",
                None,
                "No component has the ID `root`, which is where a surface starts: nothing of it \
                 is drawn."
                    .to_owned(),
            );
        }

        let children: BTreeMap<&str, Vec<ChildRef>> = surface
            .components
            .iter()
            .map(|(id, component)| (id.as_str(), self.children(component)))
            .collect();
        for (parent, refs) in &children {
            let component = &surface.components[*parent];
            for child in refs {
                if !surface.components.contains_key(&child.id)
                    && !surface.refused.contains(&child.id)
                {
                    add(
                        Severity::Error,
                        "missing-child",
                        &format!("{}/{}", component.path, pointer_token(&child.slot)),
                        Some((parent, &component.name)),
                        format!(
                            "`{}` names the component \"{}\", which the surface does not have.",
                            child.slot, child.id
                        ),
                    );
                }
            }
        }

        // The tree from the root: what is reached, which view each component is in, and whether
        // a component holds itself.
        let mut view_of: BTreeMap<&str, &str> = BTreeMap::new();
        let mut stack: Vec<(&str, &str, Vec<&str>)> = Vec::new();
        if surface.components.contains_key("root") {
            stack.push(("root", "root", vec!["root"]));
        }
        while let Some((current, view, trail)) = stack.pop() {
            if view_of.contains_key(current) {
                continue;
            }
            view_of.insert(current, view);
            let component = &surface.components[current];
            let opens_view = self.rules.views.contains(&component.name);
            for child in children.get(current).into_iter().flatten() {
                let Some((child_id, _)) = surface.components.get_key_value(&child.id) else {
                    continue;
                };
                if trail.contains(&child_id.as_str()) {
                    add(
                        Severity::Error,
                        "cycle",
                        &format!("{}/{}", component.path, pointer_token(&child.slot)),
                        Some((current, &component.name)),
                        format!(
                            "`{}` names \"{child_id}\", which holds this component: {} → {child_id}.",
                            child.slot,
                            trail.join(" → ")
                        ),
                    );
                    continue;
                }
                let view = if opens_view && child.slot != TRIGGER {
                    current
                } else {
                    view
                };
                let mut trail = trail.clone();
                trail.push(child_id);
                stack.push((child_id, view, trail));
            }
        }
        let unreachable: Vec<&str> = surface
            .components
            .keys()
            .map(String::as_str)
            .filter(|id| !view_of.contains_key(id))
            .collect();
        if !unreachable.is_empty() && surface.components.contains_key("root") {
            add(
                Severity::Warning,
                "unreachable",
                "",
                None,
                format!(
                    "Nothing from `root` down names {}: {} not drawn.",
                    unreachable
                        .iter()
                        .map(|id| format!("\"{id}\""))
                        .collect::<Vec<_>>()
                        .join(", "),
                    if unreachable.len() == 1 {
                        "it is"
                    } else {
                        "they are"
                    }
                ),
            );
        }

        for (component_id, component) in &surface.components {
            let who = Some((component_id.as_str(), component.name.as_str()));
            // Function calls: each is one its catalog has.
            let mut calls = Vec::new();
            function_calls(&component.value, &component.path, &mut calls);
            for (path, name, named) in calls {
                if name == "@index" {
                    continue;
                }
                let catalog_id = named.unwrap_or_else(|| surface.catalog.clone());
                let has = self
                    .catalogs
                    .get(&catalog_id)
                    .is_some_and(|catalog| catalog.has_function(&name));
                if !has {
                    let hint = self.where_is(&name, true).map_or_else(
                        || "No catalog has a function of that name.".to_owned(),
                        |found| {
                            format!(
                                "It is a function of {found}: give the call `\"catalogId\": \
                                 \"{}\"`.",
                                found.split(", ").next().unwrap_or_default()
                            )
                        },
                    );
                    add(
                        Severity::Error,
                        "unknown-function",
                        &path,
                        who,
                        format!("The catalog {catalog_id} has no function `{name}`. {hint}"),
                    );
                }
            }

            // A value a person changes is written to a path. Given as a literal, with no action
            // that tells the agent of the change either, the component cannot change at all.
            let schema = self.catalogs[&component.catalog].component(&component.name);
            let has_action = schema.is_some_and(|schema| {
                action_props(schema)
                    .iter()
                    .any(|prop| component.value.get(prop).is_some())
            });
            let inert = ["disabled", "readOnly"]
                .iter()
                .any(|flag| component.value.get(flag) == Some(&Value::Bool(true)));
            if !has_action && !inert {
                for prop in self.rules.bound.get(&component.name).into_iter().flatten() {
                    let Some(value) = component.value.get(prop) else {
                        continue;
                    };
                    if value.get("@path").is_none() && value.get("@call").is_none() {
                        add(
                            Severity::Warning,
                            "literal-value",
                            &format!("{}/{}", component.path, pointer_token(prop)),
                            who,
                            format!(
                                "`{prop}` is what a person changes, and a literal cannot be \
                                 written: bind it to the data model with `{{\"@path\": \
                                 \"/…\"}}`, or the component stays as it was sent."
                            ),
                        );
                    }
                }
            }

            // An action has no value of its own. Without a path for what the person did, the agent
            // is told that something was chosen or moved, and not what.
            for (action, prop) in self
                .rules
                .carried
                .get(&component.name)
                .into_iter()
                .flatten()
            {
                let bound = component
                    .value
                    .get(prop)
                    .is_some_and(|value| value.get("@path").is_some());
                if component.value.get(action).is_some() && !bound {
                    add(
                        Severity::Warning,
                        "unread-value",
                        &format!("{}/{}", component.path, pointer_token(action)),
                        who,
                        format!(
                            "`{action}` says that the person did something, and not what: bind \
                             `{prop}` to the data model with `{{\"@path\": \"/…\"}}`, where it is \
                             written first, and read that path in the event's `context`."
                        ),
                    );
                }
            }

            for rule in self
                .rules
                .by_component
                .get(&component.name)
                .into_iter()
                .flatten()
            {
                let message = rule["message"].as_str().unwrap_or_default();
                if let Some(prop) = rule["count"].as_str() {
                    // A list bound to a path is as long as the data model makes it.
                    let Some(length) = component
                        .value
                        .get(prop)
                        .and_then(Value::as_array)
                        .map(Vec::len)
                    else {
                        continue;
                    };
                    let below = rule["min"]
                        .as_u64()
                        .is_some_and(|min| (length as u64) < min);
                    let above = rule["max"]
                        .as_u64()
                        .is_some_and(|max| (length as u64) > max);
                    if below || above {
                        add(
                            Severity::Warning,
                            "rule",
                            &format!("{}/{}", component.path, pointer_token(prop)),
                            who,
                            format!(
                                "`{prop}` has {length} {}. {message}",
                                if length == 1 { "item" } else { "items" }
                            ),
                        );
                    }
                } else if let (Some(slot), Some(without)) =
                    (rule["slot"].as_str(), rule["without"].as_str())
                {
                    for child in children.get(component_id.as_str()).into_iter().flatten() {
                        let Some(target) = surface.components.get(&child.id) else {
                            continue;
                        };
                        if child.slot == slot && target.value.get(without).is_some() {
                            add(
                                Severity::Warning,
                                "rule",
                                &format!("{}/{}", target.path, pointer_token(without)),
                                Some((&child.id, &target.name)),
                                message.to_owned(),
                            );
                        }
                    }
                }
            }
        }

        // What a view may have once: the components that match, by the view they are in.
        for (name, rules) in &self.rules.by_component {
            for rule in rules {
                let Some(once) = rule["once"].as_object() else {
                    continue;
                };
                let mut by_view: BTreeMap<&str, Vec<&str>> = BTreeMap::new();
                for (component_id, component) in &surface.components {
                    let matches = component.name == *name
                        && once
                            .iter()
                            .all(|(option, value)| component.value.get(option) == Some(value));
                    if matches && let Some(view) = view_of.get(component_id.as_str()) {
                        by_view.entry(view).or_default().push(component_id);
                    }
                }
                for ids in by_view.values().filter(|ids| ids.len() > 1) {
                    let Some(last) = ids.last() else {
                        continue;
                    };
                    let component = &surface.components[*last];
                    let what = once
                        .iter()
                        .map(|(option, value)| format!("`{option}` {value}"))
                        .collect::<Vec<_>>()
                        .join(" and ");
                    add(
                        Severity::Warning,
                        "rule",
                        &component.path,
                        Some((last, &component.name)),
                        format!(
                            "{} components of one view have {what}: {}. {}",
                            ids.len(),
                            ids.iter()
                                .map(|id| format!("\"{id}\""))
                                .collect::<Vec<_>>()
                                .join(", "),
                            rule["message"].as_str().unwrap_or_default()
                        ),
                    );
                }
            }
        }
        self.report.findings.extend(findings);
    }
}

/// Every prop some part of a component's definition describes, with those every component may
/// have (`common_types.json`, `ComponentCommon` and `Checkable`).
fn known_props(schema: &Value) -> BTreeSet<&str> {
    let mut known = BTreeSet::from(["id", "@catalogId", "@accessibility", "@metadata", "@checks"]);
    let mut parts = vec![schema];
    parts.extend(schema["allOf"].as_array().into_iter().flatten());
    for part in parts {
        known.extend(
            part["properties"]
                .as_object()
                .into_iter()
                .flat_map(|props| props.keys().map(String::as_str)),
        );
    }
    known
}

/// What a value was to be, in words, where the schema that refused it is one of A2UI's own
/// types: "not valid under any of the schemas" tells an agent nothing it can act on.
fn expected(schema_path: &str) -> Option<&'static str> {
    const TYPES: [(&str, &str); 7] = [
        (
            "DynamicStringList",
            "a list of strings, a path (`{\"@path\": \"/…\"}`) or a function call that gives one",
        ),
        (
            "DynamicString",
            "a string, a path (`{\"@path\": \"/…\"}`) or a function call that gives one",
        ),
        (
            "DynamicNumber",
            "a number, a path (`{\"@path\": \"/…\"}`) or a function call that gives one",
        ),
        (
            "DynamicBoolean",
            "true or false, a path (`{\"@path\": \"/…\"}`) or a function call that gives one",
        ),
        (
            "ChildList",
            "a list of component IDs, or a template (`{\"componentId\": …, \"path\": …}`)",
        ),
        (
            "Action",
            "an action: `{\"event\": {\"name\": …, \"context\": {…}}}` or `{\"functionCall\": {…}}`",
        ),
        (
            "FunctionCall",
            "a call of a function the catalog has, with the arguments it takes",
        ),
    ];
    // The last of A2UI's types on the way to the keyword is the one the value was held to.
    TYPES
        .iter()
        .filter_map(|(name, words)| {
            schema_path
                .rfind(&format!("/$defs/{name}/"))
                .map(|at| (at, *words))
        })
        .max_by_key(|(at, _)| *at)
        .map(|(_, words)| words)
}

/// An ID the renderer takes: a Unicode identifier (UAX #31), as A2UI's own schema writes it
/// (`^[\p{XID_Start}_][\p{XID_Continue}]*$`).
fn is_identifier(id: &str) -> bool {
    let mut chars = id.chars();
    chars
        .next()
        .is_some_and(|first| first == '_' || unicode_ident::is_xid_start(first))
        && chars.all(unicode_ident::is_xid_continue)
}

/// The nearest identifier to an ID that is not one, to say what to write instead.
fn suggested_identifier(id: &str) -> String {
    let mut suggested: String = id
        .chars()
        .map(|c| {
            if unicode_ident::is_xid_continue(c) {
                c
            } else {
                '_'
            }
        })
        .collect();
    if !suggested
        .chars()
        .next()
        .is_some_and(|first| first == '_' || unicode_ident::is_xid_start(first))
    {
        suggested.insert(0, '_');
    }
    suggested
}

/// A name as a token of a JSON pointer.
fn pointer_token(name: &str) -> String {
    name.replace('~', "~0").replace('/', "~1")
}

/// What a `$ref` of a catalog refers to: a child, a list of children, or a definition to follow.
enum Reference<'a> {
    Child,
    ChildList,
    Local(&'a Value),
    Other,
}

fn reference<'a>(reference: &str, document: &'a Value) -> Reference<'a> {
    if let Some(name) = reference
        .strip_prefix(COMMON_ID)
        .and_then(|rest| rest.strip_prefix("#/$defs/"))
    {
        return match name {
            "Child" | "ComponentId" => Reference::Child,
            "ChildList" => Reference::ChildList,
            _ => Reference::Other,
        };
    }
    reference
        .strip_prefix('#')
        .and_then(|pointer| document.pointer(pointer))
        .map_or(Reference::Other, Reference::Local)
}

/// The component IDs in `value`, which is at `path` under a schema node: the places the schema
/// says hold a child. A schema that refers to itself (a tree's nodes) is followed only as deep as
/// the value goes, and never more than `depth` allows.
fn child_ids(
    schema: &Value,
    path: &[&str],
    value: &Value,
    document: &Value,
    depth: usize,
    found: &mut Vec<String>,
) {
    if depth > 64 {
        return;
    }
    let Some(node) = schema.as_object() else {
        return;
    };
    if let Some(target) = node.get("$ref").and_then(Value::as_str) {
        match reference(target, document) {
            Reference::Child if path.is_empty() => {
                found.extend(value.as_str().map(str::to_owned));
            }
            Reference::ChildList if path.is_empty() => match value {
                Value::Array(ids) => {
                    found.extend(ids.iter().filter_map(Value::as_str).map(str::to_owned));
                }
                // A template: one component drawn for each item of a list in the data model.
                Value::Object(template) => {
                    found.extend(
                        template
                            .get("componentId")
                            .and_then(Value::as_str)
                            .map(str::to_owned),
                    );
                }
                _ => {}
            },
            Reference::Local(target) => child_ids(target, path, value, document, depth + 1, found),
            _ => {}
        }
    }
    for keyword in ["allOf", "oneOf", "anyOf"] {
        for branch in node
            .get(keyword)
            .and_then(Value::as_array)
            .into_iter()
            .flatten()
        {
            child_ids(branch, path, value, document, depth + 1, found);
        }
    }
    for keyword in ["then", "else"] {
        if let Some(branch) = node.get(keyword) {
            child_ids(branch, path, value, document, depth + 1, found);
        }
    }
    match path.split_first() {
        // Down to the prop the value is in.
        Some((prop, rest)) => {
            if let Some(inner) = node.get("properties").and_then(|props| props.get(*prop)) {
                child_ids(inner, rest, value, document, depth + 1, found);
            }
        }
        // Then through the value, as far as the schema describes it.
        None => match value {
            Value::Object(map) => {
                if let Some(props) = node.get("properties").and_then(Value::as_object) {
                    for (prop, inner) in map {
                        if let Some(schema) = props.get(prop) {
                            child_ids(schema, &[], inner, document, depth + 1, found);
                        }
                    }
                }
            }
            Value::Array(items) => {
                if let Some(schema) = node.get("items") {
                    for item in items {
                        child_ids(schema, &[], item, document, depth + 1, found);
                    }
                }
            }
            _ => {}
        },
    }
}

/// The props of a component that are actions: what it sends an agent when a person acts.
fn action_props(schema: &Value) -> Vec<String> {
    let mut found = Vec::new();
    let mut parts = vec![schema];
    parts.extend(schema["allOf"].as_array().into_iter().flatten());
    for part in parts {
        for (prop, definition) in part["properties"].as_object().into_iter().flatten() {
            let is_action = definition["$ref"]
                .as_str()
                .is_some_and(|target| target == format!("{COMMON_ID}#/$defs/Action"));
            // An action inside an object or a list of items (a Banner's, a Menu's) counts too.
            if is_action || holds_action(definition, 0) {
                found.push(prop.clone());
            }
        }
    }
    found
}

fn holds_action(schema: &Value, depth: usize) -> bool {
    if depth > 8 {
        return false;
    }
    match schema {
        Value::Object(map) => map.iter().any(|(key, inner)| {
            if key == "$ref" {
                inner
                    .as_str()
                    .is_some_and(|target| target == format!("{COMMON_ID}#/$defs/Action"))
            } else {
                holds_action(inner, depth + 1)
            }
        }),
        Value::Array(items) => items.iter().any(|item| holds_action(item, depth + 1)),
        _ => false,
    }
}

/// The function calls in a component: where each is, its name and the catalog it names.
fn function_calls(value: &Value, path: &str, found: &mut Vec<(String, String, Option<String>)>) {
    match value {
        Value::Object(map) => {
            if let Some(name) = map.get("@call").and_then(Value::as_str) {
                found.push((
                    path.to_owned(),
                    name.to_owned(),
                    map.get("catalogId")
                        .and_then(Value::as_str)
                        .map(str::to_owned),
                ));
            }
            for (key, inner) in map {
                function_calls(inner, &format!("{path}/{}", pointer_token(key)), found);
            }
        }
        Value::Array(items) => {
            for (index, item) in items.iter().enumerate() {
                function_calls(item, &format!("{path}/{index}"), found);
            }
        }
        _ => {}
    }
}

// ------------------------------------------------------------------------------ the command

/// Holds a stream of messages to the catalogs and the design system's rules.
pub fn check(messages: &[Value], extra_catalogs: &[Value]) -> Result<Report> {
    let given;
    let rulebook = if extra_catalogs.is_empty() {
        Rulebook::built_in()
    } else {
        given = Rulebook::load(extra_catalogs)?;
        &given
    };
    let mut checker = Checker {
        rulebook,
        catalogs: &rulebook.catalogs,
        rules: &rulebook.rules,
        surfaces: BTreeMap::new(),
        report: Report {
            messages: messages.len(),
            ..Report::default()
        },
    };
    for (index, message) in messages.iter().enumerate() {
        checker.message(index, message);
    }
    let left: Vec<String> = checker.surfaces.keys().cloned().collect();
    for id in left {
        checker.surface(&id);
    }
    Ok(checker.report)
}

/// The messages of a stream as an agent writes it: a JSON list, an object that holds one in
/// `messages`, one message, or a message a line.
pub fn parse_messages(text: &str) -> Result<Vec<Value>> {
    match serde_json::from_str::<Value>(text) {
        Ok(Value::Array(messages)) => Ok(messages),
        Ok(Value::Object(mut object)) => match object.remove("messages") {
            Some(Value::Array(messages)) => Ok(messages),
            Some(other) => {
                object.insert("messages".to_owned(), other);
                Ok(vec![Value::Object(object)])
            }
            None => Ok(vec![Value::Object(object)]),
        },
        Ok(_) => Err(Error::Message(
            "The messages are a JSON list, or one message a line.".to_owned(),
        )),
        // Not one document: a message a line.
        Err(whole) => {
            let lines: Vec<&str> = text
                .lines()
                .filter(|line| !line.trim().is_empty())
                .collect();
            if lines.len() < 2 {
                return Err(Error::Message(format!(
                    "The messages are not JSON: {whole}"
                )));
            }
            lines
                .iter()
                .enumerate()
                .map(|(index, line)| {
                    serde_json::from_str(line)
                        .map_err(|error| Error::Message(format!("Line {}: {error}", index + 1)))
                })
                .collect()
        }
    }
}

/// `xds a2ui validate`: reports what it found, and fails on an error, or with `--strict` on a
/// warning.
pub fn validate(args: &ValidateArgs, out: Out) -> Result<Value> {
    let text = match args.file.as_deref() {
        Some(path) if path.as_os_str() != "-" => {
            fs::read_to_string(path).context(path.display())?
        }
        _ => {
            let mut text = String::new();
            std::io::stdin()
                .read_to_string(&mut text)
                .context("standard input")?;
            text
        }
    };
    let mut catalogs = Vec::new();
    for path in &args.catalog {
        let document = fs::read_to_string(path).context(path.display())?;
        catalogs.push(serde_json::from_str(&document).context(path.display())?);
    }
    let report = check(&parse_messages(&text)?, &catalogs)?;
    print_report(&report, out);
    let result = report.to_json();
    let errors = report.count(Severity::Error);
    if errors > 0 || (args.strict && report.count(Severity::Warning) > 0) {
        return Err(Error::Failed(result));
    }
    Ok(result)
}

/// The same check for a program that has the messages already, as `xds mcp` does: a list of
/// them, or the text an agent wrote. A stream that does not pass is still an answer.
pub fn validate_value(messages: &Value, catalogs: &[Value], strict: bool) -> Result<Value> {
    let messages = match messages {
        Value::String(text) => parse_messages(text)?,
        Value::Array(messages) => messages.clone(),
        other => parse_messages(&other.to_string())?,
    };
    let report = check(&messages, catalogs)?;
    let result = report.to_json();
    if report.count(Severity::Error) > 0 || (strict && report.count(Severity::Warning) > 0) {
        return Err(Error::Failed(result));
    }
    Ok(result)
}

fn print_report(report: &Report, out: Out) {
    let style = out.style;
    for finding in &report.findings {
        let label = match finding.severity {
            Severity::Error => style.red("error"),
            Severity::Warning => style.yellow("warning"),
        };
        let mut place = String::new();
        if let Some(surface) = &finding.surface {
            let _ = write!(place, "surface \"{surface}\"");
        }
        if let Some((id, name)) = &finding.component {
            let _ = write!(place, " › {id} ({name})");
        }
        if place.is_empty() {
            say!(out, "{label} {}", style.cyan(finding.code));
        } else {
            say!(
                out,
                "{label} {}  {}",
                style.cyan(finding.code),
                style.bold(place.trim())
            );
        }
        say!(out, "  {}", finding.message);
        if !finding.path.is_empty() {
            say!(out, "  {}", style.dim(&finding.path));
        }
        say!(out);
    }
    let errors = report.count(Severity::Error);
    let warnings = report.count(Severity::Warning);
    let plural = |count: usize, one: &str| {
        if count == 1 {
            format!("1 {one}")
        } else {
            format!("{count} {one}s")
        }
    };
    let held = format!(
        "{}, {}, {}",
        plural(report.messages, "message"),
        plural(report.surfaces, "surface"),
        plural(report.components, "component"),
    );
    if errors == 0 && warnings == 0 {
        say!(out, "{} {held}.", style.green("Valid:"));
    } else {
        say!(
            out,
            "{}, {} in {held}.",
            plural(errors, "error"),
            plural(warnings, "warning"),
        );
    }
}

#[cfg(test)]
mod tests {
    use std::path::Path;

    use serde_json::json;

    use super::*;

    const XDS: &str = "https://xds.studiocyf.app/a2ui/v1/catalog.json";
    const BASIC: &str = "https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json";

    /// A surface of the xds catalog with these components.
    fn stream(components: &Value) -> Vec<Value> {
        vec![
            json!({ "version": "1.0", "createSurface": { "surfaceId": "s", "catalogId": XDS } }),
            json!({
                "version": "1.0",
                "updateComponents": { "surfaceId": "s", "components": components },
            }),
        ]
    }

    fn found(messages: &[Value]) -> Vec<(Severity, &'static str, String)> {
        check(messages, &[])
            .expect("a report")
            .findings
            .into_iter()
            .map(|finding| (finding.severity, finding.code, finding.path))
            .collect()
    }

    fn codes(components: &Value) -> Vec<&'static str> {
        found(&stream(components))
            .into_iter()
            .map(|(_, code, _)| code)
            .collect()
    }

    #[test]
    fn every_recorded_case_is_valid_and_breaks_no_rule() {
        // The renderer takes each of these (packages/a2ui-react/test/cases.test.tsx replays
        // them), so a finding here is this checker disagreeing with it. They are also the
        // examples an agent is given, which should not teach it what a rule warns of.
        let cases = Path::new(env!("CARGO_MANIFEST_DIR")).join("../a2ui/cases");
        let mut checked = 0;
        for entry in fs::read_dir(&cases).expect("a2ui/cases") {
            let path = entry.expect("a file").path();
            if path.extension().is_none_or(|extension| extension != "json") {
                continue;
            }
            let text = fs::read_to_string(&path).expect("a case");
            let report = check(&parse_messages(&text).expect("messages"), &[]).expect("a report");
            assert!(
                report.findings.is_empty(),
                "{}: {:#?}",
                path.display(),
                report.findings
            );
            assert!(
                report.surfaces > 0 && report.components > 0,
                "{}",
                path.display()
            );
            checked += 1;
        }
        assert!(checked > 20, "{checked} cases");
    }

    #[test]
    fn a_component_is_held_to_its_catalog() {
        let report = check(
            &stream(&json!([
                { "id": "root", "component": "Column", "@catalogId": BASIC, "children": ["title", "go"] },
                { "id": "title", "component": "Text", "text": "Hello", "variant": "huge" },
                { "id": "go", "component": "Button", "label": 5, "colour": "red" },
            ])),
            &[],
        )
        .expect("a report");
        let messages: Vec<(&str, &str)> = report
            .findings
            .iter()
            .map(|finding| (finding.path.as_str(), finding.message.as_str()))
            .collect();
        assert_eq!(
            messages,
            [
                (
                    "/1/updateComponents/components/1/variant",
                    "\"huge\" is not one of \"display\", \"title\", \"heading\", \"body\", \
                     \"body-strong\", \"label\", \"detail\", \"footnote\"."
                ),
                (
                    "/1/updateComponents/components/2/label",
                    "5 is not a string, a path (`{\"@path\": \"/…\"}`) or a function call that \
                     gives one."
                ),
                (
                    "/1/updateComponents/components/2",
                    "`Button` has no prop `colour`."
                ),
            ]
        );
        assert!(
            report
                .findings
                .iter()
                .all(|finding| finding.code == "schema")
        );
        assert_eq!(report.to_json()["valid"], json!(false));
        assert_eq!(report.to_json()["findings"][1]["componentId"], json!("go"));
        assert_eq!(
            report.to_json()["findings"][1]["component"],
            json!("Button")
        );
    }

    #[test]
    fn a_component_of_another_catalog_is_told_which_and_the_surface_is_still_checked() {
        // The commonest mistake: a layout of the basic catalog with no `@catalogId`.
        let report = check(
            &stream(&json!([
                { "id": "root", "component": "Column", "children": ["missing"] },
                { "id": "odd", "component": "Hologram" },
            ])),
            &[],
        )
        .expect("a report");
        let found: Vec<(&str, bool)> = report
            .findings
            .iter()
            .map(|finding| (finding.code, finding.message.contains(BASIC)))
            .collect();
        assert_eq!(
            found,
            [
                ("unknown-component", true),
                ("unknown-component", false),
                // The root was kept under the catalog that has it, so its children are read.
                ("missing-child", false),
            ]
        );
    }

    #[test]
    fn a_surface_has_a_root_its_children_and_no_cycle() {
        assert_eq!(
            codes(&json!([{ "id": "title", "component": "Text", "text": "Hello" }])),
            ["missing-root"]
        );
        assert_eq!(
            codes(&json!([
                { "id": "root", "component": "Card", "children": ["a"] },
                { "id": "a", "component": "Card", "children": ["b"], "actions": ["gone"] },
                { "id": "b", "component": "Card", "children": ["a"] },
                { "id": "loose", "component": "Divider" },
            ])),
            ["missing-child", "cycle", "unreachable"]
        );
        // A child in a list's item, and one drawn for each item of a list in the data model.
        assert_eq!(
            codes(&json!([
                { "id": "root", "component": "Column", "@catalogId": BASIC,
                  "children": { "componentId": "row", "path": "/rows" } },
                { "id": "row", "component": "Accordion",
                  "items": [{ "value": "a", "title": "A", "content": "nowhere" }],
                  "expanded": { "@path": "/open" } },
            ])),
            ["missing-child"]
        );
    }

    #[test]
    fn an_id_is_an_identifier() {
        assert!(is_identifier("name_field") && is_identifier("_1") && is_identifier("이름"));
        assert!(!is_identifier("name-field") && !is_identifier("1st") && !is_identifier(""));
        assert_eq!(suggested_identifier("name-field"), "name_field");
        assert_eq!(suggested_identifier("1st"), "_1st");
        assert_eq!(
            codes(
                &json!([{ "id": "root", "component": "Divider" }, { "id": "a-b", "component": "Divider" }])
            ),
            ["component-id", "unreachable"]
        );
    }

    #[test]
    fn a_function_is_one_its_catalog_has() {
        let field = |call: Value| {
            json!([{
                "id": "root", "component": "TextField", "label": "Name",
                "value": { "@path": "/name" },
                "@checks": [{ "condition": call, "message": "Required" }],
            }])
        };
        let args = json!({ "value": { "@path": "/name" } });
        assert_eq!(
            codes(&field(
                json!({ "@call": "required", "catalogId": BASIC, "args": args })
            )),
            [] as [&str; 0]
        );
        // Without its catalog, a call is looked for in the surface's, which has no functions.
        assert_eq!(
            codes(&field(json!({ "@call": "required", "args": args }))),
            ["unknown-function"]
        );
        assert!(
            codes(&field(
                json!({ "@call": "mandatory", "catalogId": BASIC, "args": args })
            ))
            .contains(&"unknown-function")
        );
    }

    #[test]
    fn the_design_systems_rules_are_warnings() {
        let primary = |id: &str| {
            json!({ "id": id, "component": "Button", "label": "Go", "variant": "primary",
                    "onPress": { "event": { "name": id } } })
        };
        let report = check(
            &stream(&json!([
                { "id": "root", "component": "Column", "@catalogId": BASIC,
                  "children": ["one", "two", "dialog", "menu", "modes", "name"] },
                primary("one"),
                primary("two"),
                // A dialog is a view of its own, and may have its own primary action.
                { "id": "dialog", "component": "Dialog", "title": "Sure?",
                  "open": { "@path": "/open" }, "children": ["confirm"] },
                primary("confirm"),
                { "id": "menu", "component": "Menu", "label": "More", "trigger": "two",
                  "items": [{ "label": "Copy", "onSelect": { "event": { "name": "copy" } } }] },
                { "id": "modes", "component": "SegmentedControl", "label": "Mode",
                  "options": [{ "value": "a", "label": "A" }], "value": { "@path": "/mode" } },
                { "id": "name", "component": "TextField", "label": "Name", "value": "Ada" },
            ])),
            &[],
        )
        .expect("a report");
        assert_eq!(report.count(Severity::Error), 0, "{:#?}", report.findings);
        let found: Vec<(&str, &str)> = report
            .findings
            .iter()
            .map(|finding| {
                (
                    finding.code,
                    finding.component.as_ref().map_or("", |(id, _)| id.as_str()),
                )
            })
            .collect();
        assert_eq!(
            found,
            [
                ("rule", "two"),           // a Menu's trigger with an action of its own
                ("rule", "modes"),         // one choice
                ("literal-value", "name"), // a field nobody can type in
                ("rule", "two"),           // two primary actions in the page's view
            ]
        );
        assert_eq!(report.to_json()["valid"], json!(true));
    }

    #[test]
    fn a_value_given_to_show_a_state_or_with_an_action_is_not_a_literal_nobody_can_change() {
        assert_eq!(
            codes(&json!([
                { "id": "root", "component": "Column", "@catalogId": BASIC,
                  "children": ["table", "toggle", "locked"] },
                // The agent sorted the rows, and the table shows it.
                { "id": "table", "component": "Table", "label": "T",
                  "columns": [{ "key": "a", "label": "A" }], "rows": [],
                  "sort": { "column": "a", "direction": "ascending" } },
                // The press reaches the agent, which sends the button again.
                { "id": "toggle", "component": "Button", "label": "Bold", "selected": true,
                  "onPress": { "event": { "name": "bold" } } },
                { "id": "locked", "component": "TextField", "label": "Code", "value": "A1",
                  "readOnly": true },
            ])),
            [] as [&str; 0]
        );
    }

    #[test]
    fn an_action_whose_event_has_a_value_has_a_path_for_it() {
        let split = |id: &str, chosen: Value| {
            let mut component = json!({
                "id": id, "component": "SplitButton", "label": "Publish",
                "items": [{ "id": "draft", "label": "Save as draft" }],
                "onSelect": { "event": { "name": "publish",
                                         "context": { "as": { "@path": "/as" } } } },
            });
            if !chosen.is_null() {
                component["chosenId"] = chosen;
            }
            component
        };
        let found = found(&stream(&json!([
            { "id": "root", "component": "Column", "@catalogId": BASIC,
              "children": ["none", "literal", "bound", "press", "copy"] },
            split("none", Value::Null),
            split("literal", json!("draft")),
            split("bound", json!({ "@path": "/as" })),
            // The press of the button itself has no value.
            { "id": "press", "component": "SplitButton", "label": "Publish", "items": [],
              "onPress": { "event": { "name": "publish" } } },
            // What is copied is the agent's own.
            { "id": "copy", "component": "CopyButton", "value": "xds doctor",
              "onCopy": { "event": { "name": "copied" } } },
        ])));
        let codes: Vec<(&str, &str)> = found
            .iter()
            .map(|(_, code, path)| (*code, path.as_str()))
            .collect();
        assert_eq!(
            codes,
            [
                // By the components' IDs: the literal one, then the one with none.
                ("unread-value", "/1/updateComponents/components/2/onSelect"),
                ("unread-value", "/1/updateComponents/components/1/onSelect"),
            ]
        );
    }

    #[test]
    fn messages_are_for_a_surface_that_exists() {
        let found = found(&[
            json!({ "version": "1.0", "updateDataModel": { "surfaceId": "s", "value": {} } }),
            json!({ "version": "1.0", "createSurface": { "surfaceId": "s", "catalogId": "nowhere" } }),
            json!({ "version": "1.0", "createSurface": { "surfaceId": "s", "catalogId": XDS } }),
            json!({ "version": "0.9", "deleteSurface": { "surfaceId": "s" }, "also": true }),
            json!({ "version": "1.0", "updateDataModel": { "surfaceId": "s", "path": "name", "value": 1 } }),
            json!({ "version": "1.0" }),
            json!("createSurface"),
        ]);
        let codes: Vec<(&str, &str)> = found
            .iter()
            .map(|(_, code, path)| (*code, path.as_str()))
            .collect();
        assert_eq!(
            codes,
            [
                ("unknown-surface", "/0/updateDataModel/surfaceId"),
                ("unknown-catalog", "/1/createSurface/catalogId"),
                ("duplicate-surface", "/2/createSurface/surfaceId"),
                ("envelope", "/3/version"),
                ("envelope", "/3/also"),
                // Deleted with nothing drawn.
                ("missing-root", ""),
                ("unknown-surface", "/4/updateDataModel/surfaceId"),
                ("envelope", "/5"),
                ("envelope", "/6"),
            ]
        );
    }

    #[test]
    fn a_catalog_given_beside_the_built_in_ones_is_one_a_surface_may_name() {
        // An app's own narrowed catalog, as `xds a2ui catalog --only … --json` prints it.
        let narrowed = crate::a2ui::catalog(
            &crate::a2ui::CatalogArgs {
                only: vec!["Text".to_owned(), "Button".to_owned()],
                catalog_id: Some("https://app.example.com/a2ui/v1/approval.json".to_owned()),
                ..crate::a2ui::CatalogArgs::default()
            },
            Out::new(crate::style::Style::plain(), true),
        )
        .expect("a narrowed catalog");
        let messages = [
            json!({ "version": "1.0", "createSurface": {
                "surfaceId": "s", "catalogId": "https://app.example.com/a2ui/v1/approval.json" } }),
            json!({ "version": "1.0", "updateComponents": { "surfaceId": "s", "components": [
                { "id": "root", "component": "Button", "label": "Approve", "iconStart": "check",
                  "onPress": { "event": { "name": "approve" } } },
                { "id": "card", "component": "Card", "title": "Left out" },
            ] } }),
        ];
        let without: Vec<&str> = check(&messages, &[])
            .expect("a report")
            .findings
            .iter()
            .map(|finding| finding.code)
            .collect();
        assert_eq!(without, ["unknown-catalog"]);
        let report = check(&messages, &[narrowed]).expect("a report");
        let with: Vec<&str> = report.findings.iter().map(|finding| finding.code).collect();
        // The Card is the xds catalog's, and not one of the catalog the app narrowed.
        assert_eq!(with, ["unknown-component", "unreachable"]);
        check(&[], &[json!({ "components": {} })]).unwrap_err();
    }

    #[test]
    fn reads_messages_as_a_list_an_object_or_a_line_each() {
        let message = json!({ "version": "1.0", "deleteSurface": { "surfaceId": "s" } });
        let text = message.to_string();
        assert_eq!(
            parse_messages(&format!("[{text}, {text}]"))
                .expect("a list")
                .len(),
            2
        );
        assert_eq!(
            parse_messages(&format!("{{\"messages\": [{text}]}}"))
                .expect("an object")
                .len(),
            1
        );
        assert_eq!(parse_messages(&text).expect("one message"), [message]);
        assert_eq!(
            parse_messages(&format!("{text}\n\n{text}\n"))
                .expect("lines")
                .len(),
            2
        );
        parse_messages("not JSON").unwrap_err();
        parse_messages(&format!("{text}\n{{")).unwrap_err();
        parse_messages("3").unwrap_err();
    }

    #[test]
    fn the_command_fails_on_an_error_and_with_strict_on_a_warning() {
        let directory = tempfile::tempdir().expect("a directory");
        let write = |name: &str, components: Value| {
            let path = directory.path().join(name);
            fs::write(&path, Value::Array(stream(&components)).to_string()).expect("a file");
            path
        };
        let run = |file: PathBuf, strict: bool| {
            validate(
                &ValidateArgs {
                    file: Some(file),
                    catalog: Vec::new(),
                    strict,
                },
                Out::new(crate::style::Style::plain(), true),
            )
        };
        let valid = write(
            "valid.json",
            json!([{ "id": "root", "component": "Divider" }]),
        );
        assert_eq!(run(valid, true).expect("valid")["valid"], json!(true));
        let warned = write(
            "warned.json",
            json!([{ "id": "root", "component": "TextField", "label": "Name", "value": "Ada" }]),
        );
        assert_eq!(
            run(warned.clone(), false).expect("a warning")["warnings"],
            json!(1)
        );
        assert!(matches!(run(warned, true), Err(Error::Failed(_))));
        let wrong = write(
            "wrong.json",
            json!([{ "id": "root", "component": "Nothing" }]),
        );
        match run(wrong, false) {
            Err(Error::Failed(result)) => assert_eq!(result["errors"], json!(1)),
            other => panic!("{other:?}"),
        }
        run(directory.path().join("absent.json"), false).unwrap_err();
    }
}
