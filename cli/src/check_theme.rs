//! Run the token build's contrast checker on a theme without applying it to the project.

use std::ffi::OsStr;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, Output, Stdio};

use serde::Deserialize;
use serde_json::{Value, json};
use tempfile::{TempDir, tempdir};

use crate::error::{Context as _, Error, Result};
use crate::inspect::Location;
use crate::output::Out;
use crate::{render, say, template, theme};

#[derive(Debug, clap::Args)]
pub struct Args {
    /// A full theme, overrides on a preset, or an accent and neutral palette file
    pub(crate) file: PathBuf,
    /// Also check a visual variant manifest against this theme
    #[arg(long, value_name = "FILE")]
    pub(crate) variants: Option<PathBuf>,
    /// The project to read tokens from [default: the current directory, or the embedded template]
    #[arg(long)]
    pub(crate) project: Option<PathBuf>,
}

#[derive(Deserialize)]
struct Report {
    version: String,
    ok: bool,
    failures: Vec<String>,
    #[serde(default)]
    warnings: Vec<String>,
}

#[derive(Debug, clap::Args)]
pub struct ExportArgs {
    /// A full theme, overrides on a preset, or an accent and neutral palette file
    pub(crate) file: PathBuf,
    /// The theme's name: what a page names it with, in `data-<prefix>-theme`, the Kotlin
    /// value's, `<Name>Theme`, the Rust constant's, `<NAME>_THEME`, and the Dart constant's,
    /// `<name>Theme` [default: the file's name]
    #[arg(long)]
    pub(crate) name: Option<String>,
    /// What to write: a stylesheet for the web, a Kotlin file for the Compose components, a
    /// TypeScript module for the React Native components, a Rust file for the GPUI components,
    /// a Dart file for the Flutter components, or a Swift file for the `SwiftUI` components
    #[arg(long, value_enum, default_value_t = Format::Css)]
    pub(crate) format: Format,
    /// The Kotlin file's package, with `--format compose` [default: `<prefix>.themes`]
    #[arg(long)]
    pub(crate) package: Option<String>,
    /// Also check a visual variant manifest against this theme before writing
    #[arg(long, value_name = "FILE")]
    pub(crate) variants: Option<PathBuf>,
    /// Where to write it [default: standard output]
    #[arg(long, short)]
    pub(crate) out: Option<PathBuf>,
    /// The project to read tokens from [default: the current directory, or the embedded template]
    #[arg(long)]
    pub(crate) project: Option<PathBuf>,
}

/// The kinds of file `export-theme` writes.
#[derive(Debug, Clone, Copy, PartialEq, Eq, clap::ValueEnum)]
pub enum Format {
    /// A stylesheet that sets every token as a custom property
    Css,
    /// A Kotlin file with the theme as a value for the theme composable
    Compose,
    /// A TypeScript module with the theme as a value for the theme provider
    ReactNative,
    /// A Rust file with the theme as a constant for the GPUI components
    Gpui,
    /// A Dart file with the theme as a constant for the Flutter theme widget
    Flutter,
    /// A Swift file with the theme as a constant for the `SwiftUI` theme wrapper
    Swift,
}

impl Format {
    /// The format's name, as the token tool takes it.
    const fn field_format(self) -> &'static str {
        match self {
            Self::Css => "css",
            Self::Compose => "compose",
            Self::ReactNative => "react-native",
            Self::Gpui => "gpui",
            Self::Flutter => "flutter",
            Self::Swift => "swift",
        }
    }

    /// The field of the JSON result that holds what was written.
    const fn field(self) -> &'static str {
        match self {
            Self::Css => "css",
            Self::Compose => "kotlin",
            Self::ReactNative => "typescript",
            Self::Gpui => "rust",
            Self::Flutter => "dart",
            Self::Swift => "swift",
        }
    }
}

#[derive(Deserialize)]
struct Export {
    version: String,
    ok: bool,
    failures: Vec<String>,
    #[serde(default)]
    warnings: Vec<String>,
    output: Option<String>,
}

