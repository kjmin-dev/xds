//! `xds eject`: copies components from an installed JS/TS library (`@xds/react`, `@xds/solid`,
//! `@xds/vue`, `@xds/svelte` or `@xds/react-native`) into an app, as the app's own sources
//! (docs/web-library.md and docs/react-native-library.md, "Eject a component").
//!
//! The package carries the copies (`eject/files`) and a manifest that says what goes with what
//! (`eject/manifest.json`, written by npm/web/eject.ts). Each copy is taken from the version the
//! app has installed, so the CLI and the library need not be the same release. The app keeps a
//! record, `xds-eject.json`, of what was ejected, from which version, and what each file held,
//! so `--list` can say which copies the app has changed since.

use std::collections::{BTreeMap, BTreeSet};
use std::fmt::Write as _;
use std::fs;
use std::path::{Component, Path, PathBuf};

use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use sha2::{Digest as _, Sha256};
use similar::{ChangeTag, TextDiff};

use crate::eject_native::{self, NativeCatalog, NativeChannel, NativeGroup};
use crate::error::{Context as _, Error, Result};
use crate::output::Out;
use crate::say;

/// The packages that carry copies, one per supported JS/TS library.
pub const LIBRARIES: [&str; 5] = [
    "@xds/react",
    "@xds/solid",
    "@xds/vue",
    "@xds/svelte",
    "@xds/react-native",
];
/// The app's record of what it ejected, beside its package.json.
pub const RECORD: &str = "xds-eject.json";
/// The shape of `eject/manifest.json` that this CLI reads.
const FORMAT: u64 = 1;
/// Stands for the app's prefix in the copies.
const PREFIX: &str = "{{prefix}}";
/// Where the copies go when neither the flag nor the record says.
const DEFAULT_DIR: &str = "src/components/xds";
/// The stylesheet that imports every copied stylesheet, which the app imports once.
const STYLES: &str = "styles.css";
/// Beside a file the app changed, the version `xds eject` would have written.
const MERGE_SUFFIX: &str = ".xds-new";

#[derive(Debug, Default, clap::Args)]
#[command(args_conflicts_with_subcommands = true)]
pub struct Args {
    #[command(subcommand)]
    pub command: Option<Subcommand>,
    /// Components to eject, by name (`Button`, `date-picker`). Components that share a source
    /// file are ejected together
    #[arg(value_name = "COMPONENT")]
    pub components: Vec<String>,
    /// Eject every component
    #[arg(long, conflicts_with = "components")]
    pub all: bool,
    /// List what was ejected, and which ejected files differ from what was copied
    #[arg(
        long,
        conflicts_with_all = ["components", "all", "force", "dry_run", "dir", "prefix", "package"]
    )]
    pub list: bool,
    /// The app: the directory of its package.json or native manifest [default: the current directory]
    #[arg(long, value_name = "DIR")]
    pub project: Option<PathBuf>,
    /// Where the copies go, relative to the app [default: the record's, or the channel default]
    #[arg(long, value_name = "DIR")]
    pub dir: Option<PathBuf>,
    /// What the copies' class names start with, in place of `xds` (web libraries only) [default:
    /// the record's, or the app's package name]
    #[arg(long)]
    pub prefix: Option<String>,
    /// Target Kotlin package for ejected Compose files [default: derived from --dir]
    #[arg(long, value_name = "PACKAGE")]
    pub package: Option<String>,
    /// Copy again a component that was ejected, and replace files that are in the way. The support
    /// files the app changed (parts.ts, base.css, overlay.css) stay
    #[arg(long)]
    pub force: bool,
    /// Print what would be written and write nothing
    #[arg(long)]
    pub dry_run: bool,
    /// The library to copy from: react, solid, vue, svelte, react-native, swift, flutter, compose
    /// or gpui [default: the record's, or auto-detected from the app]
    #[arg(long, value_name = "LIBRARY")]
    pub library: Option<String>,
}

#[derive(Debug, clap::Subcommand)]
pub enum Subcommand {
    /// Show what `xds eject upgrade` would change in the app's ejected copies, file by file
    Diff(DiffArgs),
    /// Bring ejected copies up to the installed library (or CLI) version: unchanged files update
    /// automatically, and files the app changed get `<file>.xds-new` beside them
    Upgrade(UpgradeArgs),
}

#[derive(Debug, Default, clap::Args)]
pub struct DiffArgs {
    /// The app: the directory of its xds-eject.json [default: the current directory]
    #[arg(long, value_name = "DIR")]
    pub project: Option<PathBuf>,
    /// List the files and what would happen to each, without their unified diffs
    #[arg(long)]
    pub name_only: bool,
}

#[derive(Debug, Default, clap::Args)]
pub struct UpgradeArgs {
    /// The app: the directory of its xds-eject.json [default: the current directory]
    #[arg(long, value_name = "DIR")]
    pub project: Option<PathBuf>,
    /// Print what would change and write nothing
    #[arg(long)]
    pub dry_run: bool,
    /// Overwrite conflicted local edits instead of writing `<file>.xds-new` beside them
    #[arg(long)]
    pub force: bool,
}

// ---------------------------------------------------------------- the package's manifest

#[derive(Debug, Deserialize)]
struct Manifest {
    format: u64,
    /// The library, and the module its copies take the rest of it from: `@xds/react` wrote no
    /// `base` before the other libraries had copies, and its base was `@xds/react/base`.
    library: String,
    base: Option<String>,
    version: String,
    #[serde(default)]
    prefix: Option<String>,
    support: Vec<String>,
    styles: Vec<String>,
    groups: Vec<Group>,
}

#[derive(Debug, Deserialize)]
struct Group {
    components: Vec<String>,
    files: Vec<GroupFile>,
    dependencies: BTreeMap<String, String>,
}

#[derive(Debug, Deserialize)]
struct GroupFile {
    path: String,
    imports: Vec<ComponentImport>,
}

#[derive(Debug, Deserialize)]
struct ComponentImport {
    component: String,
    local: String,
    library: String,
}

/// The installed library: its name, its version and the directory of its copies.
struct Package {
    library: String,
    base: String,
    eject: PathBuf,
    manifest: Manifest,
}

/// Which library channel an eject operation targets.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum TargetLibrary {
    Js(&'static str),
    Native(NativeChannel),
}

impl TargetLibrary {
    const fn library_id(self) -> &'static str {
        match self {
            Self::Js(name) => name,
            Self::Native(channel) => channel.library_id(),
        }
    }
}

/// Resolves `--library` or a recorded library name to a JS/TS or native channel.
fn target_library_named(name: &str) -> Result<TargetLibrary> {
    if let Some(js) = LIBRARIES
        .into_iter()
        .find(|library| *library == name || library.strip_prefix("@xds/") == Some(name))
    {
        return Ok(TargetLibrary::Js(js));
    }
    if let Some(native) = NativeChannel::parse(name) {
        return Ok(TargetLibrary::Native(native));
    }
    Err(Error::Message(format!(
        "There is no library \"{name}\" to eject from. Libraries: react, solid, vue, svelte, \
         react-native, swift, flutter, compose, gpui"
    )))
}

/// The library to copy from: the one asked for, the one the record names, or the one detected in
/// `project` (from `package.json` or a native manifest).
fn choose_target_library(
    project: &Path,
    app: Option<&Value>,
    asked: Option<&str>,
    record: Option<&Record>,
) -> Result<TargetLibrary> {
    let from_record = record
        .map(|record| target_library_named(&record.library))
        .transpose()?;
    if let Some(asked) = asked {
        let target = target_library_named(asked)?;
        if let Some(recorded) = from_record
            && recorded != target
        {
            return Err(Error::Message(format!(
                "The components of this app were ejected from {}. One app ejects from one \
                 library: leave --library out.",
                recorded.library_id()
            )));
        }
        return Ok(target);
    }
    if let Some(recorded) = from_record {
        return Ok(recorded);
    }

    let mut detected: Vec<TargetLibrary> = Vec::new();
    if let Some(app) = app {
        let has = |name: &str| {
            ["dependencies", "devDependencies", "peerDependencies"]
                .iter()
                .any(|field| app[field].get(name).is_some())
        };
        for library in LIBRARIES {
            if has(library) {
                detected.push(TargetLibrary::Js(library));
            }
        }
    }
    for channel in eject_native::detect_native_channels(project) {
        detected.push(TargetLibrary::Native(channel));
    }

    match detected.as_slice() {
        [single] => Ok(*single),
        [] => Err(Error::Message(format!(
            "No supported xds library was detected in {}. Install one (such as npm install \
             @xds/react) or pass --library <react|solid|vue|svelte|react-native|swift|flutter|\
             compose|gpui>.",
            project.display()
        ))),
        several => Err(Error::Message(format!(
            "The app depends on {}: choose the one to eject from with --library.",
            several
                .iter()
                .map(|target| target.library_id())
                .collect::<Vec<_>>()
                .join(" and ")
        ))),
    }
}

impl Package {
    /// The library the app resolves, as Node finds it: in `node_modules` here or above.
    fn find(project: &Path, library: &str) -> Result<Self> {
        let start = std::path::absolute(project).context(project.display())?;
        let directory = start
            .ancestors()
            .map(|directory| directory.join("node_modules").join(library))
            .find(|directory| directory.join("package.json").is_file())
            .ok_or_else(|| {
                Error::Message(format!(
                    "{library} is not installed in {}. Install it first: npm install {library}",
                    project.display()
                ))
            })?;
        let installed: Value = read_json(&directory.join("package.json"))?;
        let version = installed["version"].as_str().unwrap_or("?").to_owned();
        let eject = directory.join("eject");
        let manifest_path = eject.join("manifest.json");
        if !manifest_path.is_file() {
            return Err(Error::Message(format!(
                "{library} {version} has no sources to eject: it was published before `xds eject` \
                 could copy from it. Upgrade it to a later release."
            )));
        }
        let manifest: Manifest = read_json(&manifest_path)?;
        if manifest.format != FORMAT {
            return Err(Error::Message(format!(
                "{library} {version} describes its sources in a newer shape than this xds reads. \
                 Upgrade xds to {version} or later."
            )));
        }
        let paths = manifest.support.iter().chain(&manifest.styles).chain(
            manifest
                .groups
                .iter()
                .flat_map(|group| group.files.iter().map(|file| &file.path)),
        );
        for path in paths {
            if !inside(path) {
                return Err(Error::Message(format!(
                    "{library} {version} is damaged: its list of sources names \"{path}\", which \
                     is not a file inside the directory of the copies."
                )));
            }
        }
        let base = manifest
            .base
            .clone()
            .unwrap_or_else(|| format!("{}/base", manifest.library));
        Ok(Self {
            library: manifest.library.clone(),
            base,
            eject,
            manifest,
        })
    }

    fn copy(&self, path: &str) -> Result<String> {
        let file = self.eject.join("files").join(path);
        fs::read_to_string(&file).context(file.display())
    }

    /// The group of a component, by its name as the contract writes it or in kebab case.
    fn group_of(&self, name: &str) -> Option<&Group> {
        let wanted = name.replace('-', "").to_lowercase();
        self.manifest.groups.iter().find(|group| {
            group
                .components
                .iter()
                .any(|component| component.to_lowercase() == wanted)
        })
    }

    /// The file a component is in, which a copy imports it from: `Button.tsx`, `Button.vue`.
    fn file_of(&self, component: &str) -> String {
        self.group_of(component)
            .and_then(|group| {
                group.files.iter().find(|file| {
                    Path::new(&file.path)
                        .file_stem()
                        .and_then(|stem| stem.to_str())
                        == Some(component)
                })
            })
            .map_or_else(|| component.to_owned(), |file| file.path.clone())
    }

