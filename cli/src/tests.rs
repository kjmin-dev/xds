//! Whole commands run against temporary directories, with the template that is compiled in.
//!
//! Every `create` here passes `yes`, so nothing prompts when the tests run in a terminal. What
//! needs a real process (exit codes, a missing terminal, PATH) is in `tests/cli`.

use std::collections::{BTreeMap, BTreeSet};
use std::num::NonZeroUsize;
use std::panic::{self, AssertUnwindSafe};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Mutex, OnceLock};
use std::{fmt, fs, thread};

use serde_json::Value;
use tempfile::TempDir;

use crate::check_theme::{CHECKER_FILES, SCRIPT_DIR};
use crate::commands::{self, AddArgs, CreateArgs, MERGE_SUFFIX, RemoveArgs, ThemeArgs};
use crate::error::Error;
use crate::inspect::{self, COMPONENTS_PATH, Location};
use crate::json;
use crate::manifest::{TEMPLATE_ONLY, Target, is_under, manifest};
use crate::markers;
use crate::output::Out;
use crate::rename::Names;
use crate::render::{self, BUILD_CONFIG, RECORD, Record};
use crate::template::{File, Files, Template, is_binary, template};
use crate::theme::{self, PALETTE_PATH, Source};

const WEB: &str = "web-react";
const SOLID: &str = "web-solid";
const VUE: &str = "web-vue";
const SVELTE: &str = "web-svelte";
const DESKTOP: &str = "desktop-gpui";
const NSH: &str = "rust-nsh";
const NSH_TS: &str = "ts-nsh";
const MOBILE: &str = "mobile-react-native";
const FLUTTER: &str = "dart-flutter";
const KOTLIN: &str = "kotlin-compose";
const SWIFT: &str = "ios-swiftui";

/// Paths that must never reach a project, whatever is selected.
const TEMPLATE_ONLY_PATHS: &[&str] = &[
    "cli",
    "npm",
    "install.sh",
    "install.ps1",
    "template.json",
    "README.ko.md",
    "CONTRIBUTING.md",
    "CHANGELOG.md",
    "changes",
    "tools/repo",
    "skills",
    ".claude-plugin",
    "LICENSE",
    "docs/cli.md",
    "docs/library.md",
    "docs/a2ui.md",
    "docs/a2ui-react.md",
    "a2ui",
    "packages/a2ui-react",
    "docs/images",
    ".github/workflows/release.yml",
    ".github/workflows/a2ui.yml",
    "Cargo.lock",
    "pnpm-lock.yaml",
    "mise.lock",
];

/// The files that carry `@if` blocks.
const MARKER_FILES: &[&str] = &[
    "mise.toml",
    "Cargo.toml",
    "pnpm-workspace.yaml",
    ".gitignore",
    ".gitattributes",
    ".github/workflows/ci.yml",
    "README.md",
    "AGENTS.md",
    ".oxfmtrc.jsonc",
    ".oxlintrc.jsonc",
];

type Tree = BTreeMap<String, Vec<u8>>;

fn create_args(directory: &Path, targets: &[&str]) -> CreateArgs {
    CreateArgs {
        directory: directory.to_path_buf(),
        name: Some("orbit".to_owned()),
        targets: Some(targets.iter().map(|target| (*target).to_owned()).collect()),
        yes: true,
        ..CreateArgs::default()
    }
}

/// Creates a project named `orbit` with `targets` in a fresh temporary directory.
fn project(targets: &[&str]) -> (TempDir, PathBuf) {
    let temp = TempDir::new().expect("a temporary directory");
    let directory = temp.path().join("project");
    commands::create(&create_args(&directory, targets), Out::plain()).expect("create succeeds");
    (temp, directory)
}

fn read_tree(root: &Path) -> Tree {
    fn visit(root: &Path, directory: &Path, tree: &mut Tree) {
        for entry in fs::read_dir(directory).expect("a readable directory") {
            let path = entry.expect("a directory entry").path();
            if path.is_dir() {
                visit(root, &path, tree);
            } else {
                let relative = path.strip_prefix(root).expect("under the root");
                let relative: Vec<_> = relative
                    .components()
                    .map(|part| part.as_os_str().to_string_lossy())
                    .collect();
                tree.insert(
                    relative.join("/"),
                    fs::read(&path).expect("a readable file"),
                );
            }
        }
    }
    let mut tree = Tree::new();
    visit(root, root, &mut tree);
    tree
}

/// The files `create` writes for `targets`, made in memory: writing and reading hundreds of files
/// takes far longer than rendering them. `creates_a_project_with_every_target` holds the two to each
/// other. Several tests read the same project, so each is rendered once.
fn created(targets: &[&str]) -> &'static Tree {
    static CREATED: Mutex<BTreeMap<String, &'static OnceLock<Tree>>> = Mutex::new(BTreeMap::new());
    let tree: &'static OnceLock<Tree> = CREATED
        .lock()
        .expect("no panic while it is held")
        .entry(targets.join(","))
        .or_insert_with(|| Box::leak(Box::default()));
    // Outside the lock: another selection need not wait for this one.
    tree.get_or_init(|| {
        let ids: Vec<String> = targets.iter().map(|id| (*id).to_owned()).collect();
        let targets = manifest().select(&ids).expect("known ids");
        let names = Names::new("orbit", None).expect("a valid name");
        let wraps = crate::manifest::shell_wraps(&targets, &BTreeMap::new(), None)
            .expect("a web app for each shell");
        let mut files =
            render::with_wraps(template(), manifest(), &targets, &names, &wraps).expect("renders");
        let record = Record {
            wraps,
            ..Record::new(&names, &targets, &manifest().default_theme)
        };
        files.insert(RECORD.to_owned(), record.to_file());
        files
            .into_iter()
            .map(|(path, file)| (path, file.contents))
            .collect()
    })
}

/// Runs `check` for each case on every core, and reports each case that failed with its message
/// rather than the first one alone.
fn check_each<T: fmt::Debug + Sync>(cases: &[T], check: impl Fn(&T) + Sync) {
    let taken = AtomicUsize::new(0);
    let next = || {
        let index = taken.fetch_add(1, Ordering::Relaxed);
        cases.get(index).map(|case| (index, case))
    };
    let failures = Mutex::new(Vec::new());
    let workers = thread::available_parallelism().map_or(1, NonZeroUsize::get);
    thread::scope(|scope| {
        for _ in 0..workers.min(cases.len()) {
            scope.spawn(|| {
                while let Some((index, case)) = next() {
                    // Caught here, or the test would only say that a scoped thread panicked.
                    let checked = panic::catch_unwind(AssertUnwindSafe(|| check(case)));
                    if let Err(payload) = checked {
                        let message = payload
                            .downcast_ref::<String>()
                            .map(String::as_str)
                            .or_else(|| payload.downcast_ref::<&str>().copied())
                            .unwrap_or("a panic without a message");
                        failures
                            .lock()
                            .expect("no panic while it is held")
                            .push((index, format!("{case:?}: {message}")));
                    }
                }
            });
        }
    });
    let mut failures = failures.into_inner().expect("no panic while it was held");
    failures.sort();
    assert!(
        failures.is_empty(),
        "{} of {} cases failed:\n{}",
        failures.len(),
        cases.len(),
        failures
            .iter()
            .map(|(_, failure)| failure.as_str())
            .collect::<Vec<_>>()
            .join("\n")
    );
}

fn has_path(tree: &Tree, prefix: &str) -> bool {
    tree.keys().any(|path| is_under(path, prefix))
}

fn text(tree: &Tree, path: &str) -> String {
    let contents = tree
        .get(path)
        .unwrap_or_else(|| panic!("{path} is missing"));
    String::from_utf8(contents.clone()).unwrap_or_else(|_| panic!("{path} is not text"))
}

fn json(tree: &Tree, path: &str) -> Value {
    text(tree, path)
        .parse()
        .unwrap_or_else(|error| panic!("{path}: {error}"))
}

/// Parses the JSONC that the oxfmt and oxlint configurations are written in: comments on lines
/// of their own, and a comma after the last member, which is what lets an `@if` block end a
/// list. Commas inside strings are not expected there.
fn jsonc(text: &str, what: &str) -> Value {
    let code: Vec<char> = text
        .lines()
        .filter(|line| !line.trim_start().starts_with("//"))
        .flat_map(|line| line.chars().chain(['\n']))
        .collect();
    let mut plain = String::with_capacity(code.len());
    for (index, &character) in code.iter().enumerate() {
        let next = code[index + 1..].iter().find(|next| !next.is_whitespace());
        if character == ',' && matches!(next, Some('}' | ']')) {
            continue;
        }
        plain.push(character);
    }
    plain
        .parse()
        .unwrap_or_else(|error| panic!("{what}: {error}"))
}

fn build_outputs(tree: &Tree) -> BTreeMap<String, String> {
    json(tree, BUILD_CONFIG)["outputs"]
        .as_object()
        .expect("outputs is an object")
        .iter()
        .map(|(kind, path)| (kind.clone(), path.as_str().expect("a path").to_owned()))
        .collect()
}

/// What holds for every project, whatever was selected.
fn assert_clean(tree: &Tree, ids: &[&str]) {
    for (path, contents) in tree {
        assert!(
            !path.to_lowercase().contains("acme"),
            "the placeholder is left in the path {path}"
        );
        if is_binary(contents) {
            continue;
        }
        let Ok(text) = std::str::from_utf8(contents) else {
            continue;
        };
        // The lines are only read to say where it is.
        if !text.to_lowercase().contains("acme") && !markers::has_marker(text) {
            continue;
        }
        for (index, line) in text.lines().enumerate() {
            assert!(
                markers::parse(line).is_none(),
                "{path}:{}: a marker is left: {line}",
                index + 1
            );
            assert!(
                !line.to_lowercase().contains("acme"),
                "{path}:{}: the placeholder is left: {line}",
                index + 1
            );
        }
    }
    // Dropping a block must not leave a hole where it was.
    for path in MARKER_FILES.iter().filter(|path| tree.contains_key(**path)) {
        let text = text(tree, path);
        assert!(!text.contains("\n\n\n"), "{path} has a double blank line");
        assert!(
            !text.starts_with('\n') && !text.ends_with("\n\n"),
            "{path} starts or ends with a blank line"
        );
    }
    for path in TEMPLATE_ONLY_PATHS {
        assert!(!has_path(tree, path), "{path} belongs to the template only");
    }
    for common in &manifest().common {
        assert!(has_path(tree, common), "{common} is missing");
    }
    assert!(
        tree.contains_key("README.md"),
        "the project has its own README"
    );

    // The generator is told to write exactly the kinds the targets read, and those files exist.
    let targets = manifest()
        .select(&ids.iter().map(|id| (*id).to_owned()).collect::<Vec<_>>())
        .expect("known ids");
    let wanted = crate::manifest::Manifest::output_kinds(&targets);
    let outputs = build_outputs(tree);
    assert_eq!(
        outputs.keys().map(String::as_str).collect::<BTreeSet<_>>(),
        wanted
    );
    for (kind, path) in &outputs {
        assert!(
            tree.contains_key(path),
            "the {kind} output {path} is missing"
        );
    }
    // And no generated file of another kind came along.
    let names = Names::new("orbit", None).expect("a valid name");
    let all: Value =
        serde_json::from_slice(&template().files[BUILD_CONFIG].contents).expect("valid JSON");
    for (kind, path) in all["outputs"].as_object().expect("outputs is an object") {
        let path = names.apply(path.as_str().expect("a path"), &manifest().placeholder);
        assert_eq!(
            tree.contains_key(&path),
            wanted.contains(kind.as_str()),
            "{kind}: {path}"
        );
    }

    let record: Record = serde_json::from_str(&text(tree, RECORD)).expect("a valid record");
    assert_eq!(record.xds, env!("CARGO_PKG_VERSION"));
    assert_eq!(
        record.created_with.as_deref(),
        Some(env!("CARGO_PKG_VERSION"))
    );
    assert_eq!(record.name, "orbit");
    assert_eq!(record.title, "Orbit");
    assert_eq!(
        record.targets,
        targets
            .iter()
            .map(|target| target.id.clone())
            .collect::<Vec<_>>()
    );
    assert_eq!(record.theme, manifest().default_theme);
}

fn assert_paths(tree: &Tree, present: &[&str], absent: &[&str]) {
    for path in present {
        assert!(has_path(tree, path), "{path} is missing");
    }
    for path in absent {
        assert!(!has_path(tree, path), "{path} should not be there");
    }
}

// ---------------------------------------------------------------- the manifest

#[test]
fn every_template_file_belongs_to_something() {
    let manifest = manifest();
    let all: Vec<&Target> = manifest.targets.iter().collect();
    let mut prefixes = manifest.prefixes(&all);
    prefixes.extend(
        manifest
            .shared
            .values()
            .flat_map(|unit| unit.paths.iter().map(String::as_str)),
    );
    let unclaimed: Vec<&String> = template()
        .files
        .keys()
        .filter(|path| !prefixes.iter().any(|prefix| is_under(path, prefix)))
        .collect();
    assert!(
        unclaimed.is_empty(),
        "template.json has to say where these go (common, a target, a shared unit) or exclude them: {unclaimed:?}"
    );
}

#[test]
fn the_manifest_is_consistent() {
    let manifest = manifest();
    let kinds: Vec<String> =
        render::output_kinds(&template().files[BUILD_CONFIG].contents).expect("outputs");
    let mut used = BTreeSet::new();
    for target in &manifest.targets {
        assert!(!target.run.is_empty(), "{} has no run command", target.id);
        for unit in &target.requires {
            assert!(
                manifest.shared.contains_key(unit),
                "{}: no shared unit {unit}",
                target.id
            );
        }
        for kind in &target.outputs {
            assert!(
                kinds.contains(kind),
                "{}: design/build.json has no {kind} output",
                target.id
            );
            used.insert(kind.clone());
        }
        for path in &target.paths {
            assert!(
                template().files.keys().any(|file| is_under(file, path)),
                "{}: nothing at {path}",
                target.id
            );
        }
    }
    assert_eq!(
        used,
        kinds.into_iter().collect(),
        "every output kind is read by some target"
    );
    for target in &manifest.targets {
        if let Some(package) = &target.package {
            let directory = &target.paths[0];
            assert!(directory.starts_with("apps/") && directory.matches('/').count() == 1);
            let file: Value = serde_json::from_slice(
                &template().files[&format!("{directory}/package.json")].contents,
            )
            .unwrap();
            assert_eq!(file["name"], *package);
        }
        if !target.wraps.is_empty() {
            assert!(target.package.is_none() && target.outputs.is_empty() && !target.default);
            for id in &target.wraps {
                assert!(manifest.target(id).is_some_and(|web| web.package.is_some()));
            }
        }
    }
    for path in &manifest.exclude {
        assert!(
            !template().files.keys().any(|file| is_under(file, path)),
            "{path} was embedded"
        );
    }
    assert!(!template().overlay.is_empty());
    // `create --yes` would otherwise make a project without a target.
    assert!(
        !manifest.default_targets().is_empty(),
        "at least one target is a default"
    );
    // A marker name has to mean one thing: a target id, a shared unit, or the template.
    for unit in manifest.shared.keys() {
        assert!(
            manifest.target(unit).is_none(),
            "{unit} is a target and a unit"
        );
        assert_ne!(unit, TEMPLATE_ONLY);
    }
    assert!(manifest.target(TEMPLATE_ONLY).is_none());
}

