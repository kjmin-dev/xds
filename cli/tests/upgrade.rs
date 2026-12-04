//! The upgrade and diff commands, including projects with changes of their own.

#![cfg(unix)]

use std::fs;
use std::path::Path;
use std::process::Command;

use serde_json::Value;
use tempfile::TempDir;

mod common;
use common::{run, xds};

/// An "older xds": the binary under test, whose projects differ from its own the way an older
/// template would, and which says it is 0.9.0.
fn older_xds(directory: &Path) -> std::path::PathBuf {
    use std::os::unix::fs::PermissionsExt as _;
    let script = directory.join("xds-0.9.0");
    fs::write(
        &script,
        format!(
            r#"#!/bin/sh
if [ "$1" = "--version" ]; then echo "xds 0.9.0"; exit 0; fi
"{real}" "$@" || exit $?
if [ "$2" = "create" ]; then
  project="$3"
  printf 'Written by 0.9.0.\n' >>"$project/README.md"
  printf 'Written by 0.9.0.\n' >>"$project/AGENTS.md"
  printf 'old\n' >"$project/legacy.txt"
  printf 'old\n' >"$project/legacy-changed.txt"
  rm "$project/.editorconfig"
  sed -i.bak 's/"xds": "[^"]*"/"xds": "0.9.0"/' "$project/.xds.json" && rm "$project/.xds.json.bak"
fi
"#,
            real = env!("CARGO_BIN_EXE_xds")
        ),
    )
    .unwrap();
    fs::set_permissions(&script, fs::Permissions::from_mode(0o755)).unwrap();
    script
}

