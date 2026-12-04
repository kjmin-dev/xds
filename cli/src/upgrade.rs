//! `xds upgrade` and `xds diff`: bring a project to the template of this version of xds.
//!
//! A project holds what xds wrote and what the project has made of it since, and only the first
//! is known. So the project is compared with two others made the same way (its name, title,
//! targets, desktop shells and theme): one by the version that last wrote it, the base, and one
//! by this version. A file the project left as the base has it takes this version's; a file the
//! project changed keeps the project's, and this version's goes beside it as `<file>.xds-new`
//! when it changed too. The other version comes from its GitHub release, or from `--from`.

use std::collections::BTreeSet;
use std::fs;
use std::io::{Read as _, Write as _};
use std::path::{Path, PathBuf};
use std::process::Command;

use flate2::read::GzDecoder;
use serde_json::{Value, json};
use sha2::{Digest as _, Sha256};
use similar::TextDiff;

use crate::commands::MERGE_SUFFIX;
use crate::error::{Context as _, Error, Result};
use crate::output::Out;
use crate::render::{self, RECORD, Record};
use crate::say;
use crate::template::{File, Files, is_binary};
use crate::theme::THEMES_DIR;

pub(crate) const VERSION: &str = env!("CARGO_PKG_VERSION");
const RELEASES: &str = "https://github.com/kjmin-dev/xds/releases/download";

#[derive(Debug, clap::Args)]
pub struct UpgradeArgs {
    /// The project to upgrade [default: the current directory]
    #[arg(long, value_name = "DIR")]
    pub project: Option<PathBuf>,
    /// The xds binary of the version that last wrote the project (its .xds.json `xds`), instead
    /// of downloading it from its GitHub release
    #[arg(long, value_name = "BINARY")]
    pub from: Option<PathBuf>,
    /// Print what would change and write nothing
    #[arg(long)]
    pub dry_run: bool,
}

#[derive(Debug, clap::Args)]
pub struct DiffArgs {
    /// The project to compare [default: the current directory]
    #[arg(long, value_name = "DIR")]
    pub project: Option<PathBuf>,
    /// The xds binary of the version that last wrote the project (its .xds.json `xds`), instead
    /// of downloading it from its GitHub release
    #[arg(long, value_name = "BINARY")]
    pub from: Option<PathBuf>,
    /// List the files and what would happen to each, without their differences
    #[arg(long)]
    pub name_only: bool,
}

/// What happens to one file.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Change {
    /// New in this version, and not in the project.
    Add,
    /// The project left it as the base has it; it takes this version's.
    Update,
    /// No longer in this version, and the project left it as the base has it.
    Delete,
    /// The project changed it, or has a file of its own there, and this version changed it too:
    /// this version's goes beside it.
    Conflict,
    /// No longer in this version, but the project changed it: it stays.
    Kept,
}

impl Change {
    const fn letter(self) -> char {
        match self {
            Self::Add => 'A',
            Self::Update => 'M',
            Self::Delete => 'D',
            Self::Conflict => 'C',
            Self::Kept => 'K',
        }
    }
}

#[derive(Debug, PartialEq, Eq)]
pub struct Planned {
    pub path: String,
    pub change: Change,
    /// This version's file, for every change but `Delete` and `Kept`.
    pub new: Option<File>,
}

/// What the project would become. `own` are the files the project changed that this version
/// did not, which stay as they are.
#[derive(Debug, Default)]
pub struct Plan {
    pub changes: Vec<Planned>,
    pub own: Vec<String>,
}