#[test]
fn shared_files_are_valid_for_every_combination_of_targets() {
    let names = Names::new("orbit", None).expect("a valid name");
    // The combination matrix checks source paths and shared configuration. Keep the paths
    // but skip copying and renaming every framework implementation for every subset. The
    // component contract, half a megabyte of JSON, has a test of its own below.
    let source = template();
    let skeleton = Template {
        files: source
            .files
            .iter()
            .filter(|(path, _)| *path != COMPONENTS_PATH)
            .map(|(path, file)| {
                let shared = !path.contains('/')
                    || path == BUILD_CONFIG
                    || path == ".github/workflows/ci.yml"
                    || path.ends_with("/package.json")
                    || path == "packages/ui-core/scripts/compare-previews.ts";
                let bytes = if shared {
                    file.contents.clone()
                } else {
                    Vec::new()
                };
                (
                    path.clone(),
                    File {
                        contents: bytes,
                        executable: file.executable,
                    },
                )
            })
            .collect(),
        overlay: source.overlay.clone(),
    };
    let check = |selected: &Vec<String>| {
        let targets = manifest().select(selected).expect("known ids");
        let wraps = crate::manifest::shell_wraps(&targets, &BTreeMap::new(), None);
        if targets.iter().any(|shell| {
            !shell.wraps.is_empty()
                && !targets
                    .iter()
                    .any(|target| shell.wraps.contains(&target.id))
        }) {
            assert!(wraps.is_err(), "{selected:?}: missing web app");
            return;
        }
        let wraps = wraps.expect("valid selection");
        let files =
            render::with_wraps(&skeleton, manifest(), &targets, &names, &wraps).expect("renders");
        for (shell, web) in &wraps {
            let package: Value =
                json::parse(&files[&format!("apps/{shell}/package.json")].contents)
                    .expect("valid package");
            let name = manifest().target(web).unwrap().package.as_deref().unwrap();
            assert_eq!(
                package["scripts"]["web"],
                format!(
                    "pnpm --filter {} exec vite",
                    names.apply(name, &manifest().placeholder)
                )
            );
        }
        let has = |id: &str| selected.iter().any(|selected| selected == id);
        // What follows from template.json is read from it, so that a new target which requires
        // the JavaScript workspace needs expectations for what is its own, and nothing more.
        let requires = |unit: &str| {
            targets
                .iter()
                .any(|target| target.requires.iter().any(|required| required == unit))
        };
        let js = requires("js-workspace");
        let apps: BTreeSet<&str> = targets
            .iter()
            .flat_map(|target| &target.paths)
            .map(String::as_str)
            .filter(|path| is_under(path, "apps"))
            .collect();
        let formatted = targets.iter().any(|target| target.format.is_some());

        let read = |path: &str| String::from_utf8(files[path].contents.clone()).expect("text");
        let mise: toml::Table = read("mise.toml")
            .parse()
            .unwrap_or_else(|error| panic!("{selected:?}: mise.toml: {error}"));

        let tools: BTreeSet<&str> = mise["tools"]
            .as_table()
            .expect("tools")
            .keys()
            .map(String::as_str)
            .collect();
        // Every project lints its workflows and keeps its marked lists sorted.
        let mut expected_tools =
            BTreeSet::from(["node", "actionlint", "github:google/keep-sorted"]);
        if js {
            expected_tools.insert("pnpm");
        }
        if requires("rust-workspace") {
            expected_tools.insert("rust");
        }
        if has(FLUTTER) {
            expected_tools.insert("flutter");
        }
        if has(KOTLIN) || has(FLUTTER) {
            expected_tools.insert("java");
        }
        assert_eq!(tools, expected_tools, "{selected:?}");

        let roots: Vec<&str> = mise["monorepo"]["config_roots"]
            .as_array()
            .expect("config_roots")
            .iter()
            .map(|root| root.as_str().expect("a path"))
            .collect();
        let mut expected_roots = Vec::new();
        if !apps.is_empty() {
            expected_roots.push("apps/*");
        }
        if has(KOTLIN) {
            expected_roots.push("kotlin");
        }
        if has(FLUTTER) {
            expected_roots.push("flutter");
        }
        if has(SWIFT) {
            expected_roots.push("swift");
        }
        assert_eq!(roots, expected_roots, "{selected:?}");
        // Each app has an alias, for `mise run //web:dev`.
        let aliases: BTreeSet<&str> = mise["monorepo"]
            .get("path_aliases")
            .and_then(toml::Value::as_table)
            .map_or_default(|aliases| {
                aliases
                    .values()
                    .map(|path| path.as_str().expect("a path"))
                    .collect()
            });
        assert_eq!(aliases, apps, "{selected:?}");

        // `check` runs exactly the checks that exist.
        let tasks = mise["tasks"].as_table().expect("tasks");
        let checks: Vec<&str> = tasks["check"]["run"][1]["tasks"]
            .as_array()
            .expect("the parallel checks")
            .iter()
            .map(|task| task.as_str().expect("a task name"))
            .collect();
        let mut expected_checks = Vec::new();
        if js {
            expected_checks.push("check:js");
        }
        if has(DESKTOP) || has(NSH) || has(NSH_TS) {
            expected_checks.push("check:rust");
        }
        if has(DESKTOP) {
            expected_checks.push("check:desktop");
        }
        if has(NSH) {
            expected_checks.push("check:nsh");
        }
        if has(NSH_TS) {
            expected_checks.push("check:nsh-ts");
        }
        if has("desktop-electron") {
            expected_checks.push("//desktop-electron:check");
        }
        if has("desktop-tauri") {
            expected_checks.push("//desktop-tauri:check");
        }
        if has(KOTLIN) {
            expected_checks.push("//kotlin:check");
        }
        if has(FLUTTER) {
            expected_checks.push("//flutter:check");
        }
        if has(SWIFT) {
            expected_checks.push("check:swift");
        }
        expected_checks.extend(["check:workflows", "check:sorted"]);
        assert_eq!(checks, expected_checks, "{selected:?}");
        for check in checks.iter().filter(|check| !check.starts_with("//")) {
            assert!(
                tasks.contains_key(*check),
                "{selected:?}: {check} is not defined"
            );
        }
        for task in ["tokens", "check:generated", "theme"] {
            assert!(
                tasks[task]["run"]
                    .as_str()
                    .expect("a command")
                    .starts_with("node tools/design-build/")
            );
        }
        assert_eq!(tasks.contains_key("install"), js, "{selected:?}");
        // The `format` command that `create` asks for has to exist.
        assert_eq!(tasks.contains_key("fmt"), formatted, "{selected:?}");
        // The design previews of the web apps are compared with each other wherever there is a
        // web app, and the script has exactly the apps of the project; with one, it says that
        // there is nothing to compare.
        assert_eq!(
            tasks.contains_key("compare:previews"),
            requires("ui-core"),
            "{selected:?}"
        );
        if requires("ui-core") {
            let script = read("packages/ui-core/scripts/compare-previews.ts");
            let web_apps = manifest()
                .targets
                .iter()
                .filter(|target| target.requires.iter().any(|unit| unit == "ui-core"));
            for target in web_apps {
                for app in target.paths.iter().filter(|path| is_under(path, "apps")) {
                    assert_eq!(
                        script.contains(&format!("dir: \"{app}\"")),
                        has(&target.id),
                        "{selected:?}: compare-previews.ts and {app}"
                    );
                }
            }
        }
        assert!(
            !tasks.contains_key("check:cli") && !tasks.contains_key("xds"),
            "{selected:?}"
        );

        // The Rust workspace exists only for the targets that require it, and never mentions
        // the CLI.
        assert_eq!(
            files.contains_key("Cargo.toml"),
            requires("rust-workspace"),
            "{selected:?}"
        );
        if requires("rust-workspace") {
            let cargo: toml::Table = read("Cargo.toml")
                .parse()
                .unwrap_or_else(|error| panic!("Cargo.toml: {error}"));
            let members: Vec<&str> = cargo["workspace"]["members"]
                .as_array()
                .expect("members")
                .iter()
                .map(|member| member.as_str().expect("a path"))
                .collect();
            let mut expected = vec![];
            if has(DESKTOP) || has(NSH) || has(NSH_TS) {
                expected.push("crates/*");
            }
            if has(DESKTOP) {
                expected.push("apps/desktop");
            }
            if has(NSH) {
                expected.push("apps/nsh");
            }
            if has("desktop-tauri") {
                expected.push("apps/desktop-tauri/src-tauri");
            }
            assert_eq!(members, expected);
            assert!(
                !cargo["profile"]
                    .as_table()
                    .expect("profiles")
                    .contains_key("dist")
            );
        }

        // The JavaScript workspace lists only the apps that exist.
        assert_eq!(
            files.contains_key("pnpm-workspace.yaml"),
            js,
            "{selected:?}"
        );
        if js {
            let workspace = read("pnpm-workspace.yaml");
            assert_eq!(workspace.contains("hoistPattern:"), has("desktop-electron"));
            assert_eq!(workspace.contains("solid-js:"), has(SOLID));
            assert_eq!(workspace.contains("\"@solidjs/vite-plugin\":"), has(SOLID));
            let js_targets = manifest()
                .targets
                .iter()
                .filter(|target| target.requires.iter().any(|unit| unit == "js-workspace"));
            for target in js_targets {
                for app in target.paths.iter().filter(|path| is_under(path, "apps")) {
                    assert_eq!(
                        workspace.contains(&format!("- {app}\n")),
                        has(&target.id),
                        "{selected:?}: {app}"
                    );
                }
            }

            // tsrs type-checks and runs the type-aware lint rules, at the version of the root
            // typescript package, which editors are pointed at: a check holds the two together
            // before the steps that run tsrs. The web builds come after the type check, because
            // their build scripts no longer type-check.
            let root: Value = read("package.json").parse().expect("valid JSON");
            for package in ["tsrs", "typescript"] {
                assert_eq!(
                    root["devDependencies"][package], "catalog:",
                    "{selected:?}: {package}"
                );
                assert!(
                    workspace.contains(&format!("\n  {package}: ")),
                    "{selected:?}: the catalog's {package}"
                );
            }
            assert!(
                !workspace.contains("tsgolint") && !read("package.json").contains("tsgolint"),
                "{selected:?}"
            );
            let check = &tasks["check:js:static"];
            assert_eq!(
                check["env"]["OXLINT_TSGOLINT_PATH"]
                    .as_str()
                    .map(|path| path.starts_with("node_modules/.bin/tsrs-lint")),
                Some(true),
                "{selected:?}"
            );
            let run = check["run"]
                .as_array()
                .expect("the steps of check:js:static");
            let steps: Vec<&str> = run.iter().filter_map(|step| step.as_str()).collect();
            // The task steps are each app's own mise tasks (web builds, which carry source-based
            // caches, and mobile checks, which run in the mobile directory).
            let app_tasks: Vec<&str> = run
                .iter()
                .filter(|step| !step.is_str())
                .map(|step| step["task"].as_str().expect("a command or a task"))
                .collect();
            let mut expected_app_tasks = Vec::new();
            if has(WEB) {
                expected_app_tasks.push("//web:build");
            }
            if has(SOLID) {
                expected_app_tasks.push("//web-solid:build");
            }
            if has(VUE) {
                expected_app_tasks.push("//web-vue:build");
            }
            if has(SVELTE) {
                expected_app_tasks.push("//web-svelte:build");
            }
            if has(MOBILE) {
                expected_app_tasks.extend(["//mobile:check", "//mobile:bundle"]);
            }
            assert_eq!(app_tasks, expected_app_tasks, "{selected:?}");
            let step = |command: &str| {
                steps
                    .iter()
                    .position(|step| *step == command)
                    .unwrap_or_else(|| panic!("{selected:?}: check:js runs {command}"))
            };
            let typecheck = step("pnpm --recursive --if-present run typecheck");
            let lint = steps
                .iter()
                .position(|step| step.starts_with("pnpm exec oxlint --type-aware"))
                .expect("the type-aware lint");
            assert!(
                step("node tools/check-tsrs.ts") < lint.min(typecheck),
                "{selected:?}"
            );
            let typecheck_pos = run
                .iter()
                .position(|step| {
                    step.as_str() == Some("pnpm --recursive --if-present run typecheck")
                })
                .expect("typecheck position");
            for (index, entry) in run.iter().enumerate() {
                if let Some(task) = entry.get("task").and_then(toml::Value::as_str)
                    && task.ends_with(":build")
                {
                    assert!(index > typecheck_pos, "{selected:?}: {task}");
                }
            }

            // The formatter and linter configurations parse, and each override names files
            // that the project has: a glob that matches nothing is silently ignored, oxlint
            // fails on a missing plugin, and oxfmt sorts nothing with a missing stylesheet.
            for config in [".oxfmtrc.jsonc", ".oxlintrc.jsonc"] {
                let config = jsonc(&read(config), &format!("{selected:?}: {config}"));
                for entry in config["overrides"].as_array().into_iter().flatten() {
                    for pattern in entry["files"].as_array().expect("files") {
                        let directory = pattern.as_str().expect("a glob").trim_end_matches("/**");
                        assert!(
                            files.keys().any(|path| is_under(path, directory)),
                            "{selected:?}: the override for {directory}"
                        );
                    }
                    for plugin in entry["jsPlugins"].as_array().into_iter().flatten() {
                        let path = plugin.as_str().expect("a path").trim_start_matches("./");
                        assert!(files.contains_key(path), "{selected:?}: {path}");
                    }
                    let tailwind = &entry["options"]["sortTailwindcss"];
                    if let Some(stylesheet) = tailwind["stylesheet"].as_str() {
                        let path = stylesheet.trim_start_matches("./");
                        assert!(files.contains_key(path), "{selected:?}: {path}");
                    }
                }
            }
        }
        assert_eq!(
            files.contains_key("tools/check-tsrs.ts"),
            js,
            "{selected:?}"
        );
        // A package that type-checks does it with tsrs, once for each of its TypeScript projects
        // (ui-core's scripts, which Node runs, have their own), which it declares as it declared
        // typescript, and no other script of it type-checks again. typescript stays where
        // something runs it: at the root, for editors and the version check, and in the mobile
        // app, whose Expo CLI requires it and loads TypeScript config files with it. The Vue
        // packages are the exception: vue-tsc checks their .vue files, on the TypeScript of the
        // `vue` catalog, which each of them declares because Vite's compiler for .vue files
        // needs it too.
        for (path, file) in files
            .iter()
            .filter(|(path, _)| path.ends_with("package.json"))
        {
            let package: Value = json::parse(&file.contents)
                .unwrap_or_else(|error| panic!("{selected:?}: {path}: {error}"));
            let vue = ["dependencies", "peerDependencies", "devDependencies"]
                .iter()
                .any(|kind| package[kind]["vue"].is_string());
            let keeps_typescript =
                ["package.json", "apps/mobile/package.json"].contains(&path.as_str());
            assert_eq!(
                package["devDependencies"]["typescript"].as_str(),
                if vue {
                    Some("catalog:vue")
                } else {
                    keeps_typescript.then_some("catalog:")
                },
                "{selected:?}: {path}"
            );
            if let Some(typecheck) = package["scripts"]["typecheck"].as_str() {
                if vue {
                    assert_eq!(typecheck, "vue-tsc --noEmit", "{selected:?}: {path}");
                    assert_eq!(
                        package["devDependencies"]["vue-tsc"], "catalog:vue",
                        "{selected:?}: {path}"
                    );
                } else if typecheck.starts_with("svelte-check ") {
                    // Svelte's components are type-checked by svelte-check, on the TypeScript 7
                    // that it finds as @typescript/native, at the catalog's version. Its own
                    // TypeScript, which reads the components, comes from .pnpmfile.cjs.
                    assert_eq!(
                        typecheck,
                        "svelte-check --tsconfig ./tsconfig.json --tsgo-experimental-api --fail-on-warnings",
                        "{selected:?}: {path}"
                    );
                    for tool in ["svelte-check", "@typescript/native"] {
                        assert_eq!(
                            package["devDependencies"][tool], "catalog:",
                            "{selected:?}: {path}: {tool}"
                        );
                    }
                    assert!(files.contains_key(".pnpmfile.cjs"), "{selected:?}: {path}");
                } else {
                    for command in typecheck.split(" && ") {
                        assert!(
                            command == "tsrs --noEmit" || command.starts_with("tsrs --noEmit -p "),
                            "{selected:?}: {path}: {typecheck}"
                        );
                    }
                    assert_eq!(
                        package["devDependencies"]["tsrs"], "catalog:",
                        "{selected:?}: {path}"
                    );
                }
            }
            for (name, script) in package["scripts"].as_object().into_iter().flatten() {
                let checks_types = script
                    .as_str()
                    .expect("a command")
                    .split_whitespace()
                    .any(|word| ["tsc", "tsrs", "vue-tsc", "svelte-check"].contains(&word));
                assert!(
                    !checks_types || name == "typecheck",
                    "{selected:?}: {path}: {name}"
                );
            }
        }

        // One CI job per check, and none for the CLI.
        let ci = read(".github/workflows/ci.yml");
        for (job, expected) in [
            ("  generated:\n", true),
            ("  desktop-electron:\n", has("desktop-electron")),
            ("  desktop-tauri:\n", has("desktop-tauri")),
            ("  js:\n", js),
            ("  rust:\n", has(DESKTOP) || has(NSH) || has(NSH_TS)),
            ("  desktop:\n", has(DESKTOP)),
            ("  nsh:\n", has(NSH)),
            ("  nsh-ts:\n", has(NSH_TS)),
            ("  kotlin:\n", has(KOTLIN)),
            ("  flutter:\n", has(FLUTTER)),
            ("  swift:\n", has(SWIFT)),
            ("  cli:\n", false),
        ] {
            assert_eq!(ci.contains(job), expected, "{selected:?}: job {job:?}");
        }
        assert!(ci.ends_with('\n') && !ci.ends_with("\n\n"), "{selected:?}");
        // CI turns off mise's automatic installs, so a job has only the tools it names, and it
        // can only name tools the project pins.
        for names in ci
            .lines()
            .filter_map(|line| line.trim().strip_prefix("install_args: "))
        {
            for tool in names.split_whitespace() {
                assert!(tools.contains(tool), "{selected:?}: ci.yml installs {tool}");
            }
        }

        // The README names the selected stacks and no others: how to start each of them.
        let readme = read("README.md");
        for target in &manifest().targets {
            for run in &target.run {
                assert_eq!(
                    readme.contains(&run.command),
                    has(&target.id),
                    "{selected:?}: {}",
                    run.command
                );
            }
        }
        assert!(readme.starts_with("# Orbit\n"), "{selected:?}");
        assert_eq!(
            readme.contains("packages/ui-core"),
            requires("ui-core"),
            "{selected:?}"
        );

        // So does the guide for coding agents, and it points at paths that exist.
        let agents = read("AGENTS.md");
        for (path, expected) in [
            ("`packages/ui`", has(WEB)),
            ("`packages/ui-solid`", has(SOLID)),
            ("`packages/ui-vue`", has(VUE)),
            ("`packages/ui-svelte`", has(SVELTE)),
            ("`packages/ui-core`", requires("ui-core")),
            ("`crates/orbit-ui`", has(DESKTOP)),
            ("`crates/orbit-ui-nsh`", has(NSH) || has(NSH_TS)),
            ("`packages/ui-native`", has(MOBILE)),
            ("`kotlin/ui`", has(KOTLIN)),
            ("`flutter/ui`", has(FLUTTER)),
            ("`swift/ui`", has(SWIFT)),
            ("`packages/tokens`", requires("js-tokens")),
            ("mise run fmt", formatted),
        ] {
            assert_eq!(agents.contains(path), expected, "{selected:?}: {path}");
        }
        assert!(agents.starts_with("# Working in Orbit\n"), "{selected:?}");
        assert_eq!(read("CLAUDE.md"), "@AGENTS.md\n", "{selected:?}");
    };

    assert!(
        deepest_block(&skeleton) <= BLOCK_DEPTH,
        "a block is kept only by more than {BLOCK_DEPTH} targets together, which `selections` \
         does not try: raise BLOCK_DEPTH"
    );
    check_each(&selections(), check);
}

