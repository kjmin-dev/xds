//! Native channel support for `xds eject` (`swift`, `flutter`, `compose`, and `gpui`).
//!
//! Unlike the JS/TS libraries (which ship an `eject/` directory inside `node_modules`), native
//! libraries live in platform caches or compiled archives. The CLI already embeds the template
//! repository and `design/components.json`, so native eject extracts each component's source from
//! the embedded template, strips conditional markers for that target, renames the `acme`
//! placeholder to `xds`, and applies channel-idiomatic import/package rewrites.

use std::collections::{BTreeMap, BTreeSet};
use std::fmt::Write as _;
use std::fs;
use std::path::Path;

use serde::Deserialize;

use crate::error::{Error, Result};
use crate::manifest::{self, TEMPLATE_ONLY};
use crate::markers;
use crate::rename::Names;
use crate::template;

/// The CLI's release version, recorded in `xds-eject.json` for native copies.
pub const VERSION: &str = env!("CARGO_PKG_VERSION");

/// The four native channels supported by `xds eject`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub enum NativeChannel {
    Swift,
    Flutter,
    Compose,
    Gpui,
}

impl NativeChannel {
    /// Parses a `--library` flag or `xds-eject.json` `library` value into a native channel.
    pub fn parse(name: &str) -> Option<Self> {
        match name {
            "swift" | "XdsUI" | "xds-swift" | "ios-swiftui" => Some(Self::Swift),
            "flutter" | "xds_ui" | "dart-flutter" => Some(Self::Flutter),
            "compose" | "kotlin-compose" | "io.github.kjmin-dev:xds-ui" => Some(Self::Compose),
            "gpui" | "xds-ui" | "desktop-gpui" => Some(Self::Gpui),
            _ => None,
        }
    }

    /// The canonical library identifier stored in `xds-eject.json`.
    pub const fn library_id(self) -> &'static str {
        match self {
            Self::Swift => "XdsUI",
            Self::Flutter => "xds_ui",
            Self::Compose => "io.github.kjmin-dev:xds-ui",
            Self::Gpui => "xds-ui",
        }
    }

    /// Short CLI name (`--library <slug>`).
    pub const fn slug(self) -> &'static str {
        match self {
            Self::Swift => "swift",
            Self::Flutter => "flutter",
            Self::Compose => "compose",
            Self::Gpui => "gpui",
        }
    }

    /// Client ID in `design/components.json` and target ID in `template.json`.
    pub const fn client_id(self) -> &'static str {
        match self {
            Self::Swift => "ios-swiftui",
            Self::Flutter => "dart-flutter",
            Self::Compose => "kotlin-compose",
            Self::Gpui => "desktop-gpui",
        }
    }

    /// Default output directory relative to the app root.
    pub fn default_dir(self, project: &Path) -> &'static str {
        match self {
            Self::Swift => "Sources/Components/Xds",
            Self::Flutter => "lib/components/xds",
            Self::Compose => {
                if project.join("src/main/kotlin").is_dir()
                    && !project.join("src/commonMain/kotlin").is_dir()
                {
                    "src/main/kotlin/components/xds"
                } else {
                    "src/commonMain/kotlin/components/xds"
                }
            }
            Self::Gpui => "src/components/xds",
        }
    }

    /// Optional generated barrel/index file maintained beside the ejected copies.
    pub const fn index_file(self) -> Option<&'static str> {
        match self {
            Self::Flutter => Some("components.dart"),
            Self::Gpui => Some("mod.rs"),
            Self::Swift | Self::Compose => None,
        }
    }

    /// What an app has to know before it takes copies of `components`: those that do not compile
    /// as they are, since they use names that the library does not export.
    pub fn caveat(self, components: &BTreeSet<String>) -> Option<String> {
        match self {
            Self::Flutter => None,
            Self::Compose => Some(
                "Most copies do not compile as they are: they use names that are `internal` to \
                 the library, such as `LocalLabels`. Replace those by hand, or keep the \
                 library's component."
                    .to_owned(),
            ),
            Self::Gpui => Some(
                "Most copies do not compile as they are: they use modules and functions that are \
                 private to the crate. Replace those by hand, or keep the library's component."
                    .to_owned(),
            ),
            Self::Swift => {
                let gaps: Vec<String> = SWIFT_GAPS
                    .iter()
                    .filter(|(component, _)| components.contains(*component))
                    .map(|(component, name)| format!("{component} (`{name}`)"))
                    .collect();
                (!gaps.is_empty()).then(|| {
                    format!(
                        "These copies do not compile as they are, since they use a type that is \
                         internal to the library: {}. Replace it by hand, or keep the library's \
                         component.",
                        gaps.join(", ")
                    )
                })
            }
        }
    }

    /// Human-readable next-step guidance shown after ejecting.
    pub fn next_step(self, dir: &str, package: &str) -> String {
        match self {
            Self::Swift => format!(
                "Add the files in {dir} to your app target and use them alongside `import XdsUI`."
            ),
            Self::Flutter => format!(
                "Import `{dir}/components.dart` instead of `package:xds_ui/xds_ui.dart` for the \
                 ejected components."
            ),
            Self::Compose => {
                format!("Import the ejected composables from `{package}` instead of `xds.ui`.")
            }
            Self::Gpui => format!(
                "Declare the module at `{dir}/mod.rs` in your crate and import the ejected \
                 components from it instead of `xds_ui`."
            ),
        }
    }
}

/// Detects which native xds libraries a project directory depends on.
pub fn detect_native_channels(project: &Path) -> Vec<NativeChannel> {
    let mut found = Vec::new();
    let has_text = |file: &str, needles: &[&str]| {
        fs::read_to_string(project.join(file))
            .is_ok_and(|text| needles.iter().any(|needle| text.contains(needle)))
    };
    if has_text("Package.swift", &["XdsUI", "xds-swift"]) {
        found.push(NativeChannel::Swift);
    }
    if has_text("pubspec.yaml", &["xds_ui"]) {
        found.push(NativeChannel::Flutter);
    }
    if has_text("build.gradle.kts", &["xds-ui"]) || has_text("build.gradle", &["xds-ui"]) {
        found.push(NativeChannel::Compose);
    }
    if has_text("Cargo.toml", &["xds-ui"]) {
        found.push(NativeChannel::Gpui);
    }
    found
}