/// Compares the three: `read` gives a file of the project, if it has one.
pub fn plan(base: &Files, new: &Files, read: impl Fn(&str) -> Option<Vec<u8>>) -> Plan {
    let mut plan = Plan::default();
    let paths: BTreeSet<&String> = base.keys().chain(new.keys()).collect();
    for path in paths {
        if path == RECORD {
            continue;
        }
        let before = base.get(path).map(|file| &file.contents);
        let after = new.get(path);
        let ours = read(path);
        let change = match (before, after, &ours) {
            (_, Some(after), Some(ours)) if *ours == after.contents => None,
            (Some(before), Some(_), Some(ours)) if ours == before => Some(Change::Update),
            (Some(before), Some(after), Some(_)) if *before == after.contents => {
                plan.own.push(path.clone());
                None
            }
            // The project deleted it: it stays deleted, unless this version changed it.
            (Some(before), Some(after), None) if *before == after.contents => None,
            (None, Some(_), None) => Some(Change::Add),
            // Changed by both, a file of the project's own where this version writes one, or
            // one the project deleted and this version changed.
            (_, Some(_), _) => Some(Change::Conflict),
            (Some(before), None, Some(ours)) if ours == before => Some(Change::Delete),
            (Some(_), None, Some(_)) => Some(Change::Kept),
            // A path in neither is not one the loop visits.
            (_, None, None) | (None, None, Some(_)) => None,
        };
        if let Some(change) = change {
            plan.changes.push(Planned {
                path: path.clone(),
                change,
                new: after.filter(|_| change != Change::Kept).cloned(),
            });
        }
    }
    plan
}

/// The project's record, the two versions and the plan between them.
struct Comparison {
    project: PathBuf,
    record: Record,
    from: String,
    plan: Plan,
}

fn compare(project: Option<&Path>, from: Option<&Path>) -> Result<Comparison> {
    let project = project.map_or_else(|| PathBuf::from("."), Path::to_path_buf);
    let record = Record::read(&project)?;
    // Scaffolds run from the temporary directory, so their theme and binary paths must not
    // depend on the caller's working directory.
    let project = fs::canonicalize(&project).context(project.display())?;
    if newer(&record.xds, VERSION) {
        return Err(Error::Message(format!(
            "{} was last written by xds {}, which is newer than this one ({VERSION}). Install \
             xds {} or later to work on it.",
            record.title, record.xds, record.xds
        )));
    }
    let here = std::env::current_exe().context("this xds binary")?;
    let old = match from {
        Some(binary) => {
            let binary = fs::canonicalize(binary).context(binary.display())?;
            let version = binary_version(&binary)?;
            if version != record.xds {
                return Err(Error::Message(format!(
                    "{} is xds {version}, but {} was last written by xds {}: --from takes that \
                     version.",
                    binary.display(),
                    record.title,
                    record.xds
                )));
            }
            binary
        }
        None if record.xds == VERSION => here.clone(),
        None => release_binary(&record.xds)?,
    };
    let work = tempfile::tempdir().context("a temporary directory")?;
    let base = scaffold(&old, &project, &record, &work.path().join("base"))?;
    let new = scaffold(&here, &project, &record, &work.path().join("new"))?;
    let plan = plan(&base, &new, |path| fs::read(project.join(path)).ok());
    Ok(Comparison {
        project,
        from: record.xds.clone(),
        record,
        plan,
    })
}

