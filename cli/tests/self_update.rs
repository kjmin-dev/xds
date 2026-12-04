//! `xds self-update` and the MCP `self_update` tool, tested offline against a local release
//! directory via `XDS_DOWNLOAD_BASE`.

use std::fs::{self, File};
use std::path::{Path, PathBuf};
use std::process::Command;

use flate2::Compression;
use flate2::write::GzEncoder;
use serde_json::Value;
use sha2::{Digest as _, Sha256};
use tempfile::TempDir;

mod common;
use common::{run, xds};

fn current_target() -> &'static str {
    match (std::env::consts::OS, std::env::consts::ARCH) {
        ("macos", "aarch64") => "aarch64-apple-darwin",
        ("macos", "x86_64") => "x86_64-apple-darwin",
        ("linux", "aarch64") => "aarch64-unknown-linux-musl",
        ("linux", "x86_64") => "x86_64-unknown-linux-musl",
        ("windows", _) => "x86_64-pc-windows-msvc",
        other => panic!("unsupported test platform {other:?}"),
    }
}

const fn binary_name() -> &'static str {
    if cfg!(windows) { "xds.exe" } else { "xds" }
}

fn write_release_archive(
    directory: &Path,
    version: &str,
    binary_contents: &[u8],
    checksum_override: Option<&str>,
) {
    let archive_name = format!("xds-{}.tar.gz", current_target());
    let archive_path = directory.join(&archive_name);
    {
        let file = File::create(&archive_path).unwrap();
        let encoder = GzEncoder::new(file, Compression::default());
        let mut tar = tar::Builder::new(encoder);
        let mut header = tar::Header::new_gnu();
        header.set_size(binary_contents.len() as u64);
        header.set_mode(0o755);
        header.set_mtime(0);
        tar.append_data(&mut header, binary_name(), binary_contents)
            .unwrap();
        tar.into_inner().unwrap().finish().unwrap();
    }
    let archive_bytes = fs::read(&archive_path).unwrap();
    let digest = checksum_override.map_or_else(
        || format!("{:x}", Sha256::digest(&archive_bytes)),
        str::to_owned,
    );
    fs::write(
        directory.join(format!("{archive_name}.sha256")),
        format!("{digest}  {archive_name}\n"),
    )
    .unwrap();
    fs::write(directory.join("latest"), format!("v{version}\n")).unwrap();
}

/// Copies the built `xds` binary into `directory` so tests can exercise self-update without ever
/// touching `target/debug/xds`.
fn copy_xds(directory: &Path) -> PathBuf {
    let destination = directory.join(binary_name());
    fs::copy(env!("CARGO_BIN_EXE_xds"), &destination).unwrap();
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt as _;
        fs::set_permissions(&destination, fs::Permissions::from_mode(0o755)).unwrap();
    }
    destination
}

#[test]
fn checks_updates_and_reports_already_up_to_date() {
    let temp = TempDir::new().unwrap();
    let release = temp.path().join("release");
    fs::create_dir_all(&release).unwrap();
    fs::write(release.join("latest"), "v99.0.0\n").unwrap();

    let (output, stdout, stderr) = run(xds()
        .args(["--json", "self-update", "--check"])
        .env("XDS_DOWNLOAD_BASE", &release));
    assert!(output.status.success(), "{stderr}");
    let report: Value = serde_json::from_str(&stdout).unwrap();
    assert_eq!(report["current"], env!("CARGO_PKG_VERSION"));
    assert_eq!(report["target"], "99.0.0");
    assert_eq!(report["updateAvailable"], true);
    assert_eq!(report["updated"], false);
    assert_eq!(report["check"], true);
    assert_eq!(report["method"], "standalone");

    // When already at the latest version, updateAvailable is false.
    fs::write(
        release.join("latest"),
        format!("v{}\n", env!("CARGO_PKG_VERSION")),
    )
    .unwrap();
    let (output, stdout, stderr) = run(xds()
        .args(["--json", "self-update", "--check"])
        .env("XDS_DOWNLOAD_BASE", &release));
    assert!(output.status.success(), "{stderr}");
    let report: Value = serde_json::from_str(&stdout).unwrap();
    assert_eq!(report["updateAvailable"], false);
    assert_eq!(report["updated"], false);
}