/// How many `@if` blocks that name targets a line may be inside of.
const BLOCK_DEPTH: usize = 2;

/// The deepest that `@if` blocks of targets nest in the files of `template`. The template's own
/// blocks do not count: no selection keeps them.
fn deepest_block(template: &Template) -> usize {
    let depth_of = |file: &File| {
        let mut open: Vec<bool> = Vec::new();
        let mut deepest = 0;
        for line in String::from_utf8_lossy(&file.contents).lines() {
            match markers::parse(line) {
                Some(markers::Marker::If(names)) => {
                    open.push(names != [TEMPLATE_ONLY]);
                    deepest = deepest.max(open.iter().filter(|counts| **counts).count());
                }
                Some(markers::Marker::EndIf) => {
                    open.pop();
                }
                None => {}
            }
        }
        deepest
    };
    template
        .files
        .values()
        .chain(template.overlay.values())
        .map(depth_of)
        .max()
        .unwrap_or_default()
}

/// The selections of targets that show every mistake a selection can show, without trying all 2^n.
///
/// A line is kept when each block around it names a selected target, so one that a selection
/// keeps by mistake is kept by one target for each of those blocks already, and one that it drops
/// by mistake is dropped for the single target that should have kept it: a larger selection only
/// adds lines. So these are every selection of up to `BLOCK_DEPTH` targets, and, for what goes
/// wrong where blocks meet, every one that leaves out that many. A desktop shell is there only with
/// a web app, so a selection that has a shell and no web app is tried with each of them. Which
/// web app a shell runs depends on all that are selected, so those are combined in full.
fn selections() -> Vec<Vec<String>> {
    let ids = manifest().target_ids();
    let shells: Vec<&str> = manifest()
        .targets
        .iter()
        .filter(|target| !target.wraps.is_empty())
        .map(|target| target.id.as_str())
        .collect();
    let web_apps: BTreeSet<&str> = manifest()
        .targets
        .iter()
        .flat_map(|target| target.wraps.iter().map(String::as_str))
        .collect();
    let mut chosen: BTreeSet<Vec<&str>> = BTreeSet::new();
    for mask in 1u32..(1 << ids.len()) {
        let selected: Vec<&str> = ids
            .iter()
            .enumerate()
            .filter(|(bit, _)| mask & (1 << bit) != 0)
            .map(|(_, id)| *id)
            .collect();
        let few = selected.len() <= BLOCK_DEPTH;
        let most = ids.len() - selected.len() <= BLOCK_DEPTH;
        let web_alone = selected
            .iter()
            .all(|id| shells.contains(id) || web_apps.contains(id));
        if !(few || most || web_alone) {
            continue;
        }
        let shell_alone = selected.iter().any(|id| shells.contains(id))
            && !selected.iter().any(|id| web_apps.contains(id));
        if shell_alone {
            for web in &web_apps {
                let mut with_web = selected.clone();
                with_web.push(web);
                chosen.insert(with_web);
            }
        }
        chosen.insert(selected);
    }
    chosen
        .into_iter()
        .map(|selected| selected.into_iter().map(str::to_owned).collect())
        .collect()
}

/// A project's component contract keeps what concerns its clients.
///
/// A component, a behavior and a difference each stay when any client or input they name is
/// selected, so a selection keeps what each of its targets keeps alone. Every target and every
/// pair of them shows that, and all of them together that nothing else is lost. Another selection
/// has nothing left to decide, and costs half a megabyte of JSON.
#[test]
fn the_component_contract_is_cut_down_to_the_selected_clients() {
    let ids = manifest().target_ids();
    let names = Names::new("orbit", None).expect("a valid name");
    // The template's component contract, which each project's is cut down from.
    let contract: Value =
        json::parse(&template().files[COMPONENTS_PATH].contents).expect("valid JSON");
    // The other files matter by their paths alone.
    let skeleton = Template {
        files: template()
            .files
            .iter()
            .map(|(path, file)| {
                let contents = if path == COMPONENTS_PATH || path == BUILD_CONFIG {
                    file.contents.clone()
                } else {
                    Vec::new()
                };
                let executable = file.executable;
                (
                    path.clone(),
                    File {
                        contents,
                        executable,
                    },
                )
            })
            .collect(),
        overlay: Files::new(),
    };
    let check = |selected: &Vec<String>| {
        let targets = manifest().select(selected).expect("known ids");
        let files = render::render(&skeleton, manifest(), &targets, &names).expect("renders");
        let has = |id: &str| selected.iter().any(|selected| selected == id);

        // The components that a selected client has are kept, with only the selected clients, and
        // name files of this project.
        let components: Value = json::parse(&files[COMPONENTS_PATH].contents).expect("valid JSON");
        let components = components["components"].as_array().expect("a list");
        assert!(!components.is_empty(), "{selected:?}");
        let expected: Vec<&Value> = contract["components"]
            .as_array()
            .expect("a list")
            .iter()
            .filter(|component| {
                component["clients"]
                    .as_object()
                    .expect("clients")
                    .keys()
                    .any(|id| has(id))
            })
            .map(|component| &component["name"])
            .collect();
        assert_eq!(
            components
                .iter()
                .map(|component| &component["name"])
                .collect::<Vec<_>>(),
            expected,
            "{selected:?}"
        );
        for component in components {
            let clients = component["clients"].as_object().expect("clients");
            assert!(!clients.is_empty(), "{selected:?}: {}", component["name"]);
            for (id, client) in clients {
                assert!(has(id), "{selected:?}: {} lists {id}", component["name"]);
                let path = client["source"].as_str().expect("a path");
                assert!(files.contains_key(path), "{selected:?}: {path} is missing");
            }
            // A difference is kept only where it concerns a client of this project, and
            // names no other.
            assert!(
                inspect::difference_problems(component).is_empty(),
                "{selected:?}: {:?}",
                inspect::difference_problems(component)
            );
            if let Some(differences) = component.get("differences") {
                assert!(
                    differences.as_array().is_some_and(|list| !list.is_empty()),
                    "{selected:?}: {} keeps an empty list of differences",
                    component["name"]
                );
            }
        }
        let original = |name: &Value| {
            contract["components"]
                .as_array()
                .expect("a list")
                .iter()
                .find(|component| &component["name"] == name)
                .expect("the template's component")
        };
        for component in components {
            let inputs: BTreeSet<&str> = component["clients"]
                .as_object()
                .expect("clients")
                .keys()
                .flat_map(|id| &manifest().target(id).expect("a target").input)
                .map(|input| input.name())
                .collect();
            let expected = original(&component["name"])["differences"]
                .as_array()
                .into_iter()
                .flatten()
                .filter(|difference| match difference["clients"].as_array() {
                    Some(ids) => ids.iter().any(|id| id.as_str().is_some_and(has)),
                    None => inputs.contains(difference["input"].as_str().expect("an input")),
                })
                .count();
            let kept = component["differences"].as_array().map_or(0, Vec::len);
            assert_eq!(kept, expected, "{selected:?}: {}", component["name"]);
        }
    };

    let mut selections: Vec<Vec<String>> = selections();
    selections.retain(|selected| {
        // A desktop shell has no components, and cannot be selected without a web app.
        !selected
            .iter()
            .any(|id| !manifest().target(id).expect("a target").wraps.is_empty())
            && selected.len() <= BLOCK_DEPTH
    });
    selections.push(ids.iter().map(|id| (*id).to_owned()).collect());
    check_each(&selections, check);
}