pub fn upgrade(args: &UpgradeArgs, out: Out) -> Result<Value> {
    let style = out.style;
    let Comparison {
        project,
        record,
        from,
        plan,
    } = compare(args.project.as_deref(), args.from.as_deref())?;
    let names = |change: Change| -> Vec<&str> {
        plan.changes
            .iter()
            .filter(|planned| planned.change == change)
            .map(|planned| planned.path.as_str())
            .collect()
    };

    if !args.dry_run {
        for planned in &plan.changes {
            match (planned.change, &planned.new) {
                (Change::Add | Change::Update, Some(file)) => {
                    render::write_file(&project, &planned.path, file)?;
                }
                (Change::Conflict, Some(file)) => {
                    render::write_file(&project, &format!("{}{MERGE_SUFFIX}", planned.path), file)?;
                }
                (Change::Delete, _) => {
                    let file = project.join(&planned.path);
                    fs::remove_file(&file).context(file.display())?;
                }
                _ => {}
            }
        }
        let upgraded = Record {
            xds: VERSION.to_owned(),
            ..record.clone()
        };
        render::write_file(&project, RECORD, &upgraded.to_file())?;
    }

    let (added, updated, deleted, conflicts, kept) = (
        names(Change::Add),
        names(Change::Update),
        names(Change::Delete),
        names(Change::Conflict),
        names(Change::Kept),
    );
    say!(
        out,
        "{} {} from xds {from} to {VERSION}",
        if args.dry_run {
            "Would upgrade"
        } else {
            "Upgraded"
        },
        style.bold(&record.title)
    );
    say!(
        out,
        "  {} added, {} updated, {} deleted",
        added.len(),
        updated.len(),
        deleted.len()
    );
    if !plan.own.is_empty() {
        say!(
            out,
            "  {} files the project changed, and xds did not, are left as they are",
            plan.own.len()
        );
    }
    if !conflicts.is_empty() {
        say!(
            out,
            "\n{} The project changed these files, and so did xds. The new version is next to each one:",
            style.yellow("Needs a manual merge.")
        );
        for path in &conflicts {
            say!(out, "  {path}  ->  {path}{MERGE_SUFFIX}");
        }
    }
    if !kept.is_empty() {
        say!(
            out,
            "\n{} xds no longer writes these files, but the project changed them, so they stay:",
            style.yellow("Left for you to delete.")
        );
        for path in &kept {
            say!(out, "  {path}");
        }
    }
    if args.dry_run {
        say!(
            out,
            "\n{} `xds diff` shows each difference.",
            style.dim("Dry run: nothing was written.")
        );
    } else if plan.changes.is_empty() {
        say!(out, "\nNothing in the project needed to change.");
    } else {
        say!(
            out,
            "\nRun `mise install`, `pnpm install` and `mise run tokens`, then `mise run check`."
        );
    }
    Ok(json!({
        "dryRun": args.dry_run,
        "from": from,
        "to": VERSION,
        "added": added,
        "updated": updated,
        "deleted": deleted,
        "conflicts": conflicts
            .iter()
            .map(|path| json!({ "path": path, "new": format!("{path}{MERGE_SUFFIX}") }))
            .collect::<Vec<_>>(),
        "kept": kept,
        "own": plan.own,
    }))
}

pub fn diff(args: &DiffArgs, out: Out) -> Result<Value> {
    let style = out.style;
    let Comparison {
        project,
        from,
        plan,
        ..
    } = compare(args.project.as_deref(), args.from.as_deref())?;
    let mut files = Vec::new();
    let mut stdout = std::io::stdout().lock();
    let mut reading = true;
    for planned in &plan.changes {
        let ours = fs::read(project.join(&planned.path)).unwrap_or_default();
        let theirs = planned
            .new
            .as_ref()
            .map_or_default(|file| file.contents.clone());
        let text = unified(&planned.path, planned.change, &ours, &theirs);
        if !out.json && reading {
            let line = if args.name_only {
                format!("{} {}", planned.change.letter(), planned.path)
            } else {
                colored(&text, style)
            };
            // A pager or `head` that has read enough closes the pipe: that ends the listing,
            // not with an error.
            reading = writeln!(stdout, "{line}").is_ok();
        }
        files.push(json!({
            "path": planned.path,
            "change": format!("{:?}", planned.change).to_lowercase(),
            "diff": text,
        }));
    }
    if plan.changes.is_empty() {
        say!(
            out,
            "Upgrading from xds {from} to {VERSION} changes nothing in the project."
        );
    }
    Ok(json!({ "from": from, "to": VERSION, "files": files, "own": plan.own }))
}

/// The difference `upgrade` would make to one file, as `diff -u` prints it: from the project's
/// file to this version's. For a conflict, that is what the merge has to bring in.
fn unified(path: &str, change: Change, ours: &[u8], theirs: &[u8]) -> String {
    let note = match change {
        Change::Conflict => {
            "# changed by the project and by xds: upgrade writes the new version beside it\n"
        }
        Change::Kept => {
            "# no longer written by xds, but changed by the project: upgrade leaves it\n"
        }
        _ => "",
    };
    let (old_name, new_name) = match change {
        Change::Add => ("/dev/null".to_owned(), format!("b/{path}")),
        Change::Delete => (format!("a/{path}"), "/dev/null".to_owned()),
        Change::Kept => return format!("{note}--- a/{path}\n+++ a/{path}\n"),
        _ => (format!("a/{path}"), format!("b/{path}")),
    };
    if is_binary(ours) || is_binary(theirs) {
        return format!("{note}Binary files {old_name} and {new_name} differ\n");
    }
    let ours = String::from_utf8_lossy(ours);
    let theirs = String::from_utf8_lossy(theirs);
    let diff = TextDiff::from_lines(ours.as_ref(), theirs.as_ref());
    format!(
        "{note}{}",
        diff.unified_diff()
            .context_radius(3)
            .header(&old_name, &new_name)
    )
}