/// Derives a Kotlin package name from an output directory (e.g.
/// `src/commonMain/kotlin/components/xds` -> `components.xds`).
pub fn default_compose_package(dir: &str) -> String {
    let segments: Vec<&str> = dir.split('/').collect();
    let after_kotlin = segments
        .iter()
        .position(|segment| *segment == "kotlin" || *segment == "java")
        .map_or(&segments[..], |index| &segments[index + 1..]);
    let valid: Vec<&str> = after_kotlin
        .iter()
        .copied()
        .filter(|segment| {
            !segment.is_empty()
                && segment
                    .chars()
                    .all(|ch| ch.is_ascii_alphanumeric() || ch == '_')
        })
        .collect();
    if valid.is_empty() {
        "components.xds".to_owned()
    } else {
        valid.join(".")
    }
}

/// Validates a Kotlin package identifier (`a.b.c`).
pub fn validate_compose_package(package: &str) -> Result<()> {
    let ok = !package.is_empty()
        && package.split('.').all(|segment| {
            let mut chars = segment.chars();
            chars
                .next()
                .is_some_and(|first| first.is_ascii_alphabetic() || first == '_')
                && chars.all(|ch| ch.is_ascii_alphanumeric() || ch == '_')
        });
    if !ok {
        return Err(Error::Message(format!(
            "The package \"{package}\" is not a valid Kotlin package name (for example \
             `com.example.ui`)."
        )));
    }
    Ok(())
}

/// One group of native components that share a single source file.
#[derive(Debug, Clone)]
pub struct NativeGroup {
    pub components: Vec<String>,
    /// File name written inside the eject directory (e.g. `Button.swift`, `button.dart`).
    pub file_name: String,
    /// Path inside the embedded template repository.
    pub template_path: String,
}

/// Loaded component catalog for one native channel from the embedded template.
#[derive(Debug)]
pub struct NativeCatalog {
    pub channel: NativeChannel,
    pub groups: Vec<NativeGroup>,
}

#[derive(Debug, Deserialize)]
struct Contract {
    components: Vec<ContractComponent>,
}

#[derive(Debug, Deserialize)]
struct ContractComponent {
    name: String,
    clients: BTreeMap<String, ContractClient>,
}

#[derive(Debug, Deserialize)]
struct ContractClient {
    source: String,
}

impl NativeCatalog {
    pub fn load(channel: NativeChannel) -> Result<Self> {
        let tpl = template::template();
        let raw = tpl.files.get("design/components.json").ok_or_else(|| {
            Error::Message("Embedded template is missing design/components.json.".to_owned())
        })?;
        let contract: Contract = serde_json::from_slice(&raw.contents)
            .map_err(|err| Error::Message(format!("design/components.json: {err}")))?;

        let mut by_source: BTreeMap<String, Vec<String>> = BTreeMap::new();
        for component in contract.components {
            let Some(client) = component.clients.get(channel.client_id()) else {
                continue;
            };
            by_source
                .entry(client.source.clone())
                .or_default()
                .push(component.name);
        }

        let mut groups: Vec<NativeGroup> = by_source
            .into_iter()
            .map(|(template_path, mut components)| {
                components.sort();
                let file_name = Path::new(&template_path)
                    .file_name()
                    .and_then(|name| name.to_str())
                    .unwrap_or(&template_path)
                    .to_owned();
                NativeGroup {
                    components,
                    file_name,
                    template_path,
                }
            })
            .collect();
        groups.sort_by(|a, b| a.components.cmp(&b.components));

        Ok(Self { channel, groups })
    }

    pub fn group_of(&self, name: &str) -> Option<&NativeGroup> {
        let wanted = name.replace('-', "").to_lowercase();
        self.groups.iter().find(|group| {
            group
                .components
                .iter()
                .any(|component| component.to_lowercase() == wanted)
        })
    }

    pub fn component_names(&self) -> Vec<&str> {
        let mut names: Vec<&str> = self
            .groups
            .iter()
            .flat_map(|group| group.components.iter().map(String::as_str))
            .collect();
        names.sort_unstable();
        names
    }

    /// Renders all files (`component files`, `support files`, and optional `index_file`) for the
    /// full set of `ejected_components`.
    pub fn render_ejected(
        &self,
        ejected_components: &BTreeSet<String>,
        compose_package: &str,
    ) -> Result<RenderedNative> {
        let selected_groups: Vec<&NativeGroup> = self
            .groups
            .iter()
            .filter(|group| {
                group
                    .components
                    .iter()
                    .any(|component| ejected_components.contains(component))
            })
            .collect();
        let ejected_files: BTreeSet<String> = selected_groups
            .iter()
            .map(|group| group.file_name.clone())
            .collect();

        let mut component_files = BTreeMap::new();
        let mut support_files = BTreeMap::new();

        match self.channel {
            NativeChannel::Swift => {
                render_swift(&selected_groups, &mut component_files, &mut support_files)?;
            }
            NativeChannel::Flutter => {
                render_flutter(
                    self,
                    &selected_groups,
                    &ejected_files,
                    &mut component_files,
                    &mut support_files,
                )?;
            }
            NativeChannel::Compose => {
                render_compose(&selected_groups, compose_package, &mut component_files)?;
            }
            NativeChannel::Gpui => {
                render_gpui(
                    self,
                    &selected_groups,
                    &ejected_files,
                    &mut component_files,
                    &mut support_files,
                )?;
            }
        }

        let index = match self.channel {
            NativeChannel::Flutter if !component_files.is_empty() => {
                let mut text = String::from(
                    "// Written by `xds eject`, which updates it when components are ejected.\n\
                     // Exported barrel for your app-owned xds components.\n\n",
                );
                for file in component_files.keys() {
                    let _ = writeln!(text, "export '{file}';");
                }
                Some(("components.dart".to_owned(), text))
            }
            NativeChannel::Gpui if !component_files.is_empty() => {
                let mut text = String::from(
                    "//! Written by `xds eject`, which updates it when components are ejected.\n\n",
                );
                for file in support_files.keys() {
                    if let Some(stem) = file.strip_suffix(".rs") {
                        let _ = writeln!(text, "mod {stem};");
                    }
                }
                for file in component_files.keys() {
                    if let Some(stem) = file.strip_suffix(".rs") {
                        let _ = writeln!(text, "pub mod {stem};");
                    }
                }
                Some(("mod.rs".to_owned(), text))
            }
            _ => None,
        };

        Ok(RenderedNative {
            component_files,
            support_files,
            index,
        })
    }
}