/// The token tools the binary runs, under `SCRIPT_DIR`. A script that one of them imports has
/// to be here too: Node finds a missing one only when a user runs the check.
pub(crate) const CHECKER_FILES: [&str; 16] = [
    "package.json",
    "src/model.ts",
    "src/themes.ts",
    "src/contrast.ts",
    "src/color-vision.ts",
    "src/theme-contract.ts",
    "src/check-theme.ts",
    "src/apply-theme.ts",
    "src/emit.ts",
    "src/icons.ts",
    "src/languages.ts",
    "src/export-theme.ts",
    "src/variants.ts",
    "src/emit-variants.ts",
    "src/check-variants.ts",
    "src/export-variants.ts",
];

/// The token tools in a temporary directory, and the directory holding the design data.
pub(crate) struct Checker {
    work: TempDir,
    pub(crate) location: Location,
}

impl Checker {
    pub(crate) fn new(project: Option<&Path>) -> Result<Self> {
        Self::at(Location::find(project)?)
    }

    pub(crate) fn at(location: Location) -> Result<Self> {
        theme::check_node()?;
        let work = tempdir().context("creating a temporary directory for the theme checker")?;
        // The binary supplies the code even when the user points at another project's data.
        let design = template::design();
        for file in CHECKER_FILES {
            let path = format!("{SCRIPT_DIR}/{file}");
            render::write_file(work.path(), &path, &design[&path])?;
        }
        if matches!(location, Location::Embedded) {
            for (path, file) in design {
                if is_design_file(path) {
                    render::write_file(work.path(), path, file)?;
                }
            }
        }
        Ok(Self { work, location })
    }

    pub(crate) fn work_path(&self) -> &Path {
        self.work.path()
    }

    pub(crate) fn root(&self) -> &Path {
        match &self.location {
            Location::Project(root) => root.as_path(),
            Location::Embedded => self.work.path(),
        }
    }

    pub(crate) fn run(&self, script: &str, arguments: &[&OsStr]) -> Result<Output> {
        Command::new("node")
            .arg(self.work.path().join(SCRIPT_DIR).join("src").join(script))
            .arg(self.root())
            .args(arguments)
            .stdin(Stdio::null())
            .output()
            .context("running the theme checker")
    }
}

pub(crate) const SCRIPT_DIR: &str = "tools/design-build";

/// The design files the token tools read: the contract, the tokens and the themes.
fn is_design_file(path: &str) -> bool {
    path == "design/theme-contract.json"
        || path.starts_with("design/tokens/")
        || path.starts_with("design/themes/")
}

/// The checker's JSON, or the error it printed instead.
pub(crate) fn report<T: for<'a> Deserialize<'a>>(file: &Path, output: &Output) -> Result<T> {
    if output.stdout.is_empty() {
        return Err(format!(
            "{}: {}",
            file.display(),
            String::from_utf8_lossy(&output.stderr).trim()
        )
        .into());
    }
    serde_json::from_slice(&output.stdout).context("reading the theme check result")
}

pub fn run(args: &Args, out: Out) -> Result<Value> {
    let checker = Checker::new(args.project.as_deref())?;
    let version = env!("CARGO_PKG_VERSION");
    let mut arguments: Vec<&OsStr> = vec![args.file.as_os_str(), OsStr::new(version)];
    if let Some(variants) = &args.variants {
        arguments.push(OsStr::new("--variants"));
        arguments.push(variants.as_os_str());
    }
    let output = checker.run("check-theme.ts", &arguments)?;
    let report: Report = report(&args.file, &output)?;
    if output.status.success() != report.ok {
        return Err("the theme checker exited with an inconsistent result".into());
    }
    let mut result = json!({ "source": checker.location.label(), "version": report.version, "ok": report.ok, "failures": report.failures });
    if !report.warnings.is_empty() {
        result["warnings"] = json!(report.warnings);
        for warning in &report.warnings {
            say!(out, "warning: {warning}");
        }
    }
    if report.ok {
        say!(
            out,
            "{} passes all contrast checks in light and dark mode (contract {}).",
            args.file.display(),
            report.version
        );
        Ok(result)
    } else {
        for failure in &report.failures {
            say!(out, "{failure}");
        }
        Err(Error::Failed(result))
    }
}

/// The name a theme gets from its file: `Brand Theme.json` is `brand-theme`.
pub(crate) fn default_name(file: &Path) -> String {
    let stem = file.file_stem().unwrap_or_default().to_string_lossy();
    let mut name = String::new();
    for character in stem.chars() {
        if character.is_ascii_alphanumeric() {
            name.push(character.to_ascii_lowercase());
        } else if !name.is_empty() && !name.ends_with('-') {
            name.push('-');
        }
    }
    name.trim_end_matches('-').to_owned()
}