#[test]
fn rejects_checksum_mismatch_without_touching_binary() {
    let temp = TempDir::new().unwrap();
    let release = temp.path().join("release");
    let install = temp.path().join("bin");
    fs::create_dir_all(&release).unwrap();
    fs::create_dir_all(&install).unwrap();

    let installed = copy_xds(&install);
    let before = fs::read(&installed).unwrap();
    write_release_archive(
        &release,
        "99.0.0",
        b"#!/bin/sh\necho 'xds 99.0.0'\n",
        Some("0000000000000000000000000000000000000000000000000000000000000000"),
    );

    let (output, _, stderr) = run(Command::new(&installed)
        .args(["self-update"])
        .env("XDS_DOWNLOAD_BASE", &release));
    assert_eq!(output.status.code(), Some(1));
    assert!(stderr.contains("checksum"), "{stderr}");
    assert_eq!(fs::read(&installed).unwrap(), before);
}

#[test]
fn detects_npm_managed_installs_and_refuses_to_overwrite_node_modules() {
    let temp = TempDir::new().unwrap();
    let release = temp.path().join("release");
    fs::create_dir_all(&release).unwrap();
    fs::write(release.join("latest"), "v99.0.0\n").unwrap();

    // Ephemeral npx cache: --check reports npm-npx, and write mode points to npx @latest.
    let npx_launcher = temp
        .path()
        .join(".npm/_npx/1234/node_modules/@xds/cli/bin/xds.js");
    let (output, stdout, stderr) = run(xds()
        .args(["--json", "self-update", "--check"])
        .env("XDS_DOWNLOAD_BASE", &release)
        .env("XDS_MANAGED_BY", "npm")
        .env("XDS_NPM_LAUNCHER", &npx_launcher));
    assert!(output.status.success(), "{stderr}");
    let report: Value = serde_json::from_str(&stdout).unwrap();
    assert_eq!(report["method"], "npm-npx");
    assert_eq!(report["command"], "npx -y @xds/cli@latest");

    let (output, _, stderr) = run(xds()
        .args(["self-update"])
        .env("XDS_DOWNLOAD_BASE", &release)
        .env("XDS_MANAGED_BY", "npm")
        .env("XDS_NPM_LAUNCHER", &npx_launcher));
    assert_eq!(output.status.code(), Some(1));
    assert!(stderr.contains("npx -y @xds/cli@latest"), "{stderr}");

    // Local project dependency: --check reports npm-local and the local install command.
    let project = temp.path().join("my-app");
    fs::create_dir_all(project.join("node_modules/@xds/cli/bin")).unwrap();
    fs::write(project.join("package.json"), r#"{"name":"my-app"}"#).unwrap();
    let local_launcher = project.join("node_modules/@xds/cli/bin/xds.js");
    let (output, stdout, stderr) = run(xds()
        .args(["--json", "self-update", "--dry-run"])
        .env("XDS_DOWNLOAD_BASE", &release)
        .env("XDS_MANAGED_BY", "npm")
        .env("XDS_NPM_LAUNCHER", &local_launcher));
    assert!(output.status.success(), "{stderr}");
    let report: Value = serde_json::from_str(&stdout).unwrap();
    assert_eq!(report["method"], "npm-local");
    assert_eq!(report["command"], "npm install @xds/cli@99.0.0");

    let (output, _, stderr) = run(xds()
        .args(["self-update"])
        .env("XDS_DOWNLOAD_BASE", &release)
        .env("XDS_MANAGED_BY", "npm")
        .env("XDS_NPM_LAUNCHER", &local_launcher));
    assert_eq!(output.status.code(), Some(1));
    assert!(stderr.contains("npm install @xds/cli@99.0.0"), "{stderr}");
}

#[cfg(unix)]
#[test]
fn replaces_standalone_binary_atomically_and_works_over_mcp() {
    use std::io::{BufRead as _, BufReader, Write as _};
    use std::process::Stdio;

    let temp = TempDir::new().unwrap();
    let release = temp.path().join("release");
    let install = temp.path().join("bin");
    fs::create_dir_all(&release).unwrap();
    fs::create_dir_all(&install).unwrap();

    // First verify direct CLI self-update replaces the copied binary in place.
    let installed = copy_xds(&install);
    let new_script = b"#!/bin/sh\necho 'xds 99.0.0'\n";
    write_release_archive(&release, "99.0.0", new_script, None);

    let (output, stdout, stderr) = run(Command::new(&installed)
        .args(["--json", "self-update"])
        .env("XDS_DOWNLOAD_BASE", &release));
    assert!(output.status.success(), "{stderr}");
    let report: Value = serde_json::from_str(&stdout).unwrap();
    assert_eq!(report["updated"], true);
    assert_eq!(report["from"], env!("CARGO_PKG_VERSION"));
    assert_eq!(report["to"], "99.0.0");

    let (version_out, version_stdout, version_stderr) =
        run(Command::new(&installed).arg("--version"));
    assert!(version_out.status.success(), "{version_stderr}");
    assert_eq!(version_stdout.trim(), "xds 99.0.0");

    // Next verify `self_update` through `xds mcp`: dry-run checks, then `write: true` swaps the
    // binary and sets `restartRequired: true`.
    let mcp_install = temp.path().join("mcp-bin");
    fs::create_dir_all(&mcp_install).unwrap();
    let mcp_binary = copy_xds(&mcp_install);
    let mut child = Command::new(&mcp_binary)
        .arg("mcp")
        .env("XDS_DOWNLOAD_BASE", &release)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .expect("xds mcp starts");
    let mut stdin = child.stdin.take().unwrap();
    let mut stdout = BufReader::new(child.stdout.take().unwrap());
    let mut send = |message: Value| {
        writeln!(stdin, "{message}").unwrap();
        stdin.flush().unwrap();
    };
    let mut answer = |id: u64| -> Value {
        loop {
            let mut line = String::new();
            assert!(stdout.read_line(&mut line).unwrap() > 0, "xds mcp hung up");
            let message: Value = serde_json::from_str(&line).unwrap();
            if message["id"] == id {
                return message;
            }
        }
    };
    let extract = |message: &Value| -> Value {
        assert_eq!(message["result"]["isError"], false, "{message}");
        serde_json::from_str(message["result"]["content"][0]["text"].as_str().unwrap()).unwrap()
    };

    send(serde_json::json!({
        "jsonrpc": "2.0",
        "id": 1,
        "method": "initialize",
        "params": {
            "protocolVersion": "2025-11-25",
            "capabilities": {},
            "clientInfo": { "name": "test", "version": "0" },
        },
    }));
    let _ = answer(1);
    send(serde_json::json!({ "jsonrpc": "2.0", "method": "notifications/initialized" }));

    send(serde_json::json!({
        "jsonrpc": "2.0",
        "id": 2,
        "method": "tools/call",
        "params": { "name": "self_update", "arguments": {} },
    }));
    let check_report = extract(&answer(2));
    assert_eq!(check_report["updateAvailable"], true);
    assert_eq!(check_report["updated"], false);
    assert_eq!(check_report["dryRun"], true);

    send(serde_json::json!({
        "jsonrpc": "2.0",
        "id": 3,
        "method": "tools/call",
        "params": { "name": "self_update", "arguments": { "write": true } },
    }));
    let update_report = extract(&answer(3));
    assert_eq!(update_report["updated"], true);
    assert_eq!(update_report["to"], "99.0.0");
    assert_eq!(update_report["restartRequired"], true);

    drop(stdin);
    assert!(child.wait().unwrap().success());

    let (version_out, version_stdout, _) = run(Command::new(&mcp_binary).arg("--version"));
    assert!(version_out.status.success());
    assert_eq!(version_stdout.trim(), "xds 99.0.0");
}