/// Output of rendering a native eject set.
#[derive(Debug)]
pub struct RenderedNative {
    pub component_files: BTreeMap<String, String>,
    pub support_files: BTreeMap<String, String>,
    pub index: Option<(String, String)>,
}

/// Extracts a template file, filters conditional markers for `channel`, and renames `acme` -> `xds`.
fn extract_template_source(channel: NativeChannel, template_path: &str) -> Result<String> {
    let tpl = template::template();
    let file = tpl.files.get(template_path).ok_or_else(|| {
        Error::Message(format!(
            "Embedded template is missing `{template_path}` for {}.",
            channel.library_id()
        ))
    })?;
    let raw = String::from_utf8(file.contents.clone()).map_err(|err| {
        Error::Message(format!(
            "Embedded template `{template_path}` is not UTF-8: {err}"
        ))
    })?;
    let manifest = manifest::manifest();
    let mut selected = BTreeSet::new();
    selected.insert(channel.client_id().to_owned());
    if let Some(target) = manifest
        .targets
        .iter()
        .find(|target| target.id == channel.client_id())
    {
        for req in &target.requires {
            selected.insert(req.clone());
        }
    }
    let known: BTreeSet<&str> = manifest
        .targets
        .iter()
        .map(|target| target.id.as_str())
        .chain(manifest.shared.keys().map(String::as_str))
        .chain(std::iter::once(TEMPLATE_ONLY))
        .collect();
    let filtered = markers::apply(
        &raw,
        |name| selected.contains(name),
        |name| known.contains(name),
    )?;
    let names = Names::new("xds", Some("Xds"))?;
    Ok(names.apply(&filtered, &manifest.placeholder))
}

// ---------------------------------------------------------------- SwiftUI

const SWIFT_SUPPORT_SYMBOLS: &[(&str, &str, &str)] = &[
    (
        "normalizedHex",
        "swift/ui/Sources/AcmeUI/Internal/Srgb.swift",
        "Srgb.swift",
    ),
    (
        "PickerHsv",
        "swift/ui/Sources/AcmeUI/Internal/Srgb.swift",
        "Srgb.swift",
    ),
    (
        "fittedHeight",
        "swift/ui/Sources/AcmeUI/Internal/FittedHeight.swift",
        "FittedHeight.swift",
    ),
    (
        "FittedRows",
        "swift/ui/Sources/AcmeUI/Internal/FittedHeight.swift",
        "FittedHeight.swift",
    ),
    (
        "PickerTriggerField",
        "swift/ui/Sources/AcmeUI/Internal/PickerParts.swift",
        "PickerParts.swift",
    ),
    (
        "PickerOptionList",
        "swift/ui/Sources/AcmeUI/Internal/PickerParts.swift",
        "PickerParts.swift",
    ),
    (
        "formatDurationMs",
        "swift/ui/Sources/AcmeUI/Internal/Durations.swift",
        "Durations.swift",
    ),
    (
        "FeedArrival",
        "swift/ui/Sources/AcmeUI/Internal/FeedArrival.swift",
        "FeedArrival.swift",
    ),
    (
        "longPressOpens",
        "swift/ui/Sources/AcmeUI/Internal/LongPressOpens.swift",
        "LongPressOpens.swift",
    ),
    (
        "ModalFocus",
        "swift/ui/Sources/AcmeUI/Internal/ModalFocus.swift",
        "ModalFocus.swift",
    ),
    (
        "PanRegion",
        "swift/ui/Sources/AcmeUI/Internal/PanRegion.swift",
        "PanRegion.swift",
    ),
    (
        "ModalOverlayPresenter",
        "swift/ui/Sources/AcmeUI/Internal/OverlayHost.swift",
        "OverlayHost.swift",
    ),
    (
        "SystemBlurView",
        "swift/ui/Sources/AcmeUI/Theme/Glass.swift",
        "Glass.swift",
    ),
];

/// Components of `SwiftUI` whose copy does not compile yet: the type they need stands in the file of
/// another component, and has to move to one of its own first, as `PickerParts.swift` did.
const SWIFT_GAPS: &[(&str, &str)] = &[
    ("Card", "ResolvedCardAppearance"),
    ("Chip", "ResolvedChipAppearance"),
    ("ColorPicker", "NativeSingleLineField"),
    ("IconButton", "XdsActionButtonStyle"),
    ("NumberField", "EntryField"),
    ("PinInput", "EntryField"),
    ("SearchField", "NativeSingleLineField"),
];

fn render_swift(
    groups: &[&NativeGroup],
    component_files: &mut BTreeMap<String, String>,
    support_files: &mut BTreeMap<String, String>,
) -> Result<()> {
    // A support file may need another one, so the ones it brings are searched as well.
    let mut to_search = Vec::new();
    for group in groups {
        let renamed = extract_template_source(NativeChannel::Swift, &group.template_path)?;
        let rewritten = ensure_swift_import(&renamed);
        to_search.push(rewritten.clone());
        component_files.insert(group.file_name.clone(), rewritten);
    }
    while let Some(text) = to_search.pop() {
        for &(symbol, tpl_path, out_name) in SWIFT_SUPPORT_SYMBOLS {
            if text.contains(symbol) && !support_files.contains_key(out_name) {
                let renamed = extract_template_source(NativeChannel::Swift, tpl_path)?;
                let support = ensure_swift_import(&renamed);
                to_search.push(support.clone());
                support_files.insert(out_name.to_owned(), support);
            }
        }
    }
    Ok(())
}