/// Checks a theme as `check-theme` does and, when it passes, writes it for a client: as a
/// stylesheet that sets every token as a custom property on the elements that carry
/// `data-<prefix>-theme="<name>"`, as a Kotlin value for the Compose theme composable, as a
/// TypeScript value for the React Native theme provider, as a Rust constant for the GPUI
/// components, or as a Dart constant for the Flutter theme widget.
pub fn export(args: &ExportArgs, out: Out) -> Result<Value> {
    let name = args
        .name
        .clone()
        .unwrap_or_else(|| default_name(&args.file));
    let valid = name.starts_with(|first: char| first.is_ascii_lowercase())
        && name.chars().all(|character| {
            character.is_ascii_lowercase() || character.is_ascii_digit() || character == '-'
        });
    if !valid {
        return Err(format!(
            "a theme name is lowercase letters, digits and hyphens, starting with a letter: \"{name}\". Give one with --name."
        )
        .into());
    }
    if args.package.is_some() && args.format != Format::Compose {
        return Err(
            "--package names the Kotlin file's package: use it with --format compose".into(),
        );
    }
    let checker = Checker::new(args.project.as_deref())?;
    // A project's custom properties and packages carry its own name, and its styles sit in no
    // layer. Outside one, the file is for the published library: its names and its cascade layer.
    let (prefix, layer, title) = match &checker.location {
        Location::Project(root) => match render::Record::read(root) {
            Ok(record) => {
                let title = theme_identifier(&record.name, &record.title);
                (record.name, String::new(), title)
            }
            // This repository itself: the placeholder name.
            Err(_) => ("acme".to_owned(), String::new(), "Acme".to_owned()),
        },
        Location::Embedded => ("xds".to_owned(), "xds.theme".to_owned(), "Xds".to_owned()),
    };
    let package = args
        .package
        .clone()
        .unwrap_or_else(|| format!("{prefix}.themes"));
    let tokens = format!("{prefix}.tokens");
    // The module that exports `Theme`: the published library's, or the project's own tokens.
    let module = match &checker.location {
        Location::Embedded => "@xds/react-native".to_owned(),
        Location::Project(_) => format!("@{prefix}/tokens"),
    };
    // The GPUI library's crate, which also carries the token types, or the project's.
    let rust_crate = format!("{prefix}_ui");
    let rust_tokens = format!("{rust_crate}::tokens");
    // The Flutter library's token types, which its package also exports: the published one's,
    // or the project's.
    let dart_tokens = format!("package:{prefix}_ui/tokens.dart");
    // The Swift library's module, which exports the token types: `XdsUI` or `<Title>UI`.
    let swift_module = format!("{title}UI");
    let (first, second) = match args.format {
        Format::Css => (prefix.as_str(), layer.as_str()),
        Format::Compose => (package.as_str(), tokens.as_str()),
        Format::ReactNative => (module.as_str(), ""),
        Format::Gpui => (rust_tokens.as_str(), ""),
        Format::Flutter => (dart_tokens.as_str(), ""),
        Format::Swift => (swift_module.as_str(), ""),
    };
    let version = env!("CARGO_PKG_VERSION");
    let mut arguments: Vec<&OsStr> = vec![
        args.file.as_os_str(),
        OsStr::new(version),
        OsStr::new(&name),
        OsStr::new(args.format.field_format()),
        OsStr::new(first),
        OsStr::new(second),
    ];
    if let Some(variants) = &args.variants {
        arguments.push(OsStr::new("--variants"));
        arguments.push(variants.as_os_str());
    }
    let output = checker.run("export-theme.ts", &arguments)?;
    let export: Export = report(&args.file, &output)?;
    if output.status.success() != export.ok {
        return Err("the theme checker exited with an inconsistent result".into());
    }
    let mut result = json!({ "source": checker.location.label(), "version": export.version, "ok": export.ok, "failures": export.failures, "name": name });
    if !export.warnings.is_empty() {
        result["warnings"] = json!(export.warnings);
        if !out.json {
            // On standard error: without --out the theme itself goes to standard output.
            for warning in &export.warnings {
                eprintln!("warning: {warning}");
            }
        }
    }
    let Some(text) = export.output.filter(|_| export.ok) else {
        for failure in &export.failures {
            say!(out, "{failure}");
        }
        return Err(Error::Failed(result));
    };
    match &args.out {
        Some(path) => {
            fs::write(path, &text).context(format!("writing {}", path.display()))?;
            result["out"] = json!(path);
            match args.format {
                Format::Css => say!(
                    out,
                    "Wrote {}: set data-{prefix}-theme=\"{name}\" on an element to apply it.",
                    path.display()
                ),
                Format::Compose => say!(
                    out,
                    "Wrote {}: pass {package}.{value} to {title}Theme(theme = {value}) to apply it.",
                    path.display(),
                    value = kotlin_value(&name),
                ),
                Format::ReactNative => say!(
                    out,
                    "Wrote {}: pass {value} to <{title}Theme theme={{{value}}}> to apply it.",
                    path.display(),
                    value = typescript_value(&name),
                ),
                Format::Gpui => say!(
                    out,
                    "Wrote {}: pass it to {rust_crate}::set_theme(&{value}, cx) to apply it.",
                    path.display(),
                    value = rust_value(&name),
                ),
                Format::Flutter | Format::Swift => say!(
                    out,
                    "Wrote {}: pass {value} to {title}Theme(theme: {value}) to apply it.",
                    path.display(),
                    value = typescript_value(&name),
                ),
            }
        }
        None if out.json => result[args.format.field()] = json!(text),
        None => print!("{text}"),
    }
    Ok(result)
}

