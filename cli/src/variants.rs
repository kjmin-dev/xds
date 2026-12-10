//! Validate and export project-defined visual variants (`design/variants.json` or
//! `xds.variants.json`) across all nine clients and opt-in extended A2UI catalogs.

use std::ffi::OsStr;
use std::fs;
use std::path::{Path, PathBuf};

use serde::Deserialize;
use serde_json::{Value, json};

use crate::check_theme::{Checker, default_name, report, theme_identifier};
use crate::error::{Context as _, Error, Result};
use crate::inspect::Location;
use crate::output::Out;
use crate::{a2ui, json, prompt, render, say};

/// The project-local variant manifest path inside a scaffolded repository.
pub const VARIANTS_PATH: &str = "design/variants.json";

#[derive(Debug, Default, clap::Args)]
pub struct CheckArgs {
    /// A visual variant manifest file (`design/variants.json` or `xds.variants.json`)
    pub(crate) file: PathBuf,
    /// Check against a custom theme file instead of the project or default theme
    #[arg(long, value_name = "FILE", conflicts_with_all = ["preset", "all_presets"])]
    pub(crate) theme: Option<PathBuf>,
    /// Check against a named built-in theme preset (see `xds themes`)
    #[arg(long, value_name = "NAME", conflicts_with_all = ["theme", "all_presets"])]
    pub(crate) preset: Option<String>,
    /// Check against every built-in theme preset
    #[arg(long, conflicts_with_all = ["theme", "preset"])]
    pub(crate) all_presets: bool,
    /// Treat warnings (such as inherited state fallbacks) as failures
    #[arg(long)]
    pub(crate) strict: bool,
    /// The project to read tokens from [default: the current directory, or the embedded template]
    #[arg(long, value_name = "DIR")]
    pub(crate) project: Option<PathBuf>,
}

#[derive(Debug, clap::Args)]
pub struct ExportArgs {
    /// A visual variant manifest file (`design/variants.json` or `xds.variants.json`)
    pub(crate) file: PathBuf,
    /// Name for generated wrapper types (`<Name>Variants` in Kotlin, Dart, and Swift)
    /// [default: derived from the file name]
    #[arg(long)]
    pub(crate) name: Option<String>,
    /// What to write: TypeScript for the web or React Native, CSS for custom color tokens,
    /// Kotlin for Compose, Dart for Flutter, Rust for GPUI, Swift for `SwiftUI`, or an extended
    /// A2UI catalog
    #[arg(long, value_enum, default_value_t = Format::Web)]
    pub(crate) format: Format,
    /// Web package to import `CustomButtonVariant` from with `--format web`: react, solid, vue,
    /// svelte, or core [default: react outside a project, or the project's ui-core inside one]
    #[arg(long, value_name = "LIBRARY")]
    pub(crate) library: Option<String>,
    /// The Kotlin file's package, with `--format compose` [default: `<prefix>.variants`]
    #[arg(long)]
    pub(crate) package: Option<String>,
    /// Application-owned A2UI catalog URI, required with `--format a2ui` (must not use
    /// `https://xds.studiocyf.app/a2ui/`)
    #[arg(long, value_name = "URI")]
    pub(crate) catalog_id: Option<String>,
    /// Check against a custom theme file before writing
    #[arg(long, value_name = "FILE", conflicts_with = "preset")]
    pub(crate) theme: Option<PathBuf>,
    /// Check against a named built-in theme preset before writing
    #[arg(long, value_name = "NAME", conflicts_with = "theme")]
    pub(crate) preset: Option<String>,
    /// Treat warnings as failures
    #[arg(long)]
    pub(crate) strict: bool,
    /// Where to write it [default: standard output]
    #[arg(long, short)]
    pub(crate) out: Option<PathBuf>,
    /// The project to read tokens from [default: the current directory, or the embedded template]
    #[arg(long, value_name = "DIR")]
    pub(crate) project: Option<PathBuf>,
}

/// The kinds of file `export-variants` writes.
#[derive(Debug, Clone, Copy, PartialEq, Eq, clap::ValueEnum)]
pub enum Format {
    /// A TypeScript module exporting typed `CustomButtonVariant` definitions for web frameworks
    Web,
    /// A stylesheet defining custom color tokens (`--<prefix>-ext-color-*`) for web apps
    Css,
    /// A TypeScript module exporting typed `CustomButtonVariant` definitions for React Native
    ReactNative,
    /// A Kotlin file with `CustomButtonVariant` values for Compose
    Compose,
    /// A Dart file with `const CustomButtonVariant` definitions for Flutter
    Flutter,
    /// A Rust file with `pub const CustomButtonVariant` definitions for GPUI
    Gpui,
    /// A Swift file with `CustomButtonVariant` static properties for `SwiftUI`
    Swift,
    /// An opt-in extended A2UI catalog JSON document under an application-owned catalog ID
    A2ui,
}