fn ensure_swift_import(text: &str) -> String {
    if text.lines().any(|line| line.trim() == "import XdsUI") {
        return text.to_owned();
    }
    if let Some(pos) = text.find("import SwiftUI\n") {
        let insert_at = pos + "import SwiftUI\n".len();
        let mut out = String::with_capacity(text.len() + "import XdsUI\n".len());
        out.push_str(&text[..insert_at]);
        out.push_str("import XdsUI\n");
        out.push_str(&text[insert_at..]);
        return out;
    }
    format!("import XdsUI\n{text}")
}

// ---------------------------------------------------------------- Flutter

const FLUTTER_PUBLIC_FILES: &[&str] = &[
    "theme.dart",
    "defaults.dart",
    "labels.dart",
    "components.dart",
    "overlays.dart",
];

fn render_flutter(
    catalog: &NativeCatalog,
    groups: &[&NativeGroup],
    ejected_files: &BTreeSet<String>,
    component_files: &mut BTreeMap<String, String>,
    support_files: &mut BTreeMap<String, String>,
) -> Result<()> {
    let all_component_files: BTreeSet<&str> = catalog
        .groups
        .iter()
        .map(|group| group.file_name.as_str())
        .collect();
    let exports = DartExports::load(&all_component_files)?;
    let tpl = template::template();

    let mut queue: Vec<(String, String, bool)> = groups
        .iter()
        .map(|group| (group.file_name.clone(), group.template_path.clone(), true))
        .collect();
    let mut visited: BTreeSet<String> = BTreeSet::new();

    while let Some((file_name, tpl_path, is_component)) = queue.pop() {
        if !visited.insert(file_name.clone()) {
            continue;
        }
        let renamed = extract_template_source(NativeChannel::Flutter, &tpl_path)?;
        let (rewritten, helpers) =
            rewrite_dart_imports(&file_name, &renamed, ejected_files, &exports, &tpl.files);
        for helper in helpers {
            if !visited.contains(&helper) {
                let helper_tpl = format!("flutter/ui/lib/src/{helper}");
                queue.push((helper, helper_tpl, false));
            }
        }
        if is_component {
            component_files.insert(file_name, rewritten);
        } else {
            support_files.insert(file_name, rewritten);
        }
    }
    Ok(())
}

/// The name of the function, getter or constant a line of Dart declares: the word before its
/// parameters, its arrow or its value, outside the types' own `<…>`, as in
/// `List<(int, int)> pairs(` and `const maxTags =`.
fn dart_member_name(line: &str) -> String {
    let mut depth = 0_usize;
    let mut word = String::new();
    let mut last = String::new();
    for ch in line.chars() {
        if ch.is_ascii_alphanumeric() || ch == '_' {
            if depth == 0 {
                word.push(ch);
            }
            continue;
        }
        if !word.is_empty() {
            last = std::mem::take(&mut word);
        }
        match ch {
            '<' => depth += 1,
            '>' => depth = depth.saturating_sub(1),
            '(' | '=' | ';' | '{' if depth == 0 => return last,
            _ => {}
        }
    }
    String::new()
}

/// Names declared at the top level of a Dart file that another file can see: its types, functions,
/// getters and constants.
fn dart_public_declarations(text: &str) -> BTreeSet<String> {
    const TYPES: &[&str] = &[
        "class ",
        "enum ",
        "typedef ",
        "mixin ",
        "extension type ",
        "extension ",
    ];
    const MODIFIERS: &[&str] = &["abstract ", "base ", "final ", "sealed ", "interface "];
    const NOT_DECLARATIONS: &[&str] = &[
        "import ", "export ", "library", "part ", "//", "/*", "*", "@", "}", ")", "]",
    ];
    let ident = |text: &str| -> String {
        text.chars()
            .take_while(|ch| ch.is_ascii_alphanumeric() || *ch == '_')
            .collect()
    };
    let mut names = BTreeSet::new();
    for line in text.lines() {
        if line.is_empty()
            || line.starts_with(char::is_whitespace)
            || NOT_DECLARATIONS.iter().any(|start| line.starts_with(start))
        {
            continue;
        }
        let mut rest = line;
        while let Some(after) = MODIFIERS.iter().find_map(|word| rest.strip_prefix(word)) {
            rest = after;
        }
        let name = if let Some(after) = TYPES.iter().find_map(|word| rest.strip_prefix(word)) {
            ident(after)
        } else {
            dart_member_name(line)
        };
        // `extension on List` has no name.
        if !name.is_empty() && name != "on" && !name.starts_with('_') {
            names.insert(name);
        }
    }
    names
}

/// The path and the `show` or `hide` of a Dart import or export of a file beside this one.
fn relative_directive<'line>(line: &'line str, keyword: &str) -> Option<(&'line str, &'line str)> {
    let rest = line.trim().strip_prefix(keyword)?.strip_prefix(" '")?;
    let (path, combinators) = rest.split_once('\'')?;
    if path.starts_with("dart:") || path.starts_with("package:") {
        return None;
    }
    Some((path, combinators.strip_suffix(';')?.trim()))
}

/// The lines of a Dart file with each import and export on one line, where the formatter broke it
/// before its `show` or `hide`.
fn dart_lines(text: &str) -> Vec<String> {
    let mut lines: Vec<String> = Vec::new();
    let mut open = false;
    for line in text.lines() {
        if open {
            let directive = lines
                .last_mut()
                .expect("an open directive has a first line");
            directive.push(' ');
            directive.push_str(line.trim());
        } else {
            lines.push(line.to_owned());
        }
        open = (open || line.starts_with("import '") || line.starts_with("export '"))
            && !line.trim_end().ends_with(';');
    }
    lines
}

