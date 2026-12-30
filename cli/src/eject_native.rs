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
use std::sync::OnceLock;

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
    /// What the Flutter library's files declare. Reading it takes the whole library, so it is
    /// read once, when the first component is rendered.
    dart_exports: OnceLock<DartExports>,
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

        Ok(Self {
            channel,
            groups,
            dart_exports: OnceLock::new(),
        })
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
                    "//! Written by `xds eject`, which updates it when components are ejected.\n\n\
                     #![allow(dead_code, unused_imports)]\n\n",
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

/// Internal `SwiftUI` support files copied alongside ejected components that reference them.
/// Files holding `@Entry` `EnvironmentValues` (`OverlayHost.swift`, `FeedArrival.swift`,
/// `Glass.swift`, `ShellSlot.swift`) are never copied because duplicating `@Entry` creates a
/// distinct key from the library's; their APIs are public in `XdsUI`.
const SWIFT_SUPPORT_SYMBOLS: &[(&str, &str, &str)] = &[
    (
        "XdsActionButtonStyle",
        "swift/ui/Sources/AcmeUI/Internal/ActionButtonStyle.swift",
        "ActionButtonStyle.swift",
    ),
    (
        "EntryField",
        "swift/ui/Sources/AcmeUI/Internal/EntryField.swift",
        "EntryField.swift",
    ),
    (
        "NativeSingleLineField",
        "swift/ui/Sources/AcmeUI/Internal/NativeTextFields.swift",
        "NativeTextFields.swift",
    ),
    (
        "NativeMultilineField",
        "swift/ui/Sources/AcmeUI/Internal/NativeTextFields.swift",
        "NativeTextFields.swift",
    ),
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
        "EdgeScroller",
        "swift/ui/Sources/AcmeUI/Internal/EdgeScroller.swift",
        "EdgeScroller.swift",
    ),
];

/// Swift types that stay in `XdsUI`: option enums referenced by `XdsComponentDefaults` and shared
/// cross-component value/registry types so defaults and sibling components resolve unambiguously.
const SWIFT_STRIP_TYPES: &[&str] = &[
    "AlertDialogTone",
    "AvatarPerson",
    "AvatarSize",
    "BadgeTone",
    "BannerTone",
    "ButtonVariant",
    "ControlSize",
    "CopyButtonSize",
    "CopyButtonVariant",
    "DateTimePickerSize",
    "DescriptionListLayout",
    "IconSize",
    "MediaLayout",
    "MenuAlign",
    "MenuItem",
    "MenuItemRole",
    "MenuTriggerMode",
    "MeterTone",
    "PopoverPlacement",
    "ProgressRingSize",
    "SelectOption",
    "SkeletonShape",
    "SparklineTone",
    "SparklineVariant",
    "SplitButtonVariant",
    "StatusDotSize",
    "StatusDotTone",
    "StepsLayout",
    "TagInputSize",
    "TextInputTraits",
    "TextTone",
    "TextVariant",
    "ThumbnailRatio",
    "ToastTone",
    "TourTargetAnchor",
    "TourTargets",
    "XdsAgentApprovalTone",
    "XdsAspectRatioValue",
    "XdsBarListSize",
    "XdsBarListTone",
    "XdsChartVariant",
    "XdsDiffViewLayout",
    "XdsFabSize",
    "XdsFabTone",
    "XdsNativeSelectSize",
    "XdsSourcesVariant",
    "XdsStackLayout",
    "XdsTourStep",
    "XdsTrackerSize",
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
        let stripped = strip_swift_declarations(&renamed);
        let rewritten = qualify_swift_control_size(&ensure_swift_import(&stripped));
        to_search.push(rewritten.clone());
        component_files.insert(group.file_name.clone(), rewritten);
    }
    while let Some(text) = to_search.pop() {
        for &(symbol, tpl_path, out_name) in SWIFT_SUPPORT_SYMBOLS {
            if text.contains(symbol) && !support_files.contains_key(out_name) {
                let renamed = extract_template_source(NativeChannel::Swift, tpl_path)?;
                let support = qualify_swift_control_size(&ensure_swift_import(&renamed));
                to_search.push(support.clone());
                support_files.insert(out_name.to_owned(), support);
            }
        }
    }
    Ok(())
}

/// Qualifies bare `ControlSize` references as `XdsUI.ControlSize` so they do not collide with
/// `SwiftUI.ControlSize` once `ControlSize` is imported from `XdsUI` instead of declared locally.
fn qualify_swift_control_size(text: &str) -> String {
    let mut out = Vec::new();
    for line in text.lines() {
        let trimmed = line.trim_start();
        if trimmed.starts_with("//") || !line.contains("ControlSize") {
            out.push(line.to_owned());
            continue;
        }
        let mut rebuilt = String::with_capacity(line.len() + 12);
        let bytes = line.as_bytes();
        let needle = b"ControlSize";
        let mut i = 0;
        while i < bytes.len() {
            if bytes[i..].starts_with(needle) {
                let prev_ok = i == 0
                    || !(bytes[i - 1].is_ascii_alphanumeric()
                        || bytes[i - 1] == b'_'
                        || bytes[i - 1] == b'.');
                let after = i + needle.len();
                let next_ok = after == bytes.len()
                    || !(bytes[after].is_ascii_alphanumeric() || bytes[after] == b'_');
                if prev_ok && next_ok {
                    rebuilt.push_str("XdsUI.ControlSize");
                    i = after;
                    continue;
                }
            }
            let ch = line[i..].chars().next().unwrap_or_default();
            rebuilt.push(ch);
            i += ch.len_utf8();
        }
        out.push(rebuilt);
    }
    let mut result = out.join("\n");
    if text.ends_with('\n') {
        result.push('\n');
    }
    result
}