impl Format {
    /// The format's name, as the token tool takes it.
    pub(crate) const fn field_format(self) -> &'static str {
        match self {
            Self::Web => "web",
            Self::Css => "css",
            Self::ReactNative => "react-native",
            Self::Compose => "compose",
            Self::Flutter => "flutter",
            Self::Gpui => "gpui",
            Self::Swift => "swift",
            Self::A2ui => "a2ui",
        }
    }

    /// The field of the JSON result that holds what was written when `--out` is omitted.
    const fn field(self) -> &'static str {
        match self {
            Self::Web | Self::ReactNative => "typescript",
            Self::Css => "css",
            Self::Compose => "kotlin",
            Self::Flutter => "dart",
            Self::Gpui => "rust",
            Self::Swift => "swift",
            Self::A2ui => "catalog",
        }
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct CheckReport {
    version: String,
    schema_version: u64,
    #[serde(default)]
    extension_id: Option<String>,
    ok: bool,
    #[serde(default)]
    variants: Vec<Value>,
    #[serde(default)]
    custom_tokens: Vec<Value>,
    #[serde(default)]
    failures: Vec<String>,
    #[serde(default)]
    warnings: Vec<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ExportReport {
    version: String,
    schema_version: u64,
    #[serde(default)]
    extension_id: Option<String>,
    ok: bool,
    #[serde(default)]
    variants: Vec<Value>,
    #[serde(default)]
    custom_tokens: Vec<Value>,
    #[serde(default)]
    failures: Vec<String>,
    #[serde(default)]
    warnings: Vec<String>,
    #[serde(default)]
    needs_css: bool,
    output: Option<String>,
}

/// Derives a clean wrapper prefix from a variant manifest filename:
/// `design/variants.json` -> `project`, `xds.variants.json` -> `xds`,
/// `brand-variants.json` -> `brand`.
fn default_variant_name(file: &Path) -> String {
    let raw = default_name(file);
    let stripped = raw.strip_suffix("-variants").unwrap_or(&raw);
    if stripped.is_empty() || stripped == "variants" {
        "project".to_owned()
    } else {
        stripped.to_owned()
    }
}

fn validate_name(name: &str) -> Result<()> {
    let valid = name.starts_with(|first: char| first.is_ascii_lowercase())
        && name.chars().all(|character| {
            character.is_ascii_lowercase() || character.is_ascii_digit() || character == '-'
        });
    if !valid {
        return Err(format!(
            "a variant export name is lowercase letters, digits and hyphens, starting with a letter: \"{name}\". Give one with --name."
        )
        .into());
    }
    Ok(())
}

/// Validates a project's visual variant manifest at `location` and returns the checker's JSON
/// report, without exiting on contrast failures.
pub(crate) fn inspect_manifest(location: &Location, file: &Path) -> Result<Value> {
    let checker = Checker::at(location.clone())?;
    let version = env!("CARGO_PKG_VERSION");
    let output = checker.run(
        "check-variants.ts",
        &[file.as_os_str(), OsStr::new(version)],
    )?;
    let value: Value = report(file, &output)?;
    let ok = value["ok"].as_bool().unwrap_or(false);
    if output.status.success() != ok {
        return Err("the variant checker exited with an inconsistent result".into());
    }
    Ok(value)
}

/// Validates `args.file` against the token contract and WCAG contrast rules.
pub fn check(args: &CheckArgs, out: Out) -> Result<Value> {
    // Clap prevents combinations on the CLI; MCP calls this directly.
    let mode_count = usize::from(args.theme.is_some())
        + usize::from(args.preset.is_some())
        + usize::from(args.all_presets);
    if mode_count > 1 {
        return Err(Error::Message(
            "Pass at most one of --theme, --preset, or --all-presets.".to_owned(),
        ));
    }

    let checker = Checker::new(args.project.as_deref())?;
    let version = env!("CARGO_PKG_VERSION");
    let mut arguments: Vec<&OsStr> = vec![args.file.as_os_str(), OsStr::new(version)];
    if let Some(theme) = &args.theme {
        arguments.push(OsStr::new("--theme"));
        arguments.push(theme.as_os_str());
    }
    if let Some(preset) = &args.preset {
        arguments.push(OsStr::new("--preset"));
        arguments.push(OsStr::new(preset));
    }
    if args.all_presets {
        arguments.push(OsStr::new("--all-presets"));
    }
    if args.strict {
        arguments.push(OsStr::new("--strict"));
    }

    let output = checker.run("check-variants.ts", &arguments)?;
    let parsed: CheckReport = report(&args.file, &output)?;
    if output.status.success() != parsed.ok {
        return Err("the variant checker exited with an inconsistent result".into());
    }

    let mut result = json!({
        "source": checker.location.label(),
        "version": parsed.version,
        "schemaVersion": parsed.schema_version,
        "ok": parsed.ok,
        "variants": parsed.variants,
        "customTokens": parsed.custom_tokens,
        "failures": parsed.failures,
        "warnings": parsed.warnings,
    });
    if let Some(extension_id) = &parsed.extension_id {
        result["extensionId"] = json!(extension_id);
    }

    for warning in &parsed.warnings {
        say!(out, "warning: {warning}");
    }
    if parsed.ok {
        say!(
            out,
            "{} passes all variant checks ({} variant{}, {} custom token{}, contract {}).",
            args.file.display(),
            parsed.variants.len(),
            if parsed.variants.len() == 1 { "" } else { "s" },
            parsed.custom_tokens.len(),
            if parsed.custom_tokens.len() == 1 {
                ""
            } else {
                "s"
            },
            parsed.version
        );
        Ok(result)
    } else {
        for failure in &parsed.failures {
            say!(out, "{failure}");
        }
        Err(Error::Failed(result))
    }
}

/// Validates a manifest and emits code or an extended A2UI catalog for the requested format.
pub fn export(args: &ExportArgs, out: Out) -> Result<Value> {
    if args.theme.is_some() && args.preset.is_some() {
        return Err(Error::Message(
            "Pass --theme or --preset, not both.".to_owned(),
        ));
    }
    if args.package.is_some() && args.format != Format::Compose {
        return Err(
            "--package names the Kotlin file's package: use it with --format compose".into(),
        );
    }
    if args.library.is_some() && args.format != Format::Web {
        return Err("--library selects the web package: use it with --format web".into());
    }
    if args.catalog_id.is_some() && args.format != Format::A2ui {
        return Err("--catalog-id names the A2UI catalog: use it with --format a2ui".into());
    }
    if args.format == Format::A2ui && args.catalog_id.is_none() {
        return Err(
            "--catalog-id is required with --format a2ui: pass your application's own catalog URI"
                .into(),
        );
    }

    let name = args
        .name
        .clone()
        .unwrap_or_else(|| default_variant_name(&args.file));
    validate_name(&name)?;

    let checker = Checker::new(args.project.as_deref())?;
    let (prefix, css_layer, title) = match &checker.location {
        Location::Project(root) => match render::Record::read(root) {
            Ok(record) => {
                let title = theme_identifier(&record.name, &record.title);
                (record.name, String::new(), title)
            }
            Err(_) => ("acme".to_owned(), String::new(), "Acme".to_owned()),
        },
        Location::Embedded => (
            "xds".to_owned(),
            "xds.variants".to_owned(),
            "Xds".to_owned(),
        ),
    };

    let web_import = resolve_web_import(&checker.location, &prefix, args.library.as_deref())?;
    let rn_import = match &checker.location {
        Location::Embedded => "@xds/react-native".to_owned(),
        Location::Project(_) => format!("@{prefix}/ui-native"),
    };
    let compose_package = args
        .package
        .clone()
        .unwrap_or_else(|| format!("{prefix}.variants"));
    let compose_tokens = format!("{prefix}.tokens");
    let compose_ui = format!("{prefix}.ui");
    let dart_tokens = format!("package:{prefix}_ui/tokens.dart");
    let dart_ui = format!("package:{prefix}_ui/{prefix}_ui.dart");
    let rust_ui = format!("{prefix}_ui");
    let rust_tokens = format!("{rust_ui}::tokens");
    let swift_module = format!("{title}UI");

    let a2ui_base_path = if args.format == Format::A2ui {
        let path = checker.work_path().join("a2ui-core-catalog.json");
        fs::write(&path, a2ui::CORE_CATALOG).context("writing the embedded A2UI catalog")?;
        Some(path)
    } else {
        None
    };

    let version = env!("CARGO_PKG_VERSION");
    let mut arguments: Vec<&OsStr> = vec![
        args.file.as_os_str(),
        OsStr::new(version),
        OsStr::new(&name),
        OsStr::new(args.format.field_format()),
    ];
    match args.format {
        Format::Web => arguments.push(OsStr::new(&web_import)),
        Format::Css => {
            arguments.push(OsStr::new(&prefix));
            if !css_layer.is_empty() {
                arguments.push(OsStr::new(&css_layer));
            }
        }
        Format::ReactNative => arguments.push(OsStr::new(&rn_import)),
        Format::Compose => {
            arguments.push(OsStr::new(&compose_package));
            arguments.push(OsStr::new(&compose_tokens));
            arguments.push(OsStr::new(&compose_ui));
        }
        Format::Flutter => {
            arguments.push(OsStr::new(&dart_tokens));
            arguments.push(OsStr::new(&dart_ui));
        }
        Format::Gpui => {
            arguments.push(OsStr::new(&rust_tokens));
            arguments.push(OsStr::new(&rust_ui));
        }
        Format::Swift => arguments.push(OsStr::new(&swift_module)),
        Format::A2ui => {
            if let Some(base) = &a2ui_base_path {
                arguments.push(base.as_os_str());
            }
            if let Some(catalog_id) = &args.catalog_id {
                arguments.push(OsStr::new(catalog_id));
            }
        }
    }
    if let Some(theme) = &args.theme {
        arguments.push(OsStr::new("--theme"));
        arguments.push(theme.as_os_str());
    }
    if let Some(preset) = &args.preset {
        arguments.push(OsStr::new("--preset"));
        arguments.push(OsStr::new(preset));
    }
    if args.strict {
        arguments.push(OsStr::new("--strict"));
    }

    let output = checker.run("export-variants.ts", &arguments)?;
    let parsed: ExportReport = report(&args.file, &output)?;
    if output.status.success() != parsed.ok {
        return Err("the variant exporter exited with an inconsistent result".into());
    }

    let mut result = json!({
        "source": checker.location.label(),
        "version": parsed.version,
        "schemaVersion": parsed.schema_version,
        "ok": parsed.ok,
        "name": name,
        "format": args.format.field_format(),
        "needsCss": parsed.needs_css,
        "variants": parsed.variants,
        "customTokens": parsed.custom_tokens,
        "failures": parsed.failures,
        "warnings": parsed.warnings,
    });
    if let Some(extension_id) = &parsed.extension_id {
        result["extensionId"] = json!(extension_id);
    }

    if !parsed.warnings.is_empty() && !out.json {
        // Warnings go to stderr so stdout stays clean when piping generated code without --out.
        for warning in &parsed.warnings {
            eprintln!("warning: {warning}");
        }
    }

    let Some(text) = parsed.output.filter(|_| parsed.ok) else {
        for failure in &parsed.failures {
            say!(out, "{failure}");
        }
        return Err(Error::Failed(result));
    };

    match &args.out {
        Some(path) => {
            if let Some(parent) = path.parent()
                && !parent.as_os_str().is_empty()
            {
                fs::create_dir_all(parent).context(format!("creating {}", parent.display()))?;
            }
            fs::write(path, &text).context(format!("writing {}", path.display()))?;
            result["out"] = json!(path);
            say!(
                out,
                "Wrote {} ({} format, {} variant{}).",
                path.display(),
                args.format.field_format(),
                parsed.variants.len(),
                if parsed.variants.len() == 1 { "" } else { "s" },
            );
            if args.format == Format::Web && parsed.needs_css {
                say!(
                    out,
                    "Note: this manifest declares custom color tokens; also run `xds export-variants {} --format css` and import the generated stylesheet.",
                    args.file.display(),
                );
            }
        }
        None if out.json => {
            if args.format == Format::A2ui {
                let parsed_catalog: Value =
                    serde_json::from_str(&text).context("parsing the extended A2UI catalog")?;
                result[args.format.field()] = parsed_catalog;
            } else {
                result[args.format.field()] = json!(text);
            }
        }
        None => print!("{text}"),
    }
    Ok(result)
}

fn resolve_web_import(location: &Location, prefix: &str, library: Option<&str>) -> Result<String> {
    match (location, library) {
        (Location::Embedded, None | Some("react")) => Ok("@xds/react".to_owned()),
        (Location::Embedded, Some("solid")) => Ok("@xds/solid".to_owned()),
        (Location::Embedded, Some("vue")) => Ok("@xds/vue".to_owned()),
        (Location::Embedded, Some("svelte")) => Ok("@xds/svelte".to_owned()),
        (Location::Embedded, Some("core")) => Ok("@xds/core".to_owned()),
        (Location::Project(_), None | Some("core")) => Ok(format!("@{prefix}/ui-core")),
        (Location::Project(_), Some("react")) => Ok(format!("@{prefix}/ui")),
        (Location::Project(_), Some("solid")) => Ok(format!("@{prefix}/ui-solid")),
        (Location::Project(_), Some("vue")) => Ok(format!("@{prefix}/ui-vue")),
        (Location::Project(_), Some("svelte")) => Ok(format!("@{prefix}/ui-svelte")),
        (_, Some(other)) => Err(Error::Message(format!(
            "unknown web library \"{other}\": choose react, solid, vue, svelte, or core"
        ))),
    }
}

/// Produces an extended A2UI catalog JSON document for `xds a2ui catalog --variants --catalog-id`.
pub(crate) fn export_a2ui_catalog(
    file: &Path,
    catalog_name: &str,
    catalog_id: &str,
    project: Option<&Path>,
) -> Result<Value> {
    let checker = Checker::new(project)?;
    let (file_name, catalog_text) = match catalog_name {
        "pointer" => ("a2ui-pointer-catalog.json", a2ui::POINTER_CATALOG),
        _ => ("a2ui-core-catalog.json", a2ui::CORE_CATALOG),
    };
    let base_path = checker.work_path().join(file_name);
    fs::write(&base_path, catalog_text).context("writing the embedded A2UI catalog")?;
    let version = env!("CARGO_PKG_VERSION");
    let name = default_variant_name(file);
    let output = checker.run(
        "export-variants.ts",
        &[
            file.as_os_str(),
            OsStr::new(version),
            OsStr::new(&name),
            OsStr::new("a2ui"),
            base_path.as_os_str(),
            OsStr::new(catalog_id),
        ],
    )?;
    let parsed: ExportReport = report(file, &output)?;
    if !parsed.ok {
        return Err(Error::Failed(json!({
            "version": parsed.version,
            "ok": false,
            "failures": parsed.failures,
            "warnings": parsed.warnings,
        })));
    }
    let text = parsed.output.ok_or_else(|| {
        Error::Message("the variant exporter returned no A2UI catalog".to_owned())
    })?;
    serde_json::from_str(&text).context("parsing the extended A2UI catalog")
}

/// Validates a variants file during `xds create --variants-file` against the chosen theme,
/// returning the pretty-printed JSON contents for `design/variants.json`.
pub(crate) fn validate_for_create(
    file: &Path,
    theme_file: Option<&Path>,
    preset: Option<&str>,
    out: Out,
) -> Result<String> {
    let text = fs::read_to_string(file).context(file.display())?;
    let content: Value = serde_json::from_str(&text).context(file.display())?;

    let checker = Checker::at(Location::Embedded)?;
    let version = env!("CARGO_PKG_VERSION");
    let mut arguments: Vec<&OsStr> = vec![file.as_os_str(), OsStr::new(version)];
    if let Some(theme) = theme_file {
        arguments.push(OsStr::new("--theme"));
        arguments.push(theme.as_os_str());
    } else if let Some(preset_name) = preset {
        arguments.push(OsStr::new("--preset"));
        arguments.push(OsStr::new(preset_name));
    }
    let output = checker.run("check-variants.ts", &arguments)?;
    let parsed: CheckReport = report(file, &output)?;
    for warning in &parsed.warnings {
        say!(out, "warning: {warning}");
    }
    if !parsed.ok {
        for failure in &parsed.failures {
            say!(out, "{failure}");
        }
        return Err(Error::Failed(json!({
            "variantsFile": file.display().to_string(),
            "version": parsed.version,
            "ok": false,
            "failures": parsed.failures,
            "warnings": parsed.warnings,
        })));
    }
    Ok(json::stringify(&content))
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, clap::ValueEnum)]
pub enum StarterComponent {
    Button,
    Badge,
    Banner,
    Text,
    Card,
    Chip,
    Tooltip,
}