/// What each component's file declares, and which of those names the library keeps to itself: a
/// file is exported whole, or without what its `show` leaves out or its `hide` names.
struct DartExports {
    declared: BTreeMap<String, BTreeSet<String>>,
    kept: BTreeMap<String, BTreeSet<String>>,
    /// The names that a copy takes from the library (`dart_types_of_defaults`).
    stay: BTreeSet<String>,
}

/// The words of a Dart file's code, without those of its comments.
fn dart_words(text: &str) -> BTreeSet<String> {
    text.lines()
        .filter(|line| !line.trim_start().starts_with("//"))
        .flat_map(|line| line.split(|ch: char| !ch.is_ascii_alphanumeric() && ch != '_'))
        .map(str::to_owned)
        .collect()
}

/// A type declared at the top level of a Dart file: its name, its header up to the `{`, the words
/// of its declaration, and whether it says what an option may be, as an enum or a sealed class
/// does and a widget does not.
struct DartType {
    name: String,
    header: String,
    words: BTreeSet<String>,
    of_option: bool,
}

/// The top-level function or constant that starts at the first of `lines`: its name and its words.
fn dart_member(lines: &[&str]) -> Option<(String, BTreeSet<String>)> {
    let first = *lines.first()?;
    if first.is_empty() || !first.starts_with(|ch: char| ch.is_ascii_alphabetic()) {
        return None;
    }
    let name = dart_public_declarations(first).pop_first()?;
    Some((name, dart_words(&lines[..dart_end(lines)].join("\n"))))
}

/// How many of `lines` the top-level declaration that starts at the first of them takes: up to the
/// `;` or the `}` that ends it with every bracket closed.
fn dart_end(lines: &[&str]) -> usize {
    let mut depth = 0_i32;
    for (at, line) in lines.iter().enumerate() {
        let code = line.split("//").next().unwrap_or_default().trim_end();
        for ch in code.chars() {
            match ch {
                '(' | '[' | '{' => depth += 1,
                ')' | ']' | '}' => depth -= 1,
                _ => {}
            }
        }
        if depth == 0 && code.ends_with([';', '}']) {
            return at + 1;
        }
    }
    lines.len()
}

/// The type whose declaration starts at the first of `lines`.
fn dart_type(lines: &[&str]) -> Option<DartType> {
    const KINDS: &[(&str, bool)] = &[
        ("enum ", true),
        ("sealed class ", true),
        ("abstract interface class ", true),
        ("abstract class ", false),
        ("final class ", false),
        ("class ", false),
    ];
    let (rest, of_option) = KINDS
        .iter()
        .find_map(|&(start, of_option)| Some((lines.first()?.strip_prefix(start)?, of_option)))?;
    let mut header = String::new();
    for line in lines {
        header.push_str(line);
        header.push(' ');
        if line.contains('{') {
            break;
        }
    }
    let name = rest
        .chars()
        .take_while(|ch| ch.is_ascii_alphanumeric() || *ch == '_')
        .collect();
    Some(DartType {
        name,
        header,
        words: dart_words(&lines[..dart_end(lines)].join("\n")),
        of_option,
    })
}

/// The types that a copy of `text` takes from the library: those of the options that `Defaults`
/// uses, since with types of its own `Defaults` would give a copy values of others, every type
/// under one of them, since a sealed class has none outside its file, and the values they hold.
fn dart_types_of_defaults(text: &str, defaults: &BTreeSet<String>) -> BTreeSet<String> {
    let lines: Vec<&str> = text.lines().collect();
    let types: Vec<DartType> = (0..lines.len())
        .filter_map(|at| dart_type(&lines[at..]))
        .collect();
    let mut stay: BTreeSet<String> = types
        .iter()
        .filter(|declared| declared.of_option && defaults.contains(&declared.name))
        .map(|declared| declared.name.clone())
        .collect();
    loop {
        let before = stay.len();
        for declared in &types {
            let above = declared
                .header
                .split_once(" implements ")
                .or_else(|| declared.header.split_once(" extends "))
                .map(|(_, above)| dart_words(above));
            let held = !declared.header.contains("Widget")
                && types.iter().any(|other| {
                    stay.contains(&other.name) && other.words.contains(&declared.name)
                });
            if held || above.is_some_and(|above| !above.is_disjoint(&stay)) {
                stay.insert(declared.name.clone());
            }
        }
        if stay.len() == before {
            break;
        }
    }
    // What reads a private type of the library has to be the library's too.
    let hidden: BTreeSet<String> = stay
        .iter()
        .filter(|name| name.starts_with('_'))
        .cloned()
        .collect();
    let readers: Vec<String> = (0..lines.len())
        .filter(|&at| dart_type(&lines[at..]).is_none())
        .filter_map(|at| dart_member(&lines[at..]))
        .filter(|(_, words)| !words.is_disjoint(&hidden))
        .map(|(name, _)| name)
        .collect();
    stay.extend(readers);
    stay
}

/// `text` without its declarations of the names in `stay`, and whether it had any.
fn without_dart_declarations(text: &str, stay: &BTreeSet<String>) -> (String, bool) {
    let lines: Vec<&str> = text.lines().collect();
    let mut out: Vec<&str> = Vec::new();
    let mut at = 0;
    while at < lines.len() {
        let rest = &lines[at..];
        let name = dart_type(rest)
            .map(|declared| declared.name)
            .or_else(|| dart_member(rest).map(|(name, _)| name));
        if !name.is_some_and(|name| stay.contains(&name)) {
            out.push(lines[at]);
            at += 1;
            continue;
        }
        while out
            .last()
            .is_some_and(|line| line.starts_with("///") || line.starts_with('@'))
        {
            out.pop();
        }
        if out.last().is_some_and(|line| line.is_empty()) {
            out.pop();
        }
        at += dart_end(rest);
    }
    let removed = out.len() < lines.len();
    let mut result = out.join("\n");
    if text.ends_with('\n') {
        result.push('\n');
    }
    (result, removed)
}