/// A marker can name a shared unit, which stands for every target that requires it.
#[test]
fn a_marker_may_name_a_shared_unit() {
    let names = Names::new("orbit", None).expect("a valid name");
    let with_mise = |text: &str| {
        let mut files = Files::new();
        files.insert(
            BUILD_CONFIG.to_owned(),
            template().files[BUILD_CONFIG].clone(),
        );
        let mise = File {
            contents: text.as_bytes().to_vec(),
            executable: false,
        };
        files.insert("mise.toml".to_owned(), mise);
        Template {
            files,
            overlay: Files::new(),
        }
    };

    let marked = with_mise(
        "# @if js-workspace\njs\n# @endif\n# @if rust-workspace kotlin-compose\nnative\n# @endif\n",
    );
    for target in &manifest().targets {
        let files = render::render(&marked, manifest(), &[target], &names).expect("renders");
        let requires = |unit: &str| target.requires.iter().any(|required| required == unit);
        let mut expected = String::new();
        if requires("js-workspace") {
            expected.push_str("js\n");
        }
        if requires("rust-workspace") || target.id == KOTLIN {
            expected.push_str("native\n");
        }
        assert_eq!(
            String::from_utf8_lossy(&files["mise.toml"].contents),
            expected,
            "{}",
            target.id
        );
    }

    // A unit name is checked like a target id: a typo is an error, not a block that is never
    // there.
    let typo = with_mise("# @if js-worksapce\njs\n# @endif\n");
    let error = render::render(&typo, manifest(), &[&manifest().targets[0]], &names)
        .expect_err("an unknown name");
    assert!(error.to_string().contains("js-worksapce"), "{error}");
}

// ---------------------------------------------------------------- create

#[test]
fn creates_a_web_project() {
    let tree = created(&[WEB]);
    assert_clean(tree, &[WEB]);
    assert_paths(
        tree,
        &[
            "apps/web/package.json",
            "packages/ui/package.json",
            "packages/tokens/package.json",
            "packages/tokens/src/generated/theme.css",
            "packages/tokens/src/generated/tailwind.css",
            "packages/tokens/src/generated/tokens.ts",
            // The stylesheet and the recipes the React components draw with, and the behavior
            // checks that every web library runs.
            "packages/ui-core/src/styles/index.css",
            "packages/ui-core/src/button.ts",
            "packages/ui-core/test/behavior.ts",
            "packages/ui-core/test/scenarios.ts",
            // The design preview as data, and the renderer that draws it with React.
            "packages/ui-core/src/preview/design.ts",
            "packages/ui/src/preview.tsx",
            "package.json",
            "pnpm-workspace.yaml",
            ".oxfmtrc.jsonc",
            ".oxlintrc.jsonc",
            "tsconfig.base.json",
            "tools/design-build/src/build.ts",
            "design/themes",
        ],
        &[
            "apps/desktop",
            "apps/mobile",
            "apps/web-solid",
            "apps/web-vue",
            "apps/web-svelte",
            "packages/ui-native",
            "packages/ui-solid",
            "packages/ui-vue",
            "packages/ui-svelte",
            ".pnpmfile.cjs",
            "tools/lint",
            "crates",
            "kotlin",
            "Cargo.toml",
        ],
    );
    let lint = text(tree, ".oxlintrc.jsonc");
    assert!(!lint.contains("react-native") && !lint.contains("\"settings\""));
    let vitest = jsonc(&lint, ".oxlintrc.jsonc")["overrides"]
        .as_array()
        .expect("overrides")
        .iter()
        .find(|entry| entry["plugins"] == serde_json::json!(["vitest"]))
        .expect("the Vitest override")["files"]
        .clone();
    assert_eq!(
        vitest,
        serde_json::json!(["packages/ui-core/test/**", "packages/ui/test/**"])
    );
    // React's classes sort against ui-core's stylesheet, as Solid's do.
    let format = jsonc(&text(tree, ".oxfmtrc.jsonc"), ".oxfmtrc.jsonc");
    let overrides = format["overrides"].as_array().expect("overrides");
    assert_eq!(overrides.len(), 1);
    assert_eq!(
        overrides[0]["files"],
        serde_json::json!(["packages/ui-core/**", "apps/web/**", "packages/ui/**"])
    );
    assert_eq!(
        overrides[0]["options"]["sortTailwindcss"]["stylesheet"],
        "./packages/ui-core/src/styles/index.css"
    );
    // The Zag.js pins and their release-age exclusions come with the target, React's adapter
    // and none of Solid's, Vue's or Svelte's.
    let workspace = text(tree, "pnpm-workspace.yaml");
    assert!(workspace.contains("\"@zag-js/menu\"") && workspace.contains("\"@zag-js/react\""));
    assert!(workspace.contains("minimumReleaseAgeExclude:"));
    assert!(!workspace.contains("@zag-js/solid") && !workspace.contains("solid-js:"));
    assert!(!workspace.contains("@zag-js/vue") && !workspace.contains("catalogs:"));
    assert!(!workspace.contains("@zag-js/svelte") && !workspace.contains("svelte:"));
    assert_eq!(json(tree, "package.json")["name"], "orbit");
    let library = json(tree, "packages/ui/package.json");
    assert_eq!(library["name"], "@orbit/ui");
    assert_eq!(library["dependencies"]["@orbit/ui-core"], "workspace:*");
    assert_eq!(library["dependencies"]["@zag-js/react"], "catalog:");
    // The stylesheet an app imports is ui-core's, under the project's name.
    assert!(
        text(tree, "packages/ui/src/styles/index.css")
            .contains("@import \"@orbit/ui-core/styles.css\";")
    );
    assert!(text(tree, "packages/tokens/src/generated/theme.css").contains("--orbit-color-"));
    assert!(text(tree, "mise.toml").contains("{ task = \"//web:build\" }"));
    // The app draws the shared preview with its library's renderer, without the template's
    // link to the documentation site.
    let preview = text(tree, "apps/web/src/DesignPreview.tsx");
    assert!(preview.contains("from \"@orbit/ui/preview\""));
    assert!(!preview.contains("VITE_DOCS_SITE"));
    let note = text(tree, "packages/ui-core/src/preview/README.md");
    assert!(note.contains("packages/ui/src/preview.tsx"));
    assert!(!note.contains("ui-solid") && !note.contains("ui-vue") && !note.contains("ui-svelte"));
    // Formatting Svelte files needs Svelte's compiler, which only the web-svelte target installs.
    assert!(!text(tree, ".oxfmtrc.jsonc").contains("\"svelte\""));
}

#[test]
fn creates_a_solid_web_project() {
    let tree = created(&[SOLID]);
    assert_clean(tree, &[SOLID]);
    assert_paths(
        tree,
        &[
            "apps/web-solid/package.json",
            "apps/web-solid/mise.toml",
            "packages/ui-solid/package.json",
            "packages/ui-core/package.json",
            "packages/ui-core/src/styles/index.css",
            "packages/ui-core/src/preview/design.ts",
            "packages/ui-solid/src/preview.tsx",
            "packages/tokens/src/generated/theme.css",
            "packages/tokens/src/generated/tailwind.css",
            "pnpm-workspace.yaml",
            ".oxfmtrc.jsonc",
            ".oxlintrc.jsonc",
        ],
        &[
            "apps/web",
            "apps/web-solid/src/preview",
            "apps/web-vue",
            "apps/web-svelte",
            "packages/ui",
            "packages/ui-vue",
            "packages/ui-svelte",
            ".pnpmfile.cjs",
            "apps/mobile",
            "packages/ui-native",
            "tools/lint",
            "crates",
            "kotlin",
        ],
    );
    assert_eq!(
        json(tree, "packages/ui-solid/package.json")["name"],
        "@orbit/ui-solid"
    );
    assert_eq!(
        json(tree, "packages/ui-core/package.json")["name"],
        "@orbit/ui-core"
    );
    let mise = text(tree, "mise.toml");
    assert!(mise.contains("{ task = \"//web-solid:build\" }"));
    assert!(!mise.contains("{ task = \"//web:build\" }"));
    // The Zag.js and Solid pins, and Zag's release-age exclusions, come with the target.
    let workspace = text(tree, "pnpm-workspace.yaml");
    assert!(workspace.contains("\"@zag-js/menu\"") && workspace.contains("solid-js:"));
    assert!(workspace.contains("minimumReleaseAgeExclude:"));
    assert!(!workspace.contains("react:") && !workspace.contains("@zag-js/react"));
    // Solid's classes sort against ui-core's stylesheet; React's rules stay out of its lint.
    let format = jsonc(&text(tree, ".oxfmtrc.jsonc"), ".oxfmtrc.jsonc");
    let stylesheets: Vec<&str> = format["overrides"]
        .as_array()
        .expect("overrides")
        .iter()
        .map(|entry| {
            entry["options"]["sortTailwindcss"]["stylesheet"]
                .as_str()
                .expect("a stylesheet")
        })
        .collect();
    assert_eq!(
        stylesheets,
        ["./packages/ui-core/src/styles/index.css"],
        "ui-core and the Solid app and library"
    );
    assert_eq!(
        format["overrides"][0]["files"],
        serde_json::json!([
            "packages/ui-core/**",
            "apps/web-solid/**",
            "packages/ui-solid/**"
        ])
    );
    let lint = jsonc(&text(tree, ".oxlintrc.jsonc"), ".oxlintrc.jsonc");
    let overrides = lint["overrides"].as_array().expect("overrides");
    assert_eq!(overrides.len(), 2);
    assert_eq!(overrides[0]["plugins"], serde_json::json!(["jsx-a11y"]));
    assert_eq!(overrides[1]["plugins"], serde_json::json!(["vitest"]));
    assert_eq!(
        overrides[1]["files"],
        serde_json::json!(["packages/ui-core/test/**", "packages/ui-solid/test/**"])
    );
    assert_eq!(
        lint["settings"]["jsx-a11y"]["attributes"]["for"],
        serde_json::json!(["htmlFor", "for"])
    );
    assert!(
        text(tree, "apps/web-solid/src/DesignPreview.tsx")
            .contains("from \"@orbit/ui-solid/preview\"")
    );
    let note = text(tree, "packages/ui-core/src/preview/README.md");
    assert!(note.contains("packages/ui-solid/src/preview.tsx") && !note.contains("packages/ui/"));
}

#[test]
fn creates_a_vue_web_project() {
    let tree = created(&[VUE]);
    assert_clean(tree, &[VUE]);
    assert_paths(
        tree,
        &[
            "apps/web-vue/package.json",
            "apps/web-vue/mise.toml",
            "apps/web-vue/src/App.vue",
            "packages/ui-vue/package.json",
            "packages/ui-vue/src/Button.vue",
            "packages/ui-vue/src/preview.ts",
            "packages/ui-vue/test/behavior.test.ts",
            "packages/ui-core/src/preview/design.ts",
            "packages/tokens/src/generated/theme.css",
            "pnpm-workspace.yaml",
            ".oxfmtrc.jsonc",
            ".oxlintrc.jsonc",
        ],
        &[
            "apps/web",
            "apps/web-solid",
            "apps/web-svelte",
            "packages/ui",
            "packages/ui-solid",
            "packages/ui-svelte",
            ".pnpmfile.cjs",
            "apps/mobile",
            "packages/ui-native",
            "crates",
            "kotlin",
        ],
    );
    let library = json(tree, "packages/ui-vue/package.json");
    assert_eq!(library["name"], "@orbit/ui-vue");
    assert_eq!(library["dependencies"]["@zag-js/vue"], "catalog:");
    assert_eq!(library["scripts"]["typecheck"], "vue-tsc --noEmit");
    let mise = text(tree, "mise.toml");
    assert!(mise.contains("{ task = \"//web-vue:build\" }"));
    assert!(mise.contains("web-vue = \"apps/web-vue\""));
    assert!(text(tree, "apps/web-vue/vite.config.ts").contains("port: 5175, strictPort: true"));
    // Vue, Zag's Vue adapter with its release-age exclusion, and the `vue` catalog of vue-tsc
    // and the TypeScript it runs on come with the target, and nothing of React's, Solid's or
    // Svelte's.
    let workspace = text(tree, "pnpm-workspace.yaml");
    for line in [
        "  - apps/web-vue\n",
        "  \"@zag-js/vue\": ",
        "  vue: ",
        "catalogs:\n  # ",
        "    typescript: npm:typescript-native-bridge@",
        "    vue-tsc: ",
        "  - \"@zag-js/vue@",
    ] {
        assert!(workspace.contains(line), "{line}");
    }
    assert!(!workspace.contains("react:") && !workspace.contains("@zag-js/react"));
    assert!(!workspace.contains("solid-js:") && !workspace.contains("@zag-js/svelte"));
    // Vue's classes sort against ui-core's stylesheet, and its lint has the Vue plugin.
    let format = jsonc(&text(tree, ".oxfmtrc.jsonc"), ".oxfmtrc.jsonc");
    assert_eq!(
        format["overrides"][0]["files"],
        serde_json::json!([
            "packages/ui-core/**",
            "apps/web-vue/**",
            "packages/ui-vue/**"
        ])
    );
    let lint = jsonc(&text(tree, ".oxlintrc.jsonc"), ".oxlintrc.jsonc");
    let overrides = lint["overrides"].as_array().expect("overrides");
    assert_eq!(overrides.len(), 2);
    assert_eq!(overrides[0]["plugins"], serde_json::json!(["vue"]));
    assert_eq!(
        overrides[0]["files"],
        serde_json::json!(["apps/web-vue/**", "packages/ui-vue/**"])
    );
    assert_eq!(
        overrides[1]["files"],
        serde_json::json!(["packages/ui-core/test/**", "packages/ui-vue/test/**"])
    );
    assert!(lint.get("settings").is_none());
    assert!(
        text(tree, "apps/web-vue/src/DesignPreview.vue").contains("from \"@orbit/ui-vue/preview\"")
    );
    let note = text(tree, "packages/ui-core/src/preview/README.md");
    assert!(note.contains("packages/ui-vue/src/preview.ts") && !note.contains("packages/ui/"));
    assert!(!note.contains("ui-solid") && !note.contains("ui-svelte"));
}