fn colored(text: &str, style: crate::style::Style) -> String {
    text.lines()
        .map(|line| {
            if line.starts_with("+++") || line.starts_with("---") || line.starts_with('#') {
                style.bold(line)
            } else if line.starts_with('+') {
                style.green(line)
            } else if line.starts_with('-') {
                style.red(line)
            } else if line.starts_with("@@") {
                style.dim(line)
            } else {
                line.to_owned()
            }
        })
        .collect::<Vec<_>>()
        .join("\n")
}

/// Whether `a` is a later version than `b`, by their numbers; a prerelease of a version comes
/// before it.
pub(crate) fn newer(a: &str, b: &str) -> bool {
    let key = |version: &str| {
        let (core, pre) = version.split_once('-').unwrap_or((version, ""));
        let numbers: Vec<u64> = core
            .split('.')
            .map(|part| part.parse().unwrap_or(0))
            .collect();
        (numbers, pre.is_empty(), pre.to_owned())
    };
    key(a) > key(b)
}

/// Runs `binary` with `args`, and fails with what it printed when it fails.
fn run(binary: &Path, args: &[&str]) -> Result<String> {
    // From the temporary directory: `create` runs the token generator with the Node that its
    // working directory gives, and a version manager may give none in a project it was not told
    // to trust, as the scaffolds here are not.
    let output = Command::new(binary)
        .args(args)
        .current_dir(std::env::temp_dir())
        .env("NO_COLOR", "1")
        .output()
        .context(binary.display())?;
    if !output.status.success() {
        return Err(Error::Message(format!(
            "{} {} failed:\n{}{}",
            binary.display(),
            args.join(" "),
            String::from_utf8_lossy(&output.stdout),
            String::from_utf8_lossy(&output.stderr)
        )));
    }
    Ok(String::from_utf8_lossy(&output.stdout).into_owned())
}

/// The version a binary says it is: `xds 1.1.0` from `--version`.
pub(crate) fn binary_version(binary: &Path) -> Result<String> {
    let text = run(binary, &["--version"])?;
    text.split_whitespace()
        .nth(1)
        .map(str::to_owned)
        .ok_or_else(|| Error::Message(format!("{} --version said {text:?}", binary.display())))
}

/// A project made by `binary` the way `record` says this one was made, read back.
fn scaffold(binary: &Path, project: &Path, record: &Record, directory: &Path) -> Result<Files> {
    let directory_text = directory.display().to_string();
    // The shells are added afterwards, each with the web target it runs, which `create`'s one
    // `--wrap` cannot say for more than one.
    let targets: Vec<&str> = record
        .targets
        .iter()
        .filter(|id| !record.wraps.contains_key(*id))
        .map(String::as_str)
        .collect();
    let targets = targets.join(",");
    let mut args = vec![
        "--json",
        "create",
        &directory_text,
        "--name",
        &record.name,
        "--title",
        &record.title,
        "--targets",
        &targets,
        "--yes",
    ];
    // A preset is named; a theme of the project's own is in its themes directory, as a palette
    // file that `--theme-file` takes. A preset with overrides was recorded by its preset alone,
    // so its token files are the project's own changes.
    let presets = run(binary, &["--json", "list"])?;
    let presets: Value = serde_json::from_str(&presets).context("xds list --json")?;
    let is_preset = presets["themes"]
        .as_array()
        .is_some_and(|themes| themes.iter().any(|theme| theme["name"] == record.theme));
    let own_theme = project
        .join(THEMES_DIR)
        .join(format!("{}.json", record.theme));
    let own_theme_text = own_theme.display().to_string();
    if is_preset {
        args.extend(["--theme", &record.theme]);
    } else if own_theme.is_file() {
        args.extend(["--theme-file", &own_theme_text]);
    }
    run(binary, &args)?;
    for (shell, web) in &record.wraps {
        run(
            binary,
            &[
                "--json",
                "add",
                shell,
                "--wrap",
                web,
                "--project",
                &directory_text,
            ],
        )?;
    }
    read_tree(directory)
}