/// Scans code characters on a single line (skipping line comments and simple string literals)
/// and updates `brace_depth`, `paren_depth`, and whether any `{` or `)` was observed.
fn scan_delimiters(line: &str, brace_depth: &mut i32, paren_depth: &mut i32) -> (bool, bool) {
    let mut saw_brace = false;
    let mut saw_paren = false;
    let bytes = line.as_bytes();
    let mut i = 0;
    let mut in_string = false;
    let mut in_char = false;
    while i < bytes.len() {
        let b = bytes[i];
        if in_string {
            if b == b'\\' {
                i += 2;
                continue;
            }
            if b == b'"' {
                in_string = false;
            }
            i += 1;
            continue;
        }
        if in_char {
            if b == b'\\' {
                i += 2;
                continue;
            }
            if b == b'\'' {
                in_char = false;
            }
            i += 1;
            continue;
        }
        if b == b'/' && bytes.get(i + 1) == Some(&b'/') {
            break;
        }
        if b == b'"' {
            in_string = true;
            i += 1;
            continue;
        }
        if b == b'\'' && bytes.get(i + 1).is_some_and(|&next| next != b'\'') {
            // Skip char literals like `'{'`, without misreading Rust lifetimes like `'static`.
            if bytes.get(i + 2) == Some(&b'\'')
                || (bytes.get(i + 1) == Some(&b'\\') && bytes.get(i + 3) == Some(&b'\''))
            {
                in_char = true;
                i += 1;
                continue;
            }
        }
        match b {
            b'{' => {
                *brace_depth += 1;
                saw_brace = true;
            }
            b'}' => {
                *brace_depth -= 1;
                saw_brace = true;
            }
            b'(' => {
                *paren_depth += 1;
                saw_paren = true;
            }
            b')' => {
                *paren_depth -= 1;
                saw_paren = true;
            }
            _ => {}
        }
        i += 1;
    }
    (saw_brace, saw_paren)
}

/// Finds how many lines a brace-delimited block starting at `lines[0]` spans.
fn brace_block_len(lines: &[&str]) -> usize {
    let mut brace_depth = 0_i32;
    let mut paren_depth = 0_i32;
    let mut opened = false;
    for (idx, line) in lines.iter().enumerate() {
        let (saw_brace, _) = scan_delimiters(line, &mut brace_depth, &mut paren_depth);
        if saw_brace {
            opened = true;
        }
        if opened && brace_depth <= 0 {
            return idx + 1;
        }
    }
    lines.len()
}

/// Pops preceding doc comments, attributes, and at most one blank line from `out`.
fn pop_leading_trivia(out: &mut Vec<&str>, is_attr: impl Fn(&str) -> bool) {
    while let Some(&last) = out.last() {
        let trimmed = last.trim();
        if trimmed.starts_with("///") || is_attr(trimmed) {
            out.pop();
        } else if trimmed.ends_with("*/") {
            while let Some(prev) = out.pop() {
                if prev.trim_start().starts_with("/*") {
                    break;
                }
            }
        } else {
            break;
        }
    }
    if out.last().is_some_and(|line| line.is_empty()) {
        out.pop();
    }
}

fn swift_decl_target(line: &str) -> Option<(&str, String)> {
    const MODIFIERS: &[&str] = &[
        "@MainActor ",
        "public ",
        "internal ",
        "private ",
        "fileprivate ",
        "final ",
        "indirect ",
    ];
    if line.is_empty() || line.starts_with(char::is_whitespace) {
        return None;
    }
    let mut rest = line;
    while let Some(after) = MODIFIERS.iter().find_map(|m| rest.strip_prefix(m)) {
        rest = after;
    }
    for kind in ["struct ", "enum ", "class ", "protocol ", "extension "] {
        if let Some(after) = rest.strip_prefix(kind) {
            let name: String = after
                .chars()
                .take_while(|ch| ch.is_ascii_alphanumeric() || *ch == '_')
                .collect();
            if !name.is_empty() {
                return Some((kind.trim(), name));
            }
        }
    }
    None
}