/// The Kotlin value a theme of this name is written as, as the token tool names it: `brand` is
/// `BrandTheme`, and a hyphen between two digits stays, as `_`: `v1-2` is `V1_2Theme`.
fn kotlin_value(name: &str) -> String {
    let characters: Vec<char> = name.chars().collect();
    let mut value = String::new();
    let mut upper = true;
    for (index, &character) in characters.iter().enumerate() {
        let digits = index > 0
            && characters[index - 1].is_ascii_digit()
            && characters.get(index + 1).is_some_and(char::is_ascii_digit);
        if character == '-' && digits {
            value.push('_');
        } else if character == '-' {
            upper = true;
        } else if upper {
            value.push(character.to_ascii_uppercase());
            upper = false;
        } else {
            value.push(character);
        }
    }
    value.push_str("Theme");
    value
}

/// The TypeScript value, or the Dart constant, a theme of this name is written as, as the token
/// tool names it: `brand` is `brandTheme`, and a hyphen between two digits stays, as `_`: `v1-2`
/// is `v1_2Theme`.
fn typescript_value(name: &str) -> String {
    let pascal = kotlin_value(name);
    let mut characters = pascal.chars();
    match characters.next() {
        Some(first) => format!("{}{}", first.to_ascii_lowercase(), characters.as_str()),
        None => pascal,
    }
}

/// The Rust constant a theme of this name is written as, as the token tool names it: `brand` is
/// `BRAND_THEME`, a hyphen before a letter becomes `_`, and one between two digits stays, as `_`:
/// `v1-2` is `V1_2_THEME`.
fn rust_value(name: &str) -> String {
    let pascal = kotlin_value(name);
    let mut value = String::new();
    let mut previous: Option<char> = None;
    for character in pascal.chars() {
        if character.is_ascii_uppercase()
            && previous.is_some_and(|before| before.is_ascii_lowercase() || before.is_ascii_digit())
        {
            value.push('_');
        }
        value.push(character.to_ascii_uppercase());
        previous = Some(character);
    }
    value
}

/// The project's theme composable without its `Theme`: `Orbit` for `OrbitTheme`.
pub(crate) fn theme_identifier(name: &str, title: &str) -> String {
    crate::rename::Names::new(name, Some(title)).map_or_else(
        |_| crate::rename::capitalize(name),
        |names| names.identifier().to_owned(),
    )
}

/// What a theme file given to `xds create --theme-file` is.
pub enum ThemeFile {
    /// Overrides on a preset, or a full theme: the name of the preset whose ramps the palette
    /// takes.
    Preset(String),
    /// An accent and neutral palette file, which becomes a theme of the project's own, named
    /// after the file.
    Palette(theme::Theme),
}