#[test]
fn creates_a_svelte_web_project() {
    let tree = created(&[SVELTE]);
    assert_clean(tree, &[SVELTE]);
    assert_paths(
        tree,
        &[
            "apps/web-svelte/package.json",
            "apps/web-svelte/mise.toml",
            "apps/web-svelte/svelte.config.js",
            "packages/ui-svelte/package.json",
            "packages/ui-svelte/src/preview/Preview.svelte",
            "packages/ui-core/package.json",
            "packages/ui-core/src/styles/index.css",
            "packages/ui-core/src/preview/design.ts",
            "packages/tokens/src/generated/theme.css",
            ".pnpmfile.cjs",
            "pnpm-workspace.yaml",
            ".oxfmtrc.jsonc",
            ".oxlintrc.jsonc",
        ],
        &[
            "apps/web",
            "apps/web-solid",
            "apps/web-vue",
            "packages/ui",
            "packages/ui-solid",
            "packages/ui-vue",
            "apps/mobile",
            "packages/ui-native",
            "tools/lint",
            "crates",
            "kotlin",
        ],
    );
    assert_eq!(
        json(tree, "packages/ui-svelte/package.json")["name"],
        "@orbit/ui-svelte"
    );
    let mise = text(tree, "mise.toml");
    assert!(mise.contains("{ task = \"//web-svelte:build\" }"));
    assert!(mise.contains("web-svelte = \"apps/web-svelte\""));
    assert!(!mise.contains("{ task = \"//web:build\" }"));
    // The Zag.js and Svelte pins, svelte-check's TypeScript 7 under its other name, and Zag's
    // release-age exclusions come with the target.
    let workspace = text(tree, "pnpm-workspace.yaml");
    for pin in [
        "\"@zag-js/menu\"",
        "\"@zag-js/svelte\"",
        "\n  svelte: ",
        "\n  svelte-check: ",
        "\"@typescript/native\": npm:typescript@",
        "\"@zag-js/svelte@",
    ] {
        assert!(workspace.contains(pin), "{pin}");
    }
    assert!(!workspace.contains("react:") && !workspace.contains("solid-js:"));
    assert!(!workspace.contains("@zag-js/vue") && !workspace.contains("catalogs:"));
    // Svelte files are formatted, and their classes sort against ui-core's stylesheet. oxlint
    // has no rules of Svelte's own; the Vitest rules take its tests.
    let format = jsonc(&text(tree, ".oxfmtrc.jsonc"), ".oxfmtrc.jsonc");
    assert_eq!(format["svelte"], true);
    assert_eq!(
        format["overrides"][0]["files"],
        serde_json::json!([
            "packages/ui-core/**",
            "apps/web-svelte/**",
            "packages/ui-svelte/**"
        ])
    );
    let lint = jsonc(&text(tree, ".oxlintrc.jsonc"), ".oxlintrc.jsonc");
    let overrides = lint["overrides"].as_array().expect("overrides");
    assert_eq!(overrides.len(), 1);
    assert_eq!(
        overrides[0]["files"],
        serde_json::json!(["packages/ui-core/test/**", "packages/ui-svelte/test/**"])
    );
    assert!(lint.get("settings").is_none());
    assert!(
        text(tree, "apps/web-svelte/src/DesignPreview.svelte")
            .contains("from \"@orbit/ui-svelte/preview\"")
    );
    let note = text(tree, "packages/ui-core/src/preview/README.md");
    assert!(
        note.contains("packages/ui-svelte/src/preview/")
            && !note.contains("packages/ui/")
            && !note.contains("ui-solid")
            && !note.contains("ui-vue")
    );
}

#[test]
fn the_web_targets_coexist() {
    let tree = created(&[WEB, SOLID, VUE, SVELTE]);
    assert_clean(tree, &[WEB, SOLID, VUE, SVELTE]);
    assert_paths(
        tree,
        &[
            "apps/web/package.json",
            "packages/ui/package.json",
            "apps/web-solid/package.json",
            "packages/ui-solid/package.json",
            "apps/web-vue/package.json",
            "packages/ui-vue/package.json",
            "apps/web-svelte/package.json",
            "packages/ui-svelte/package.json",
            "packages/ui-core/package.json",
        ],
        &[],
    );
    let mise = text(tree, "mise.toml");
    for build in [
        "{ task = \"//web:build\" }",
        "{ task = \"//web-solid:build\" }",
        "{ task = \"//web-vue:build\" }",
        "{ task = \"//web-svelte:build\" }",
    ] {
        assert!(mise.contains(build), "{build}");
    }
    // Each app keeps its own dev server port, which it does not give up for a free one.
    for (app, port) in [
        ("apps/web", 5173),
        ("apps/web-solid", 5174),
        ("apps/web-vue", 5175),
        ("apps/web-svelte", 5176),
    ] {
        let config = text(tree, &format!("{app}/vite.config.ts"));
        assert!(
            config.contains(&format!("port: {port}, strictPort: true")),
            "{app}: {port}"
        );
    }
    // Every library runs the behavior checks of ui-core, under the project's name, on the
    // screens ui-core writes as data, drawn by the library's preview renderer.
    for (test, renderer) in [
        ("packages/ui/test/behavior.test.tsx", "../src/preview.tsx"),
        (
            "packages/ui-solid/test/behavior.test.tsx",
            "../src/preview.tsx",
        ),
        ("packages/ui-vue/test/behavior.test.ts", "../src/preview.ts"),
        (
            "packages/ui-svelte/test/behavior.test.ts",
            "../src/preview/index.ts",
        ),
    ] {
        let code = text(tree, test);
        assert!(
            code.contains("from \"@orbit/ui-core/test/behavior\"")
                && code.contains("from \"@orbit/ui-core/test/scenarios\"")
                && code.contains(&format!("from \"{renderer}\"")),
            "{test}"
        );
    }
    let note = text(tree, "packages/ui-core/src/preview/README.md");
    assert!(note.contains("packages/ui/src/preview.tsx"));
    assert!(note.contains("packages/ui-solid/src/preview.tsx"));
    assert!(note.contains("packages/ui-vue/src/preview.ts"));
    assert!(note.contains("packages/ui-svelte/src/preview/"));
    // compare:previews compares the four apps.
    let script = text(tree, "packages/ui-core/scripts/compare-previews.ts");
    for app in [
        "apps/web",
        "apps/web-solid",
        "apps/web-vue",
        "apps/web-svelte",
    ] {
        assert!(script.contains(&format!("dir: \"{app}\"")), "{app}");
    }
}

#[test]
fn creates_a_desktop_project() {
    let tree = created(&[DESKTOP]);
    assert_clean(tree, &[DESKTOP]);
    assert_paths(
        tree,
        &[
            "apps/desktop/Cargo.toml",
            "apps/desktop/mise.toml",
            "crates/orbit-ui/Cargo.toml",
            "crates/orbit-tokens/src/generated.rs",
            "Cargo.toml",
        ],
        &[
            "apps/web",
            "apps/mobile",
            "packages",
            "kotlin",
            "package.json",
            "pnpm-workspace.yaml",
            ".oxfmtrc.jsonc",
            ".oxlintrc.jsonc",
        ],
    );
    assert!(text(tree, "Cargo.toml").contains("orbit-ui = { path = \"crates/orbit-ui\" }"));
    assert!(text(tree, "apps/desktop/Cargo.toml").contains("name = \"orbit-desktop\""));
    assert_eq!(
        build_outputs(tree)["rust"],
        "crates/orbit-tokens/src/generated.rs"
    );
}

#[test]
fn creates_an_nsh_project_for_the_desktop_and_the_phones() {
    let tree = created(&[NSH]);
    assert_clean(tree, &[NSH]);
    assert_paths(
        tree,
        &[
            "apps/nsh/Cargo.toml",
            "apps/nsh/mise.toml",
            "apps/nsh/nsh.json",
            "apps/nsh/src/lib.rs",
            "apps/nsh/src/main.rs",
            "crates/orbit-ui-nsh/Cargo.toml",
            "crates/orbit-ui-nsh/src/components/navigation.rs",
            "crates/orbit-ui-nsh/src/components/sheet.rs",
            "crates/orbit-tokens/src/generated.rs",
            "Cargo.toml",
        ],
        &[
            "apps/desktop",
            "crates/orbit-ui",
            "apps/web",
            "apps/mobile",
            "packages",
            "kotlin",
            "package.json",
            "pnpm-workspace.yaml",
        ],
    );
    assert!(text(tree, "Cargo.toml").contains("orbit-ui-nsh = { path = \"crates/orbit-ui-nsh\" }"));
    // One app for every platform: the desktop's binary, and the root `nsh` builds the iOS and
    // Android apps around, under the project's own id.
    let app = text(tree, "apps/nsh/Cargo.toml");
    assert!(app.contains("name = \"orbit-nsh\""), "{app}");
    for platform in ["macos", "linux", "windows", "ios", "android"] {
        assert!(
            app.contains(&format!("nsh-platform-{platform} = {{ workspace = true }}")),
            "{platform}: {app}"
        );
    }
    let manifest = text(tree, "apps/nsh/nsh.json");
    assert!(manifest.contains("\"root\": \"App\""), "{manifest}");
    assert!(manifest.contains("\"id\": \"com.orbit.app\""), "{manifest}");
    assert!(text(tree, "apps/nsh/src/lib.rs").contains("\"com.orbit.app\""));
    // What `nsh` writes beside the app is never committed.
    assert!(text(tree, ".gitignore").contains(".nsh/"));
    // The contract has the client for both inputs, with the touch clients' own components.
    let contract: Value =
        serde_json::from_str(&text(tree, "design/components.json")).expect("the contract");
    let has = |name: &str| {
        contract["components"]
            .as_array()
            .expect("components")
            .iter()
            .any(|component| component["name"] == name)
    };
    for name in [
        "Sidebar",
        "Tooltip",
        "TopBar",
        "TabBar",
        "NavigationRail",
        "BottomSheet",
    ] {
        assert!(has(name), "{name}");
    }
    assert_eq!(
        build_outputs(tree)["rust"],
        "crates/orbit-tokens/src/generated.rs"
    );
}

#[test]
fn creates_an_nsh_project_in_tsx_on_the_same_ui_crate() {
    let tree = created(&[NSH_TS]);
    assert_clean(tree, &[NSH_TS]);
    assert_paths(
        tree,
        &[
            "apps/nsh-ts/App.tsx",
            "apps/nsh-ts/App.test.tsx",
            "apps/nsh-ts/mise.toml",
            "apps/nsh-ts/nsh.json",
            "apps/nsh-ts/nsh.lock",
            "apps/nsh-ts/tsconfig.json",
            "apps/nsh-ts/src/theme.ts",
            "apps/nsh-ts/src/design/DesignPreview.tsx",
            "apps/nsh-ts/src/design/sections/Touch.tsx",
            "crates/orbit-ui-nsh/Cargo.toml",
            "crates/orbit-ui-nsh/src/native/mod.rs",
            "crates/orbit-ui-nsh/src/native/theme.rs",
            "crates/orbit-tokens/src/generated.rs",
            "packages/tokens/src/index.ts",
            "packages/tokens/src/generated/tokens.ts",
            "Cargo.toml",
        ],
        &[
            // The Rust app is the other target's: this one has no crate of its own.
            "apps/nsh",
            "apps/desktop",
            "crates/orbit-ui",
            "apps/web",
            "apps/mobile",
            "packages/ui",
            "packages/ui-core",
            "kotlin",
            "package.json",
            "pnpm-workspace.yaml",
        ],
    );
    // The workspace has the UI crate and no app crate; the app names the crate and imports its
    // module, both under the project's name.
    let workspace = text(tree, "Cargo.toml");
    assert!(
        workspace.contains("orbit-ui-nsh = { path = \"crates/orbit-ui-nsh\" }"),
        "{workspace}"
    );
    assert!(!workspace.contains("\"apps/nsh\""), "{workspace}");
    let manifest = text(tree, "apps/nsh-ts/nsh.json");
    assert!(manifest.contains("\"id\": \"com.orbit.app\""), "{manifest}");
    assert!(
        manifest.contains("\"path\": \"../../crates/orbit-ui-nsh\""),
        "{manifest}"
    );
    assert!(text(tree, "apps/nsh-ts/nsh.lock").contains("\"module\": \"@orbit/ui-nsh\""));
    assert!(text(tree, "apps/nsh-ts/App.tsx").contains("from \"@orbit/ui-nsh\""));
    assert!(
        text(tree, "crates/orbit-ui-nsh/src/lib.rs").contains("native_module(\"@orbit/ui-nsh\")")
    );
    // What `nsh` writes beside the app is never committed.
    assert!(text(tree, ".gitignore").contains(".nsh/"));
    // The contract has the client, and not the Rust app's, whose builders it leaves out.
    let contract: Value =
        serde_json::from_str(&text(tree, "design/components.json")).expect("the contract");
    let button = contract["components"]
        .as_array()
        .expect("components")
        .iter()
        .find(|component| component["name"] == "Button")
        .expect("Button");
    assert_eq!(
        button["clients"][NSH_TS]["source"],
        "crates/orbit-ui-nsh/src/native/buttons.rs"
    );
    assert!(
        button["clients"].get(NSH).is_none(),
        "{}",
        button["clients"]
    );
    let outputs = build_outputs(tree);
    assert_eq!(outputs["rust"], "crates/orbit-tokens/src/generated.rs");
    assert_eq!(
        outputs["typescript"],
        "packages/tokens/src/generated/tokens.ts"
    );
}

#[test]
fn creates_a_mobile_project() {
    let tree = created(&[MOBILE]);
    assert_clean(tree, &[MOBILE]);
    assert_paths(
        tree,
        &[
            "apps/mobile/package.json",
            "packages/ui-native/package.json",
            "packages/tokens/src/index.ts",
            "packages/tokens/src/generated/tokens.ts",
            "package.json",
            ".oxfmtrc.jsonc",
            ".oxlintrc.jsonc",
            "tools/lint/react-native.ts",
        ],
        &[
            "apps/web",
            "apps/desktop",
            "packages/ui",
            "packages/tokens/src/generated/theme.css",
            "packages/tokens/src/generated/tailwind.css",
            "crates",
            "kotlin",
            "Cargo.toml",
        ],
    );
    let lint = text(tree, ".oxlintrc.jsonc");
    assert!(lint.contains("react-native/no-raw-text") && !lint.contains("apps/web"));
    // React Native styles have no Tailwind classes to sort.
    assert!(!text(tree, ".oxfmtrc.jsonc").contains("sortTailwindcss"));
}

#[test]
fn creates_a_kotlin_project() {
    let tree = created(&[KOTLIN]);
    assert_clean(tree, &[KOTLIN]);
    assert_paths(
        tree,
        &[
            "kotlin/settings.gradle.kts",
            "kotlin/gradlew",
            "kotlin/mise.toml",
        ],
        &[
            "apps",
            "packages",
            "crates",
            "Cargo.toml",
            "package.json",
            "pnpm-workspace.yaml",
            ".oxfmtrc.jsonc",
            ".oxlintrc.jsonc",
        ],
    );
    // The Kotlin package follows the name, in the path and in the generator's configuration.
    let tokens = &build_outputs(tree)["kotlin"];
    assert!(tokens.contains("/orbit/tokens/"), "{tokens}");
    assert!(text(tree, tokens).contains("package orbit.tokens"));
}

#[cfg(unix)]
#[test]
fn keeps_scripts_executable() {
    use std::os::unix::fs::PermissionsExt as _;
    let (_temp, directory) = project(&[KOTLIN]);
    let mode = fs::metadata(directory.join("kotlin/gradlew"))
        .expect("gradlew exists")
        .permissions()
        .mode();
    assert_ne!(mode & 0o111, 0, "gradlew is executable");
    let mode = fs::metadata(directory.join("mise.toml"))
        .expect("mise.toml exists")
        .permissions()
        .mode();
    assert_eq!(mode & 0o111, 0, "ordinary files are not");
}