impl DartExports {
    fn load(files: &BTreeSet<&str>) -> Result<Self> {
        let source = |name: &str| {
            extract_template_source(
                NativeChannel::Flutter,
                &format!("flutter/ui/lib/src/{name}"),
            )
        };
        let mut declared = BTreeMap::new();
        let mut stay = BTreeSet::new();
        let defaults = dart_words(&source("defaults.dart")?);
        for &file in files {
            let text = source(file)?;
            stay.append(&mut dart_types_of_defaults(&text, &defaults));
            declared.insert(file.to_owned(), dart_public_declarations(&text));
        }
        let mut kept = BTreeMap::new();
        for barrel in ["components.dart", "overlays.dart"] {
            for line in dart_lines(&source(barrel)?) {
                let Some((path, combinators)) = relative_directive(&line, "export") else {
                    continue;
                };
                // Some are no component's: haptics, the surfaces of glass.
                if !declared.contains_key(path) {
                    declared.insert(path.to_owned(), dart_public_declarations(&source(path)?));
                }
                let names = &declared[path];
                let listed = |list: &str| -> BTreeSet<String> {
                    list.split(',').map(|name| name.trim().to_owned()).collect()
                };
                let kept_names = if let Some(list) = combinators.strip_prefix("show ") {
                    names.difference(&listed(list)).cloned().collect()
                } else if let Some(list) = combinators.strip_prefix("hide ") {
                    listed(list)
                } else {
                    BTreeSet::new()
                };
                kept.insert(path.to_owned(), kept_names);
            }
        }
        Ok(Self {
            declared,
            kept,
            stay,
        })
    }

    /// The names of `file` that an import of the library brings.
    fn exported(&self, file: &str) -> BTreeSet<String> {
        match (self.declared.get(file), self.kept.get(file)) {
            (Some(declared), Some(kept)) => declared.difference(kept).cloned().collect(),
            _ => BTreeSet::new(),
        }
    }

    /// The import of a file copied beside this one, without the names that stay in the library,
    /// or nothing where `text` uses no other.
    fn import_of_copy(&self, line: &str, file: &str, text: &str) -> Option<String> {
        let words = dart_words(text);
        let Some(declared) = self.declared.get(file) else {
            return Some(line.to_owned());
        };
        if !declared
            .iter()
            .any(|name| words.contains(name) && !self.stay.contains(name))
        {
            return None;
        }
        let Some((import, shown)) = line.split_once(" show ") else {
            return Some(line.to_owned());
        };
        let left: Vec<&str> = shown
            .trim_end_matches(';')
            .split(',')
            .map(str::trim)
            .filter(|name| !self.stay.contains(*name))
            .collect();
        (!left.is_empty()).then(|| format!("{import} show {};", left.join(", ")))
    }

    /// Whether `text` uses a name of `file` that the library keeps to itself, so that the copy
    /// needs a copy of that file too.
    fn needs_a_copy(&self, file: &str, text: &str) -> bool {
        let Some(kept) = self.kept.get(file) else {
            return false;
        };
        let words = dart_words(text);
        kept.iter().any(|name| words.contains(name))
    }
}

/// Flutter widget names that `package:xds_ui/xds_ui.dart` shadows, paired with the xds source file
/// that defines the xds version. When an ejected file imports `package:flutter/widgets.dart`
/// without hiding one of these (meaning it uses Flutter's widget), we hide the xds one from
/// `package:xds_ui/xds_ui.dart` to avoid ambiguous imports.
const FLUTTER_SHADOWED_WIDGETS: &[(&str, &str)] = &[
    ("AspectRatio", "aspect_ratio.dart"),
    ("Banner", "badges.dart"),
    ("Icon", "icon.dart"),
    ("RadioGroup", "choices.dart"),
    ("Stack", "stack.dart"),
    ("Table", "table.dart"),
    ("TableRow", "table.dart"),
    ("Text", "text.dart"),
];

fn rewrite_dart_imports(
    file_name: &str,
    text: &str,
    ejected_files: &BTreeSet<String>,
    exports: &DartExports,
    template_files: &template::Files,
) -> (String, Vec<String>) {
    let mut out = Vec::new();
    let mut needs_library_import = false;
    let mut library_insert_index: Option<usize> = None;
    let mut helpers = Vec::new();
    let mut imported_xds_files: BTreeSet<&str> = BTreeSet::new();
    // What the files copied beside this one declare: the library exports the same names.
    let mut copied: BTreeSet<String> = BTreeSet::new();

    let (text, from_library) = without_dart_declarations(text, &exports.stay);
    let text = text.as_str();
    needs_library_import |= from_library;
    let lines = dart_lines(text);
    for line in &lines {
        let Some((rel, _)) = relative_directive(line, "import") else {
            out.push(line.clone());
            continue;
        };

        imported_xds_files.insert(rel);

        // The scopes of the theme, the defaults and the labels are the library's alone: a copy of
        // one would hear nothing of what the app sets.
        let public = FLUTTER_PUBLIC_FILES.contains(&rel);
        if !public && (ejected_files.contains(rel) || exports.needs_a_copy(rel, text)) {
            copied.extend(exports.exported(rel));
            needs_library_import = true;
            if let Some(import) = exports.import_of_copy(line, rel, text) {
                if !ejected_files.contains(rel) {
                    helpers.push(rel.to_owned());
                }
                out.push(import);
            }
            continue;
        }

        let is_public_or_token =
            public || rel.starts_with("tokens/") || exports.declared.contains_key(rel);

        if is_public_or_token {
            needs_library_import = true;
            if library_insert_index.is_none() {
                library_insert_index = Some(out.len());
            }
        } else if template_files.contains_key(&format!("flutter/ui/lib/src/{rel}")) {
            helpers.push(rel.to_owned());
            out.push(line.clone());
        } else {
            needs_library_import = true;
            if library_insert_index.is_none() {
                library_insert_index = Some(out.len());
            }
        }
    }

    if needs_library_import {
        let mut hidden = exports.exported(file_name);
        hidden.append(&mut copied);
        hidden.retain(|name| !exports.stay.contains(name));
        let imports_flutter_widgets = text.contains("package:flutter/widgets.dart");
        if imports_flutter_widgets {
            for &(widget, source_file) in FLUTTER_SHADOWED_WIDGETS {
                if !imported_xds_files.contains(source_file) {
                    hidden.insert(widget.to_owned());
                }
            }
        }
        let stmt = if hidden.is_empty() {
            "import 'package:xds_ui/xds_ui.dart';".to_owned()
        } else {
            let list: Vec<&str> = hidden.iter().map(String::as_str).collect();
            format!(
                "import 'package:xds_ui/xds_ui.dart' hide {};",
                list.join(", ")
            )
        };
        let index = library_insert_index.unwrap_or(0);
        out.insert(index, stmt);
    }

    let mut result = out.join("\n");
    if text.ends_with('\n') {
        result.push('\n');
    }
    (result, helpers)
}