/// Reads what kind of theme `file` is. Whether it is a valid one is the checker's to say.
pub fn read_theme_file(file: &Path, default_preset: &str) -> Result<ThemeFile> {
    let text = fs::read_to_string(file).context(file.display())?;
    let content: Value = serde_json::from_str(&text).context(file.display())?;
    if content.get("palette").is_none() {
        // The checker refuses a preset that is not a string, before anything is written.
        let preset = content.get("preset").and_then(Value::as_str);
        return Ok(ThemeFile::Preset(
            preset.unwrap_or(default_preset).to_owned(),
        ));
    }
    let name = default_name(file);
    if name.is_empty() {
        return Err(format!(
            "{}: a palette file names its theme, so its name needs a letter or a digit",
            file.display()
        )
        .into());
    }
    Ok(ThemeFile::Palette(
        theme::Theme::parse(&name, &text).context(file.display())?,
    ))
}

#[derive(Deserialize)]
struct Applied {
    version: String,
    ok: bool,
    failures: Vec<String>,
    #[serde(default)]
    warnings: Vec<String>,
    changed: Vec<String>,
}

/// Checks a theme file as `check-theme` does against the template's tokens and, when it passes,
/// writes the tokens it sets into the template's token files. Returns each token file that
/// changed, by its path in a project, with its new contents. `xds create` takes them before it
/// asks anything or writes a file, which it can because the placeholder name is in none of the
/// design files: a new project starts with the template's.
pub fn apply_theme_file(file: &Path, out: Out) -> Result<Vec<(String, Vec<u8>)>> {
    let checker = Checker::at(Location::Embedded)?;
    let version = env!("CARGO_PKG_VERSION");
    let output = checker.run("apply-theme.ts", &[file.as_os_str(), OsStr::new(version)])?;
    let applied: Applied = report(file, &output)?;
    for warning in &applied.warnings {
        say!(out, "warning: {warning}");
    }
    if !applied.ok {
        for failure in &applied.failures {
            say!(out, "{failure}");
        }
        return Err(Error::Failed(json!({
            "themeFile": file.display().to_string(),
            "version": applied.version,
            "ok": false,
            "failures": applied.failures,
        })));
    }
    applied
        .changed
        .into_iter()
        .map(|path| {
            let contents = fs::read(checker.root().join(&path)).context(&path)?;
            Ok((path, contents))
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::{CHECKER_FILES, SCRIPT_DIR, kotlin_value, rust_value, typescript_value};
    use crate::template;

    #[test]
    fn a_script_brings_every_script_it_imports() {
        let design = template::design();
        let mut missing = Vec::new();
        for file in CHECKER_FILES {
            let text = String::from_utf8_lossy(&design[&format!("{SCRIPT_DIR}/{file}")].contents);
            for statement in text.split("\nimport ").skip(1) {
                let statement = statement.split(';').next().unwrap_or(statement);
                let Some((names, from)) = statement.split_once(" from \"./") else {
                    continue;
                };
                let imported = format!("src/{}", from.trim_end_matches('"'));
                // Node strips an import of types alone, and never looks for its file.
                if !names.starts_with("type ") && !CHECKER_FILES.contains(&imported.as_str()) {
                    missing.push((file, imported));
                }
            }
        }
        assert_eq!(missing, Vec::<(&str, String)>::new());
    }

    #[test]
    fn a_theme_is_written_as_a_kotlin_value_named_as_the_token_tool_names_it() {
        assert_eq!(kotlin_value("brand"), "BrandTheme");
        assert_eq!(kotlin_value("brand-theme"), "BrandThemeTheme");
        assert_eq!(kotlin_value("checkout-2"), "Checkout2Theme");
        assert_eq!(kotlin_value("v1-2"), "V1_2Theme");
        assert_eq!(typescript_value("brand-theme"), "brandThemeTheme");
        assert_eq!(typescript_value("v1-2"), "v1_2Theme");
        assert_eq!(rust_value("brand"), "BRAND_THEME");
        assert_eq!(rust_value("brand-theme"), "BRAND_THEME_THEME");
        assert_eq!(rust_value("checkout-2"), "CHECKOUT2_THEME");
        assert_eq!(rust_value("v1-2"), "V1_2_THEME");
    }
}