    fn component_names(&self) -> Vec<&str> {
        self.manifest
            .groups
            .iter()
            .flat_map(|group| group.components.iter().map(String::as_str))
            .collect()
    }
}

// ---------------------------------------------------------------- the app's record

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq, Eq)]
pub struct Record {
    library: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    prefix: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    package: String,
    dir: String,
    /// Each ejected component, with the version it was copied from.
    components: BTreeMap<String, String>,
    /// Each file `xds eject` wrote, with what it held.
    files: BTreeMap<String, Written>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
struct Written {
    version: String,
    sha256: String,
}

impl Record {
    fn read(project: &Path) -> Result<Option<Self>> {
        let path = project.join(RECORD);
        if !path.is_file() {
            return Ok(None);
        }
        read_json(&path).map(Some)
    }

    fn text(&self) -> String {
        let mut text = serde_json::to_string_pretty(self).expect("a record can be written");
        text.push('\n');
        text
    }

    /// Whether `path` holds what `xds eject` wrote to it.
    fn unchanged(&self, directory: &Path, path: &str) -> Option<bool> {
        let written = self.files.get(path)?;
        let text = fs::read(directory.join(path)).ok()?;
        Some(sha256(&text) == written.sha256)
    }
}

fn read_json<T: for<'de> Deserialize<'de>>(path: &Path) -> Result<T> {
    let text = fs::read_to_string(path).context(path.display())?;
    serde_json::from_str(&text).context(path.display())
}

/// The copies' names are the library's, which spells the extension in lower case.
fn is_stylesheet(path: &str) -> bool {
    Path::new(path)
        .extension()
        .is_some_and(|extension| extension.eq_ignore_ascii_case("css"))
}

/// `bytes` with CRLF line ends turned into LF, so that a checkout that writes CRLF
/// (`core.autocrlf`) does not look like a change to every copy.
fn lf(bytes: &[u8]) -> Vec<u8> {
    let mut text = Vec::with_capacity(bytes.len());
    for (index, &byte) in bytes.iter().enumerate() {
        if !(byte == b'\r' && bytes.get(index + 1) == Some(&b'\n')) {
            text.push(byte);
        }
    }
    text
}

/// Whether the file at `path` holds `text`, whatever its line ends.
fn holds(path: &Path, text: &str) -> bool {
    fs::read(path).is_ok_and(|bytes| lf(&bytes) == lf(text.as_bytes()))
}

fn sha256(bytes: &[u8]) -> String {
    Sha256::digest(lf(bytes))
        .iter()
        .fold(String::with_capacity(64), |mut hex, byte| {
            let _ = write!(hex, "{byte:02x}");
            hex
        })
}

// ---------------------------------------------------------------- names and places

/// What is wrong with a prefix, or `None` when it can start a class name of the app's.
fn prefix_problem(prefix: &str) -> Option<&'static str> {
    let allowed = |character: char| character.is_ascii_lowercase() || character.is_ascii_digit();
    Some(if prefix.is_empty() {
        "is empty"
    } else if !prefix.starts_with(|first: char| first.is_ascii_lowercase()) {
        "has to start with a lowercase letter"
    } else if !prefix.chars().all(allowed) {
        "may only hold lowercase letters and digits"
    } else if prefix.len() > 40 {
        "is longer than 40 characters"
    } else if prefix == "xds" {
        "is the library's own: its stylesheet would style the copies"
    } else {
        return None;
    })
}

/// A prefix made from the app's package name: `@acme-co/web-app` → `webapp`.
fn prefix_from_package(name: &str) -> Option<String> {
    let bare = name.rsplit('/').next().unwrap_or(name);
    let prefix: String = bare
        .chars()
        .filter(char::is_ascii_alphanumeric)
        .collect::<String>()
        .to_ascii_lowercase();
    prefix_problem(&prefix).is_none().then_some(prefix)
}

/// Whether a path the package's list of sources names stays inside the directory it is joined
/// to: names separated by `/`, none of them `.`, `..` or a drive. The list comes from an
/// installed package, and a damaged one would otherwise have files written anywhere.
fn inside(path: &str) -> bool {
    !path.is_empty()
        && !path.contains(['\\', ':'])
        && path
            .split('/')
            .all(|part| !part.is_empty() && part != "." && part != "..")
}

/// The directory of the copies as the record keeps it: relative, with `/`.
fn normalize_dir(dir: &Path) -> Result<String> {
    // Names and `.` only: on Windows, `\copies` and `C:copies` are not absolute, yet joining
    // either to the app leaves it.
    let mut parts = Vec::new();
    for part in dir.components() {
        match part {
            Component::Normal(name) => parts.push(name.to_string_lossy().into_owned()),
            Component::CurDir => {}
            _ => {
                return Err(Error::Message(format!(
                    "--dir {} has to be a directory inside the app, relative to it.",
                    dir.display()
                )));
            }
        }
    }
    if parts.is_empty() {
        return Err(Error::Message(
            "--dir has to name a directory inside the app, not the app itself.".to_owned(),
        ));
    }
    Ok(parts.join("/"))
}

/// The command that installs `packages` with the app's package manager, found by its lockfile.
fn install_command(project: &Path, packages: &BTreeMap<String, String>) -> String {
    let start = std::path::absolute(project).unwrap_or_else(|_| project.to_path_buf());
    let manager = start
        .ancestors()
        .find_map(|directory| {
            [
                ("pnpm-lock.yaml", "pnpm add"),
                ("yarn.lock", "yarn add"),
                ("bun.lock", "bun add"),
                ("bun.lockb", "bun add"),
                ("package-lock.json", "npm install"),
            ]
            .into_iter()
            .find(|(lockfile, _)| directory.join(lockfile).is_file())
            .map(|(_, command)| command)
        })
        .unwrap_or("npm install");
    let list: Vec<String> = packages
        .iter()
        .map(|(name, version)| format!("{name}@{version}"))
        .collect();
    format!("{manager} {}", list.join(" "))
}

// ---------------------------------------------------------------- imports

/// An `import { … } from "…";` statement of a copy, where it is and what it names.
struct Import {
    start: usize,
    end: usize,
    /// The indentation of its line: the script of a Svelte component is indented.
    indent: String,
    /// Which script of a Vue or Svelte component it is in, counted from 0: the imports of two
    /// scripts are in two scopes. A module is one script.
    script: usize,
    from: String,
    names: Vec<(String, bool)>,
}

/// The named imports at the top level of a module, or of the scripts of a component. A statement
/// may span lines.
fn named_imports(text: &str) -> Vec<Import> {
    let mut found = Vec::new();
    let mut offset = 0;
    for line in text.split_inclusive('\n') {
        let start = offset;
        offset += line.len();
        let trimmed = line.trim_start_matches([' ', '\t']);
        if !trimmed.starts_with("import ") || found.iter().any(|import: &Import| import.end > start)
        {
            continue;
        }
        let indent = line[..line.len() - trimmed.len()].to_owned();
        let Some(close) = text[start..].find(';').map(|index| start + index + 1) else {
            continue;
        };
        let statement = &text[start..close];
        let (Some(open), Some(shut), Some(from)) = (
            statement.find('{'),
            statement.find('}'),
            statement.split("from \"").nth(1),
        ) else {
            continue;
        };
        let whole_type = statement[..open].contains(" type ");
        let names = statement[open + 1..shut]
            .split(',')
            .map(str::trim)
            .filter(|name| !name.is_empty())
            .map(|name| match name.strip_prefix("type ") {
                Some(rest) => (rest.to_owned(), true),
                None => (name.to_owned(), whole_type),
            })
            .collect();
        let end = if text[close..].starts_with('\n') {
            close + 1
        } else {
            close
        };
        found.push(Import {
            start,
            end,
            indent,
            script: text[..start].matches("<script").count(),
            from: from.trim_end_matches("\";").to_owned(),
            names,
        });
    }
    found
}

/// The order of names in the library's imports: letter by letter regardless of case, an
/// upper-case letter before the same letter in lower case (as npm/web/eject.ts sorts them).
fn compare_names(a: &str, b: &str) -> std::cmp::Ordering {
    for (x, y) in a.chars().zip(b.chars()) {
        if x == y {
            continue;
        }
        let (lower_x, lower_y) = (x.to_ascii_lowercase(), y.to_ascii_lowercase());
        if lower_x != lower_y {
            return lower_x.cmp(&lower_y);
        }
        return if x.is_ascii_uppercase() {
            std::cmp::Ordering::Less
        } else {
            std::cmp::Ordering::Greater
        };
    }
    a.len().cmp(&b.len())
}

/// One statement for `names`, on one line when it fits in 100 columns, as oxfmt writes it, its
/// lines indented by `indent`.
fn import_statement(names: &[(String, bool)], from: &str, indent: &str) -> String {
    let all_types = names.iter().all(|(_, is_type)| *is_type);
    let list: Vec<String> = names
        .iter()
        .map(|(name, is_type)| {
            if *is_type && !all_types {
                format!("type {name}")
            } else {
                name.clone()
            }
        })
        .collect();
    let head = if all_types { "import type " } else { "import " };
    let line = format!("{indent}{head}{{ {} }} from \"{from}\";", list.join(", "));
    if line.len() <= 100 {
        return line;
    }
    let mut lines = format!("{indent}{head}{{\n");
    for item in list {
        let _ = writeln!(lines, "{indent}  {item},");
    }
    let _ = write!(lines, "{indent}}} from \"{from}\";");
    lines
}

/// Merges the statements of one script that import from the library or its base into one each,
/// at the place of the first: a component taken from the library adds one beside those the copy
/// had.
fn merge_library_imports(text: &str, library: &str, base: &str) -> String {
    let mut result = text.to_owned();
    let scripts = text.matches("<script").count();
    for (from, script) in [library, base]
        .into_iter()
        .flat_map(|from| (0..=scripts).map(move |script| (from, script)))
    {
        let imports = named_imports(&result);
        let same: Vec<&Import> = imports
            .iter()
            .filter(|import| import.from == from && import.script == script)
            .collect();
        let [first, rest @ ..] = same.as_slice() else {
            continue;
        };
        if rest.is_empty() {
            continue;
        }
        let mut names: Vec<(String, bool)> = Vec::new();
        for import in &same {
            for (name, is_type) in &import.names {
                match names.iter_mut().find(|(existing, _)| existing == name) {
                    // A name imported as a value and as a type is a value.
                    Some(existing) => existing.1 &= *is_type,
                    None => names.push((name.clone(), *is_type)),
                }
            }
        }
        names.sort_by(|a, b| compare_names(&a.0, &b.0));
        // From the end, so the places of the earlier statements stay where they were found.
        for import in rest.iter().rev() {
            result.replace_range(import.start..import.end, "");
        }
        result.replace_range(
            first.start..first.end,
            &format!("{}\n", import_statement(&names, from, &first.indent)),
        );
    }
    result
}

// ---------------------------------------------------------------- the command