// ---------------------------------------------------------------- Compose

fn render_compose(
    groups: &[&NativeGroup],
    compose_package: &str,
    component_files: &mut BTreeMap<String, String>,
) -> Result<()> {
    for group in groups {
        let renamed = extract_template_source(NativeChannel::Compose, &group.template_path)?;
        let rewritten = rewrite_kotlin_package(&renamed, compose_package);
        component_files.insert(group.file_name.clone(), rewritten);
    }
    Ok(())
}

fn rewrite_kotlin_package(text: &str, target_package: &str) -> String {
    if target_package == "xds.ui" {
        return text.to_owned();
    }
    let mut out = Vec::new();
    let mut replaced = false;
    for line in text.lines() {
        if !replaced && line.trim() == "package xds.ui" {
            out.push(format!("package {target_package}"));
            out.push(String::new());
            out.push("import xds.ui.*".to_owned());
            replaced = true;
        } else {
            out.push(line.to_owned());
        }
    }
    let mut result = out.join("\n");
    if text.ends_with('\n') {
        result.push('\n');
    }
    result
}

// ---------------------------------------------------------------- GPUI

const GPUI_PUBLIC_MODULES: &[&str] = &["theme", "labels", "defaults", "preview"];

fn render_gpui(
    catalog: &NativeCatalog,
    groups: &[&NativeGroup],
    ejected_files: &BTreeSet<String>,
    component_files: &mut BTreeMap<String, String>,
    support_files: &mut BTreeMap<String, String>,
) -> Result<()> {
    let all_component_stems: BTreeSet<&str> = catalog
        .groups
        .iter()
        .filter_map(|group| group.file_name.strip_suffix(".rs"))
        .collect();
    let ejected_stems: BTreeSet<&str> = ejected_files
        .iter()
        .filter_map(|file| file.strip_suffix(".rs"))
        .collect();
    let tpl = template::template();

    let mut queue: Vec<(String, String, bool)> = groups
        .iter()
        .map(|group| (group.file_name.clone(), group.template_path.clone(), true))
        .collect();
    let mut visited: BTreeSet<String> = BTreeSet::new();

    while let Some((file_name, tpl_path, is_component)) = queue.pop() {
        if !visited.insert(file_name.clone()) {
            continue;
        }
        let renamed = extract_template_source(NativeChannel::Gpui, &tpl_path)?;
        let (rewritten, helpers) =
            rewrite_rust_imports(&renamed, &ejected_stems, &all_component_stems, &tpl.files);
        for helper in helpers {
            let helper_file = format!("{helper}.rs");
            if !visited.contains(&helper_file) {
                let helper_tpl = format!("crates/acme-ui/src/{helper_file}");
                queue.push((helper_file, helper_tpl, false));
            }
        }
        if is_component {
            component_files.insert(file_name, rewritten);
        } else {
            support_files.insert(file_name, rewritten);
        }
    }
    Ok(())
}