#[test]
fn creates_a_project_with_every_target() {
    let (_temp, directory) = project(&["all"]);
    let tree = read_tree(&directory);
    // What the other tests read in memory is what is written.
    assert!(tree == *created(&["all"]), "written and rendered differ");
    assert_clean(&tree, &manifest().target_ids());
    assert_paths(
        &tree,
        &[
            "apps/web",
            "apps/web-solid",
            "apps/web-vue",
            "apps/web-svelte",
            "apps/desktop",
            "apps/mobile",
            "packages/ui",
            "packages/ui-core",
            "packages/ui-solid",
            "packages/ui-vue",
            "packages/ui-svelte",
            "packages/ui-native",
            "crates/orbit-ui",
            "kotlin",
        ],
        &[],
    );
    // What describes the components to an agent as A2UI stays with the template's catalogs.
    let contract = json(&tree, COMPONENTS_PATH);
    let components = contract["components"].as_array().expect("components");
    assert!(
        components
            .iter()
            .all(|component| component.get("a2ui").is_none())
    );
    // Nothing of the template is lost: every embedded file is there, renamed.
    let names = Names::new("orbit", None).expect("a valid name");
    for path in template().files.keys() {
        let path = names.apply(path, &manifest().placeholder);
        assert!(tree.contains_key(&path), "{path} is missing");
    }
}

#[test]
fn yes_without_targets_takes_the_default_targets() {
    let temp = TempDir::new().expect("a temporary directory");
    let directory = temp.path().join("project");
    let args = CreateArgs {
        targets: None,
        ..create_args(&directory, &[])
    };
    let result = commands::create(&args, Out::plain()).expect("create succeeds");
    let defaults: Vec<&str> = manifest()
        .default_targets()
        .iter()
        .map(|target| target.id.as_str())
        .collect();
    assert_eq!(result["targets"], serde_json::json!(defaults));

    let tree = read_tree(&directory);
    assert_clean(&tree, &defaults);
    let names = Names::new("orbit", None).expect("a valid name");
    for target in manifest().targets.iter().filter(|target| !target.default) {
        for path in &target.paths {
            let path = names.apply(path, &manifest().placeholder);
            assert!(!has_path(&tree, &path), "{path} is not a default");
        }
    }
}

#[test]
fn takes_the_name_from_the_directory_and_a_title_from_the_flag() {
    let temp = TempDir::new().expect("a temporary directory");
    let directory = temp.path().join("Orbit-Notes");
    let args = CreateArgs {
        directory: directory.clone(),
        title: Some("Orbit Notes".to_owned()),
        targets: Some(vec![WEB.to_owned(), KOTLIN.to_owned()]),
        yes: true,
        ..CreateArgs::default()
    };
    commands::create(&args, Out::plain()).expect("create succeeds");
    let tree = read_tree(&directory);
    let record: Record = serde_json::from_str(&text(&tree, RECORD)).expect("a valid record");
    assert_eq!(
        (record.name.as_str(), record.title.as_str()),
        ("orbitnotes", "Orbit Notes")
    );
    assert!(text(&tree, "apps/web/index.html").contains("<title>Orbit Notes</title>"));
    assert_eq!(json(&tree, "package.json")["name"], "orbitnotes");
    // Where the title is part of an identifier, it loses its space.
    #[expect(
        clippy::case_sensitive_file_extension_comparisons,
        reason = "the template spells every Kotlin file `.kt`"
    )]
    let kotlin: String = tree
        .iter()
        .filter(|(path, contents)| path.ends_with(".kt") && !is_binary(contents))
        .map(|(_, contents)| String::from_utf8_lossy(contents).into_owned())
        .collect();
    assert!(!kotlin.contains("Orbit NotesTheme"));
}

#[test]
fn a_dry_run_writes_nothing() {
    let temp = TempDir::new().expect("a temporary directory");
    let directory = temp.path().join("project");
    let args = CreateArgs {
        dry_run: true,
        theme: Some("ocean".to_owned()),
        ..create_args(&directory, &["all"])
    };
    commands::create(&args, Out::plain()).expect("a dry run succeeds");
    assert!(!directory.exists());
}

#[test]
fn refuses_a_directory_that_is_not_empty_unless_forced() {
    let temp = TempDir::new().expect("a temporary directory");
    let directory = temp.path().join("project");
    fs::create_dir_all(&directory).expect("a directory");
    // An empty directory is fine.
    commands::create(
        &CreateArgs {
            dry_run: true,
            ..create_args(&directory, &[WEB])
        },
        Out::plain(),
    )
    .expect("an empty directory is accepted");

    fs::write(directory.join("notes.txt"), "mine").expect("a file");
    let error =
        commands::create(&create_args(&directory, &[WEB]), Out::plain()).expect_err("refused");
    assert!(error.to_string().contains("--force"), "{error}");
    assert_eq!(read_tree(&directory).len(), 1, "nothing was written");

    commands::create(
        &CreateArgs {
            force: true,
            ..create_args(&directory, &[WEB])
        },
        Out::plain(),
    )
    .expect("forced");
    let tree = read_tree(&directory);
    assert_eq!(text(&tree, "notes.txt"), "mine");
    assert!(tree.contains_key(RECORD));
}

#[test]
fn rejects_bad_flags_before_writing() {
    let temp = TempDir::new().expect("a temporary directory");
    let directory = temp.path().join("project");
    let cases = [
        CreateArgs {
            name: Some("My-App".to_owned()),
            ..create_args(&directory, &[WEB])
        },
        CreateArgs {
            title: Some("\"quoted\"".to_owned()),
            ..create_args(&directory, &[WEB])
        },
        CreateArgs {
            theme: Some("neon".to_owned()),
            ..create_args(&directory, &[WEB])
        },
        create_args(&directory, &["web-angular"]),
        create_args(&directory, &[]),
    ];
    for args in cases {
        assert!(commands::create(&args, Out::plain()).is_err(), "{args:?}");
        assert!(!directory.exists(), "{args:?} wrote something");
    }
    let error = commands::create(&create_args(&directory, &["web-angular"]), Out::plain())
        .expect_err("unknown");
    assert!(
        error.to_string().contains(KOTLIN),
        "the error lists the targets: {error}"
    );
}

// ---------------------------------------------------------------- add

/// The files a generator writes, which `add` may have regenerated when Node is around.
fn without_generated(mut tree: Tree) -> Tree {
    for path in build_outputs(&tree).into_values() {
        tree.remove(&path);
    }
    tree
}

fn add(directory: &Path, targets: &[&str]) {
    let args = AddArgs {
        wrap: None,
        targets: targets.iter().map(|target| (*target).to_owned()).collect(),
        project: Some(directory.to_path_buf()),
        dry_run: false,
    };
    commands::add(&args, Out::plain()).expect("add succeeds");
}

#[test]
fn adding_targets_preserves_creation_history_including_unknown_legacy_origins() {
    for origin in [None, Some("0.0.5")] {
        let (_temp, directory) = project(&[WEB]);
        let mut record = Record::read(&directory).unwrap();
        record.xds = "0.0.9".into();
        record.created_with = origin.map(str::to_owned);
        render::write_file(&directory, RECORD, &record.to_file()).unwrap();
        add(&directory, &[SOLID]);
        let updated = Record::read(&directory).unwrap();
        assert_eq!(updated.xds, env!("CARGO_PKG_VERSION"));
        assert_eq!(updated.created_with, record.created_with);
    }
}

#[test]
fn adding_a_target_gives_the_project_that_create_would_have() {
    let cases = [
        (WEB, DESKTOP),
        (DESKTOP, MOBILE),
        (KOTLIN, WEB),
        (MOBILE, KOTLIN),
        (WEB, SOLID),
        (SOLID, MOBILE),
        (SOLID, VUE),
        (VUE, KOTLIN),
        (SVELTE, WEB),
    ];
    check_each(&cases, |&(first, second)| {
        let (_temp, grown) = project(&[first]);
        add(&grown, &[second]);

        let grown = read_tree(&grown);
        assert!(
            !grown.keys().any(|path| path.ends_with(MERGE_SUFFIX)),
            "{first} + {second}: nothing to merge"
        );
        assert_clean(&grown, &[first, second]);
        let (grown, fresh) = (
            without_generated(grown),
            without_generated(created(&[first, second]).clone()),
        );
        assert_eq!(
            grown.keys().collect::<Vec<_>>(),
            fresh.keys().collect::<Vec<_>>(),
            "{first} + {second}: the same files"
        );
        for (path, contents) in &fresh {
            assert!(
                &grown[path] == contents,
                "{first} + {second}: {path} differs"
            );
        }
    });
}

#[test]
fn add_leaves_a_changed_file_alone_and_puts_the_new_version_beside_it() {
    let (_temp, directory) = project(&[WEB]);
    let mise = directory.join("mise.toml");
    let edited = format!(
        "{}\n[tasks.mine]\nrun = \"echo mine\"\n",
        fs::read_to_string(&mise).expect("mise.toml")
    );
    fs::write(&mise, &edited).expect("writable");
    // A project may also move an output; the list of outputs is merged rather than replaced.
    let build = directory.join(BUILD_CONFIG);
    let moved = fs::read_to_string(&build)
        .expect("build.json")
        .replace("generated/theme.css", "generated/colors.css");
    fs::write(&build, &moved).expect("writable");

    add(&directory, &[KOTLIN]);
    let tree = read_tree(&directory);
    let fresh = created(&[WEB, KOTLIN]);

    // The edited file is untouched, and what it should become is next to it.
    assert_eq!(text(&tree, "mise.toml"), edited);
    assert_eq!(
        text(&tree, &format!("mise.toml{MERGE_SUFFIX}")),
        text(fresh, "mise.toml")
    );
    // Files nobody touched were replaced.
    for path in [".github/workflows/ci.yml", "README.md", ".gitattributes"] {
        assert_eq!(text(&tree, path), text(fresh, path), "{path}");
        assert!(
            !tree.contains_key(&format!("{path}{MERGE_SUFFIX}")),
            "{path}"
        );
    }
    assert!(text(&tree, ".github/workflows/ci.yml").contains("  kotlin:\n"));

    let outputs = build_outputs(&tree);
    assert_eq!(
        outputs["css"], "packages/tokens/src/generated/colors.css",
        "the moved output is kept"
    );
    assert_eq!(
        outputs.get("kotlin"),
        build_outputs(fresh).get("kotlin"),
        "the new output is added"
    );
    assert!(!tree.contains_key(&format!("{BUILD_CONFIG}{MERGE_SUFFIX}")));

    assert!(tree.contains_key("kotlin/settings.gradle.kts"));
    let record: Record = serde_json::from_str(&text(&tree, RECORD)).expect("a valid record");
    assert_eq!(record.targets, [WEB, KOTLIN]);
}

#[test]
fn add_keeps_the_theme_and_does_nothing_for_a_target_that_is_there() {
    let temp = TempDir::new().expect("a temporary directory");
    let directory = temp.path().join("project");
    let args = CreateArgs {
        theme: Some("forest".to_owned()),
        ..create_args(&directory, &[WEB, DESKTOP])
    };
    commands::create(&args, Out::plain()).expect("create succeeds");
    let before = read_tree(&directory);

    add(&directory, &[WEB]);
    assert!(read_tree(&directory) == before, "nothing changes");

    add(&directory, &[MOBILE, DESKTOP]);
    let tree = read_tree(&directory);
    let record: Record = serde_json::from_str(&text(&tree, RECORD)).expect("a valid record");
    assert_eq!(
        record.targets,
        [WEB, DESKTOP, MOBILE],
        "in the order of the manifest"
    );
    assert_eq!(record.theme, "forest");
    assert_eq!(
        tree[PALETTE_PATH], before[PALETTE_PATH],
        "the palette keeps its theme"
    );
    assert!(!tree.keys().any(|path| path.ends_with(MERGE_SUFFIX)));
}

#[test]
fn add_needs_a_project_and_a_known_target() {
    let temp = TempDir::new().expect("a temporary directory");
    let args = AddArgs {
        wrap: None,
        targets: vec![WEB.to_owned()],
        project: Some(temp.path().to_path_buf()),
        dry_run: false,
    };
    let error = commands::add(&args, Out::plain()).expect_err("not a project");
    assert!(error.to_string().contains(RECORD), "{error}");

    let (_temp, directory) = project(&[WEB]);
    let args = AddArgs {
        wrap: None,
        targets: vec!["web-angular".to_owned()],
        project: Some(directory),
        dry_run: false,
    };
    commands::add(&args, Out::plain()).unwrap_err();
}

// ---------------------------------------------------------------- remove

fn remove_args(directory: &Path, targets: &[&str], dry_run: bool) -> RemoveArgs {
    RemoveArgs {
        targets: targets.iter().map(|target| (*target).to_owned()).collect(),
        project: Some(directory.to_path_buf()),
        dry_run,
    }
}

#[test]
fn removing_a_target_gives_the_project_that_create_would_have() {
    let cases = [
        (WEB, DESKTOP),
        (DESKTOP, MOBILE),
        (KOTLIN, WEB),
        (MOBILE, KOTLIN),
        (WEB, SOLID),
        (SOLID, VUE),
        (SVELTE, WEB),
        (WEB, FLUTTER),
        (WEB, SWIFT),
    ];
    check_each(&cases, |&(kept, removed)| {
        let (_temp, shrunk) = project(&[kept, removed]);
        commands::remove(&remove_args(&shrunk, &[removed], false), Out::plain())
            .expect("remove succeeds");
        let tree = read_tree(&shrunk);
        assert!(
            !tree.keys().any(|path| path.ends_with(MERGE_SUFFIX)),
            "{kept} - {removed}: nothing to merge"
        );
        let fresh = created(&[kept]);
        assert_eq!(
            tree.keys().collect::<Vec<_>>(),
            fresh.keys().collect::<Vec<_>>(),
            "{kept} - {removed}: the same files"
        );
        for (path, contents) in fresh {
            assert!(
                &tree[path] == contents,
                "{kept} - {removed}: {path} differs"
            );
        }
        // The directories the target alone was made of are gone, not left empty.
        let target = manifest().target(removed).expect("a target");
        for path in &target.paths {
            if !manifest()
                .select(&[kept.to_owned()])
                .unwrap()
                .iter()
                .any(|other| {
                    other
                        .paths
                        .iter()
                        .any(|own| is_under(own, path) || is_under(path, own))
                })
            {
                assert!(
                    !shrunk.join(path).exists(),
                    "{kept} - {removed}: {path} is left"
                );
            }
        }
    });
}