pub fn run(args: &Args, out: Out) -> Result<Value> {
    if let Some(command) = &args.command {
        return match command {
            Subcommand::Diff(diff_args) => diff(diff_args, out),
            Subcommand::Upgrade(upgrade_args) => upgrade(upgrade_args, out),
        };
    }

    let project = args.project.clone().unwrap_or_else(|| PathBuf::from("."));
    let package_json = project.join("package.json");
    let app: Option<Value> = if package_json.is_file() {
        Some(read_json(&package_json)?)
    } else {
        None
    };
    let record = Record::read(&project)?;
    let target = choose_target_library(
        &project,
        app.as_ref(),
        args.library.as_deref(),
        record.as_ref(),
    )?;

    match target {
        TargetLibrary::Native(channel) => run_native(args, &project, channel, record, out),
        TargetLibrary::Js(library) => {
            if args.package.is_some() {
                return Err(Error::Message(format!(
                    "{library} does not use Kotlin packages; leave --package out."
                )));
            }
            let Some(app) = app else {
                return Err(Error::Message(format!(
                    "{} has no package.json. Run xds eject in the directory of an app, or point \
                     at one with --project.",
                    project.display()
                )));
            };
            run_js(args, &project, &app, library, record, out)
        }
    }
}

fn run_js(
    args: &Args,
    project: &Path,
    app: &Value,
    library: &str,
    record: Option<Record>,
    out: Out,
) -> Result<Value> {
    let package = Package::find(project, library)?;
    let (library, base) = (package.library.as_str(), package.base.as_str());
    if args.list {
        return Ok(list_common(
            project,
            library,
            &package.manifest.version,
            record.as_ref(),
            out,
        ));
    }
    if args.components.is_empty() && !args.all {
        return Err(Error::Message(format!(
            "Name the components to eject, or pass --all. Components: {}",
            package.component_names().join(", ")
        )));
    }

    let manifest = &package.manifest;
    let has_styles = !manifest.styles.is_empty();
    let uses_prefix = manifest.prefix.is_some() || has_styles;

    let prefix = if uses_prefix {
        let prefix = match (&args.prefix, &record) {
            (Some(prefix), Some(record)) if *prefix != record.prefix => {
                return Err(Error::Message(format!(
                    "The components of this app were ejected with the prefix \"{}\", which their \
                     class names start with. One app keeps one prefix: leave --prefix out.",
                    record.prefix
                )));
            }
            (Some(prefix), _) => prefix.clone(),
            (None, Some(record)) => record.prefix.clone(),
            (None, None) => app["name"]
                .as_str()
                .and_then(prefix_from_package)
                .ok_or_else(|| {
                    Error::Message(
                        "The app's package name makes no prefix for the copies' class names. \
                         Choose one with --prefix: lowercase letters and digits, starting with a \
                         letter."
                            .to_owned(),
                    )
                })?,
        };
        if let Some(problem) = prefix_problem(&prefix) {
            return Err(Error::Message(format!(
                "The prefix \"{prefix}\" {problem}. The copies' class names start with it."
            )));
        }
        prefix
    } else {
        if args.prefix.is_some() {
            return Err(Error::Message(format!(
                "{library} does not use CSS class prefixes; leave --prefix out."
            )));
        }
        String::new()
    };
    let dir = match (&args.dir, &record) {
        (Some(dir), Some(record)) if normalize_dir(dir)? != record.dir => {
            return Err(Error::Message(format!(
                "The components of this app were ejected into {}, where they import each other. \
                 Leave --dir out.",
                record.dir
            )));
        }
        (Some(dir), _) => normalize_dir(dir)?,
        (None, Some(record)) => record.dir.clone(),
        (None, None) => DEFAULT_DIR.to_owned(),
    };
    let directory = project.join(&dir);
    let mut record = record.unwrap_or_else(|| Record {
        library: library.to_owned(),
        prefix: prefix.clone(),
        dir: dir.clone(),
        ..Record::default()
    });

    // The groups asked for, each once, in the manifest's order.
    let mut wanted: BTreeSet<usize> = BTreeSet::new();
    if args.all {
        wanted.extend(0..manifest.groups.len());
    }
    for name in &args.components {
        let group = package.group_of(name).ok_or_else(|| {
            Error::Message(format!(
                "There is no component \"{name}\" to eject. Components: {}",
                package.component_names().join(", ")
            ))
        })?;
        wanted.extend(
            manifest
                .groups
                .iter()
                .position(|other| std::ptr::eq(other, group)),
        );
    }
    let (already, groups): (Vec<&Group>, Vec<&Group>) = wanted
        .iter()
        .map(|index| &manifest.groups[*index])
        .partition(|group| {
            !args.force
                && group
                    .components
                    .iter()
                    .all(|component| record.components.contains_key(component))
        });
    let skipped: Vec<&str> = already
        .iter()
        .flat_map(|group| group.components.iter().map(String::as_str))
        .collect();

    // Every component ejected once this is done: a copy imports those from beside itself.
    let ejected: BTreeSet<&str> = record
        .components
        .keys()
        .map(String::as_str)
        .chain(
            groups
                .iter()
                .flat_map(|group| group.components.iter().map(String::as_str)),
        )
        .collect();

    // What each file will hold.
    let mut planned: Vec<(String, String)> = Vec::new();
    for group in &groups {
        for file in &group.files {
            let copied = package.copy(&file.path)?;
            let mut text = if uses_prefix {
                copied.replace(PREFIX, &prefix)
            } else {
                copied
            };
            for import in &file.imports {
                if ejected.contains(import.component.as_str()) {
                    continue;
                }
                let line = format!("{}\n", import.local);
                if !text.contains(&line) {
                    return Err(Error::Message(format!(
                        "{library} {} is damaged: its copy of {} has no line {}",
                        manifest.version, file.path, import.local
                    )));
                }
                text = text.replacen(&line, &format!("{}\n", import.library), 1);
            }
            planned.push((
                file.path.clone(),
                merge_library_imports(&text, library, base),
            ));
        }
    }

    // Files already there: the app's own, or copies written before. Without --force, only a
    // support file that still holds what was written is replaced.
    let mut in_the_way = Vec::new();
    let mut kept = Vec::new();
    for (path, _) in &planned {
        if directory.join(path).exists() && !args.force {
            in_the_way.push(path.clone());
        }
    }
    if !groups.is_empty() {
        for path in &manifest.support {
            let copied = package.copy(path)?;
            let text = if uses_prefix {
                copied.replace(PREFIX, &prefix)
            } else {
                copied
            };
            if !directory.join(path).exists() {
                planned.push((path.clone(), text));
                continue;
            }
            match record.unchanged(&directory, path) {
                // Still what was written: brought up to the installed version.
                Some(true) => {
                    if !holds(&directory.join(path), &text) {
                        planned.push((path.clone(), text));
                    }
                }
                // The app's change stays, with --force too: every copy depends on it.
                Some(false) => kept.push(path.clone()),
                None if args.force => planned.push((path.clone(), text)),
                None => in_the_way.push(path.clone()),
            }
        }
    }
    if !in_the_way.is_empty() {
        return Err(Error::Message(format!(
            "These files are in the way in {dir}: {}. Pass --force to replace them.",
            in_the_way.join(", ")
        )));
    }

    // The stylesheet that imports the copies' stylesheets, in the library's order.
    let mut conflicts = Vec::new();
    let mut stylesheet_new = false;
    let written_paths: BTreeSet<&str> = planned
        .iter()
        .map(|(path, _)| path.as_str())
        .chain(record.files.keys().map(String::as_str))
        .collect();
    if has_styles && !groups.is_empty() {
        let mut sheets: Vec<&str> = manifest
            .styles
            .iter()
            .map(String::as_str)
            .filter(|sheet| written_paths.contains(sheet))
            .collect();
        // A stylesheet copied from an earlier release that this one no longer has.
        for path in record.files.keys() {
            if is_stylesheet(path) && path != STYLES && !sheets.contains(&path.as_str()) {
                sheets.push(path);
            }
        }
        let mut text = format!(
            "/*\n * Written by `xds eject`, which writes it again when it ejects a component: \
             import it once\n * in the app's stylesheet, after Tailwind CSS. The stylesheets of \
             the ejected\n * components, in the order of {library}'s stylesheet.\n */\n"
        );
        for sheet in sheets {
            let _ = writeln!(text, "@import \"./{sheet}\";");
        }
        let on_disk = directory.join(STYLES);
        if !on_disk.exists() {
            stylesheet_new = true;
            planned.push((STYLES.to_owned(), text));
        } else if holds(&on_disk, &text) {
            // Already imports what it should.
        } else if record.unchanged(&directory, STYLES) == Some(true) {
            planned.push((STYLES.to_owned(), text));
        } else if record
            .files
            .get(STYLES)
            .is_some_and(|written| written.sha256 == sha256(text.as_bytes()))
        {
            // The app changed it, and nothing was ejected since that it would have to import.
        } else {
            conflicts.push(STYLES.to_owned());
            planned.push((format!("{STYLES}{MERGE_SUFFIX}"), text));
        }
    }

    // The packages the copies import that the app does not have yet.
    let has = |name: &str| {
        ["dependencies", "devDependencies", "peerDependencies"]
            .iter()
            .any(|field| app[field].get(name).is_some())
    };
    let missing: BTreeMap<String, String> = groups
        .iter()
        .flat_map(|group| group.dependencies.iter())
        .filter(|(name, _)| !has(name))
        .map(|(name, version)| (name.clone(), version.clone()))
        .collect();
    let tailwind = has("tailwindcss");

    // Copies written before that take a component from the library which is ejected now.
    let mut stale: Vec<(String, String)> = Vec::new();
    for group in &manifest.groups {
        for file in &group.files {
            if planned.iter().any(|(path, _)| *path == file.path)
                || !record.files.contains_key(&file.path)
            {
                continue;
            }
            let Ok(text) = fs::read_to_string(directory.join(&file.path)) else {
                continue;
            };
            for import in &file.imports {
                let newly = groups
                    .iter()
                    .any(|group| group.components.contains(&import.component));
                if newly && !text.contains(&import.local) {
                    stale.push((file.path.clone(), import.component.clone()));
                }
            }
        }
    }

    if !args.dry_run {
        fs::create_dir_all(&directory).context(directory.display())?;
        for (path, text) in &planned {
            let file = directory.join(path);
            if let Some(parent) = file.parent() {
                fs::create_dir_all(parent).context(parent.display())?;
            }
            fs::write(&file, text).context(file.display())?;
            // What a file written beside the app's own holds is what `xds eject` wrote for that
            // file last, so the next eject asks for a merge only when it has more to import.
            let recorded = path.strip_suffix(MERGE_SUFFIX).unwrap_or(path);
            record.files.insert(
                recorded.to_owned(),
                Written {
                    version: manifest.version.clone(),
                    sha256: sha256(text.as_bytes()),
                },
            );
        }
        for group in &groups {
            for component in &group.components {
                record
                    .components
                    .insert(component.clone(), manifest.version.clone());
            }
        }
        if !groups.is_empty() {
            let path = project.join(RECORD);
            fs::write(&path, record.text()).context(path.display())?;
        }
    }

    Ok(report(
        out,
        &Report {
            package: &package,
            dry_run: args.dry_run,
            version: &manifest.version,
            uses_prefix,
            has_styles,
            prefix: &prefix,
            dir: &dir,
            groups: &groups,
            asked: &args.components,
            skipped: &skipped,
            planned: &planned,
            kept: &kept,
            conflicts: &conflicts,
            missing: &missing,
            install: (!missing.is_empty()).then(|| install_command(project, &missing)),
            tailwind,
            stylesheet_new,
            stale: &stale,
        },
    ))
}

struct Report<'a> {
    package: &'a Package,
    dry_run: bool,
    version: &'a str,
    uses_prefix: bool,
    has_styles: bool,
    prefix: &'a str,
    dir: &'a str,
    groups: &'a [&'a Group],
    asked: &'a [String],
    skipped: &'a [&'a str],
    planned: &'a [(String, String)],
    kept: &'a [String],
    conflicts: &'a [String],
    missing: &'a BTreeMap<String, String>,
    install: Option<String>,
    tailwind: bool,
    stylesheet_new: bool,
    stale: &'a [(String, String)],
}