impl StarterComponent {
    const ALL: [Self; 7] = [
        Self::Button,
        Self::Badge,
        Self::Banner,
        Self::Text,
        Self::Card,
        Self::Chip,
        Self::Tooltip,
    ];

    const fn label(self) -> &'static str {
        match self {
            Self::Button => "Button",
            Self::Badge => "Badge",
            Self::Banner => "Banner",
            Self::Text => "Text",
            Self::Card => "Card",
            Self::Chip => "Chip",
            Self::Tooltip => "Tooltip",
        }
    }

    const fn description(self) -> &'static str {
        match self {
            Self::Button => "promotion + ghost-danger button variants",
            Self::Badge => "beta feature badge tone",
            Self::Banner => "announcement banner tone",
            Self::Text => "eyebrow section kicker typography variant",
            Self::Card => "featured accent-bordered highlight card",
            Self::Chip => "filter-accent selected filter chip",
            Self::Tooltip => "surface-colored tooltip with border",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, clap::ValueEnum)]
pub enum StarterPreset {
    #[default]
    Amber,
    Emerald,
    Crimson,
    Cobalt,
}

impl StarterPreset {
    const ALL: [Self; 4] = [Self::Amber, Self::Emerald, Self::Crimson, Self::Cobalt];

    const fn slug(self) -> &'static str {
        match self {
            Self::Amber => "amber",
            Self::Emerald => "emerald",
            Self::Crimson => "crimson",
            Self::Cobalt => "cobalt",
        }
    }

    const fn description(self) -> &'static str {
        match self {
            Self::Amber => "Warm amber promotional palette (high contrast in light & dark)",
            Self::Emerald => "Deep emerald promotional palette",
            Self::Crimson => "Vivid crimson / rose promotional palette",
            Self::Cobalt => "Crisp cobalt blue promotional palette",
        }
    }
}