/// Every file under `root`, by its `/`-separated path.
fn read_tree(root: &Path) -> Result<Files> {
    let mut files = Files::new();
    let mut pending = vec![root.to_path_buf()];
    while let Some(directory) = pending.pop() {
        for entry in fs::read_dir(&directory).context(directory.display())? {
            let entry = entry.context(directory.display())?;
            let path = entry.path();
            if entry.file_type().context(path.display())?.is_dir() {
                pending.push(path);
                continue;
            }
            let relative = path
                .strip_prefix(root)
                .expect("a file under the root")
                .components()
                .map(|part| part.as_os_str().to_string_lossy())
                .collect::<Vec<_>>()
                .join("/");
            files.insert(
                relative,
                File {
                    contents: fs::read(&path).context(path.display())?,
                    executable: is_executable(&path),
                },
            );
        }
    }
    Ok(files)
}

#[cfg(unix)]
fn is_executable(path: &Path) -> bool {
    use std::os::unix::fs::PermissionsExt as _;
    fs::metadata(path).is_ok_and(|metadata| metadata.permissions().mode() & 0o111 != 0)
}

#[cfg(not(unix))]
const fn is_executable(_: &Path) -> bool {
    // Windows keeps no such bit, and writing one there does nothing.
    false
}

/// The release archive of this machine, as the installers choose it.
pub(crate) fn release_target() -> Result<&'static str> {
    Ok(match (std::env::consts::OS, std::env::consts::ARCH) {
        ("macos", "aarch64") => "aarch64-apple-darwin",
        ("macos", "x86_64") => "x86_64-apple-darwin",
        ("linux", "aarch64") => "aarch64-unknown-linux-musl",
        ("linux", "x86_64") => "x86_64-unknown-linux-musl",
        // Windows on Arm runs the x86_64 build under emulation.
        ("windows", _) => "x86_64-pc-windows-msvc",
        (os, arch) => {
            return Err(Error::Message(format!(
                "There is no xds release for {os} on {arch}: pass the binary of the project's \
                 version with --from."
            )));
        }
    })
}

/// Where downloaded releases are kept between runs.
fn cache_directory() -> Option<PathBuf> {
    let home = || std::env::var_os("HOME").map(PathBuf::from);
    let base = if cfg!(windows) {
        std::env::var_os("LOCALAPPDATA").map(PathBuf::from)
    } else if cfg!(target_os = "macos") {
        home().map(|home| home.join("Library/Caches"))
    } else {
        std::env::var_os("XDG_CACHE_HOME")
            .map(PathBuf::from)
            .or_else(|| home().map(|home| home.join(".cache")))
    };
    base.map(|base| base.join("xds").join("releases"))
}