fn report(out: Out, report: &Report<'_>) -> Value {
    let style = out.style;
    let library = report.package.library.as_str();
    let written: Vec<&str> = report
        .planned
        .iter()
        .map(|(path, _)| path.as_str())
        .collect();
    let stylesheet = report
        .has_styles
        .then(|| format!("{}/{STYLES}", report.dir));
    let result = json!({
        "dryRun": report.dry_run,
        "library": library,
        "version": report.version,
        "prefix": report.uses_prefix.then_some(report.prefix),
        "dir": report.dir,
        "ejected": report.groups.iter().map(|group| json!({
            "components": group.components,
            "files": group.files.iter().map(|file| &file.path).collect::<Vec<_>>(),
        })).collect::<Vec<_>>(),
        "skipped": report.skipped,
        "written": written,
        "kept": report.kept,
        "conflicts": report.conflicts,
        "dependencies": report.missing,
        "install": report.install,
        "tailwind": report.has_styles.then_some(report.tailwind),
        "stylesheet": stylesheet,
        "stale": report.stale.iter().map(|(file, component)| json!({
            "file": file,
            "component": component,
        })).collect::<Vec<_>>(),
    });
    if out.json {
        return result;
    }

    if report.groups.is_empty() {
        say!(
            out,
            "{} already ejected. Pass --force to copy {} again over the app's changes.",
            report.skipped.join(", "),
            if report.skipped.len() == 1 {
                "it"
            } else {
                "them"
            }
        );
        return result;
    }
    let verb = if report.dry_run {
        "Would eject"
    } else {
        "Ejected"
    };
    say!(
        out,
        "{verb} from {library} {} into {}",
        report.version,
        style.bold(report.dir)
    );
    for group in report.groups {
        let names = group.components.join(", ");
        say!(out, "  {}", style.cyan(&names));
        // A component that was not asked for comes because it shares a source with one that was.
        let asked: Vec<String> = report
            .asked
            .iter()
            .map(|name| name.replace('-', "").to_lowercase())
            .collect();
        let extra: Vec<&str> = group
            .components
            .iter()
            .filter(|component| !asked.contains(&component.to_lowercase()))
            .map(String::as_str)
            .collect();
        if !report.asked.is_empty() && !extra.is_empty() && extra.len() < group.components.len() {
            say!(
                out,
                "    {}",
                style.dim(&format!(
                    "with {}, which shares its sources",
                    extra.join(", ")
                ))
            );
        }
    }
    if !report.skipped.is_empty() {
        say!(
            out,
            "  {}",
            style.dim(&format!("already ejected: {}", report.skipped.join(", ")))
        );
    }
    let copies: usize = report.groups.iter().map(|group| group.files.len()).sum();
    if report.uses_prefix {
        say!(
            out,
            "  {copies} files, their class names starting {}-",
            report.prefix
        );
    } else {
        say!(out, "  {copies} files");
    }
    for path in report.kept {
        say!(
            out,
            "  {}",
            style.dim(&format!("kept {path}, which the app has changed"))
        );
    }
    for path in report.conflicts {
        say!(
            out,
            "  {} {path} was changed in the app: the new version is beside it as {path}{MERGE_SUFFIX}",
            style.yellow("merge by hand:")
        );
    }
    // The copies that take a component from the library which is ejected now, one line each.
    let mut stale: BTreeMap<&str, Vec<&str>> = BTreeMap::new();
    for (file, component) in report.stale {
        stale.entry(file).or_default().push(component);
    }
    for (file, components) in stale {
        let files: Vec<String> = components
            .iter()
            .map(|component| format!("./{}", report.package.file_of(component)))
            .collect();
        say!(
            out,
            "  {} {file} still imports {} from {library}; import from {} to use the copies",
            style.dim("note:"),
            components.join(", "),
            files.join(", ")
        );
    }

    say!(out);
    say!(out, "Next steps");
    if let Some(install) = &report.install {
        say!(out, "  {install}");
    }
    if report.stylesheet_new
        && let Some(stylesheet) = &stylesheet
    {
        // As a stylesheet in src/ imports it, or one beside package.json.
        let (from, path) = match report.dir.strip_prefix("src/") {
            Some(rest) => ("src/", format!("./{rest}/{STYLES}")),
            None => ("the app's root", format!("./{}/{STYLES}", report.dir)),
        };
        say!(
            out,
            "  Import {stylesheet} once, after Tailwind CSS. From a stylesheet in {from}:"
        );
        say!(
            out,
            "    @import \"{library}/tailwind.css\";\n    @import \"tailwindcss\";\n    @import \"{path}\";"
        );
    }
    if report.has_styles && !report.tailwind {
        say!(
            out,
            "  {} The copies take their utilities from the app's Tailwind CSS (4.1 or later), which \
             the app does not have yet.",
            style.yellow("Tailwind CSS:")
        );
    }
    say!(
        out,
        "  Import the components from {} instead of {library}.",
        report.dir
    );
    result
}

/// `--list`: the ejected components, and the state of every file `xds eject` wrote.
fn list_common(
    project: &Path,
    library: &str,
    installed: &str,
    record: Option<&Record>,
    out: Out,
) -> Value {
    let Some(record) = record else {
        say!(out, "Nothing was ejected in {}.", project.display());
        return json!({
            "library": library,
            "installed": installed,
            "components": [],
            "files": [],
        });
    };
    let directory = project.join(&record.dir);
    let files: Vec<Value> = record
        .files
        .iter()
        .map(|(path, written)| {
            let state = match fs::read(directory.join(path)) {
                Err(_) => "missing",
                Ok(text) if sha256(&text) == written.sha256 => "unchanged",
                Ok(_) => "changed",
            };
            json!({ "path": path, "version": written.version, "state": state })
        })
        .collect();
    let components: Vec<Value> = record
        .components
        .iter()
        .map(|(name, version)| json!({ "name": name, "version": version }))
        .collect();
    let result = json!({
        "library": library,
        "installed": installed,
        "prefix": (!record.prefix.is_empty()).then_some(&record.prefix),
        "package": (!record.package.is_empty()).then_some(&record.package),
        "dir": record.dir,
        "components": components,
        "files": files,
    });
    if out.json {
        return result;
    }
    let style = out.style;
    if record.prefix.is_empty() {
        say!(
            out,
            "Ejected into {}; {library} {installed} is installed",
            style.bold(&record.dir)
        );
    } else {
        say!(
            out,
            "Ejected into {}, class names {}-*; {library} {installed} is installed",
            style.bold(&record.dir),
            record.prefix
        );
    }
    for (name, version) in &record.components {
        let note = if version == installed {
            String::new()
        } else {
            style.yellow(&format!("  from {version}"))
        };
        say!(out, "  {}{note}", style.cyan(name));
    }
    let changed: Vec<&Value> = files
        .iter()
        .filter(|file| file["state"] != "unchanged")
        .collect();
    if changed.is_empty() {
        say!(out, "Every file holds what was copied.");
    } else {
        say!(out, "Changed since they were copied:");
        for file in changed {
            say!(
                out,
                "  {} {}",
                file["path"].as_str().unwrap_or_default(),
                style.dim(file["state"].as_str().unwrap_or_default())
            );
        }
    }
    result
}

// ---------------------------------------------------------------- native eject

fn run_native(
    args: &Args,
    project: &Path,
    channel: NativeChannel,
    record: Option<Record>,
    out: Out,
) -> Result<Value> {
    let library = channel.library_id();
    let version = eject_native::VERSION;
    if args.list {
        return Ok(list_common(project, library, version, record.as_ref(), out));
    }
    if args.prefix.is_some() {
        return Err(Error::Message(format!(
            "{library} does not use CSS class prefixes; leave --prefix out."
        )));
    }
    if args.package.is_some() && channel != NativeChannel::Compose {
        return Err(Error::Message(format!(
            "{library} does not use Kotlin packages; leave --package out."
        )));
    }

    let catalog = NativeCatalog::load(channel)?;
    if args.components.is_empty() && !args.all {
        return Err(Error::Message(format!(
            "Name the components to eject, or pass --all. Components: {}",
            catalog.component_names().join(", ")
        )));
    }

    let dir = match (&args.dir, &record) {
        (Some(dir), Some(record)) if normalize_dir(dir)? != record.dir => {
            return Err(Error::Message(format!(
                "The components of this app were ejected into {}, where they import each other. \
                 Leave --dir out.",
                record.dir
            )));
        }
        (Some(dir), _) => normalize_dir(dir)?,
        (None, Some(record)) => record.dir.clone(),
        (None, None) => channel.default_dir(project).to_owned(),
    };
    let compose_package = if channel == NativeChannel::Compose {
        let pkg = match (&args.package, &record) {
            (Some(pkg), Some(record)) if !record.package.is_empty() && *pkg != record.package => {
                return Err(Error::Message(format!(
                    "The components of this app were ejected into Kotlin package \"{}\". One app \
                     keeps one package: leave --package out.",
                    record.package
                )));
            }
            (Some(pkg), _) => pkg.clone(),
            (None, Some(record)) if !record.package.is_empty() => record.package.clone(),
            (None, _) => eject_native::default_compose_package(&dir),
        };
        eject_native::validate_compose_package(&pkg)?;
        pkg
    } else {
        String::new()
    };

    let directory = project.join(&dir);
    let mut record = record.unwrap_or_else(|| Record {
        library: library.to_owned(),
        prefix: String::new(),
        package: compose_package.clone(),
        dir: dir.clone(),
        ..Record::default()
    });

    let mut wanted: BTreeSet<usize> = BTreeSet::new();
    if args.all {
        wanted.extend(0..catalog.groups.len());
    }
    for name in &args.components {
        let group = catalog.group_of(name).ok_or_else(|| {
            Error::Message(format!(
                "There is no component \"{name}\" to eject from {library}. Components: {}",
                catalog.component_names().join(", ")
            ))
        })?;
        wanted.extend(
            catalog
                .groups
                .iter()
                .position(|other| std::ptr::eq(other, group)),
        );
    }

    let (already, groups): (Vec<&NativeGroup>, Vec<&NativeGroup>) = wanted
        .iter()
        .map(|index| &catalog.groups[*index])
        .partition(|group| {
            !args.force
                && group
                    .components
                    .iter()
                    .all(|component| record.components.contains_key(component))
        });
    let skipped: Vec<&str> = already
        .iter()
        .flat_map(|group| group.components.iter().map(String::as_str))
        .collect();

    let ejected: BTreeSet<String> = record
        .components
        .keys()
        .cloned()
        .chain(
            groups
                .iter()
                .flat_map(|group| group.components.iter().cloned()),
        )
        .collect();

    let rendered = catalog.render_ejected(&ejected, &compose_package)?;

    let mut planned: Vec<(String, String)> = Vec::new();
    let mut in_the_way = Vec::new();
    let mut kept = Vec::new();
    let mut conflicts = Vec::new();

    for group in &groups {
        if let Some(text) = rendered.component_files.get(&group.file_name) {
            if directory.join(&group.file_name).exists() && !args.force {
                in_the_way.push(group.file_name.clone());
            } else {
                planned.push((group.file_name.clone(), text.clone()));
            }
        }
    }

    if !groups.is_empty() {
        for (path, text) in &rendered.support_files {
            if !directory.join(path).exists() {
                planned.push((path.clone(), text.clone()));
                continue;
            }
            match record.unchanged(&directory, path) {
                Some(true) => {
                    if !holds(&directory.join(path), text) {
                        planned.push((path.clone(), text.clone()));
                    }
                }
                Some(false) => kept.push(path.clone()),
                None if args.force => planned.push((path.clone(), text.clone())),
                None => in_the_way.push(path.clone()),
            }
        }
    }

    if !in_the_way.is_empty() {
        return Err(Error::Message(format!(
            "These files are in the way in {dir}: {}. Pass --force to replace them.",
            in_the_way.join(", ")
        )));
    }

    if !groups.is_empty()
        && let Some((index_name, index_text)) = &rendered.index
    {
        let on_disk = directory.join(index_name);
        if !on_disk.exists() || record.unchanged(&directory, index_name) == Some(true) {
            if !holds(&on_disk, index_text) {
                planned.push((index_name.clone(), index_text.clone()));
            }
        } else if holds(&on_disk, index_text)
            || record
                .files
                .get(index_name)
                .is_some_and(|written| written.sha256 == sha256(index_text.as_bytes()))
        {
            // Already up to date or unchanged upstream.
        } else {
            conflicts.push(index_name.clone());
            planned.push((format!("{index_name}{MERGE_SUFFIX}"), index_text.clone()));
        }
    }

    if !args.dry_run {
        fs::create_dir_all(&directory).context(directory.display())?;
        for (path, text) in &planned {
            let file = directory.join(path);
            if let Some(parent) = file.parent() {
                fs::create_dir_all(parent).context(parent.display())?;
            }
            fs::write(&file, text).context(file.display())?;
            let recorded = path.strip_suffix(MERGE_SUFFIX).unwrap_or(path);
            record.files.insert(
                recorded.to_owned(),
                Written {
                    version: version.to_owned(),
                    sha256: sha256(text.as_bytes()),
                },
            );
        }
        for group in &groups {
            for component in &group.components {
                record
                    .components
                    .insert(component.clone(), version.to_owned());
            }
        }
        if !groups.is_empty() {
            let path = project.join(RECORD);
            fs::write(&path, record.text()).context(path.display())?;
        }
    }

    let caveat = channel.caveat(
        &groups
            .iter()
            .flat_map(|group| group.components.iter().cloned())
            .collect(),
    );
    let written: Vec<&str> = planned.iter().map(|(path, _)| path.as_str()).collect();
    let result = json!({
        "dryRun": args.dry_run,
        "library": library,
        "channel": channel.slug(),
        "version": version,
        "package": (!compose_package.is_empty()).then_some(&compose_package),
        "dir": dir,
        "ejected": groups.iter().map(|group| json!({
            "components": group.components,
            "files": [&group.file_name],
        })).collect::<Vec<_>>(),
        "skipped": skipped,
        "written": written,
        "kept": kept,
        "conflicts": conflicts,
        "index": channel.index_file().map(|name| format!("{dir}/{name}")),
        "caveat": &caveat,
    });
    if out.json {
        return Ok(result);
    }

    let style = out.style;
    if groups.is_empty() {
        say!(
            out,
            "{} already ejected. Pass --force to copy {} again over the app's changes.",
            skipped.join(", "),
            if skipped.len() == 1 { "it" } else { "them" }
        );
        return Ok(result);
    }
    let verb = if args.dry_run {
        "Would eject"
    } else {
        "Ejected"
    };
    say!(
        out,
        "{verb} from {library} {version} into {}",
        style.bold(&dir)
    );
    for group in &groups {
        say!(out, "  {}", style.cyan(&group.components.join(", ")));
    }
    if !skipped.is_empty() {
        say!(
            out,
            "  {}",
            style.dim(&format!("already ejected: {}", skipped.join(", ")))
        );
    }
    say!(out, "  {} files", planned.len());
    for path in &kept {
        say!(
            out,
            "  {}",
            style.dim(&format!("kept {path}, which the app has changed"))
        );
    }
    for path in &conflicts {
        say!(
            out,
            "  {} {path} was changed in the app: the new version is beside it as {path}{MERGE_SUFFIX}",
            style.yellow("merge by hand:")
        );
    }
    say!(out);
    say!(out, "Next steps");
    say!(out, "  {}", channel.next_step(&dir, &compose_package));
    if let Some(caveat) = &caveat {
        say!(out);
        say!(out, "{} {caveat}", style.yellow("Before you build:"));
    }
    Ok(result)
}