#[derive(Debug, Default, clap::Args)]
pub struct InitArgs {
    /// Where to write the manifest [default: design/variants.json in a scaffolded project, or
    /// xds.variants.json]
    #[arg(long, short, value_name = "FILE")]
    pub(crate) out: Option<PathBuf>,
    /// Extension identifier recorded in the manifest [default: derived from the project directory]
    #[arg(long, value_name = "ID")]
    pub(crate) extension_id: Option<String>,
    /// Component families to scaffold (comma-separated or repeated)
    #[arg(long, value_enum, value_delimiter = ',')]
    pub(crate) components: Vec<StarterComponent>,
    /// Starter color palette preset
    #[arg(long, value_enum)]
    pub(crate) preset: Option<StarterPreset>,
    /// Skip interactive prompts and use defaults for any omitted options
    #[arg(long, short)]
    pub(crate) yes: bool,
    /// Overwrite an existing manifest file
    #[arg(long)]
    pub(crate) force: bool,
    /// Render and validate the manifest without writing it to disk
    #[arg(long)]
    pub(crate) dry_run: bool,
    /// Skip running the WCAG contrast validator on the generated manifest
    #[arg(long)]
    pub(crate) no_check: bool,
    /// Target project directory [default: the current directory]
    #[arg(long, value_name = "DIR")]
    pub(crate) project: Option<PathBuf>,
}

