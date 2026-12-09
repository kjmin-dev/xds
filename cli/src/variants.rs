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
use crate::{a2ui, json, render, say};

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