#[test]
fn remove_keeps_what_the_project_changed() {
    let (_temp, directory) = project(&[WEB, KOTLIN]);
    let own = directory.join("kotlin/README.md");
    fs::write(&own, "Our notes\n").expect("writable");
    let mise = directory.join("mise.toml");
    let edited = format!(
        "{}\n[tasks.mine]\nrun = \"echo mine\"\n",
        fs::read_to_string(&mise).expect("mise.toml")
    );
    fs::write(&mise, &edited).expect("writable");
    // A generated file holds the project's tokens, not the template's: it goes all the same.
    let outputs = build_outputs(&read_tree(&directory));
    let generated = directory.join(&outputs["kotlin"]);
    fs::write(&generated, "// the project's tokens\n").expect("writable");

    // A dry run says the same and writes nothing.
    let before = read_tree(&directory);
    let planned = commands::remove(&remove_args(&directory, &[KOTLIN], true), Out::plain())
        .expect("a dry run");
    assert!(read_tree(&directory) == before, "a dry run writes nothing");

    let result = commands::remove(&remove_args(&directory, &[KOTLIN], false), Out::plain())
        .expect("remove succeeds");
    assert_eq!(planned["deleted"], result["deleted"]);
    assert_eq!(result["kept"], serde_json::json!(["kotlin/README.md"]));
    assert_eq!(fs::read_to_string(&own).expect("kept"), "Our notes\n");
    assert!(!generated.exists());
    assert!(!directory.join("kotlin/settings.gradle.kts").exists());

    let tree = read_tree(&directory);
    let fresh = created(&[WEB]);
    assert_eq!(text(&tree, "mise.toml"), edited);
    assert_eq!(
        text(&tree, &format!("mise.toml{MERGE_SUFFIX}")),
        text(fresh, "mise.toml")
    );
    assert!(!build_outputs(&tree).contains_key("kotlin"));
    let record: Record = serde_json::from_str(&text(&tree, RECORD)).expect("a valid record");
    assert_eq!(record.targets, [WEB]);
}

#[test]
fn remove_refuses_what_would_leave_a_broken_project() {
    let (_temp, directory) = project(&[WEB, "desktop-electron"]);
    let before = read_tree(&directory);
    for (targets, message) in [
        (vec![KOTLIN], "has no kotlin-compose"),
        (vec![WEB, "desktop-electron"], "at least one target"),
        (vec![WEB], "desktop-electron runs web-react"),
        (vec!["web-angular"], "no target"),
    ] {
        let error = commands::remove(&remove_args(&directory, &targets, false), Out::plain())
            .expect_err("refused");
        assert!(error.to_string().contains(message), "{targets:?}: {error}");
        assert!(
            read_tree(&directory) == before,
            "{targets:?} wrote something"
        );
    }
    commands::remove(
        &remove_args(&directory, &["desktop-electron"], false),
        Out::plain(),
    )
    .expect("a shell goes on its own");
    let record = Record::read(&directory).expect("a record");
    assert_eq!(record.targets, [WEB]);
    assert!(record.wraps.is_empty());
}

// ---------------------------------------------------------------- themes

fn embedded_theme(name: &str) -> theme::Theme {
    let themes = Source::Embedded
        .themes()
        .expect("the embedded themes parse");
    themes
        .into_iter()
        .find(|theme| theme.name == name)
        .expect("the theme exists")
}

#[test]
fn create_with_a_theme_writes_its_ramps_into_the_palette() {
    let temp = TempDir::new().expect("a temporary directory");
    let directory = temp.path().join("project");
    let args = CreateArgs {
        theme: Some("ocean".to_owned()),
        ..create_args(&directory, &[WEB])
    };
    commands::create(&args, Out::plain()).expect("create succeeds");

    let tree = read_tree(&directory);
    let palette = text(&tree, PALETTE_PATH);
    assert!(theme::is_applied(&palette, &embedded_theme("ocean")));
    let expected = theme::apply(
        &Source::Embedded.palette().expect("a palette"),
        &embedded_theme("ocean"),
    );
    assert_eq!(palette, expected.expect("applies"));
    let record: Record = serde_json::from_str(&text(&tree, RECORD)).expect("a valid record");
    assert_eq!(record.theme, "ocean");
    // With Node around, the generated files follow; `tests/cli` covers the case without.
    if theme::check_node().is_ok() {
        let css = "packages/tokens/src/generated/theme.css";
        assert_ne!(
            text(&tree, css),
            text(created(&[WEB]), css),
            "the generated colors changed"
        );
        assert!(
            text(&tree, css).contains("#045ebc"),
            "the ocean accent is in the generated CSS"
        );
    }
}

/// Writes a theme file into `temp` under `name`.
fn theme_file(temp: &TempDir, name: &str, content: &Value) -> PathBuf {
    let path = temp.path().join(name);
    fs::write(&path, content.to_string()).expect("the theme file is written");
    path
}

#[test]
fn create_with_a_theme_file_starts_the_project_with_its_tokens() {
    // The checker and the writer of the tokens are the token tools, which run on Node.
    if theme::check_node().is_err() {
        return;
    }
    let temp = TempDir::new().expect("a temporary directory");
    let directory = temp.path().join("project");
    let file = theme_file(
        &temp,
        "brand.json",
        &serde_json::json!({
            "version": env!("CARGO_PKG_VERSION"),
            "preset": "ocean",
            "light": { "color.field.text": "{color.text.primary}" },
            "values": { "radius.lg": { "value": 14, "unit": "px" } },
        }),
    );
    let args = CreateArgs {
        theme_file: Some(file),
        ..create_args(&directory, &[WEB])
    };
    let result = commands::create(&args, Out::plain()).expect("create succeeds");
    assert_eq!(
        result["themeTokens"],
        serde_json::json!(["design/tokens/base.json", "design/tokens/color.light.json"])
    );
    assert_eq!(result["tokens"], "regenerated");

    let tree = read_tree(&directory);
    let record: Record = serde_json::from_str(&text(&tree, RECORD)).expect("a valid record");
    assert_eq!(record.theme, "ocean", "the preset is the project's theme");
    assert!(theme::is_applied(
        &text(&tree, PALETTE_PATH),
        &embedded_theme("ocean")
    ));
    let base = json(&tree, "design/tokens/base.json");
    assert_eq!(
        base["radius"]["lg"]["$value"],
        serde_json::json!({ "value": 14, "unit": "px" })
    );
    assert_eq!(
        base["radius"]["lg"]["$description"], "Containers: cards, dialogs.",
        "a token keeps what the file does not set"
    );
    assert!(
        text(&tree, "packages/tokens/src/generated/theme.css").contains("--orbit-radius-lg: 14px;"),
        "the generated files follow the token sources"
    );
}

#[test]
fn create_with_a_palette_file_gives_the_project_a_theme_of_its_own() {
    if theme::check_node().is_err() {
        return;
    }
    let temp = TempDir::new().expect("a temporary directory");
    let palette: Value = serde_json::from_str(
        &Source::Embedded
            .read("design/themes/ocean.json")
            .expect("the ocean theme"),
    )
    .expect("a theme parses");
    let file = theme_file(&temp, "Brand Palette.json", &palette);
    let directory = temp.path().join("project");
    let args = CreateArgs {
        theme_file: Some(file),
        ..create_args(&directory, &[WEB])
    };
    let result = commands::create(&args, Out::plain()).expect("create succeeds");
    assert_eq!(result["theme"], "brand-palette");
    assert_eq!(result["themeTokens"], serde_json::json!([]));

    let tree = read_tree(&directory);
    let record: Record = serde_json::from_str(&text(&tree, RECORD)).expect("a valid record");
    assert_eq!(record.theme, "brand-palette");
    assert_eq!(
        text(&tree, "design/themes/brand-palette.json"),
        Source::Embedded
            .read("design/themes/ocean.json")
            .expect("the ocean theme"),
        "the theme is written as the token tools write JSON"
    );
    assert!(theme::is_applied(
        &text(&tree, PALETTE_PATH),
        &embedded_theme("ocean")
    ));

    // A palette file named after a preset would hide it from `xds theme`.
    let clash = theme_file(&temp, "ocean.json", &palette);
    let error = commands::create(
        &CreateArgs {
            theme_file: Some(clash),
            ..create_args(&temp.path().join("clash"), &[WEB])
        },
        Out::plain(),
    )
    .expect_err("the name of a preset");
    assert!(error.to_string().contains("Rename the file"), "{error}");
    assert!(!temp.path().join("clash").exists());
}

/// The scripts are copied by name into a directory of their own, so one that a new import reaches
/// and the list leaves out is missing only where a user runs the binary.
#[test]
fn the_theme_checker_has_every_script_its_scripts_import() {
    let template = template();
    let mut missing = Vec::new();
    for file in CHECKER_FILES {
        let Some(name) = file.strip_prefix("src/") else {
            continue;
        };
        let source = &template.files[&format!("{SCRIPT_DIR}/{file}")].contents;
        let source = std::str::from_utf8(source).expect("a script is UTF-8");
        // Node strips a type-only import whole, so the file it names is never read.
        for line in source
            .lines()
            .filter(|line| !line.starts_with("import type "))
        {
            let imported = line
                .rsplit_once(" from \"./")
                .or_else(|| line.split_once("import \"./"))
                .and_then(|(_, rest)| rest.split_once('"'));
            if let Some((imported, _)) = imported
                && !CHECKER_FILES.contains(&format!("src/{imported}").as_str())
            {
                missing.push(format!("{name} imports {imported}"));
            }
        }
    }
    assert_eq!(missing, Vec::<String>::new());
}

#[test]
fn create_writes_nothing_for_a_theme_file_that_fails_its_checks() {
    if theme::check_node().is_err() {
        return;
    }
    let temp = TempDir::new().expect("a temporary directory");
    let file = theme_file(
        &temp,
        "brand.json",
        &serde_json::json!({
            "version": env!("CARGO_PKG_VERSION"),
            "preset": "indigo",
            "dark": { "color.text.primary": "{color.background.base}" },
        }),
    );
    let directory = temp.path().join("project");
    let error = commands::create(
        &CreateArgs {
            theme_file: Some(file.clone()),
            ..create_args(&directory, &[WEB])
        },
        Out::plain(),
    )
    .expect_err("the theme fails");
    let Error::Failed(report) = error else {
        panic!("a failed check, not {error}");
    };
    assert_eq!(report["ok"], false);
    assert!(!directory.exists(), "nothing is written");

    let both = CreateArgs {
        theme: Some("ocean".to_owned()),
        theme_file: Some(file),
        ..create_args(&directory, &[WEB])
    };
    let error = commands::create(&both, Out::plain()).expect_err("a preset and a theme file");
    assert!(error.to_string().contains("not both"), "{error}");
}

#[test]
fn the_theme_command_switches_a_project_and_back() {
    let (_temp, directory) = project(&[DESKTOP]);
    let original = read_tree(&directory);
    let apply = |name: &str| {
        let args = ThemeArgs {
            name: Some(name.to_owned()),
            project: Some(directory.clone()),
            dry_run: false,
        };
        commands::theme(&args, Out::plain())
    };

    apply("plum").expect("applies");
    let tree = read_tree(&directory);
    assert!(theme::is_applied(
        &text(&tree, PALETTE_PATH),
        &embedded_theme("plum")
    ));
    let record: Record = serde_json::from_str(&text(&tree, RECORD)).expect("a valid record");
    assert_eq!(record.theme, "plum");

    // Applying it again is fine, and going back restores the palette byte for byte.
    apply("plum").expect("applies again");
    apply(&manifest().default_theme).expect("applies");
    let tree = read_tree(&directory);
    assert_eq!(text(&tree, PALETTE_PATH), text(&original, PALETTE_PATH));
    assert_eq!(text(&tree, RECORD), text(&original, RECORD));
    // The generated files are left out: whether they come back identical depends on the
    // template's own generated files being current, which `check:generated` is there for.
    assert!(
        without_generated(tree) == without_generated(original),
        "nothing else changed"
    );

    let error = apply("neon").expect_err("unknown theme");
    assert!(
        error.to_string().contains("ocean"),
        "the error lists the themes: {error}"
    );
}

#[test]
fn the_theme_command_finds_a_theme_the_project_added() {
    let (_temp, directory) = project(&[KOTLIN]);
    // A copy of ocean under a new name stands in for a theme made with make-theme.ts.
    let themes = directory.join(theme::THEMES_DIR);
    fs::copy(themes.join("ocean.json"), themes.join("lagoon.json")).expect("copied");
    let args = ThemeArgs {
        name: Some("lagoon".to_owned()),
        project: Some(directory.clone()),
        dry_run: false,
    };
    commands::theme(&args, Out::plain()).expect("applies");
    let tree = read_tree(&directory);
    assert!(theme::is_applied(
        &text(&tree, PALETTE_PATH),
        &embedded_theme("ocean")
    ));
    let record: Record = serde_json::from_str(&text(&tree, RECORD)).expect("a valid record");
    assert_eq!(record.theme, "lagoon");
}

#[test]
fn the_theme_command_needs_a_palette() {
    let temp = TempDir::new().expect("a temporary directory");
    let args = ThemeArgs {
        name: Some("ocean".to_owned()),
        project: Some(temp.path().to_path_buf()),
        dry_run: false,
    };
    let error = commands::theme(&args, Out::plain()).expect_err("not a project");
    assert!(error.to_string().contains(PALETTE_PATH), "{error}");
}

/// The CLI and `tools/design-build/src/theme.ts` are two ways to do the same thing, so they
/// have to leave the same bytes behind. Needs Node; without it the test says so and passes.
#[test]
fn applying_a_theme_matches_the_typescript_tool() {
    if let Err(reason) = theme::check_node() {
        eprintln!("skipped: {reason}");
        return;
    }
    check_each(&["ocean", "sunset"], |name| {
        let (_temp, with_node) = project(&[WEB, DESKTOP, KOTLIN]);
        let script = with_node.join("tools/design-build/src/theme.ts");
        let output = std::process::Command::new("node")
            .arg(&script)
            .arg(name)
            .output()
            .expect("node runs");
        assert!(
            output.status.success(),
            "{}",
            String::from_utf8_lossy(&output.stderr)
        );

        let (_temp, with_xds) = project(&[WEB, DESKTOP, KOTLIN]);
        let args = ThemeArgs {
            name: Some((*name).to_owned()),
            project: Some(with_xds.clone()),
            dry_run: false,
        };
        commands::theme(&args, Out::plain()).expect("applies");

        let (mut with_node, mut with_xds) = (read_tree(&with_node), read_tree(&with_xds));
        // Only xds knows about its record.
        with_node.remove(RECORD);
        with_xds.remove(RECORD);
        assert_eq!(
            text(&with_xds, PALETTE_PATH),
            text(&with_node, PALETTE_PATH),
            "{name}: the palette"
        );
        for (path, contents) in &with_node {
            assert!(&with_xds[path] == contents, "{name}: {path} differs");
        }
        assert_eq!(with_xds.len(), with_node.len(), "{name}");
    });
}