fn strip_swift_declarations(text: &str) -> String {
    let lines: Vec<&str> = text.lines().collect();
    let mut out: Vec<&str> = Vec::new();
    let mut at = 0;
    while at < lines.len() {
        let rest = &lines[at..];
        let strip = match swift_decl_target(lines[at]) {
            Some((_, name)) if SWIFT_STRIP_TYPES.contains(&name.as_str()) => true,
            Some(("extension", name)) if name == "View" => {
                let len = brace_block_len(rest);
                rest[..len]
                    .iter()
                    .any(|line| line.contains("func xdsTourTarget("))
            }
            _ => false,
        };
        if !strip {
            out.push(lines[at]);
            at += 1;
            continue;
        }
        pop_leading_trivia(&mut out, |trimmed| trimmed.starts_with('@'));
        at += brace_block_len(rest);
    }
    let mut result = out.join("\n");
    if text.ends_with('\n') {
        result.push('\n');
    }
    result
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
    let exports = if let Some(exports) = catalog.dart_exports.get() {
        exports
    } else {
        let all_component_files = catalog
            .groups
            .iter()
            .map(|group| group.file_name.as_str())
            .collect();
        let loaded = DartExports::load(&all_component_files)?;
        catalog.dart_exports.get_or_init(|| loaded)
    };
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
            rewrite_dart_imports(&file_name, &renamed, ejected_files, exports, &tpl.files);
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
#[derive(Debug)]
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

/// The name of the top-level function or constant that starts on `line`.
fn dart_member_on(line: &str) -> Option<String> {
    if !line.starts_with(|ch: char| ch.is_ascii_alphabetic()) {
        return None;
    }
    dart_public_declarations(line).pop_first()
}

/// The top-level function or constant that starts at the first of `lines`: its name and its words.
fn dart_member(lines: &[&str]) -> Option<(String, BTreeSet<String>)> {
    let name = dart_member_on(lines.first()?)?;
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

/// The name of the type whose declaration starts on `line`, and whether it says what an option may
/// be.
fn dart_type_on(line: &str) -> Option<(String, bool)> {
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
        .find_map(|&(start, of_option)| Some((line.strip_prefix(start)?, of_option)))?;
    let name = rest
        .chars()
        .take_while(|ch| ch.is_ascii_alphanumeric() || *ch == '_')
        .collect();
    Some((name, of_option))
}

/// The type whose declaration starts at the first of `lines`.
fn dart_type(lines: &[&str]) -> Option<DartType> {
    let (name, of_option) = dart_type_on(lines.first()?)?;
    let mut header = String::new();
    for line in lines {
        header.push_str(line);
        header.push(' ');
        if line.contains('{') {
            break;
        }
    }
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
        .filter(|&at| dart_type_on(lines[at]).is_none())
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
        let name = dart_type_on(lines[at])
            .map(|(name, _)| name)
            .or_else(|| dart_member_on(lines[at]));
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
    /// or nothing where the file, whose `words` these are, uses no other.
    fn import_of_copy(&self, line: &str, file: &str, words: &BTreeSet<String>) -> Option<String> {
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

    /// Whether a file of these `words` uses a name of `file` that the library keeps to itself, so
    /// that the copy needs a copy of that file too.
    fn needs_a_copy(&self, file: &str, words: &BTreeSet<String>) -> bool {
        self.kept
            .get(file)
            .is_some_and(|kept| !kept.is_disjoint(words))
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
    let words = dart_words(text);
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
        if !public && (ejected_files.contains(rel) || exports.needs_a_copy(rel, &words)) {
            copied.extend(exports.exported(rel));
            needs_library_import = true;
            if let Some(import) = exports.import_of_copy(line, rel, &words) {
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

/// Kotlin types that stay in `xds.ui`: option enums referenced by `ComponentDefaults` and shared
/// cross-component data/option types so defaults and sibling composables share one type identity.
const COMPOSE_STRIP_TYPES: &[&str] = &[
    "AgentApprovalTone",
    "AlertDialogTone",
    "AspectRatioValue",
    "AvatarPerson",
    "AvatarSize",
    "BadgeTone",
    "Band",
    "BandEdge",
    "BannerTone",
    "BarListSize",
    "BarListTone",
    "ButtonVariant",
    "ChartSeries",
    "ChartVariant",
    "ControlSize",
    "CopyButtonSize",
    "CopyButtonVariant",
    "DateTimePickerSize",
    "DayMarks",
    "DescriptionListLayout",
    "DiffViewLayout",
    "FabSize",
    "FabTone",
    "IconSize",
    "MediaCardLayout",
    "MenuAlign",
    "MenuItem",
    "MenuTriggerMode",
    "MeterTone",
    "NativeSelectSize",
    "PopoverPlacement",
    "ProgressRingSize",
    "SelectOption",
    "SkeletonShape",
    "SourcesVariant",
    "SparklineTone",
    "SparklineVariant",
    "SpinnerSize",
    "SplitButtonVariant",
    "StackLayout",
    "StatusDotSize",
    "StatusDotTone",
    "StepItem",
    "StepsLayout",
    "TagInputSize",
    "TextTone",
    "TextVariant",
    "ThumbnailRatio",
    "ToastAction",
    "ToastTone",
    "TrackerSize",
    "UploadFile",
    "UploadStatus",
];

fn render_compose(
    groups: &[&NativeGroup],
    compose_package: &str,
    component_files: &mut BTreeMap<String, String>,
) -> Result<()> {
    for group in groups {
        let renamed = extract_template_source(NativeChannel::Compose, &group.template_path)?;
        let stripped = strip_kotlin_declarations(&renamed);
        let rewritten = rewrite_kotlin_package(&stripped, compose_package);
        component_files.insert(group.file_name.clone(), rewritten);
    }
    Ok(())
}

fn kotlin_decl_name(line: &str) -> Option<String> {
    const MODIFIERS: &[&str] = &[
        "public ",
        "internal ",
        "sealed ",
        "data ",
        "enum ",
        "value ",
        "open ",
        "abstract ",
    ];
    if line.is_empty() || line.starts_with(char::is_whitespace) {
        return None;
    }
    let mut rest = line;
    while let Some(after) = MODIFIERS.iter().find_map(|m| rest.strip_prefix(m)) {
        rest = after;
    }
    for kind in ["class ", "interface ", "object "] {
        if let Some(after) = rest.strip_prefix(kind) {
            let name: String = after
                .chars()
                .take_while(|ch| ch.is_ascii_alphanumeric() || *ch == '_')
                .collect();
            if !name.is_empty() {
                return Some(name);
            }
        }
    }
    None
}

fn kotlin_decl_len(lines: &[&str]) -> usize {
    let mut brace_depth = 0_i32;
    let mut paren_depth = 0_i32;
    let mut saw_brace = false;
    for (idx, line) in lines.iter().enumerate() {
        let (has_brace, _) = scan_delimiters(line, &mut brace_depth, &mut paren_depth);
        if has_brace {
            saw_brace = true;
        }
        if brace_depth <= 0 && paren_depth <= 0 {
            if saw_brace {
                return idx + 1;
            }
            // Bodyless class/data class (e.g. `data class AvatarPerson(...)`) ends once the
            // parameter list closes, unless the next line opens a class body `{`.
            let next_opens = lines
                .get(idx + 1)
                .is_some_and(|next| next.trim_start().starts_with('{'));
            if !next_opens {
                return idx + 1;
            }
        }
    }
    lines.len()
}

fn strip_kotlin_declarations(text: &str) -> String {
    let lines: Vec<&str> = text.lines().collect();
    let mut out: Vec<&str> = Vec::new();
    let mut at = 0;
    while at < lines.len() {
        let rest = &lines[at..];
        let strip = kotlin_decl_name(lines[at])
            .is_some_and(|name| COMPOSE_STRIP_TYPES.contains(&name.as_str()));
        if !strip {
            out.push(lines[at]);
            at += 1;
            continue;
        }
        pop_leading_trivia(&mut out, |trimmed| trimmed.starts_with('@'));
        at += kotlin_decl_len(rest);
    }
    let mut result = out.join("\n");
    if text.ends_with('\n') {
        result.push('\n');
    }
    result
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

/// GPUI types that stay in `xds_ui`: option enums referenced by `Defaults` and shared
/// cross-component types so defaults and sibling components share one type identity.
const GPUI_STRIP_TYPES: &[&str] = &[
    "AgentApprovalTone",
    "AlertDialogTone",
    "AspectRatioValue",
    "AvatarSize",
    "BadgeTone",
    "BannerTone",
    "BarListSize",
    "BarListTone",
    "ButtonVariant",
    "ChartVariant",
    "ControlSize",
    "CopyButtonSize",
    "CopyButtonVariant",
    "DateRange",
    "DateTimePickerSize",
    "DescriptionListLayout",
    "DiffViewLayout",
    "DrawerSide",
    "IconSize",
    "MediaCardLayout",
    "MenuAlign",
    "MenuItem",
    "MenuTriggerMode",
    "MeterTone",
    "NativeSelectSize",
    "PopoverPlacement",
    "ProgressRingSize",
    "SelectOption",
    "SkeletonShape",
    "SortDirection",
    "SourcesVariant",
    "SparklineTone",
    "SparklineVariant",
    "SpinnerSize",
    "SplitButtonVariant",
    "StackLayout",
    "StatusDotSize",
    "StatusDotTone",
    "StepsLayout",
    "Submenu",
    "TableRow",
    "TableRows",
    "TagInputSize",
    "TextTone",
    "TextVariant",
    "ThumbnailRatio",
    "ToastTone",
    "TrackerSize",
];

/// GPUI base-module types declared in a component file that must stay in `xds_ui::base` so
/// ejected callers pass the same type identity to `xds_ui::base` APIs (e.g. `Choosing::Range`), or
/// hold them in a type that stays (a `Submenu` its entries).
const GPUI_STRIP_BASE_TYPES: &[&str] = &["MenuEntry", "RangeChoosing"];

struct GpuiIndex {
    /// Map from root-exported symbol name in `lib.rs` to the module stem that defines it.
    root_owner: BTreeMap<String, String>,
    /// Symbols exported by `xds_ui::base` (directly or re-exported).
    base_exports: BTreeSet<String>,
}

impl GpuiIndex {
    fn load() -> Result<Self> {
        let lib_src = extract_template_source(NativeChannel::Gpui, "crates/acme-ui/src/lib.rs")?;
        let base_src = extract_template_source(NativeChannel::Gpui, "crates/acme-ui/src/base.rs")?;
        let mut root_owner = BTreeMap::new();
        for stmt in joined_rust_uses(&lib_src) {
            let Some(rest) = stmt.trim().strip_prefix("pub use ") else {
                continue;
            };
            let rest = rest.trim_end_matches(';').trim();
            if let Some((module, items)) = parse_rust_use_group(rest) {
                if module == "xds_tokens" || module == "chrono" {
                    continue;
                }
                for (name, alias) in items {
                    let exported = alias.unwrap_or(name);
                    if exported != "_" {
                        root_owner.insert(exported, module.clone());
                    }
                }
            }
        }
        let mut base_exports = BTreeSet::new();
        for stmt in joined_rust_uses(&base_src) {
            let Some(rest) = stmt.trim().strip_prefix("pub use ") else {
                continue;
            };
            let rest = rest.trim_end_matches(';').trim();
            if let Some(after_crate) = rest.strip_prefix("crate::")
                && let Some((_, items)) = parse_rust_use_group(after_crate)
            {
                for (name, alias) in items {
                    let exported = alias.unwrap_or(name);
                    if exported != "_" {
                        base_exports.insert(exported);
                    }
                }
            }
        }
        // Also collect items defined directly in `base.rs` (`pub fn`, `pub struct`, etc.).
        for line in base_src.lines() {
            if line.starts_with(char::is_whitespace) {
                continue;
            }
            for prefix in [
                "pub fn ",
                "pub const fn ",
                "pub struct ",
                "pub enum ",
                "pub trait ",
                "pub type ",
                "pub const ",
            ] {
                if let Some(rest) = line.strip_prefix(prefix) {
                    let ident: String = rest
                        .chars()
                        .take_while(|ch| ch.is_ascii_alphanumeric() || *ch == '_')
                        .collect();
                    if !ident.is_empty() {
                        base_exports.insert(ident);
                    }
                }
            }
        }
        Ok(Self {
            root_owner,
            base_exports,
        })
    }
}

/// Joins multi-line top-level `use` / `pub use` statements into single strings.
fn joined_rust_uses(text: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut current: Option<String> = None;
    for line in text.lines() {
        if let Some(buf) = &mut current {
            buf.push(' ');
            buf.push_str(line.trim());
            if line.trim_end().ends_with(';') {
                out.push(current.take().unwrap_or_default());
            }
            continue;
        }
        let trimmed = line.trim_start();
        if trimmed.starts_with("use ") || trimmed.starts_with("pub use ") {
            if line.trim_end().ends_with(';') {
                out.push(line.to_owned());
            } else {
                current = Some(line.to_owned());
            }
        }
    }
    if let Some(buf) = current {
        out.push(buf);
    }
    out
}

type RustUseItem = (String, Option<String>);
type RustUseGroup = (String, Vec<RustUseItem>);

/// Parses `<module>::<item>` or `<module>::{a, b as c}` into `(module, Vec<(name, Option<alias>)>)`.
fn parse_rust_use_group(path: &str) -> Option<RustUseGroup> {
    let (module, tail) = path.split_once("::")?;
    let module = module.trim().to_owned();
    let tail = tail.trim();
    let parse_leaf = |entry: &str| -> Option<(String, Option<String>)> {
        let entry = entry.trim();
        if entry.is_empty() {
            return None;
        }
        if let Some((name, alias)) = entry.split_once(" as ") {
            Some((name.trim().to_owned(), Some(alias.trim().to_owned())))
        } else {
            Some((entry.to_owned(), None))
        }
    };
    if let Some(inner) = tail.strip_prefix('{').and_then(|s| s.strip_suffix('}')) {
        let items = inner.split(',').filter_map(parse_leaf).collect();
        Some((module, items))
    } else {
        Some((module, parse_leaf(tail).into_iter().collect()))
    }
}

fn rust_item_len(lines: &[&str]) -> usize {
    let mut brace_depth = 0_i32;
    let mut paren_depth = 0_i32;
    let mut opened_brace = false;
    for (idx, line) in lines.iter().enumerate() {
        let (saw_brace, _) = scan_delimiters(line, &mut brace_depth, &mut paren_depth);
        if saw_brace {
            opened_brace = true;
        }
        let code = line.split("//").next().unwrap_or_default().trim_end();
        if brace_depth <= 0 && paren_depth <= 0 && (opened_brace || code.ends_with(';')) {
            return idx + 1;
        }
    }
    lines.len()
}

/// Returns `(kind, type_name)` when `line` begins a top-level `pub struct`, `pub enum`, or `impl`.
fn rust_decl_target(lines: &[&str]) -> Option<(&'static str, String)> {
    let line = *lines.first()?;
    if line.is_empty() || line.starts_with(char::is_whitespace) {
        return None;
    }
    for (prefix, kind) in [("pub enum ", "type"), ("pub struct ", "type")] {
        if let Some(after) = line.strip_prefix(prefix) {
            let name: String = after
                .chars()
                .take_while(|ch| ch.is_ascii_alphanumeric() || *ch == '_')
                .collect();
            if !name.is_empty() {
                return Some((kind, name));
            }
        }
    }
    if line.starts_with("impl ") || line.starts_with("impl<") {
        let mut header = String::new();
        for l in lines {
            header.push_str(l);
            header.push(' ');
            if l.contains('{') {
                break;
            }
        }
        let before_brace = header.split('{').next().unwrap_or_default();
        let before_where = before_brace.split(" where ").next().unwrap_or(before_brace);
        let target_segment = if let Some((_, after_for)) = before_where.rsplit_once(" for ") {
            after_for.trim()
        } else {
            let after_impl = before_where.strip_prefix("impl").unwrap_or(before_where);
            // Skip optional generic `<...>` right after `impl`.
            let mut rest = after_impl.trim_start();
            if rest.starts_with('<') {
                let mut depth = 0_i32;
                let mut end = 0;
                for (i, ch) in rest.char_indices() {
                    match ch {
                        '<' => depth += 1,
                        '>' => {
                            depth -= 1;
                            if depth == 0 {
                                end = i + 1;
                                break;
                            }
                        }
                        _ => {}
                    }
                }
                rest = rest[end..].trim_start();
            }
            rest
        };
        let name: String = target_segment
            .chars()
            .take_while(|ch| ch.is_ascii_alphanumeric() || *ch == '_')
            .collect();
        if !name.is_empty() {
            return Some(("impl", name));
        }
    }
    None
}

/// Removes `#[cfg(test)]` items and declarations/impls of `GPUI_STRIP_TYPES` /
/// `GPUI_STRIP_BASE_TYPES`, returning the cleaned source and the stripped root/base type names.
fn strip_rust_items(text: &str) -> (String, BTreeSet<String>, BTreeSet<String>) {
    let lines: Vec<&str> = text.lines().collect();
    let mut out: Vec<&str> = Vec::new();
    let mut stripped_types = BTreeSet::new();
    let mut stripped_base_types = BTreeSet::new();
    let mut at = 0;
    while at < lines.len() {
        let rest = &lines[at..];
        if lines[at].trim() == "#[cfg(test)]" {
            pop_leading_trivia(&mut out, |trimmed| trimmed.starts_with("#["));
            // Skip `#[cfg(test)]` plus any stacked attributes and the item it annotates.
            at += 1;
            while at < lines.len()
                && (lines[at].trim().is_empty()
                    || lines[at].trim_start().starts_with('#')
                    || lines[at].trim_start().starts_with("///"))
            {
                at += 1;
            }
            if at < lines.len() {
                at += rust_item_len(&lines[at..]);
            }
            continue;
        }
        if let Some((kind, name)) = rust_decl_target(rest)
            && (GPUI_STRIP_TYPES.contains(&name.as_str())
                || GPUI_STRIP_BASE_TYPES.contains(&name.as_str()))
        {
            if kind == "type" {
                if GPUI_STRIP_BASE_TYPES.contains(&name.as_str()) {
                    stripped_base_types.insert(name);
                } else {
                    stripped_types.insert(name);
                }
            }
            // Pop stacked attributes (including multi-line `#[derive(...)]`) and doc comments.
            while let Some(&last) = out.last() {
                let trimmed = last.trim();
                if trimmed.starts_with("///") || trimmed.starts_with("#[") {
                    out.pop();
                } else if trimmed.ends_with(")]") {
                    while let Some(prev) = out.pop() {
                        if prev.trim_start().starts_with("#[") {
                            break;
                        }
                    }
                } else {
                    break;
                }
            }
            if out.last().is_some_and(|line| line.is_empty()) {
                out.pop();
            }
            at += rust_item_len(rest);
            continue;
        }
        out.push(lines[at]);
        at += 1;
    }
    let mut result = out.join("\n");
    if text.ends_with('\n') {
        result.push('\n');
    }
    (result, stripped_types, stripped_base_types)
}

fn route_gpui_item(
    module: Option<&str>,
    name: &str,
    ejected_stems: &BTreeSet<&str>,
    index: &GpuiIndex,
) -> String {
    if module == Some("base") {
        return format!("xds_ui::base::{name}");
    }
    if GPUI_STRIP_TYPES.contains(&name) {
        return format!("xds_ui::{name}");
    }
    if index.base_exports.contains(name) {
        return format!("xds_ui::base::{name}");
    }
    if let Some(mod_name) = module {
        if ejected_stems.contains(mod_name) {
            return format!("super::{mod_name}::{name}");
        }
        return format!("xds_ui::{name}");
    }
    if let Some(owner) = index.root_owner.get(name)
        && ejected_stems.contains(owner.as_str())
    {
        return format!("super::{owner}::{name}");
    }
    format!("xds_ui::{name}")
}

fn rewrite_inline_crate_paths(
    line: &str,
    ejected_stems: &BTreeSet<&str>,
    index: &GpuiIndex,
) -> String {
    let trimmed = line.trim_start();
    if trimmed.starts_with("///") || trimmed.starts_with("//!") {
        return line.to_owned();
    }
    let mut line = line
        .replace("xds_tokens::", "xds_ui::tokens::")
        .replace("crate::base::", "xds_ui::base::");
    // Rewrite standalone `chrono::` references that are not already under `base::chrono::`.
    if line.contains("chrono::") && !line.contains("base::chrono::") {
        line = line.replace("chrono::", "xds_ui::base::chrono::");
    }
    let mut out = String::with_capacity(line.len());
    let mut rest = line.as_str();
    while let Some(pos) = rest.find("crate::") {
        out.push_str(&rest[..pos]);
        let after = &rest[pos + "crate::".len()..];
        let first: String = after
            .chars()
            .take_while(|ch| ch.is_ascii_alphanumeric() || *ch == '_')
            .collect();
        let after_first = &after[first.len()..];
        if let Some(after_colons) = after_first.strip_prefix("::") {
            let second: String = after_colons
                .chars()
                .take_while(|ch| ch.is_ascii_alphanumeric() || *ch == '_')
                .collect();
            if !second.is_empty()
                && first
                    .chars()
                    .next()
                    .is_some_and(|ch| ch.is_ascii_lowercase())
            {
                let routed = route_gpui_item(Some(&first), &second, ejected_stems, index);
                out.push_str(&routed);
                rest = &after_colons[second.len()..];
                continue;
            }
        }
        if first.is_empty() {
            out.push_str("crate::");
            rest = after;
        } else {
            let routed = route_gpui_item(None, &first, ejected_stems, index);
            out.push_str(&routed);
            rest = after_first;
        }
    }
    out.push_str(rest);
    out
}

fn rewrite_rust_use_stmt(
    stmt: &str,
    ejected_stems: &BTreeSet<&str>,
    index: &GpuiIndex,
) -> Vec<String> {
    let trimmed = stmt.trim();
    if trimmed == "use xds_tokens as tokens;" {
        return vec!["use xds_ui::tokens as tokens;".to_owned()];
    }
    if let Some(after) = trimmed.strip_prefix("use xds_tokens::") {
        return vec![format!("use xds_ui::tokens::{after}")];
    }
    if let Some(after) = trimmed.strip_prefix("use chrono::") {
        return vec![format!("use xds_ui::base::chrono::{after}")];
    }
    if let Some(after) = trimmed.strip_prefix("use unicode_normalization::") {
        return vec![format!("use xds_ui::base::unicode_normalization::{after}")];
    }
    let Some(after) = trimmed.strip_prefix("use crate::") else {
        return vec![stmt.to_owned()];
    };
    let path = after.trim_end_matches(';').trim();
    if path == "base::ext::*" {
        return vec!["use xds_ui::base::ext::*;".to_owned()];
    }
    if let Some(rest) = path.strip_prefix("base::") {
        return vec![format!("use xds_ui::base::{rest};")];
    }
    if let Some((module, items)) = parse_rust_use_group(path) {
        return items
            .into_iter()
            .map(|(name, alias)| {
                let target = route_gpui_item(Some(&module), &name, ejected_stems, index);
                match alias {
                    Some(alias) => format!("use {target} as {alias};"),
                    None => format!("use {target};"),
                }
            })
            .collect();
    }
    // Single root import `use crate::Foo;` or `use crate::Foo as _;`.
    let (name, alias) = match path.split_once(" as ") {
        Some((n, a)) => (n.trim(), Some(a.trim())),
        None => (path, None),
    };
    let target = route_gpui_item(None, name, ejected_stems, index);
    vec![match alias {
        Some(alias) => format!("use {target} as {alias};"),
        None => format!("use {target};"),
    }]
}

fn render_gpui(
    _catalog: &NativeCatalog,
    groups: &[&NativeGroup],
    ejected_files: &BTreeSet<String>,
    component_files: &mut BTreeMap<String, String>,
    _support_files: &mut BTreeMap<String, String>,
) -> Result<()> {
    let ejected_stems: BTreeSet<&str> = ejected_files
        .iter()
        .filter_map(|file| file.strip_suffix(".rs"))
        .collect();
    let index = GpuiIndex::load()?;

    for group in groups {
        let renamed = extract_template_source(NativeChannel::Gpui, &group.template_path)?;
        let (stripped, stripped_types, stripped_base_types) = strip_rust_items(&renamed);
        let rewritten = rewrite_rust_source(
            &stripped,
            &stripped_types,
            &stripped_base_types,
            &ejected_stems,
            &index,
        );
        component_files.insert(group.file_name.clone(), rewritten);
    }
    Ok(())
}

fn rewrite_rust_source(
    text: &str,
    stripped_types: &BTreeSet<String>,
    stripped_base_types: &BTreeSet<String>,
    ejected_stems: &BTreeSet<&str>,
    index: &GpuiIndex,
) -> String {
    let lines: Vec<&str> = text.lines().collect();
    let mut out: Vec<String> = Vec::new();
    let mut at = 0;
    let mut has_base_ext = false;

    while at < lines.len() {
        let line = lines[at];
        let trimmed = line.trim_start();
        if !line.starts_with(char::is_whitespace) && trimmed.starts_with("use ") {
            let mut stmt = line.to_owned();
            while !stmt.trim_end().ends_with(';') && at + 1 < lines.len() {
                at += 1;
                stmt.push(' ');
                stmt.push_str(lines[at].trim());
            }
            for rewritten in rewrite_rust_use_stmt(&stmt, ejected_stems, index) {
                if rewritten == "use xds_ui::base::ext::*;" {
                    has_base_ext = true;
                }
                out.push(rewritten);
            }
            at += 1;
            continue;
        }
        out.push(rewrite_inline_crate_paths(line, ejected_stems, index));
        at += 1;
    }

    // Insert the base extension traits prelude and any types stripped from this file right after
    // leading module doc comments (`//!`).
    let mut preamble = Vec::new();
    if !has_base_ext {
        preamble.push("#[allow(unused_imports)]".to_owned());
        preamble.push("use xds_ui::base::ext::*;".to_owned());
    }
    if !stripped_types.is_empty() {
        let list: Vec<&str> = stripped_types.iter().map(String::as_str).collect();
        preamble.push("#[allow(unused_imports)]".to_owned());
        preamble.push(format!("use xds_ui::{{{}}};", list.join(", ")));
    }
    if !stripped_base_types.is_empty() {
        let list: Vec<&str> = stripped_base_types.iter().map(String::as_str).collect();
        preamble.push("#[allow(unused_imports)]".to_owned());
        preamble.push(format!("use xds_ui::base::{{{}}};", list.join(", ")));
    }
    if !preamble.is_empty() {
        let insert_at = out
            .iter()
            .position(|line| !line.starts_with("//!") && !line.is_empty())
            .unwrap_or(0);
        out.splice(insert_at..insert_at, preamble);
    }

    let mut result = out.join("\n");
    if text.ends_with('\n') {
        result.push('\n');
    }
    result
}

#[cfg(test)]
mod tests {
    use std::sync::LazyLock;

    use super::*;

    /// Every component of the Flutter library, each ejected alone and then all of them together.
    static FLUTTER_COPIES: LazyLock<Vec<(String, RenderedNative)>> = LazyLock::new(|| {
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
    });

    /// `mise run check:library-flutter` compiles the copies. This says the same of their imports
    /// without Flutter: a name comes from one place, and every file a copy names is there.
    #[test]
    fn an_ejected_flutter_component_gets_each_name_from_one_place() {
        let mut wrong = Vec::new();
        for (ejected, copies) in &*FLUTTER_COPIES {
            let files: BTreeMap<&String, &String> = copies
                .component_files
                .iter()
                .chain(&copies.support_files)
                .collect();
            let declared: BTreeSet<String> = files
                .values()
                .flat_map(|text| dart_public_declarations(text))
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
                    if words.contains(widget)
                        && !declared.contains(widget)
                        && !hidden.contains(widget)
                    {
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
        for (ejected, copies) in &*FLUTTER_COPIES {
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

    /// An inherited widget is found by its type, and that of a copy is another type than the
    /// library's: what the copy puts around it, the library's widgets do not find, nor the other way
    /// round. It compiles, and a press in a menu closes the popover it is in.
    #[test]
    fn a_flutter_copy_brings_no_inherited_widget_of_its_own() {
        // Only a preview and the library's own tests put these around anything.
        const FOR_TESTS: [&str; 2] = ["GlassPreviewOverride", "GlassTestSettings"];
        let mut own = BTreeSet::new();
        for (ejected, copies) in &*FLUTTER_COPIES {
            for (file, text) in copies.component_files.iter().chain(&copies.support_files) {
                for line in text.lines() {
                    if let Some((declaration, _)) = line.split_once(" extends Inherited")
                        && let Some(name) = declaration.strip_prefix("class ")
                        && !name.starts_with('_')
                        && !FOR_TESTS.contains(&name)
                    {
                        own.insert(format!("{ejected}: {file} declares {name}"));
                    }
                }
            }
        }
        assert_eq!(own, BTreeSet::new());
    }

    #[test]
    fn gpui_copies_leave_no_crate_or_tokens_imports_and_strip_defaults_types() {
        let catalog = NativeCatalog::load(NativeChannel::Gpui).expect("the catalog");
        let all: BTreeSet<String> = catalog
            .groups
            .iter()
            .flat_map(|group| group.components.iter().cloned())
            .collect();
        let rendered = catalog.render_ejected(&all, "").expect("gpui --all");
        assert!(rendered.support_files.is_empty());
        for (file, text) in &rendered.component_files {
            assert!(
                !text.contains("#[cfg(test)]"),
                "{file} still contains #[cfg(test)]"
            );
            assert!(
                !text.contains("xds_tokens"),
                "{file} still references xds_tokens"
            );
            for line in text.lines() {
                let trimmed = line.trim_start();
                if trimmed.starts_with("///") || trimmed.starts_with("//!") {
                    continue;
                }
                assert!(
                    !line.contains("crate::"),
                    "{file} still contains crate:: in: {line}"
                );
            }
        }
        let components_rs = &rendered.component_files["components.rs"];
        assert!(!components_rs.contains("pub enum ButtonVariant"));
        assert!(!components_rs.contains("pub enum ControlSize"));
        assert!(components_rs.contains("use xds_ui::{"));
    }

    #[test]
    fn compose_copies_strip_defaults_types_and_never_import_coil() {
        let catalog = NativeCatalog::load(NativeChannel::Compose).expect("the catalog");
        let all: BTreeSet<String> = catalog
            .groups
            .iter()
            .flat_map(|group| group.components.iter().cloned())
            .collect();
        let rendered = catalog
            .render_ejected(&all, "com.example.ui")
            .expect("compose --all");
        for (file, text) in &rendered.component_files {
            assert!(
                text.starts_with("package com.example.ui\n\nimport xds.ui.*\n"),
                "{file} missing rewritten package/import"
            );
            assert!(!text.contains("coil3."), "{file} still imports coil3");
        }
        assert!(!rendered.component_files["Button.kt"].contains("enum class ButtonVariant"));
        assert!(!rendered.component_files["Button.kt"].contains("enum class ControlSize"));
    }

    /// The name a top-level declaration of a Kotlin file has, without its receiver, and whether
    /// the library keeps it to itself.
    fn kotlin_declaration(line: &str) -> Option<(&str, bool)> {
        let internal = line.strip_prefix("internal ");
        let mut rest = internal.unwrap_or(line);
        while let Some(after) = [
            "expect ",
            "actual ",
            "inline ",
            "data ",
            "enum ",
            "sealed ",
            "suspend ",
            "const ",
            "value ",
            "open ",
            "abstract ",
        ]
        .iter()
        .find_map(|modifier| rest.strip_prefix(modifier))
        {
            rest = after;
        }
        let rest = ["fun ", "val ", "var ", "class ", "interface ", "object "]
            .iter()
            .find_map(|kind| rest.strip_prefix(kind))?;
        // `fun <T> List<T>.name(`, `val Dp.name: Float`
        let rest = match rest.strip_prefix('<') {
            Some(generics) => generics.split_once("> ")?.1,
            None => rest,
        };
        let end = rest.find(['(', ':', '=', ' ', '{']).unwrap_or(rest.len());
        let name = rest[..end].rsplit('.').next()?;
        (!name.is_empty()).then_some((name, internal.is_some()))
    }

    /// A copy is in a module of the app, which sees the library's public names only.
    /// `mise run check:library-compose` compiles the copies; this says so of every change.
    #[test]
    fn a_compose_copy_uses_no_internal_name_of_the_library() {
        let (mut internal, mut public) = (BTreeSet::new(), BTreeSet::new());
        for path in template::template().files.keys() {
            if !path.starts_with("kotlin/ui/src/") || !path.contains("Main/kotlin/") {
                continue;
            }
            let text = extract_template_source(NativeChannel::Compose, path).expect("a source");
            for (name, is_internal) in text.lines().filter_map(kotlin_declaration) {
                let names = if is_internal {
                    &mut internal
                } else {
                    &mut public
                };
                names.insert(name.to_owned());
            }
        }
        // A public function may have an overload that is not.
        internal.retain(|name| !public.contains(name));
        assert!(internal.contains("dateTimeOf") && internal.contains("reordered"));

        let catalog = NativeCatalog::load(NativeChannel::Compose).expect("the catalog");
        let mut used = Vec::new();
        for group in &catalog.groups {
            let copies = catalog
                .render_ejected(&BTreeSet::from([group.components[0].clone()]), "xds.app")
                .expect("the copies");
            for (file, text) in &copies.component_files {
                let own: BTreeSet<&str> = text
                    .lines()
                    .filter_map(kotlin_declaration)
                    .map(|(name, _)| name)
                    .collect();
                let code: String = text
                    .lines()
                    .filter(|line| !line.trim_start().starts_with(['*', '/']))
                    .collect::<Vec<_>>()
                    .join("\n");
                used.extend(
                    words(&code)
                        .into_iter()
                        .filter(|word| internal.contains(*word) && !own.contains(word))
                        .map(|word| (file.clone(), word.to_owned())),
                );
            }
        }
        assert_eq!(used, Vec::<(String, String)>::new());
    }

    /// What of the shell slot is wrong in the copies of an `AppShell` and of a `Sidebar`.
    ///
    /// The two fit each other through it: the shell says that it is its drawer, and the sidebar
    /// that it is collapsed. An app may eject one and take the other from the library, so both
    /// have to use the library's. A copy with a slot of its own compiles, and hears nothing.
    ///
    /// `slot` are the names the library declares, of which both use the first, and `declared` the
    /// names a file does.
    fn faults_of_the_shell_slot(
        channel: NativeChannel,
        library: &str,
        slot: &[&str],
        declared: impl Fn(&str) -> BTreeSet<String>,
    ) -> Vec<String> {
        let has_slot = |text: &str| declared(text).iter().any(|name| slot.contains(&&**name));
        let catalog = NativeCatalog::load(channel).expect("the catalog");
        let mut faults = Vec::new();

        let homes: Vec<&String> = template::template()
            .files
            .keys()
            .filter(|path| path.starts_with(library))
            .filter(|path| has_slot(&extract_template_source(channel, path).expect("a source")))
            .collect();
        assert_eq!(homes.len(), 1, "the slot is in {homes:?}");
        if catalog
            .groups
            .iter()
            .any(|group| group.template_path == *homes[0])
        {
            faults.push(format!("{} is copied with its component", homes[0]));
        }

        for ejected in [&["Sidebar"][..], &["AppShell"], &["AppShell", "Sidebar"]] {
            let names = ejected.iter().map(|&name| name.to_owned()).collect();
            let copies = catalog
                .render_ejected(&names, "xds.app")
                .expect("the copies");
            assert_eq!(copies.component_files.len(), ejected.len());
            for (file, text) in &copies.component_files {
                if !words(text).contains(slot[0]) {
                    faults.push(format!("{ejected:?}: {file} uses no slot"));
                }
            }
            for (file, text) in copies.component_files.iter().chain(&copies.support_files) {
                if has_slot(text) {
                    faults.push(format!("{ejected:?}: {file} has a slot of its own"));
                }
            }
        }
        faults
    }

    /// The keys a Swift file adds to the environment, and whether an app sees them.
    fn swift_environment_keys(text: &str) -> BTreeMap<String, bool> {
        let mut public = false;
        let mut keys = BTreeMap::new();
        for line in text.lines() {
            if line.starts_with(char::is_alphabetic) {
                public = line.starts_with("public extension EnvironmentValues");
            }
            if let Some((_, key)) = line
                .split_once("@Entry ")
                .and_then(|(_, declaration)| declaration.split_once("var "))
            {
                let name = key.split(':').next().unwrap_or(key).to_owned();
                keys.insert(name, public && !line.contains("@Entry internal "));
            }
        }
        keys
    }

    #[test]
    fn a_swift_copy_takes_the_shell_slot_from_the_library() {
        assert_eq!(
            faults_of_the_shell_slot(
                NativeChannel::Swift,
                "swift/ui/Sources/AcmeUI/",
                &["xdsInShellDrawer"],
                |text| swift_environment_keys(text).into_keys().collect(),
            ),
            Vec::<String>::new()
        );
        let public = template::template()
            .files
            .keys()
            .filter(|path| path.starts_with("swift/ui/Sources/AcmeUI/"))
            .any(|path| {
                let text = extract_template_source(NativeChannel::Swift, path).expect("a source");
                swift_environment_keys(&text).get("xdsInShellDrawer") == Some(&true)
            });
        assert!(public, "the library keeps the slot to itself");
    }

    #[test]
    fn a_flutter_copy_takes_the_shell_slot_from_the_library() {
        // A file the library does not export is copied beside the component that imports it.
        assert_eq!(
            faults_of_the_shell_slot(
                NativeChannel::Flutter,
                "flutter/ui/lib/",
                &["ShellSlot"],
                dart_public_declarations,
            ),
            Vec::<String>::new()
        );
    }

    #[test]
    fn a_compose_copy_takes_the_shell_slot_from_the_library() {
        assert_eq!(
            faults_of_the_shell_slot(
                NativeChannel::Compose,
                "kotlin/ui/src/commonMain/kotlin/",
                &["LocalShellSlot", "ShellSlot"],
                |text| {
                    text.lines()
                        .filter_map(kotlin_declaration)
                        .map(|(name, _)| name.to_owned())
                        .collect()
                },
            ),
            Vec::<String>::new()
        );
    }

    /// The same of a GPUI copy: what it takes from the library is at its root, or in `base`.
    #[test]
    fn a_gpui_copy_takes_only_what_the_library_exports() {
        let index = GpuiIndex::load().expect("the library's names");
        let catalog = NativeCatalog::load(NativeChannel::Gpui).expect("the catalog");
        let mut missing = Vec::new();
        for group in &catalog.groups {
            let copies = catalog
                .render_ejected(&BTreeSet::from([group.components[0].clone()]), "")
                .expect("the copies");
            for (file, text) in &copies.component_files {
                for stmt in joined_rust_uses(text) {
                    let path = stmt.trim().trim_end_matches(';').to_owned();
                    let Some(path) = path.strip_prefix("use xds_ui::") else {
                        continue;
                    };
                    let in_base = path.strip_prefix("base::");
                    let path = in_base.unwrap_or(path);
                    // A path into a module, such as `base::ext::*` or `base::chrono::{Local, Months}`.
                    if path
                        .split('{')
                        .next()
                        .is_some_and(|module| module.contains("::"))
                    {
                        continue;
                    }
                    let items = path.trim_matches(['{', '}']).split(',');
                    for item in items.map(str::trim) {
                        let name = item.split(" as ").next().unwrap_or(item);
                        let exported = match in_base {
                            Some(_) => index.base_exports.contains(name),
                            None => name == "tokens" || index.root_owner.contains_key(name),
                        };
                        if !exported {
                            missing.push((file.clone(), name.to_owned()));
                        }
                    }
                }
            }
        }
        assert_eq!(missing, Vec::<(String, String)>::new());
    }

    /// `RangeChoosing` stays in the library, so what a copied `DateRangePicker` puts in it does too:
    /// the copy declares an `Unavailable` of its own, which is another type.
    #[test]
    fn a_gpui_date_range_picker_hands_the_library_its_own_types() {
        let catalog = NativeCatalog::load(NativeChannel::Gpui).expect("the catalog");
        let copies = catalog
            .render_ejected(&BTreeSet::from(["DateRangePicker".to_owned()]), "")
            .expect("the copies");
        let text = &copies.component_files["date_range_picker.rs"];
        assert!(text.contains("unavailable: self.is_date_unavailable.map(Into::into)"));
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

    /// The words of a Swift file's code, without those of its comments.
    fn words(text: &str) -> BTreeSet<&str> {
        text.lines()
            .filter(|line| !line.trim_start().starts_with("//"))
            .flat_map(|line| line.split(|c: char| !c.is_alphanumeric() && c != '_'))
            .collect()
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
            let words = words(&text);
            for (name, _) in &internal {
                if words.contains(name.as_str()) && !brought.contains(name) {
                    missing.push((component.clone(), name.clone()));
                }
            }
        }
        assert_eq!(missing, Vec::<(String, String)>::new());
    }
}