#[test]
fn upgrades_what_the_project_left_and_puts_the_rest_beside_its_changes() {
    let temp = TempDir::new().unwrap();
    let older = older_xds(temp.path());
    let project = temp.path().join("shop");
    let (created, _, stderr) = run(Command::new(&older)
        .args(["--json", "create"])
        .arg(&project)
        .args(["--name", "shop", "--targets", "web-react", "--yes"]));
    assert!(created.status.success(), "{stderr}");
    let new_readme = fs::read_to_string(project.join("README.md"))
        .unwrap()
        .replace("Written by 0.9.0.\n", "");
    // The project's own work: a file both changed, and one the new version no longer writes.
    let agents = format!(
        "{}Ours.\n",
        fs::read_to_string(project.join("AGENTS.md")).unwrap()
    );
    fs::write(project.join("AGENTS.md"), &agents).unwrap();
    fs::write(project.join("legacy-changed.txt"), "ours\n").unwrap();

    // The base has to be the version that last wrote the project.
    let (output, stdout, stderr) = run(xds()
        .args(["diff", "--name-only", "--from"])
        .arg(env!("CARGO_BIN_EXE_xds"))
        .current_dir(&project));
    assert_eq!(output.status.code(), Some(1), "{stdout}");
    assert!(stderr.contains("--from takes that version"), "{stderr}");

    let (output, stdout, stderr) = run(xds()
        .args(["diff", "--name-only", "--from"])
        .arg(&older)
        .current_dir(&project));
    assert!(output.status.success(), "{stderr}");
    let lines: Vec<&str> = stdout.lines().collect();
    assert_eq!(
        lines,
        [
            "A .editorconfig",
            "C AGENTS.md",
            "M README.md",
            "K legacy-changed.txt",
            "D legacy.txt",
        ],
        "{stdout}"
    );
    let (_, stdout, _) = run(xds()
        .args(["diff", "--from"])
        .arg(&older)
        .current_dir(&project));
    assert!(
        stdout.contains("--- a/README.md\n+++ b/README.md\n"),
        "{stdout}"
    );
    assert!(stdout.contains("\n-Written by 0.9.0.\n"), "{stdout}");

    // Both paths belong to the caller, even though the two scaffolds run elsewhere.
    let record_before = fs::read(project.join(".xds.json")).unwrap();
    let (output, stdout, stderr) = run(xds()
        .args([
            "--json",
            "upgrade",
            "--dry-run",
            "--project",
            "shop",
            "--from",
            "./xds-0.9.0",
        ])
        .current_dir(temp.path()));
    assert!(output.status.success(), "{stderr}");
    let report: Value = serde_json::from_str(&stdout).unwrap();
    assert_eq!(report["dryRun"], true);
    assert_eq!(report["updated"], serde_json::json!(["README.md"]));
    assert_eq!(fs::read(project.join(".xds.json")).unwrap(), record_before);
    assert!(project.join("legacy.txt").is_file());
    assert!(!project.join(".editorconfig").exists());
    assert!(!project.join("AGENTS.md.xds-new").exists());

    let (output, stdout, stderr) = run(xds()
        .args(["--json", "upgrade", "--from"])
        .arg(&older)
        .current_dir(&project));
    assert!(output.status.success(), "{stderr}");
    let report: Value = serde_json::from_str(&stdout).unwrap();
    assert_eq!(report["from"], "0.9.0");
    assert_eq!(report["to"], env!("CARGO_PKG_VERSION"));
    assert_eq!(report["kept"], serde_json::json!(["legacy-changed.txt"]));
    assert_eq!(
        fs::read_to_string(project.join("README.md")).unwrap(),
        new_readme
    );
    assert!(!project.join("legacy.txt").exists());
    assert!(project.join(".editorconfig").is_file());
    assert_eq!(
        fs::read_to_string(project.join("AGENTS.md")).unwrap(),
        agents
    );
    assert!(
        !fs::read_to_string(project.join("AGENTS.md.xds-new"))
            .unwrap()
            .contains("0.9.0")
    );
    assert_eq!(
        fs::read_to_string(project.join("legacy-changed.txt")).unwrap(),
        "ours\n"
    );
    let record: Value =
        serde_json::from_str(&fs::read_to_string(project.join(".xds.json")).unwrap()).unwrap();
    assert_eq!(record["xds"], env!("CARGO_PKG_VERSION"));

    // Now at this version, the project is compared with this version alone.
    let (output, stdout, stderr) = run(xds().args(["--json", "diff"]).current_dir(&project));
    assert!(output.status.success(), "{stderr}");
    let report: Value = serde_json::from_str(&stdout).unwrap();
    // The merge left to make is the project's own change now, and nothing else differs.
    assert_eq!(report["files"], serde_json::json!([]), "{stdout}");
    assert_eq!(report["own"], serde_json::json!(["AGENTS.md"]));
}

#[test]
fn compares_a_custom_theme_from_a_relative_project_path() {
    let temp = TempDir::new().unwrap();
    let theme = temp.path().join("brand.json");
    fs::copy(
        Path::new(env!("CARGO_MANIFEST_DIR")).join("../design/themes/ocean.json"),
        &theme,
    )
    .unwrap();
    let (output, _, stderr) = run(xds()
        .args([
            "create",
            "shop",
            "--name",
            "shop",
            "--targets",
            "web-react",
            "--theme-file",
            "brand.json",
            "--yes",
        ])
        .current_dir(temp.path()));
    assert!(output.status.success(), "{stderr}");
    assert!(temp.path().join("shop/design/themes/brand.json").is_file());

    for directory in [temp.path().to_path_buf(), temp.path().join("shop")] {
        let project = if directory == temp.path() {
            "shop"
        } else {
            "."
        };
        let (output, stdout, stderr) = run(xds()
            .args(["--json", "diff", "--project", project])
            .current_dir(directory));
        assert!(output.status.success(), "{stderr}");
        let report: Value = serde_json::from_str(&stdout).unwrap();
        assert_eq!(report["files"], serde_json::json!([]), "{stdout}");
        assert_eq!(report["own"], serde_json::json!([]), "{stdout}");
    }
}