// ---------------------------------------------------------------- diff & upgrade

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum EjectChange {
    Add,
    Update,
    Delete,
    Conflict,
    Kept,
}

impl EjectChange {
    const fn letter(self) -> char {
        match self {
            Self::Add => 'A',
            Self::Update => 'M',
            Self::Delete => 'D',
            Self::Conflict => 'C',
            Self::Kept => 'K',
        }
    }

    const fn label(self) -> &'static str {
        match self {
            Self::Add => "add",
            Self::Update => "update",
            Self::Delete => "delete",
            Self::Conflict => "conflict",
            Self::Kept => "kept",
        }
    }
}

struct PlannedChange {
    path: String,
    change: EjectChange,
    from_version: Option<String>,
    ours: Option<String>,
    new: Option<String>,
}

struct EjectUpgradePlan {
    library: String,
    installed: String,
    changes: Vec<PlannedChange>,
    own: Vec<String>,
}

/// Renders the complete expected file map for all components currently recorded in `record`.
fn render_desired_files(
    project: &Path,
    record: &Record,
) -> Result<(String, BTreeMap<String, String>)> {
    match target_library_named(&record.library)? {
        TargetLibrary::Js(library) => {
            let package = Package::find(project, library)?;
            let manifest = &package.manifest;
            let has_styles = !manifest.styles.is_empty();
            let uses_prefix = manifest.prefix.is_some() || has_styles;
            let ejected: BTreeSet<&str> = record.components.keys().map(String::as_str).collect();
            let mut desired = BTreeMap::new();

            let mut active_groups: Vec<&Group> = Vec::new();
            for group in &manifest.groups {
                if group
                    .components
                    .iter()
                    .any(|component| ejected.contains(component.as_str()))
                {
                    active_groups.push(group);
                }
            }
            for group in &active_groups {
                for file in &group.files {
                    let copied = package.copy(&file.path)?;
                    let mut text = if uses_prefix {
                        copied.replace(PREFIX, &record.prefix)
                    } else {
                        copied
                    };
                    for import in &file.imports {
                        if ejected.contains(import.component.as_str()) {
                            continue;
                        }
                        let line = format!("{}\n", import.local);
                        if !text.contains(&line) {
                            return Err(Error::Message(format!(
                                "{} {} is damaged: its copy of {} has no line {}",
                                package.library, manifest.version, file.path, import.local
                            )));
                        }
                        text = text.replacen(&line, &format!("{}\n", import.library), 1);
                    }
                    desired.insert(
                        file.path.clone(),
                        merge_library_imports(&text, &package.library, &package.base),
                    );
                }
            }
            if !active_groups.is_empty() {
                for path in &manifest.support {
                    let copied = package.copy(path)?;
                    let text = if uses_prefix {
                        copied.replace(PREFIX, &record.prefix)
                    } else {
                        copied
                    };
                    desired.insert(path.clone(), text);
                }
                if has_styles {
                    let sheets: Vec<&str> = manifest
                        .styles
                        .iter()
                        .map(String::as_str)
                        .filter(|sheet| desired.contains_key(*sheet))
                        .collect();
                    let mut text = format!(
                        "/*\n * Written by `xds eject`, which writes it again when it ejects a \
                         component: import it once\n * in the app's stylesheet, after Tailwind \
                         CSS. The stylesheets of the ejected\n * components, in the order of \
                         {}'s stylesheet.\n */\n",
                        package.library
                    );
                    for sheet in sheets {
                        let _ = writeln!(text, "@import \"./{sheet}\";");
                    }
                    desired.insert(STYLES.to_owned(), text);
                }
            }
            Ok((manifest.version.clone(), desired))
        }
        TargetLibrary::Native(channel) => {
            let catalog = NativeCatalog::load(channel)?;
            let ejected: BTreeSet<String> = record.components.keys().cloned().collect();
            let compose_package = if record.package.is_empty() {
                eject_native::default_compose_package(&record.dir)
            } else {
                record.package.clone()
            };
            let rendered = catalog.render_ejected(&ejected, &compose_package)?;
            let mut desired = BTreeMap::new();
            for (path, text) in rendered.component_files {
                desired.insert(path, text);
            }
            for (path, text) in rendered.support_files {
                desired.insert(path, text);
            }
            if let Some((path, text)) = rendered.index {
                desired.insert(path, text);
            }
            Ok((eject_native::VERSION.to_owned(), desired))
        }
    }
}

fn compute_upgrade_plan(project: &Path, record: &Record) -> Result<EjectUpgradePlan> {
    let (installed, desired) = render_desired_files(project, record)?;
    let directory = project.join(&record.dir);
    let paths: BTreeSet<&String> = record.files.keys().chain(desired.keys()).collect();

    let mut changes = Vec::new();
    let mut own = Vec::new();

    for path in paths {
        let recorded = record.files.get(path);
        let after = desired.get(path);
        let ours_bytes = fs::read(directory.join(path)).ok();
        let ours_str = ours_bytes
            .as_ref()
            .and_then(|bytes| String::from_utf8(lf(bytes)).ok());
        let ours_hash = ours_bytes.as_ref().map(|bytes| sha256(bytes));
        let after_hash = after.map(|text| sha256(text.as_bytes()));

        let change = match (recorded, after, &ours_hash) {
            (_, Some(_), Some(ours_h)) if after_hash.as_deref() == Some(ours_h.as_str()) => None,
            (Some(rec), Some(_), Some(ours_h)) if *ours_h == rec.sha256 => {
                Some(EjectChange::Update)
            }
            (Some(rec), Some(_), Some(_)) if after_hash.as_deref() == Some(rec.sha256.as_str()) => {
                own.push(path.clone());
                None
            }
            (Some(rec), Some(_), None) if after_hash.as_deref() == Some(rec.sha256.as_str()) => {
                None
            }
            (None, Some(_), None) => Some(EjectChange::Add),
            (_, Some(_), _) => Some(EjectChange::Conflict),
            (Some(rec), None, Some(ours_h)) if *ours_h == rec.sha256 => Some(EjectChange::Delete),
            (Some(_), None, Some(_)) => Some(EjectChange::Kept),
            (_, None, None) | (None, None, Some(_)) => None,
        };

        if let Some(change) = change {
            changes.push(PlannedChange {
                path: path.clone(),
                change,
                from_version: recorded.map(|rec| rec.version.clone()),
                ours: ours_str,
                new: after.filter(|_| change != EjectChange::Kept).cloned(),
            });
        }
    }

    Ok(EjectUpgradePlan {
        library: record.library.clone(),
        installed,
        changes,
        own,
    })
}