fn rewrite_rust_imports(
    text: &str,
    ejected_stems: &BTreeSet<&str>,
    all_component_stems: &BTreeSet<&str>,
    template_files: &template::Files,
) -> (String, Vec<String>) {
    let mut out = Vec::new();
    let mut helpers = Vec::new();

    for line in text.lines() {
        let trimmed = line.trim_start();
        let Some(after) = trimmed.strip_prefix("use crate::") else {
            out.push(line.to_owned());
            continue;
        };
        let indent = &line[..line.len() - trimmed.len()];
        let module: String = after
            .chars()
            .take_while(|ch| ch.is_ascii_alphanumeric() || *ch == '_')
            .collect();
        if ejected_stems.contains(module.as_str()) {
            out.push(format!("{indent}use super::{after}"));
        } else if GPUI_PUBLIC_MODULES.contains(&module.as_str())
            || all_component_stems.contains(module.as_str())
        {
            out.push(format!("{indent}use xds_ui::{after}"));
        } else if template_files.contains_key(&format!("crates/acme-ui/src/{module}.rs")) {
            helpers.push(module);
            out.push(format!("{indent}use super::{after}"));
        } else {
            out.push(format!("{indent}use xds_ui::{after}"));
        }
    }

    let mut result = out.join("\n");
    if text.ends_with('\n') {
        result.push('\n');
    }
    (result, helpers)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Every component of the Flutter library, each ejected alone and then all of them together.
    fn flutter_copies() -> Vec<(String, RenderedNative)> {
        let catalog = NativeCatalog::load(NativeChannel::Flutter).expect("the catalog");
        let names: BTreeSet<String> = catalog
            .groups
            .iter()
            .flat_map(|group| group.components.iter().cloned())
            .collect();
        names
            .iter()
            .map(|name| (name.clone(), BTreeSet::from([name.clone()])))
            .chain([("--all".to_owned(), names.clone())])
            .map(|(name, set)| {
                let copies = catalog.render_ejected(&set, "").expect("the copies");
                (name, copies)
            })
            .collect()
    }

    /// `mise run check:library-flutter` compiles the copies. This says the same of their imports
    /// without Flutter: a name comes from one place, and every file a copy names is there.
    #[test]
    fn an_ejected_flutter_component_gets_each_name_from_one_place() {
        let mut wrong = Vec::new();
        for (ejected, copies) in flutter_copies() {
            let files: BTreeMap<&String, &String> = copies
                .component_files
                .iter()
                .chain(&copies.support_files)
                .collect();
            for (file, text) in &files {
                let hidden: BTreeSet<&str> = text
                    .lines()
                    .find_map(|line| {
                        line.strip_prefix("import 'package:xds_ui/xds_ui.dart' hide ")?
                            .strip_suffix(';')
                    })
                    .into_iter()
                    .flat_map(|names| names.split(", "))
                    .collect();
                let words = dart_words(text);
                for widget in ["AspectRatio", "Stack"] {
                    let own = files
                        .values()
                        .any(|text| dart_public_declarations(text).contains(widget));
                    if words.contains(widget) && !own && !hidden.contains(widget) {
                        wrong.push(format!(
                            "{ejected}: {file} takes {widget} from two libraries"
                        ));
                    }
                }
                for line in text.lines() {
                    if let Some((path, _)) = relative_directive(line, "import")
                        && !files.contains_key(&path.to_owned())
                    {
                        wrong.push(format!(
                            "{ejected}: {file} imports {path}, which is not copied"
                        ));
                    }
                }
            }
        }
        assert_eq!(wrong, Vec::<String>::new());
    }

    #[test]
    fn a_flutter_copy_takes_the_options_of_defaults_from_the_library() {
        for (ejected, copies) in flutter_copies() {
            for (file, text) in &copies.component_files {
                for name in [
                    "ButtonVariant",
                    "ButtonVariantStyle",
                    "ControlSize",
                    "BadgeTone",
                ] {
                    assert!(
                        !dart_public_declarations(text).contains(name),
                        "{ejected}: {file} declares {name}, which `Defaults` uses"
                    );
                }
            }
        }
    }

    #[test]
    fn a_swift_component_whose_copy_does_not_compile_says_so() {
        let of = |name: &str| NativeChannel::Swift.caveat(&BTreeSet::from([name.to_owned()]));
        assert_eq!(of("Badge"), None);
        assert!(of("Card").is_some_and(|text| text.contains("Card (`ResolvedCardAppearance`)")));
    }

    #[test]
    fn reads_the_declarations_of_a_dart_file() {
        let text = "\
import 'a.dart'
    show A;
enum Size { small, large }

/// A color.
Color? resolve(Ref ref) =>
    switch (ref) {
      _None() => null,
    };
List<(int, int)> pairs(int count) => [];
extension on List<int> {}
const maxTags = 3;
sealed class Ref {}
final class _None extends Ref {}
class Tag extends StatelessWidget {
  void build() {}
}
";
        assert_eq!(
            dart_public_declarations(text)
                .into_iter()
                .collect::<Vec<_>>(),
            ["Ref", "Size", "Tag", "maxTags", "pairs", "resolve"]
        );
        assert_eq!(dart_lines(text)[0], "import 'a.dart' show A;");
        // `Defaults` holds a `Ref`: what is under it stays with it, and what reads that.
        let stay = dart_types_of_defaults(text, &BTreeSet::from(["Ref".to_owned()]));
        assert_eq!(stay.iter().collect::<Vec<_>>(), ["Ref", "_None", "resolve"]);
        let (left, removed) = without_dart_declarations(text, &stay);
        assert!(removed);
        assert!(!left.contains("resolve") && !left.contains("A color") && !left.contains("Ref"));
        assert!(left.contains("pairs(int count)") && left.contains("class Tag"));
    }

    fn internal_types(text: &str) -> Vec<String> {
        text.lines()
            .filter_map(|line| {
                let line = line.strip_prefix("final ").unwrap_or(line);
                let rest = ["struct ", "class ", "enum ", "protocol "]
                    .iter()
                    .find_map(|kind| line.strip_prefix(kind))?;
                rest.split(|c: char| !c.is_alphanumeric() && c != '_')
                    .next()
                    .map(str::to_owned)
            })
            .collect()
    }

    fn names(text: &str, wanted: &str) -> bool {
        text.lines()
            .filter(|line| !line.trim_start().starts_with("//"))
            .flat_map(|line| line.split(|c: char| !c.is_alphanumeric() && c != '_'))
            .any(|word| word == wanted)
    }

    /// The ejected files import the library, which shows them its public names only.
    #[test]
    fn an_ejected_swift_component_brings_the_internal_types_it_uses() {
        let internal: Vec<(String, String)> = template::template()
            .files
            .keys()
            .filter(|path| path.starts_with("swift/ui/Sources/AcmeUI/"))
            .flat_map(|path| {
                let text = extract_template_source(NativeChannel::Swift, path).expect("a source");
                internal_types(&text)
                    .into_iter()
                    .map(|name| (name, path.clone()))
            })
            .collect();
        assert!(
            internal
                .iter()
                .any(|(name, _)| name == "PickerTriggerField")
        );

        let catalog = NativeCatalog::load(NativeChannel::Swift).expect("the catalog");
        let mut missing = Vec::new();
        for group in &catalog.groups {
            let component = group.components[0].clone();
            let ejected = catalog
                .render_ejected(&BTreeSet::from([component.clone()]), "xds.ui")
                .expect("the ejected files");
            let text = ejected
                .component_files
                .values()
                .chain(ejected.support_files.values())
                .cloned()
                .collect::<Vec<_>>()
                .join("\n");
            let brought = internal_types(&text);
            for (name, _) in &internal {
                if names(&text, name) && !brought.contains(name) {
                    missing.push((component.clone(), name.clone()));
                }
            }
        }
        let known: Vec<(String, String)> = SWIFT_GAPS
            .iter()
            .map(|&(component, name)| (component.to_owned(), name.to_owned()))
            .collect();
        assert_eq!(missing, known);
    }
}