// ---------------------------------------------------------------- tokens, components, contrast

#[test]
fn the_component_contract_matches_the_code() {
    let template = template();
    let components = inspect::load_components(&Location::Embedded).expect("a contract");
    let mut listed: BTreeMap<&str, BTreeSet<&str>> = BTreeMap::new();
    for component in &components {
        let name = component["name"].as_str().expect("a name");
        for key in ["purpose", "accessibility"] {
            assert!(component[key].is_string(), "{name}: {key}");
        }
        let problems = inspect::difference_problems(component);
        assert!(problems.is_empty(), "{problems:?}");
        let api_problems = inspect::api_problems(component);
        assert!(api_problems.is_empty(), "{api_problems:?}");
        for (id, client) in component["clients"].as_object().expect("clients") {
            assert!(manifest().target(id).is_some(), "{name}: no target {id}");
            let path = client["source"].as_str().expect("a path");
            let symbol = client["symbol"].as_str().expect("a symbol");
            let file = template
                .files
                .get(path)
                .unwrap_or_else(|| panic!("{name}: {path} does not exist"));
            let code = String::from_utf8_lossy(&file.contents);
            // A single-file component, Vue's or Svelte's, is named by its file.
            let defines = match path
                .strip_suffix(".vue")
                .or_else(|| path.strip_suffix(".svelte"))
            {
                Some(stem) => stem.rsplit('/').next() == Some(symbol),
                None => code.contains(symbol),
            };
            assert!(defines, "{name}: {path} has no {symbol}");
            // The client's own paths, or those of a unit it shares with another client: NSH's
            // one UI crate is the Rust app's library and the TSX app's module.
            let target = manifest().target(id).expect("a target");
            let shared = target
                .requires
                .iter()
                .filter_map(|unit| manifest().shared.get(unit))
                .flat_map(|unit| &unit.paths);
            assert!(
                target
                    .paths
                    .iter()
                    .chain(shared)
                    .any(|prefix| is_under(path, prefix)),
                "{name}: {path} is not a path of {id}"
            );
            listed.entry(id.as_str()).or_default().insert(name);
        }
    }

    // Every component a TypeScript library exports is in the contract.
    for (id, index) in [
        (WEB, "packages/ui/src/index.ts"),
        (SOLID, "packages/ui-solid/src/index.ts"),
        (VUE, "packages/ui-vue/src/index.ts"),
        (SVELTE, "packages/ui-svelte/src/index.ts"),
        (MOBILE, "packages/ui-native/src/index.ts"),
    ] {
        let index = String::from_utf8_lossy(&template.files[index].contents).into_owned();
        // An export list may run over several lines once the formatter wraps it.
        for statement in index.split("\nexport {").skip(1) {
            let names = statement.split_once('}').map_or_default(|(names, _)| names);
            for name in names
                .split(',')
                .map(str::trim)
                .filter(|name| !name.is_empty())
                // A single-file component is its module's default export.
                .map(|name| name.strip_prefix("default as ").unwrap_or(name))
            {
                // Types and hooks are not components, and neither are the providers: `Defaults`,
                // which gives the components inside it their default options, `Labels`, which
                // gives them the names of their own parts, `OverlayContainer`, which gives their
                // overlays a place in the page, and React Native's `AcmeTheme`, which gives them
                // their theme. React Native's `TourTarget` draws nothing either: it
                // gives a part of the screen the name a Tour's step points at, which the
                // contract has among Tour's differences.
                if name.starts_with("type ")
                    || !name.starts_with(char::is_uppercase)
                    || matches!(
                        name,
                        "Defaults"
                            | "Labels"
                            | "OverlayContainer"
                            | "AcmeTheme"
                            | "TourTarget"
                            | "LABEL_LOCALES"
                            | "LABELS_BY_LOCALE"
                            | "LOCALE_DIRECTION"
                    )
                {
                    continue;
                }
                assert!(
                    listed[id].contains(name),
                    "{id} exports {name}, which {COMPONENTS_PATH} does not list"
                );
            }
        }
    }
}

#[test]
fn differences_that_name_no_known_client_or_kind_are_problems() {
    let component = |differences: Value| {
        serde_json::json!({
            "name": "Menu",
            "options": { "variant": ["plain", "glass"], "fields": ["label"], "flags": ["open"] },
            "clients": { (WEB): {}, (MOBILE): {}, (KOTLIN): {} },
            "behaviors": { "closesOnEscape": { "note": "Escape closes it." } },
            "differences": differences,
        })
    };
    let problems = |differences: Value| inspect::difference_problems(&component(differences));
    let fine = serde_json::json!([
        { "input": "touch", "kind": "adapts", "note": "A sheet." },
        { "clients": [MOBILE], "kind": "system", "note": "The system draws it." },
        { "clients": [MOBILE, KOTLIN], "option": "variant", "value": "glass", "kind": "only",
          "status": "planned", "note": "Glass." },
        { "clients": [WEB], "option": "open", "kind": "only", "note": "A flag." },
        { "clients": [MOBILE], "behavior": "closesOnEscape", "kind": "system",
          "note": "The system closes it." },
    ]);
    assert_eq!(problems(fine), Vec::<String>::new());

    for (difference, expected) in [
        (
            serde_json::json!({ "clients": ["web-angular"], "kind": "only", "note": "x" }),
            "not a client",
        ),
        (
            serde_json::json!({ "clients": [DESKTOP], "kind": "only", "note": "x" }),
            "which has no Menu",
        ),
        (
            serde_json::json!({ "input": "touch", "kind": "differs", "note": "x" }),
            "unknown kind",
        ),
        (
            serde_json::json!({ "kind": "adapts", "note": "x" }),
            "neither clients nor an input",
        ),
        (
            serde_json::json!({ "input": "touch", "clients": [MOBILE], "kind": "adapts", "note": "x" }),
            "both clients and an input",
        ),
        (
            serde_json::json!({ "input": "mouse", "kind": "adapts", "note": "x" }),
            "input is not",
        ),
        (
            serde_json::json!({ "input": "touch", "option": "size", "kind": "only", "note": "x" }),
            "no option",
        ),
        (
            serde_json::json!({ "input": "touch", "option": "variant", "value": "solid", "kind": "only", "note": "x" }),
            "is not a value",
        ),
        (
            serde_json::json!({ "input": "touch", "kind": "only", "status": "done", "note": "x" }),
            "status",
        ),
        (
            serde_json::json!({ "input": "touch", "kind": "only" }),
            "no note",
        ),
        (
            serde_json::json!({ "client": [MOBILE], "kind": "only", "note": "x" }),
            "unknown key",
        ),
        (
            serde_json::json!({ "clients": [MOBILE], "behavior": "closesOnTab", "kind": "system", "note": "x" }),
            "no behavior",
        ),
        (
            serde_json::json!({ "clients": [MOBILE], "behavior": 1, "kind": "system", "note": "x" }),
            "behavior is not a name",
        ),
    ] {
        let found = problems(serde_json::json!([difference]));
        assert!(
            found.iter().any(|problem| problem.contains(expected)),
            "{difference}: {found:?}"
        );
    }
}

#[test]
fn api_problems_catches_missing_types_and_unknown_clients() {
    let component = serde_json::json!({
        "name": "Switch",
        "options": { "fields": ["label"], "flags": ["checked", "disabled"] },
        "api": {
            "props": {
                "label": { "type": "" },
                "checked": { "type": "string" },
                "disabled": { "type": "boolean", "names": { "desktop-gpui": "disabled" } }
            },
            "events": {}
        },
        "clients": { (WEB): {} }
    });
    let problems = inspect::api_problems(&component);
    assert!(
        problems.iter().any(|p| p.contains("has no type")),
        "{problems:?}"
    );
    assert!(
        problems.iter().any(|p| p.contains("flag \"checked\"")),
        "{problems:?}"
    );
    assert!(
        problems
            .iter()
            .any(|p| p.contains("names a client that has no Switch")),
        "{problems:?}"
    );
}

#[test]
fn scaffolded_contract_prunes_api_options_exclusive_to_other_clients() {
    let target = manifest().target(KOTLIN).expect("kotlin target");
    let names = Names::new("orbit", None).expect("valid name");
    let tree = render::render(template(), manifest(), &[target], &names).expect("renders");
    let contract: Value =
        serde_json::from_slice(&tree[COMPONENTS_PATH].contents).expect("valid JSON");
    let text_field = contract["components"]
        .as_array()
        .expect("components")
        .iter()
        .find(|c| c["name"] == "TextField")
        .expect("TextField");
    let props = text_field["api"]["props"].as_object().expect("props");
    assert!(props.contains_key("secure"), "Compose keeps secure");
    assert!(
        !props.contains_key("readOnly"),
        "Compose drops web readOnly"
    );
    assert!(!props.contains_key("type"), "Compose drops web type");
    assert!(
        inspect::api_problems(text_field).is_empty(),
        "filtered TextField api stays valid: {:?}",
        inspect::api_problems(text_field)
    );
    assert!(
        inspect::difference_problems(text_field).is_empty(),
        "filtered TextField differences stay valid: {:?}",
        inspect::difference_problems(text_field)
    );
}

#[test]
fn tokens_resolve_per_mode_with_their_tier() {
    let tokens = inspect::load_tokens(&Source::Embedded).expect("tokens load");
    let token = |path: &str| {
        tokens
            .iter()
            .find(|token| token.path == path)
            .unwrap_or_else(|| panic!("no token {path}"))
    };
    let button = token("color.button.primary.background");
    assert_eq!(button.tier, "component");
    assert_eq!(button.aliases["light"], "color.accent.default");
    let accent = token("color.accent.default");
    assert_eq!(accent.tier, "semantic");
    assert_eq!(button.values["light"], accent.values["light"]);
    assert_eq!(button.values["dark"], accent.values["dark"]);
    assert_ne!(button.values["light"], button.values["dark"]);
    assert!(
        button.values["light"]
            .as_str()
            .expect("a hex")
            .starts_with('#')
    );

    assert_eq!(token("color.glass.tint").tier, "semantic");
    assert_eq!(token("palette.neutral.0").tier, "palette");
    assert_eq!(token("space.4").values["value"], "16px");
    assert_eq!(token("space.4").tier, "base");
    let control = token("size.control.md");
    assert_ne!(control.values["pointer"], control.values["touch"]);
    // A composite value has its aliases followed too.
    assert_eq!(token("typography.body").values["value"]["fontSize"], "16px");
}

#[test]
fn contrast_matches_the_wcag_reference_values() {
    let ratio = inspect::contrast_ratio;
    assert!((ratio([0, 0, 0], [255, 255, 255]) - 21.0).abs() < 1e-9);
    assert!((ratio([255, 255, 255], [255, 255, 255]) - 1.0).abs() < 1e-9);
    // #767676 on white is the lightest grey that passes 4.5:1.
    assert!((ratio([0x76, 0x76, 0x76], [255, 255, 255]) - 4.54).abs() < 0.01);
}

#[test]
fn a_named_directory_without_tokens_is_not_answered_from_the_template() {
    let temp = TempDir::new().expect("a temporary directory");
    Location::find(Some(temp.path())).unwrap_err();
}

#[test]
fn desktop_shells_keep_their_web_apps_across_add_and_dry_run() {
    let temp = TempDir::new().unwrap();
    let project = temp.path().join("desktop");
    let create = CreateArgs {
        wrap: Some(SOLID.to_owned()),
        ..create_args(&project, &["desktop-electron"])
    };
    commands::create(&create, Out::plain()).unwrap();
    let mut add = AddArgs {
        project: Some(project.clone()),
        targets: vec!["desktop-tauri".to_owned()],
        wrap: Some(VUE.to_owned()),
        dry_run: true,
    };
    let initial = read_tree(&project);
    let preview = commands::add(&add, Out::plain()).unwrap();
    assert_eq!(preview["wraps"]["desktop-electron"], SOLID);
    assert_eq!(preview["wraps"]["desktop-tauri"], VUE);
    assert_eq!(initial, read_tree(&project));
    add.dry_run = false;
    commands::add(&add, Out::plain()).unwrap();

    // React sorts before Solid and Vue. Adding it must keep the original workspace scripts.
    add.targets = vec![WEB.to_owned()];
    add.wrap = None;
    commands::add(&add, Out::plain()).unwrap();
    let tree = read_tree(&project);
    let record = Record::read(&project).unwrap();
    for (shell, web) in [("desktop-electron", SOLID), ("desktop-tauri", VUE)] {
        assert_eq!(record.wraps[shell], web);
        let path = format!("apps/{shell}/package.json");
        let package: Value = serde_json::from_slice(&tree[&path]).unwrap();
        assert_eq!(
            package["scripts"]["web"],
            format!("pnpm --filter @orbit/{web} exec vite")
        );
        add.targets = vec![shell.to_owned()];
        add.wrap = Some(WEB.to_owned());
        commands::add(&add, Out::plain()).unwrap_err();
    }
    assert_eq!(tree, read_tree(&project));
}

#[test]
fn a_shell_needs_a_web_app_before_anything_is_written() {
    let temp = TempDir::new().unwrap();
    let directory = temp.path().join("project");
    for (targets, wrap) in [
        (vec!["desktop-electron"], None),
        (vec![KOTLIN, "desktop-tauri"], None),
        (vec!["desktop-tauri"], Some(KOTLIN.to_owned())),
        (vec![WEB], Some(WEB.to_owned())),
    ] {
        let args = CreateArgs {
            wrap,
            ..create_args(&directory, &targets)
        };
        commands::create(&args, Out::plain()).unwrap_err();
        assert!(!directory.exists());
    }
    let args = create_args(
        &directory,
        &[WEB, SOLID, "desktop-electron", "desktop-tauri"],
    );
    commands::create(&args, Out::plain()).unwrap();
    let record = Record::read(&directory).unwrap();
    assert_eq!(record.wraps.len(), 2);
    assert!(record.wraps.values().all(|web| web == WEB));
}