/// `xds eject diff`: compares ejected copies on disk with the installed library (or CLI) version.
pub fn diff(args: &DiffArgs, out: Out) -> Result<Value> {
    let project = args.project.clone().unwrap_or_else(|| PathBuf::from("."));
    let Some(record) = Record::read(&project)? else {
        return Err(Error::Message(format!(
            "Nothing was ejected in {}. Run `xds eject <component>` first.",
            project.display()
        )));
    };
    let plan = compute_upgrade_plan(&project, &record)?;

    let entries: Vec<Value> = plan
        .changes
        .iter()
        .map(|planned| {
            let unified = if args.name_only {
                None
            } else {
                let before = planned.ours.as_deref().unwrap_or("");
                let after = planned.new.as_deref().unwrap_or("");
                Some(
                    TextDiff::from_lines(before, after)
                        .unified_diff()
                        .header(
                            &format!("a/{}", planned.path),
                            &format!("b/{}", planned.path),
                        )
                        .to_string(),
                )
            };
            json!({
                "path": planned.path,
                "change": planned.change.label(),
                "fromVersion": planned.from_version,
                "toVersion": plan.installed,
                "diff": unified,
            })
        })
        .collect();

    let result = json!({
        "library": plan.library,
        "dir": record.dir,
        "installed": plan.installed,
        "changes": entries,
        "own": plan.own,
    });
    if out.json {
        return Ok(result);
    }

    let style = out.style;
    if plan.changes.is_empty() {
        say!(
            out,
            "Ejected copies in {} are up to date with {} {}.",
            style.bold(&record.dir),
            plan.library,
            plan.installed
        );
        if !plan.own.is_empty() {
            say!(
                out,
                "  {}",
                style.dim(&format!("your changes kept: {}", plan.own.join(", ")))
            );
        }
        return Ok(result);
    }

    say!(
        out,
        "Differences in {} against {} {}",
        style.bold(&record.dir),
        plan.library,
        plan.installed
    );
    for planned in &plan.changes {
        let letter = planned.change.letter().to_string();
        let colored = match planned.change {
            EjectChange::Add => style.green(&letter),
            EjectChange::Update => style.cyan(&letter),
            EjectChange::Delete => style.red(&letter),
            EjectChange::Conflict | EjectChange::Kept => style.yellow(&letter),
        };
        say!(out, "  {colored} {}", planned.path);
        if !args.name_only {
            let before = planned.ours.as_deref().unwrap_or("");
            let after = planned.new.as_deref().unwrap_or("");
            let text_diff = TextDiff::from_lines(before, after);
            for hunk in text_diff.unified_diff().iter_hunks() {
                say!(out, "    {}", style.cyan(&hunk.header().to_string()));
                for change in hunk.iter_changes() {
                    let line = change.value().trim_end_matches('\n');
                    match change.tag() {
                        ChangeTag::Delete => say!(out, "    {}", style.red(&format!("-{line}"))),
                        ChangeTag::Insert => say!(out, "    {}", style.green(&format!("+{line}"))),
                        ChangeTag::Equal => say!(out, "     {line}"),
                    }
                }
            }
        }
    }
    if !plan.own.is_empty() {
        say!(
            out,
            "  {}",
            style.dim(&format!("your changes kept: {}", plan.own.join(", ")))
        );
    }
    Ok(result)
}