fn srgb_token(hex: &str, description: Option<&str>) -> Value {
    let trimmed = hex.trim_start_matches('#');
    let r = u8::from_str_radix(&trimmed[0..2], 16).unwrap_or(0);
    let g = u8::from_str_radix(&trimmed[2..4], 16).unwrap_or(0);
    let b = u8::from_str_radix(&trimmed[4..6], 16).unwrap_or(0);
    let round3 = |channel: u8| (f64::from(channel) / 255.0 * 1000.0).round() / 1000.0;
    let mut map = serde_json::Map::new();
    map.insert("$type".to_owned(), json!("color"));
    map.insert(
        "$value".to_owned(),
        json!({
            "colorSpace": "srgb",
            "components": [round3(r), round3(g), round3(b)],
            "alpha": 1,
            "hex": hex,
        }),
    );
    if let Some(desc) = description {
        map.insert("$description".to_owned(), json!(desc));
    }
    Value::Object(map)
}

const fn preset_promo_colors(
    preset: StarterPreset,
) -> ([&'static str; 3], [&'static str; 3], [&'static str; 3]) {
    match preset {
        StarterPreset::Amber => (
            ["#b45309", "#92400e", "#78350f"],
            ["#fbbf24", "#f59e0b", "#d97706"],
            ["#fde047", "#facc15", "#eab308"],
        ),
        StarterPreset::Emerald => (
            ["#047857", "#065f46", "#064e3b"],
            ["#34d399", "#10b981", "#059669"],
            ["#6ee7b7", "#34d399", "#10b981"],
        ),
        StarterPreset::Crimson => (
            ["#be123c", "#9f1239", "#881337"],
            ["#fda4af", "#fb7185", "#f43f5e"],
            ["#fecdd3", "#fda4af", "#fb7185"],
        ),
        StarterPreset::Cobalt => (
            ["#1d4ed8", "#1e40af", "#1e3a8a"],
            ["#93c5fd", "#60a5fa", "#3b82f6"],
            ["#bfdbfe", "#93c5fd", "#60a5fa"],
        ),
    }
}

/// Builds a schema-v1 visual variant manifest JSON document for the selected components and preset.
pub(crate) fn build_starter_manifest(
    extension_id: &str,
    components: &[StarterComponent],
    preset: StarterPreset,
) -> Value {
    let has = |target: StarterComponent| components.contains(&target);
    let mut light = serde_json::Map::new();
    let mut dark = serde_json::Map::new();
    let mut dark_contrast = serde_json::Map::new();
    let mut comps = serde_json::Map::new();

    if has(StarterComponent::Button) {
        let (
            [l_rest, l_hover, l_pressed],
            [d_rest, d_hover, d_pressed],
            [dc_rest, dc_hover, dc_pressed],
        ) = preset_promo_colors(preset);
        light.insert(
            "color.promo.background".to_owned(),
            srgb_token(l_rest, Some("Promotional button fill in light mode.")),
        );
        light.insert(
            "color.promo.background-hover".to_owned(),
            srgb_token(l_hover, None),
        );
        light.insert(
            "color.promo.background-pressed".to_owned(),
            srgb_token(l_pressed, None),
        );
        light.insert(
            "color.promo.text".to_owned(),
            json!({ "$type": "color", "$value": "{color.text.on-accent}" }),
        );

        dark.insert(
            "color.promo.background".to_owned(),
            srgb_token(d_rest, Some("Promotional button fill in dark mode.")),
        );
        dark.insert(
            "color.promo.background-hover".to_owned(),
            srgb_token(d_hover, None),
        );
        dark.insert(
            "color.promo.background-pressed".to_owned(),
            srgb_token(d_pressed, None),
        );
        dark.insert("color.promo.text".to_owned(), srgb_token("#18181c", None));

        dark_contrast.insert(
            "color.promo.background".to_owned(),
            srgb_token(dc_rest, None),
        );
        dark_contrast.insert(
            "color.promo.background-hover".to_owned(),
            srgb_token(dc_hover, None),
        );
        dark_contrast.insert(
            "color.promo.background-pressed".to_owned(),
            srgb_token(dc_pressed, None),
        );

        comps.insert(
            "Button".to_owned(),
            json!({
                "variants": {
                    "promotion": {
                        "description": "High-emphasis promotional action.",
                        "extends": "primary",
                        "appearance": {
                            "background": "{color.promo.background}",
                            "foreground": "{color.promo.text}",
                            "shadow": "{shadow.raised}",
                            "states": {
                                "hover": { "background": "{color.promo.background-hover}" },
                                "pressed": { "background": "{color.promo.background-pressed}" }
                            }
                        }
                    },
                    "ghost-danger": {
                        "description": "Low-emphasis destructive action.",
                        "extends": "ghost",
                        "appearance": {
                            "foreground": "{color.status.danger}",
                            "states": {
                                "hover": { "background": "{color.status.danger-subtle}" },
                                "pressed": { "background": "{color.status.danger-subtle}" }
                            }
                        }
                    }
                }
            }),
        );
    }

    if has(StarterComponent::Badge) || has(StarterComponent::Chip) {
        light.insert(
            "color.beta.background".to_owned(),
            srgb_token("#eef2ff", None),
        );
        light.insert("color.beta.text".to_owned(), srgb_token("#3730a3", None));
        dark.insert(
            "color.beta.background".to_owned(),
            srgb_token("#312e81", None),
        );
        dark.insert("color.beta.text".to_owned(), srgb_token("#e0e7ff", None));
    }

    if has(StarterComponent::Badge) {
        comps.insert(
            "Badge".to_owned(),
            json!({
                "tones": {
                    "beta": {
                        "description": "Feature preview badge tone.",
                        "extends": "accent",
                        "appearance": {
                            "background": "{color.beta.background}",
                            "foreground": "{color.beta.text}"
                        }
                    }
                }
            }),
        );
    }

    if has(StarterComponent::Banner) {
        light.insert(
            "color.announce.background".to_owned(),
            srgb_token("#eff6ff", None),
        );
        light.insert(
            "color.announce.text".to_owned(),
            srgb_token("#1e3a8a", None),
        );
        light.insert(
            "color.announce.accent".to_owned(),
            srgb_token("#1d4ed8", None),
        );
        dark.insert(
            "color.announce.background".to_owned(),
            srgb_token("#172554", None),
        );
        dark.insert(
            "color.announce.text".to_owned(),
            srgb_token("#dbeafe", None),
        );
        dark.insert(
            "color.announce.accent".to_owned(),
            srgb_token("#93c5fd", None),
        );

        comps.insert(
            "Banner".to_owned(),
            json!({
                "tones": {
                    "announcement": {
                        "description": "Release announcement banner tone.",
                        "extends": "info",
                        "appearance": {
                            "background": "{color.announce.background}",
                            "foreground": "{color.announce.text}",
                            "accent": "{color.announce.accent}"
                        }
                    }
                }
            }),
        );
    }

    if has(StarterComponent::Text) {
        comps.insert(
            "Text".to_owned(),
            json!({
                "variants": {
                    "eyebrow": {
                        "description": "Compact accented section kicker.",
                        "extends": "footnote",
                        "appearance": {
                            "fontWeight": "{font.weight.semibold}",
                            "letterSpacing": 0.8,
                            "color": "{color.text.accent}"
                        }
                    }
                }
            }),
        );
    }

    if has(StarterComponent::Card) {
        comps.insert(
            "Card".to_owned(),
            json!({
                "variants": {
                    "featured": {
                        "description": "Elevated accent-bordered highlight card.",
                        "extends": "standard",
                        "appearance": {
                            "background": "{color.background.raised}",
                            "borderColor": "{color.accent.default}",
                            "shadow": "{shadow.raised}",
                            "radius": "{radius.xl}",
                            "states": {
                                "hover": { "background": "{color.card.background-hover}" },
                                "pressed": { "background": "{color.card.background-pressed}" }
                            }
                        }
                    }
                }
            }),
        );
    }

    if has(StarterComponent::Chip) {
        comps.insert(
            "Chip".to_owned(),
            json!({
                "variants": {
                    "filter-accent": {
                        "description": "Accent-filled selected filter chip.",
                        "extends": "standard",
                        "appearance": {
                            "states": {
                                "selected": {
                                    "background": "{color.beta.background}",
                                    "backgroundHover": "{color.beta.background}",
                                    "backgroundPressed": "{color.beta.background}",
                                    "foreground": "{color.beta.text}",
                                    "borderColor": "{color.beta.text}"
                                }
                            }
                        }
                    }
                }
            }),
        );
    }

    if has(StarterComponent::Tooltip) {
        comps.insert(
            "Tooltip".to_owned(),
            json!({
                "variants": {
                    "surface": {
                        "description": "Surface-colored tooltip with border.",
                        "extends": "standard",
                        "appearance": {
                            "background": "{color.background.surface}",
                            "foreground": "{color.text.primary}",
                            "borderColor": "{color.border.default}",
                            "borderWidth": "{border.width.thin}",
                            "shadow": "{shadow.raised}",
                            "radius": "{radius.md}"
                        }
                    }
                }
            }),
        );
    }

    let mut root = serde_json::Map::new();
    root.insert("schemaVersion".to_owned(), json!(1));
    root.insert(
        "contractVersion".to_owned(),
        json!(env!("CARGO_PKG_VERSION")),
    );
    root.insert("extensionId".to_owned(), json!(extension_id));
    if !light.is_empty() || !dark.is_empty() {
        let mut tokens = serde_json::Map::new();
        tokens.insert("light".to_owned(), Value::Object(light));
        tokens.insert("dark".to_owned(), Value::Object(dark));
        if !dark_contrast.is_empty() {
            tokens.insert("darkContrast".to_owned(), Value::Object(dark_contrast));
        }
        root.insert("tokens".to_owned(), Value::Object(tokens));
    }
    root.insert("components".to_owned(), Value::Object(comps));
    Value::Object(root)
}

fn default_extension_id(project: &Path) -> String {
    let abs = std::path::absolute(project).unwrap_or_else(|_| project.to_path_buf());
    let raw = abs
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or("app");
    let cleaned: String = raw
        .chars()
        .map(|ch| {
            if ch.is_ascii_alphanumeric() || ch == '-' {
                ch.to_ascii_lowercase()
            } else {
                '-'
            }
        })
        .collect();
    let trimmed = cleaned.trim_matches('-');
    if trimmed.is_empty() || !trimmed.starts_with(|ch: char| ch.is_ascii_lowercase()) {
        "app-variants".to_owned()
    } else {
        trimmed.to_owned()
    }
}

/// `xds init-variants`: interactively (or via flags / `--yes`) scaffolds a WCAG-checked visual
/// variant manifest (`design/variants.json` or `xds.variants.json`).
pub fn init(args: &InitArgs, out: Out) -> Result<Value> {
    let project = args.project.clone().unwrap_or_else(|| PathBuf::from("."));
    let interactive = !args.yes && !out.json && prompt::is_interactive();

    let default_id = default_extension_id(&project);
    let extension_id = match &args.extension_id {
        Some(id) => id.clone(),
        None if interactive => prompt::text(
            out.style,
            "Extension ID",
            "lowercase letters, digits, hyphens",
            &default_id,
            |value| {
                let valid = !value.is_empty()
                    && value.starts_with(|ch: char| ch.is_ascii_lowercase())
                    && value
                        .chars()
                        .all(|ch| ch.is_ascii_lowercase() || ch.is_ascii_digit() || ch == '-');
                if valid {
                    Ok(())
                } else {
                    Err(
                        "use lowercase letters, digits and hyphens, starting with a letter"
                            .to_owned(),
                    )
                }
            },
        )?,
        None if args.yes || !args.components.is_empty() => default_id,
        None => {
            return Err(Error::Message(
                "Pass --yes to scaffold with defaults, or run in an interactive terminal."
                    .to_owned(),
            ));
        }
    };

    let components: Vec<StarterComponent> = if !args.components.is_empty() {
        let mut dedup = args.components.clone();
        dedup.sort();
        dedup.dedup();
        dedup
    } else if interactive {
        let choices: Vec<prompt::Choice> = StarterComponent::ALL
            .iter()
            .map(|comp| prompt::Choice {
                name: comp.label().to_owned(),
                description: comp.description().to_owned(),
            })
            .collect();
        let indexes = prompt::multi_select(out.style, "Components", &choices, &[0, 1, 2])?;
        indexes
            .into_iter()
            .map(|idx| StarterComponent::ALL[idx])
            .collect()
    } else {
        vec![
            StarterComponent::Button,
            StarterComponent::Badge,
            StarterComponent::Banner,
        ]
    };

    let preset = match args.preset {
        Some(preset) => preset,
        None if interactive => {
            let choices: Vec<prompt::Choice> = StarterPreset::ALL
                .iter()
                .map(|item| prompt::Choice {
                    name: item.slug().to_owned(),
                    description: item.description().to_owned(),
                })
                .collect();
            let picked = prompt::select(out.style, "Starter palette", &choices, 0, |_, _, _| {
                Vec::new()
            })?;
            StarterPreset::ALL[picked]
        }
        None => StarterPreset::Amber,
    };

    let out_path = match &args.out {
        Some(path) if path.is_absolute() => path.clone(),
        Some(path) => project.join(path),
        None => {
            if project.join(render::RECORD).is_file() || project.join("design").is_dir() {
                project.join(VARIANTS_PATH)
            } else {
                project.join("xds.variants.json")
            }
        }
    };

    if out_path.exists() && !args.force && !args.dry_run {
        return Err(Error::Message(format!(
            "{} already exists. Pass --force to overwrite it.",
            out_path.display()
        )));
    }

    let manifest = build_starter_manifest(&extension_id, &components, preset);
    let text = json::stringify(&manifest);

    // Validate the generated manifest with the real WCAG contrast checker before writing.
    let mut checked = false;
    if !args.no_check {
        let temp = tempfile::tempdir().context("a temporary directory")?;
        let probe = temp.path().join("variants.json");
        fs::write(&probe, &text).context(probe.display())?;
        let location = if project.join("design/tokens/palette.json").is_file() {
            Location::find(Some(&project))?
        } else {
            Location::Embedded
        };
        if let Ok(checker) = Checker::at(location) {
            let version = env!("CARGO_PKG_VERSION");
            let output = checker.run(
                "check-variants.ts",
                &[
                    probe.as_os_str(),
                    OsStr::new(version),
                    OsStr::new("--strict"),
                ],
            )?;
            let parsed: CheckReport = report(&probe, &output)?;
            if !parsed.ok {
                return Err(Error::Failed(json!({
                    "ok": false,
                    "failures": parsed.failures,
                    "warnings": parsed.warnings,
                })));
            }
            checked = true;
        }
    }

    if !args.dry_run {
        if let Some(parent) = out_path.parent()
            && !parent.as_os_str().is_empty()
        {
            fs::create_dir_all(parent).context(parent.display())?;
        }
        fs::write(&out_path, &text).context(out_path.display())?;
    }

    let component_names: Vec<&str> = components.iter().map(|c| c.label()).collect();
    let result = json!({
        "dryRun": args.dry_run,
        "file": out_path.display().to_string(),
        "extensionId": extension_id,
        "preset": preset.slug(),
        "components": component_names,
        "checked": checked,
        "manifest": manifest,
    });
    if out.json {
        return Ok(result);
    }

    let style = out.style;
    let verb = if args.dry_run { "Would write" } else { "Wrote" };
    say!(
        out,
        "{verb} {} ({} preset; {})",
        style.bold(&out_path.display().to_string()),
        preset.slug(),
        component_names.join(", ")
    );
    if checked {
        say!(
            out,
            "  {} WCAG contrast & schema check passed (--strict)",
            style.green("ok")
        );
    }
    say!(out);
    say!(out, "Next steps");
    say!(out, "  xds check-variants {}", out_path.display());
    say!(
        out,
        "  xds export-variants {} --format web",
        out_path.display()
    );
    Ok(result)
}

#[cfg(test)]
mod tests {
    use std::path::Path;

    use super::default_variant_name;

    #[test]
    fn derives_clean_variant_wrapper_names() {
        assert_eq!(
            default_variant_name(Path::new("design/variants.json")),
            "project"
        );
        assert_eq!(default_variant_name(Path::new("xds.variants.json")), "xds");
        assert_eq!(
            default_variant_name(Path::new("brand-variants.json")),
            "brand"
        );
        assert_eq!(
            default_variant_name(Path::new("Marketing.json")),
            "marketing"
        );
    }
}