/// The binary of release `version`, downloaded from GitHub once and checked against the
/// checksum the release lists, as the installers check it.
fn release_binary(version: &str) -> Result<PathBuf> {
    let target = release_target()?;
    let name = if cfg!(windows) { "xds.exe" } else { "xds" };
    let directory = cache_directory()
        .ok_or("No cache directory: pass the binary of the project's version with --from.")?
        .join(version);
    let binary = directory.join(name);
    if binary.is_file() {
        return Ok(binary);
    }
    let archive = format!("xds-{target}.tar.gz");
    let url = format!("{RELEASES}/v{version}/{archive}");
    let work = tempfile::tempdir().context("a temporary directory")?;
    let download = |url: &str, file: &Path| -> Result<Vec<u8>> {
        let status = Command::new("curl")
            .args([
                "--fail",
                "--silent",
                "--show-error",
                "--location",
                "--output",
            ])
            .arg(file)
            .arg(url)
            .status()
            .map_err(|error| {
                Error::Message(format!(
                    "curl is needed to download xds {version} ({error}): pass that version's \
                     binary with --from instead."
                ))
            })?;
        if !status.success() {
            return Err(Error::Message(format!(
                "Could not download {url}: pass the binary of xds {version} with --from instead."
            )));
        }
        fs::read(file).context(file.display())
    };
    let bytes = download(&url, &work.path().join(&archive))?;
    let listed = download(
        &format!("{url}.sha256"),
        &work.path().join(format!("{archive}.sha256")),
    )?;
    // The file holds "<checksum>  <name>", as sha256sum writes it.
    let expected = String::from_utf8_lossy(&listed)
        .split_whitespace()
        .next()
        .unwrap_or_default()
        .to_lowercase();
    let actual = format!("{:x}", Sha256::digest(&bytes));
    if actual != expected {
        return Err(Error::Message(format!(
            "{url} does not match its checksum ({actual}, not {expected})."
        )));
    }
    let mut tar = tar::Archive::new(GzDecoder::new(bytes.as_slice()));
    for entry in tar.entries().context(&url)? {
        let mut entry = entry.context(&url)?;
        if entry.path().context(&url)?.as_os_str() != name {
            continue;
        }
        let mut contents = Vec::new();
        entry.read_to_end(&mut contents).context(&url)?;
        let file = File {
            contents,
            executable: true,
        };
        render::write_file(&directory, name, &file)?;
        return Ok(binary);
    }
    Err(Error::Message(format!("{url} holds no {name}.")))
}

#[cfg(test)]
mod tests {
    use super::{Change, newer, plan};
    use crate::template::{File, Files};

    fn files(entries: &[(&str, &str)]) -> Files {
        entries
            .iter()
            .map(|(path, text)| {
                (
                    (*path).to_owned(),
                    File {
                        contents: text.as_bytes().to_vec(),
                        executable: false,
                    },
                )
            })
            .collect()
    }

    #[test]
    fn each_file_follows_who_changed_it() {
        let base = files(&[
            ("same", "1"),
            ("updated", "old"),
            ("ours", "old"),
            ("both", "old"),
            ("gone", "old"),
            ("gone-ours", "old"),
            ("deleted-by-us", "old"),
            ("deleted-by-us-changed", "old"),
            (".xds.json", "{}"),
        ]);
        let new = files(&[
            ("same", "1"),
            ("updated", "new"),
            ("ours", "old"),
            ("both", "new"),
            ("deleted-by-us", "old"),
            ("deleted-by-us-changed", "new"),
            ("added", "new"),
            ("added-taken", "new"),
            ("added-same", "new"),
            (".xds.json", "{\"xds\":2}"),
        ]);
        let project = files(&[
            ("same", "1"),
            ("updated", "old"),
            ("ours", "mine"),
            ("both", "mine"),
            ("gone", "old"),
            ("gone-ours", "mine"),
            ("added-taken", "mine"),
            ("added-same", "new"),
            (".xds.json", "{\"xds\":1}"),
        ]);
        let planned = plan(&base, &new, |path| {
            project.get(path).map(|file| file.contents.clone())
        });
        let changes: Vec<(&str, Change)> = planned
            .changes
            .iter()
            .map(|planned| (planned.path.as_str(), planned.change))
            .collect();
        assert_eq!(
            changes,
            vec![
                ("added", Change::Add),
                ("added-taken", Change::Conflict),
                ("both", Change::Conflict),
                ("deleted-by-us-changed", Change::Conflict),
                ("gone", Change::Delete),
                ("gone-ours", Change::Kept),
                ("updated", Change::Update),
            ]
        );
        assert_eq!(planned.own, vec!["ours".to_owned()]);
        let kept = planned
            .changes
            .iter()
            .find(|planned| planned.change == Change::Kept);
        assert_eq!(kept.and_then(|planned| planned.new.as_ref()), None);
    }

    #[test]
    fn versions_compare_by_their_numbers() {
        assert!(newer("1.10.0", "1.9.0"));
        assert!(newer("1.1.0", "1.1.0-rc.1"));
        assert!(!newer("1.1.0", "1.1.0"));
        assert!(!newer("0.2.0", "1.1.0"));
    }
}