/// `xds eject upgrade`: brings ejected copies up to the installed library (or CLI) version.
pub fn upgrade(args: &UpgradeArgs, out: Out) -> Result<Value> {
    let project = args.project.clone().unwrap_or_else(|| PathBuf::from("."));
    let Some(mut record) = Record::read(&project)? else {
        return Err(Error::Message(format!(
            "Nothing was ejected in {}. Run `xds eject <component>` first.",
            project.display()
        )));
    };
    let plan = compute_upgrade_plan(&project, &record)?;
    let directory = project.join(&record.dir);

    let names = |kind: EjectChange| -> Vec<&str> {
        plan.changes
            .iter()
            .filter(|planned| planned.change == kind)
            .map(|planned| planned.path.as_str())
            .collect()
    };

    if !args.dry_run {
        fs::create_dir_all(&directory).context(directory.display())?;
        for planned in &plan.changes {
            match (planned.change, &planned.new) {
                (EjectChange::Add | EjectChange::Update, Some(text)) => {
                    let target = directory.join(&planned.path);
                    if let Some(parent) = target.parent() {
                        fs::create_dir_all(parent).context(parent.display())?;
                    }
                    fs::write(&target, text).context(target.display())?;
                    record.files.insert(
                        planned.path.clone(),
                        Written {
                            version: plan.installed.clone(),
                            sha256: sha256(text.as_bytes()),
                        },
                    );
                }
                (EjectChange::Conflict, Some(text)) => {
                    let write_path = if args.force {
                        planned.path.clone()
                    } else {
                        format!("{}{MERGE_SUFFIX}", planned.path)
                    };
                    let target = directory.join(&write_path);
                    if let Some(parent) = target.parent() {
                        fs::create_dir_all(parent).context(parent.display())?;
                    }
                    fs::write(&target, text).context(target.display())?;
                    record.files.insert(
                        planned.path.clone(),
                        Written {
                            version: plan.installed.clone(),
                            sha256: sha256(text.as_bytes()),
                        },
                    );
                }
                (EjectChange::Delete, _) => {
                    let target = directory.join(&planned.path);
                    if target.exists() {
                        fs::remove_file(&target).context(target.display())?;
                    }
                    record.files.remove(&planned.path);
                }
                _ => {}
            }
        }
        for version in record.components.values_mut() {
            version.clone_from(&plan.installed);
        }
        let record_path = project.join(RECORD);
        fs::write(&record_path, record.text()).context(record_path.display())?;
    }

    let added = names(EjectChange::Add);
    let updated = names(EjectChange::Update);
    let deleted = names(EjectChange::Delete);
    let conflicts = names(EjectChange::Conflict);
    let kept = names(EjectChange::Kept);

    let result = json!({
        "dryRun": args.dry_run,
        "force": args.force,
        "library": plan.library,
        "dir": record.dir,
        "installed": plan.installed,
        "added": added,
        "updated": updated,
        "deleted": deleted,
        "conflicts": conflicts,
        "kept": kept,
        "own": plan.own,
    });
    if out.json {
        return Ok(result);
    }

    let style = out.style;
    let verb = if args.dry_run {
        "Would upgrade"
    } else {
        "Upgraded"
    };
    say!(
        out,
        "{verb} ejected copies in {} to {} {}",
        style.bold(&record.dir),
        plan.library,
        plan.installed
    );
    if plan.changes.is_empty() {
        say!(out, "  Everything is already up to date.");
    }
    for path in &added {
        say!(out, "  {} {path}", style.green("added:"));
    }
    for path in &updated {
        say!(out, "  {} {path}", style.cyan("updated:"));
    }
    for path in &deleted {
        say!(out, "  {} {path}", style.red("removed:"));
    }
    for path in &conflicts {
        if args.force {
            say!(
                out,
                "  {} {path} (overwritten with --force)",
                style.yellow("replaced:")
            );
        } else {
            say!(
                out,
                "  {} {path} was changed in the app: the new version is beside it as \
                 {path}{MERGE_SUFFIX}",
                style.yellow("merge by hand:")
            );
        }
    }
    for path in &kept {
        say!(
            out,
            "  {}",
            style.dim(&format!(
                "kept {path} (removed upstream, modified in the app)"
            ))
        );
    }
    if !plan.own.is_empty() {
        say!(
            out,
            "  {}",
            style.dim(&format!("your changes kept: {}", plan.own.join(", ")))
        );
    }
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;

    const REACT: &str = "@xds/react";
    const REACT_BASE: &str = "@xds/react/base";

    #[test]
    fn makes_a_prefix_from_the_package_name() {
        assert_eq!(
            prefix_from_package("@acme-co/web-app").as_deref(),
            Some("webapp")
        );
        assert_eq!(prefix_from_package("Orbit").as_deref(), Some("orbit"));
        assert_eq!(prefix_from_package("2048-game"), None);
        assert_eq!(prefix_from_package("xds"), None);
    }

    #[test]
    fn keeps_the_copies_inside_the_app() {
        assert_eq!(
            normalize_dir(Path::new("./src/ui")).ok().as_deref(),
            Some("src/ui")
        );
        normalize_dir(Path::new("../shared")).unwrap_err();
        normalize_dir(Path::new(".")).unwrap_err();
        normalize_dir(&std::path::absolute("copies").expect("a path")).unwrap_err();
        #[cfg(windows)]
        for dir in [r"\copies", "C:copies"] {
            normalize_dir(Path::new(dir)).unwrap_err();
        }
    }

    #[test]
    fn a_file_the_package_lists_has_to_stay_inside_the_copies() {
        for path in ["Button.tsx", "parts.ts", "styles/button.css"] {
            assert!(inside(path), "{path}");
        }
        for path in [
            "",
            "../App.tsx",
            "styles/../../App.tsx",
            "/etc/passwd",
            "./Button.tsx",
            "styles//button.css",
            r"..\App.tsx",
            "C:App.tsx",
        ] {
            assert!(!inside(path), "{path}");
        }
    }

    #[test]
    fn a_copy_with_crlf_line_ends_holds_what_was_written() {
        assert_eq!(sha256(b"a\r\nb\r\n"), sha256(b"a\nb\n"));
        assert_ne!(sha256(b"a\rb"), sha256(b"ab"), "a lone CR is text");
    }

    /// An app with a package that has two components to eject: Card, with a stylesheet, and
    /// Divider, without one.
    fn app() -> tempfile::TempDir {
        let temp = tempfile::tempdir().expect("a temporary directory");
        let write = |path: &str, text: &str| {
            let path = temp.path().join(path);
            fs::create_dir_all(path.parent().expect("a parent")).expect("a directory");
            fs::write(path, text).expect("a file");
        };
        write(
            "package.json",
            r#"{ "name": "shop", "dependencies": { "@xds/react": "1" }, "devDependencies": { "tailwindcss": "4" } }"#,
        );
        let package = format!("node_modules/{REACT}");
        write(
            &format!("{package}/package.json"),
            r#"{ "version": "1.0.0" }"#,
        );
        let manifest = json!({
            "format": FORMAT,
            "library": REACT,
            "version": "1.0.0",
            "prefix": PREFIX,
            "support": ["parts.ts", "base.css"],
            "styles": ["base.css", "card.css"],
            "groups": [
                {
                    "components": ["Card"],
                    "files": [{ "path": "Card.tsx", "imports": [] }, { "path": "card.css", "imports": [] }],
                    "dependencies": {},
                },
                {
                    "components": ["Divider"],
                    "files": [{ "path": "Divider.tsx", "imports": [] }],
                    "dependencies": {},
                },
            ],
        });
        write(
            &format!("{package}/eject/manifest.json"),
            &manifest.to_string(),
        );
        for (path, text) in [
            ("Card.tsx", "export const Card = \"{{prefix}}-card\";\n"),
            ("card.css", ".{{prefix}}-card {}\n"),
            (
                "Divider.tsx",
                "export const Divider = \"{{prefix}}-divider\";\n",
            ),
            ("parts.ts", "export const PREFIX = \"{{prefix}}\";\n"),
            ("base.css", "[class^=\"{{prefix}}-\"] {}\n"),
        ] {
            write(&format!("{package}/eject/files/{path}"), text);
        }
        temp
    }

    fn eject(project: &Path, components: &[&str]) -> Value {
        let args = Args {
            components: components.iter().map(|name| (*name).to_owned()).collect(),
            project: Some(project.to_path_buf()),
            ..Args::default()
        };
        run(&args, Out::plain()).expect("eject succeeds")
    }

    fn states(project: &Path) -> BTreeMap<String, String> {
        let package = Package::find(project, REACT).expect("the package");
        let record = Record::read(project).expect("a record");
        let listed = list_common(
            project,
            &package.library,
            &package.manifest.version,
            record.as_ref(),
            Out::plain(),
        );
        listed["files"]
            .as_array()
            .expect("files")
            .iter()
            .map(|file| {
                (
                    file["path"].as_str().expect("a path").to_owned(),
                    file["state"].as_str().expect("a state").to_owned(),
                )
            })
            .collect()
    }

    #[test]
    fn writes_the_copies_under_the_apps_prefix_and_records_them() {
        let temp = app();
        let project = temp.path();
        eject(project, &["card"]);
        let dir = project.join(DEFAULT_DIR);
        assert_eq!(
            fs::read_to_string(dir.join("card.css")).expect("the stylesheet"),
            format!("{}.shop-card {{}}\n", header_of(&dir.join("card.css")))
        );
        let styles = fs::read_to_string(dir.join(STYLES)).expect("the index");
        assert!(styles.ends_with("@import \"./base.css\";\n@import \"./card.css\";\n"));
        assert!(states(project).values().all(|state| state == "unchanged"));
    }

    #[test]
    fn a_checkout_with_crlf_line_ends_changes_no_copy() {
        let temp = app();
        let project = temp.path();
        eject(project, &["Card"]);
        let dir = project.join(DEFAULT_DIR);
        for path in ["Card.tsx", "parts.ts", STYLES] {
            let text = fs::read_to_string(dir.join(path)).expect("a copy");
            fs::write(dir.join(path), text.replace('\n', "\r\n")).expect("rewritten");
        }
        assert!(states(project).values().all(|state| state == "unchanged"));
        let result = eject(project, &["Divider"]);
        assert_eq!(result["conflicts"], json!([]));
        assert_eq!(result["kept"], json!([]));
    }

    #[test]
    fn a_stylesheet_index_the_app_changed_is_merged_only_when_it_has_more_to_import() {
        let temp = app();
        let project = temp.path();
        eject(project, &["Divider"]);
        let dir = project.join(DEFAULT_DIR);
        let index = dir.join(STYLES);
        let mut text = fs::read_to_string(&index).expect("the index");
        text.push_str("@import \"./mine.css\";\n");
        fs::write(&index, &text).expect("changed");

        // Card brings a stylesheet: the index has to import it, and the app merges.
        let result = eject(project, &["Card"]);
        assert_eq!(result["conflicts"], json!([STYLES]));
        let merged = fs::read_to_string(dir.join(format!("{STYLES}{MERGE_SUFFIX}"))).expect("new");
        assert!(merged.contains("./card.css"));
        assert_eq!(fs::read_to_string(&index).expect("kept"), text);
        fs::remove_file(dir.join(format!("{STYLES}{MERGE_SUFFIX}"))).expect("merged");

        // Nothing more to import: the app's index stays, and no merge is asked for again.
        let mut args = Args {
            components: vec!["Divider".to_owned()],
            project: Some(project.to_path_buf()),
            force: true,
            ..Args::default()
        };
        let result = run(&args, Out::plain()).expect("eject succeeds");
        assert_eq!(result["conflicts"], json!([]));
        assert!(!dir.join(format!("{STYLES}{MERGE_SUFFIX}")).exists());
        assert_eq!(states(project)[STYLES], "changed");

        args.dir = Some(PathBuf::from("../elsewhere"));
        run(&args, Out::plain()).unwrap_err();
    }

    /// The comment `xds eject` starts a copy with.
    fn header_of(path: &Path) -> String {
        let text = fs::read_to_string(path).expect("a copy");
        let end = text.find("*/\n").map_or(0, |index| index + 3);
        text[..end].to_owned()
    }

    #[test]
    fn merges_the_imports_from_the_library_and_its_base() {
        let text = "import { useDefaults, type RootProps } from \"@xds/react/base\";\n\
                    import type { ReactNode } from \"react\";\n\
                    import { Icon } from \"@xds/react\";\n\
                    import { classes } from \"./parts.ts\";\n\
                    import { Spinner } from \"@xds/react\";\n\
                    import { PlaceRow } from \"@xds/react/base\";\n\
                    \n\
                    export function Button() {}\n";
        assert_eq!(
            merge_library_imports(text, REACT, REACT_BASE),
            "import { PlaceRow, type RootProps, useDefaults } from \"@xds/react/base\";\n\
             import type { ReactNode } from \"react\";\n\
             import { Icon, Spinner } from \"@xds/react\";\n\
             import { classes } from \"./parts.ts\";\n\
             \n\
             export function Button() {}\n"
        );
    }

    #[test]
    fn merges_a_statement_that_spans_lines() {
        let text = "import {\n  usePresence,\n  type RootProps,\n} from \"@xds/react/base\";\n\
                    import { TooltipBeside } from \"@xds/react/base\";\n";
        assert_eq!(
            merge_library_imports(text, REACT, REACT_BASE),
            "import { type RootProps, TooltipBeside, usePresence } from \"@xds/react/base\";\n"
        );
    }

    #[test]
    fn merges_the_imports_of_each_script_of_a_component_apart() {
        // A Svelte component's module script and instance script are two scopes, and indented.
        let text = "<script module lang=\"ts\">\n  import type { RootProps } from \"@xds/svelte/base\";\n</script>\n\n\
                    <script lang=\"ts\">\n  import { useDefaults } from \"@xds/svelte/base\";\n  \
                    import { Icon } from \"@xds/svelte\";\n  import { useLabels } from \"@xds/svelte/base\";\n  \
                    import { Spinner } from \"@xds/svelte\";\n</script>\n";
        assert_eq!(
            merge_library_imports(text, "@xds/svelte", "@xds/svelte/base"),
            "<script module lang=\"ts\">\n  import type { RootProps } from \"@xds/svelte/base\";\n</script>\n\n\
             <script lang=\"ts\">\n  import { useDefaults, useLabels } from \"@xds/svelte/base\";\n  \
             import { Icon, Spinner } from \"@xds/svelte\";\n</script>\n"
        );
    }

    #[test]
    fn copies_from_the_library_the_app_depends_on() {
        let empty = tempfile::tempdir().expect("tempdir");
        let app = |dependencies: Value| json!({ "dependencies": dependencies });
        let chosen = |app: &Value, asked: Option<&str>| {
            choose_target_library(empty.path(), Some(app), asked, None)
                .map(TargetLibrary::library_id)
        };
        assert_eq!(
            chosen(&app(json!({ "@xds/vue": "1" })), None).ok(),
            Some("@xds/vue")
        );
        let both = app(json!({ "@xds/react": "1", "@xds/svelte": "1" }));
        let Err(Error::Message(message)) = chosen(&both, None) else {
            panic!("two libraries need --library");
        };
        assert!(message.contains("--library"), "{message}");
        assert_eq!(chosen(&both, Some("svelte")).ok(), Some("@xds/svelte"));
        chosen(&app(json!({})), None).unwrap_err();
        chosen(&both, Some("angular")).unwrap_err();
        // An app keeps the library it ejected from.
        let record = Record {
            library: "@xds/solid".to_owned(),
            ..Record::default()
        };
        assert_eq!(
            choose_target_library(empty.path(), Some(&both), None, Some(&record))
                .map(TargetLibrary::library_id)
                .ok(),
            Some("@xds/solid")
        );
        choose_target_library(empty.path(), Some(&both), Some("react"), Some(&record)).unwrap_err();
    }

    #[test]
    fn leaves_one_statement_alone() {
        let text = "import { Icon } from \"@xds/react\";\nimport { x } from \"./x.ts\";\n";
        assert_eq!(merge_library_imports(text, REACT, REACT_BASE), text);
    }

    #[test]
    fn sorts_names_as_the_library_does() {
        let mut names = vec![
            "afterAnimations",
            "AvatarSize",
            "AVATAR_SIZE",
            "buttonClass",
        ];
        names.sort_by(|a, b| compare_names(a, b));
        assert_eq!(
            names,
            [
                "AVATAR_SIZE",
                "AvatarSize",
                "afterAnimations",
                "buttonClass"
            ]
        );
    }

    #[test]
    fn ejects_from_react_native_without_prefix_or_stylesheets() {
        let temp = tempfile::tempdir().expect("a temporary directory");
        let write = |path: &str, text: &str| {
            let path = temp.path().join(path);
            fs::create_dir_all(path.parent().expect("a parent")).expect("a directory");
            fs::write(path, text).expect("a file");
        };
        write(
            "package.json",
            r#"{ "name": "2048-mobile", "dependencies": { "@xds/react-native": "1.3.0" } }"#,
        );
        write(
            "node_modules/@xds/react-native/package.json",
            r#"{ "name": "@xds/react-native", "version": "1.3.0" }"#,
        );
        write(
            "node_modules/@xds/react-native/eject/manifest.json",
            r#"{
              "format": 1,
              "library": "@xds/react-native",
              "base": "@xds/react-native/base",
              "version": "1.3.0",
              "support": [],
              "styles": [],
              "groups": [
                {
                  "components": ["Avatar"],
                  "files": [{ "path": "Avatar.tsx", "imports": [] }],
                  "dependencies": {}
                },
                {
                  "components": ["AvatarStack"],
                  "files": [{
                    "path": "AvatarStack.tsx",
                    "imports": [{
                      "component": "Avatar",
                      "local": "import { Avatar, avatarSize } from \"./Avatar\";",
                      "library": "import { Avatar } from \"@xds/react-native\";\nimport { avatarSize } from \"@xds/react-native/base\";"
                    }]
                  }],
                  "dependencies": {}
                }
              ]
            }"#,
        );
        write(
            "node_modules/@xds/react-native/eject/files/Avatar.tsx",
            "import { useColors } from \"@xds/react-native/base\";\nexport function Avatar() { return useColors; }\n",
        );
        write(
            "node_modules/@xds/react-native/eject/files/AvatarStack.tsx",
            "import { useTheme } from \"@xds/react-native/base\";\nimport { Avatar, avatarSize } from \"./Avatar\";\nexport function AvatarStack() { return [useTheme, Avatar, avatarSize]; }\n",
        );

        let out = Out::new(crate::style::Style::detect(true), true);
        // Passing --prefix for a library without CSS class prefixes is rejected.
        run(
            &Args {
                components: vec!["AvatarStack".to_owned()],
                project: Some(temp.path().to_path_buf()),
                prefix: Some("mobile".to_owned()),
                ..Args::default()
            },
            out,
        )
        .unwrap_err();

        // Ejecting without --prefix succeeds even when the package name cannot make a CSS prefix.
        let report = run(
            &Args {
                components: vec!["AvatarStack".to_owned()],
                project: Some(temp.path().to_path_buf()),
                ..Args::default()
            },
            out,
        )
        .expect("react-native eject succeeds");
        assert_eq!(report["library"], "@xds/react-native");
        assert!(report["prefix"].is_null(), "{report}");
        assert!(report["stylesheet"].is_null(), "{report}");
        assert!(report["tailwind"].is_null(), "{report}");
        assert!(!temp.path().join("src/components/xds/styles.css").exists());

        // Cross-component imports split cleanly across @xds/react-native and @xds/react-native/base and merge.
        let copy = fs::read_to_string(temp.path().join("src/components/xds/AvatarStack.tsx"))
            .expect("copied file");
        assert!(
            copy.contains("import { avatarSize, useTheme } from \"@xds/react-native/base\";"),
            "{copy}"
        );
        assert!(
            copy.contains("import { Avatar } from \"@xds/react-native\";"),
            "{copy}"
        );

        // Record omits prefix, and --list works cleanly.
        let record_text = fs::read_to_string(temp.path().join(RECORD)).expect("record");
        assert!(!record_text.contains("\"prefix\""), "{record_text}");
        let listed = run(
            &Args {
                list: true,
                project: Some(temp.path().to_path_buf()),
                ..Args::default()
            },
            out,
        )
        .expect("list succeeds");
        assert!(listed["prefix"].is_null(), "{listed}");
        assert_eq!(listed["components"][0]["name"], "AvatarStack");
        assert_eq!(listed["files"][0]["state"], "unchanged");
    }

    #[test]
    fn eject_diff_and_upgrade_handle_updates_own_edits_and_conflicts() {
        let temp = app();
        let project = temp.path();
        eject(project, &["Card", "Divider"]);
        let dir = project.join(DEFAULT_DIR);

        // Customize Divider.tsx locally; leave Card.tsx untouched; customize card.css too.
        fs::write(
            dir.join("Divider.tsx"),
            "export function Divider() { return 'mine'; }\n",
        )
        .expect("edit divider");
        fs::write(dir.join("card.css"), ".shop-card { color: red; }\n").expect("edit css");

        // Simulate upgrading @xds/react from 1.0.0 -> 1.1.0 where Card.tsx and card.css changed,
        // while Divider.tsx stayed the same upstream.
        let pkg = project.join("node_modules/@xds/react");
        let manifest_text = fs::read_to_string(pkg.join("eject/manifest.json"))
            .expect("manifest")
            .replace("\"1.0.0\"", "\"1.1.0\"");
        fs::write(pkg.join("eject/manifest.json"), manifest_text).expect("bump manifest");
        fs::write(
            pkg.join("eject/files/Card.tsx"),
            "export function Card() { return 'v1.1'; }\n",
        )
        .expect("bump card");
        fs::write(
            pkg.join("eject/files/card.css"),
            ".{{prefix}}-card { padding: 8px; }\n",
        )
        .expect("bump css");

        // `eject diff` reports Card.tsx as update, card.css as conflict, Divider.tsx as own.
        let diff_out = diff(
            &DiffArgs {
                project: Some(project.to_path_buf()),
                name_only: false,
            },
            Out::new(crate::style::Style::plain(), true),
        )
        .expect("diff succeeds");
        assert_eq!(diff_out["installed"], "1.1.0");
        assert_eq!(diff_out["own"], json!(["Divider.tsx"]));
        let changes = diff_out["changes"].as_array().expect("changes");
        let by_path: BTreeMap<&str, &str> = changes
            .iter()
            .map(|entry| {
                (
                    entry["path"].as_str().expect("path"),
                    entry["change"].as_str().expect("change"),
                )
            })
            .collect();
        assert_eq!(by_path.get("Card.tsx"), Some(&"update"));
        assert_eq!(by_path.get("card.css"), Some(&"conflict"));
        assert!(
            changes
                .iter()
                .find(|entry| entry["path"] == "Card.tsx")
                .and_then(|entry| entry["diff"].as_str())
                .is_some_and(|text| text.contains("+export function Card() { return 'v1.1'; }"))
        );

        // `--dry-run` writes nothing.
        let dry = upgrade(
            &UpgradeArgs {
                project: Some(project.to_path_buf()),
                dry_run: true,
                force: false,
            },
            Out::new(crate::style::Style::plain(), true),
        )
        .expect("dry run upgrade");
        assert_eq!(dry["updated"], json!(["Card.tsx"]));
        assert_eq!(dry["conflicts"], json!(["card.css"]));
        assert!(!dir.join("card.css.xds-new").exists());

        // Real upgrade updates Card.tsx, keeps Divider.tsx & card.css, writes card.css.xds-new.
        let applied = upgrade(
            &UpgradeArgs {
                project: Some(project.to_path_buf()),
                dry_run: false,
                force: false,
            },
            Out::new(crate::style::Style::plain(), true),
        )
        .expect("upgrade succeeds");
        assert_eq!(applied["updated"], json!(["Card.tsx"]));
        assert_eq!(applied["conflicts"], json!(["card.css"]));
        assert_eq!(applied["own"], json!(["Divider.tsx"]));
        assert_eq!(
            fs::read_to_string(dir.join("Card.tsx")).expect("updated card"),
            "export function Card() { return 'v1.1'; }\n"
        );
        assert_eq!(
            fs::read_to_string(dir.join("Divider.tsx")).expect("kept divider"),
            "export function Divider() { return 'mine'; }\n"
        );
        assert_eq!(
            fs::read_to_string(dir.join("card.css")).expect("kept css"),
            ".shop-card { color: red; }\n"
        );
        assert_eq!(
            fs::read_to_string(dir.join("card.css.xds-new")).expect("merge file"),
            ".shop-card { padding: 8px; }\n"
        );

        // Second diff shows no pending changes (card.css now recorded at 1.1.0 offer -> own).
        let after_diff = diff(
            &DiffArgs {
                project: Some(project.to_path_buf()),
                name_only: true,
            },
            Out::new(crate::style::Style::plain(), true),
        )
        .expect("second diff");
        assert_eq!(after_diff["changes"], json!([]));
        assert_eq!(after_diff["own"], json!(["Divider.tsx", "card.css"]));
    }

    #[test]
    fn ejects_swift_flutter_compose_and_gpui_with_auto_detection_and_upgrade() {
        let out = Out::new(crate::style::Style::plain(), true);

        // 1. SwiftUI: auto-detected from Package.swift, no package.json needed.
        let swift_app = tempfile::tempdir().expect("swift temp");
        fs::write(
            swift_app.path().join("Package.swift"),
            "// swift-tools-version: 6.0\n// depends on XdsUI\n",
        )
        .expect("Package.swift");
        let swift_res = run(
            &Args {
                components: vec!["Badge".to_owned()],
                project: Some(swift_app.path().to_path_buf()),
                ..Args::default()
            },
            out,
        )
        .expect("swift eject");
        assert_eq!(swift_res["library"], "XdsUI");
        assert!(swift_res["caveat"].is_null(), "{}", swift_res["caveat"]);
        assert_eq!(swift_res["dir"], "Sources/Components/Xds");
        let badge_swift =
            fs::read_to_string(swift_app.path().join("Sources/Components/Xds/Badge.swift"))
                .expect("Badge.swift");
        assert!(badge_swift.contains("import XdsUI"), "{badge_swift}");
        assert!(
            badge_swift.contains("public struct XdsBadge"),
            "{badge_swift}"
        );
        assert!(!badge_swift.contains("Acme"), "{badge_swift}");
        assert!(!badge_swift.contains("acme"), "{badge_swift}");

        // --prefix and --package are rejected on Swift.
        run(
            &Args {
                components: vec!["Button".to_owned()],
                project: Some(swift_app.path().to_path_buf()),
                prefix: Some("app".to_owned()),
                ..Args::default()
            },
            out,
        )
        .unwrap_err();
        run(
            &Args {
                components: vec!["Button".to_owned()],
                project: Some(swift_app.path().to_path_buf()),
                package: Some("com.example.ui".to_owned()),
                ..Args::default()
            },
            out,
        )
        .unwrap_err();

        // 2. Flutter: auto-detected from pubspec.yaml, shared file + support file + barrel.
        let flutter_app = tempfile::tempdir().expect("flutter temp");
        fs::write(
            flutter_app.path().join("pubspec.yaml"),
            "name: demo\ndependencies:\n  xds_ui: ^1.5.0\n",
        )
        .expect("pubspec.yaml");
        let flutter_res = run(
            &Args {
                components: vec!["Button".to_owned()],
                project: Some(flutter_app.path().to_path_buf()),
                ..Args::default()
            },
            out,
        )
        .expect("flutter eject");
        assert_eq!(flutter_res["library"], "xds_ui");
        assert!(flutter_res["caveat"].is_null());
        assert_eq!(
            flutter_res["ejected"][0]["components"],
            json!(["Button", "IconButton"])
        );
        let button_dart =
            fs::read_to_string(flutter_app.path().join("lib/components/xds/button.dart"))
                .expect("button.dart");
        assert!(
            button_dart.contains("import 'package:xds_ui/xds_ui.dart' hide "),
            "{button_dart}"
        );
        assert!(!button_dart.contains("Acme"), "{button_dart}");
        assert!(
            flutter_app
                .path()
                .join("lib/components/xds/pressable.dart")
                .is_file()
        );
        let barrel = fs::read_to_string(
            flutter_app
                .path()
                .join("lib/components/xds/components.dart"),
        )
        .expect("components.dart");
        assert!(barrel.contains("export 'button.dart';"), "{barrel}");

        // 3. Compose: auto-detected from build.gradle.kts, custom --package, shared Card/Divider.
        let compose_app = tempfile::tempdir().expect("compose temp");
        fs::write(
            compose_app.path().join("build.gradle.kts"),
            "dependencies { implementation(\"io.github.kjmin-dev:xds-ui:1.5.0\") }\n",
        )
        .expect("build.gradle.kts");
        let compose_res = run(
            &Args {
                components: vec!["Card".to_owned()],
                project: Some(compose_app.path().to_path_buf()),
                package: Some("com.demo.ui".to_owned()),
                ..Args::default()
            },
            out,
        )
        .expect("compose eject");
        assert_eq!(compose_res["library"], "io.github.kjmin-dev:xds-ui");
        // The app hears that the copy is one to adapt.
        assert!(compose_res["caveat"].is_string());
        assert_eq!(compose_res["package"], "com.demo.ui");
        assert_eq!(
            compose_res["ejected"][0]["components"],
            json!(["Card", "Divider"])
        );
        let card_kt = fs::read_to_string(
            compose_app
                .path()
                .join("src/commonMain/kotlin/components/xds/Card.kt"),
        )
        .expect("Card.kt");
        assert!(
            card_kt.starts_with("package com.demo.ui\n\nimport xds.ui.*\n"),
            "{card_kt}"
        );
        assert!(!card_kt.contains("acme"), "{card_kt}");

        // 4. GPUI: auto-detected from Cargo.toml, crate:: rewrites + mod.rs + diff/upgrade round-trip.
        let gpui_app = tempfile::tempdir().expect("gpui temp");
        fs::write(
            gpui_app.path().join("Cargo.toml"),
            "[package]\nname = \"demo\"\n[dependencies]\nxds-ui = \"1.5.0\"\n",
        )
        .expect("Cargo.toml");
        let gpui_res = run(
            &Args {
                components: vec!["Breadcrumb".to_owned()],
                project: Some(gpui_app.path().to_path_buf()),
                ..Args::default()
            },
            out,
        )
        .expect("gpui eject");
        assert_eq!(gpui_res["library"], "xds-ui");
        assert!(gpui_res["caveat"].is_string());
        let breadcrumb_rs =
            fs::read_to_string(gpui_app.path().join("src/components/xds/breadcrumb.rs"))
                .expect("breadcrumb.rs");
        assert!(
            breadcrumb_rs.contains("use xds_tokens as tokens;"),
            "{breadcrumb_rs}"
        );
        assert!(
            breadcrumb_rs.contains("use xds_ui::theme::"),
            "{breadcrumb_rs}"
        );
        assert!(
            breadcrumb_rs.contains("use super::a11y::"),
            "{breadcrumb_rs}"
        );
        assert!(gpui_app.path().join("src/components/xds/a11y.rs").is_file());
        let mod_rs =
            fs::read_to_string(gpui_app.path().join("src/components/xds/mod.rs")).expect("mod.rs");
        assert!(mod_rs.contains("mod a11y;"), "{mod_rs}");
        assert!(mod_rs.contains("pub mod breadcrumb;"), "{mod_rs}");

        // Native `--list` and `eject diff` work cleanly on the GPUI app.
        let listed = run(
            &Args {
                list: true,
                project: Some(gpui_app.path().to_path_buf()),
                ..Args::default()
            },
            out,
        )
        .expect("gpui list");
        assert_eq!(listed["library"], "xds-ui");
        assert_eq!(listed["components"][0]["name"], "Breadcrumb");

        let diffed = diff(
            &DiffArgs {
                project: Some(gpui_app.path().to_path_buf()),
                name_only: true,
            },
            out,
        )
        .expect("gpui diff");
        assert_eq!(diffed["changes"], json!([]));
    }
}
