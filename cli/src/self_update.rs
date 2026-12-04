//! `xds self-update`: check for a newer release of `xds` (including `xds mcp`) and update it.
//!
//! Standalone binaries installed with `install.sh`, `install.ps1` or from a GitHub release are
//! downloaded from GitHub Releases, checked against their SHA-256 checksum, verified with
//! `--version`, and swapped into place atomically. Installations managed by npm (`@xds/cli`) are
//! never overwritten inside `node_modules`: a global install updates through its package manager,
//! while a project-local or ephemeral `npx` run prints the command to update it.

use std::fs;
use std::io::{Read as _, Write as _};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

use flate2::read::GzDecoder;
use serde_json::{Value, json};
use sha2::{Digest as _, Sha256};

use crate::error::{Context as _, Error, Result};
use crate::output::Out;
use crate::say;
use crate::upgrade::{self, VERSION};

const LATEST_RELEASE_URL: &str = "https://github.com/kjmin-dev/xds/releases/latest";
const RELEASE_DOWNLOAD_BASE: &str = "https://github.com/kjmin-dev/xds/releases/download";
const NPM_PACKAGE: &str = "@xds/cli";
const NPM_LATEST_URL: &str = "https://registry.npmjs.org/@xds/cli/latest";

#[derive(Debug, Default, clap::Args)]
pub struct Args {
    /// Specific release version to install, such as 1.2.0 [default: the latest release]
    #[arg(long, value_name = "VERSION")]
    pub version: Option<String>,
    /// Only check whether a newer release is available, without updating
    #[arg(long)]
    pub check: bool,
    /// Print what would happen and change nothing
    #[arg(long)]
    pub dry_run: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum PackageManager {
    Npm,
    Pnpm,
    Yarn,
    Bun,
}

impl PackageManager {
    const fn program(self) -> &'static str {
        if cfg!(windows) {
            match self {
                Self::Npm => "npm.cmd",
                Self::Pnpm => "pnpm.cmd",
                Self::Yarn => "yarn.cmd",
                Self::Bun => "bun.exe",
            }
        } else {
            match self {
                Self::Npm => "npm",
                Self::Pnpm => "pnpm",
                Self::Yarn => "yarn",
                Self::Bun => "bun",
            }
        }
    }

    const fn display_program(self) -> &'static str {
        match self {
            Self::Npm => "npm",
            Self::Pnpm => "pnpm",
            Self::Yarn => "yarn",
            Self::Bun => "bun",
        }
    }

    fn global_install_args(self, spec: &str) -> Vec<String> {
        match self {
            Self::Npm => vec!["install".to_owned(), "--global".to_owned(), spec.to_owned()],
            Self::Pnpm | Self::Bun => {
                vec!["add".to_owned(), "--global".to_owned(), spec.to_owned()]
            }
            Self::Yarn => vec!["global".to_owned(), "add".to_owned(), spec.to_owned()],
        }
    }

    fn local_install_command(self, spec: &str) -> String {
        match self {
            Self::Npm => format!("npm install {spec}"),
            Self::Pnpm => format!("pnpm add {spec}"),
            Self::Yarn => format!("yarn add {spec}"),
            Self::Bun => format!("bun add {spec}"),
        }
    }

    fn global_install_command(self, spec: &str) -> String {
        format!(
            "{} {}",
            self.display_program(),
            self.global_install_args(spec).join(" ")
        )
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum InstallMethod {
    Standalone,
    NpmGlobal(PackageManager),
    NpmLocal(PackageManager),
    NpmEphemeral,
}

impl InstallMethod {
    const fn is_npm(self) -> bool {
        !matches!(self, Self::Standalone)
    }

    const fn as_str(self) -> &'static str {
        match self {
            Self::Standalone => "standalone",
            Self::NpmGlobal(_) => "npm-global",
            Self::NpmLocal(_) => "npm-local",
            Self::NpmEphemeral => "npm-npx",
        }
    }

    fn update_command(self, target: &str) -> Option<String> {
        let spec = format!("{NPM_PACKAGE}@{target}");
        match self {
            Self::Standalone => None,
            Self::NpmGlobal(pm) => Some(pm.global_install_command(&spec)),
            Self::NpmLocal(pm) => Some(pm.local_install_command(&spec)),
            Self::NpmEphemeral => Some(format!("npx -y {NPM_PACKAGE}@latest")),
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
enum DownloadSource {
    Local(PathBuf),
    Url(String),
}

impl DownloadSource {
    fn from_env() -> Option<Self> {
        let raw = std::env::var("XDS_DOWNLOAD_BASE").ok()?;
        let trimmed = raw.trim().trim_end_matches(['/', '\\']);
        if trimmed.is_empty() {
            return None;
        }
        if trimmed.starts_with("http://")
            || trimmed.starts_with("https://")
            || trimmed.starts_with("file://")
        {
            Some(Self::Url(trimmed.to_owned()))
        } else {
            Some(Self::Local(PathBuf::from(trimmed)))
        }
    }
}

pub fn run(args: &Args, out: Out) -> Result<Value> {
    let style = out.style;
    let exe = std::env::current_exe().context("this xds binary")?;
    let canonical = fs::canonicalize(&exe).unwrap_or(exe);
    let managed_by_npm = std::env::var_os("XDS_MANAGED_BY").is_some_and(|value| value == "npm");
    let launcher = std::env::var_os("XDS_NPM_LAUNCHER").map(PathBuf::from);
    let method = detect_install_method(&canonical, launcher.as_deref(), managed_by_npm);
    let custom_base = DownloadSource::from_env();

    let requested = args.version.as_deref().map(validate_version).transpose()?;
    let target = match &requested {
        Some(version) => version.clone(),
        None => resolve_latest_version(method, custom_base.as_ref())?,
    };

    let update_available = if requested.is_some() {
        target != VERSION
    } else {
        upgrade::newer(&target, VERSION)
    };
    let command = method.update_command(&target);
    let path_text = canonical.display().to_string();

    if !update_available {
        if upgrade::newer(VERSION, &target) {
            say!(
                out,
                "xds {} is newer than the latest release ({target}).",
                style.bold(VERSION)
            );
        } else {
            say!(out, "xds {} is already up to date.", style.bold(VERSION));
        }
        return Ok(json!({
            "current": VERSION,
            "target": target,
            "updateAvailable": false,
            "updated": false,
            "dryRun": args.dry_run,
            "check": args.check,
            "method": method.as_str(),
            "path": path_text,
            "command": command,
            "restartRequired": false,
        }));
    }

    if args.check || args.dry_run {
        say!(
            out,
            "{} xds {} -> {}",
            style.bold("Update available:"),
            VERSION,
            style.green(&target)
        );
        if let Some(cmd) = &command {
            say!(out, "  install  {} ({cmd})", method.as_str());
        } else {
            say!(out, "  install  {} ({path_text})", method.as_str());
        }
        if args.dry_run {
            say!(out, "\n{}", style.dim("Dry run: nothing was changed."));
        } else if let Some(cmd) = &command
            && matches!(
                method,
                InstallMethod::NpmLocal(_) | InstallMethod::NpmEphemeral
            )
        {
            say!(out, "\nUpdate with: {cmd}");
        } else {
            say!(out, "\nRun `xds self-update` to update.");
        }
        return Ok(json!({
            "current": VERSION,
            "target": target,
            "updateAvailable": true,
            "updated": false,
            "dryRun": args.dry_run,
            "check": args.check,
            "method": method.as_str(),
            "path": path_text,
            "command": command,
            "restartRequired": false,
        }));
    }

    match method {
        InstallMethod::Standalone => {
            update_standalone(&canonical, &target, custom_base.as_ref())?;
            say!(
                out,
                "Updated xds from {} to {} ({path_text}).",
                VERSION,
                style.green(&target)
            );
        }
        InstallMethod::NpmGlobal(pm) => {
            update_npm_global(pm, &target, out.json)?;
            say!(
                out,
                "Updated {NPM_PACKAGE} from {} to {}.",
                VERSION,
                style.green(&target)
            );
        }
        InstallMethod::NpmLocal(pm) => {
            let cmd = pm.local_install_command(&format!("{NPM_PACKAGE}@{target}"));
            return Err(Error::Message(format!(
                "This xds binary comes from a project's local {NPM_PACKAGE} dependency. Update it \
                 in that project with:\n  {cmd}"
            )));
        }
        InstallMethod::NpmEphemeral => {
            return Err(Error::Message(format!(
                "This xds binary is running from a temporary npx cache. Run `npx -y \
                 {NPM_PACKAGE}@latest` (or `npx -y {NPM_PACKAGE}@latest mcp` for the MCP server) \
                 to use the latest release, or install it globally with `npm install --global \
                 {NPM_PACKAGE}`."
            )));
        }
    }

    Ok(json!({
        "current": VERSION,
        "from": VERSION,
        "to": target,
        "target": target,
        "updateAvailable": true,
        "updated": true,
        "dryRun": false,
        "check": false,
        "method": method.as_str(),
        "path": path_text,
        "command": command,
        "restartRequired": false,
    }))
}

fn validate_version(raw: &str) -> Result<String> {
    let trimmed = raw.trim();
    let version = trimmed.strip_prefix('v').unwrap_or(trimmed);
    let valid = !version.is_empty()
        && version.as_bytes()[0].is_ascii_digit()
        && version.contains('.')
        && !version.contains("..")
        && version
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || byte == b'.' || byte == b'-');
    if !valid {
        return Err(Error::Message(format!(
            "\"{raw}\" is not a valid release version (expected something like 1.2.0)."
        )));
    }
    Ok(version.to_owned())
}

fn normalize_path(path: &Path) -> String {
    path.to_string_lossy().replace('\\', "/")
}

fn path_is_npm_cli(path: &str) -> bool {
    let lower = path.to_ascii_lowercase();
    lower.contains("/node_modules/@xds/cli")
}

fn detect_install_method(
    canonical_exe: &Path,
    launcher: Option<&Path>,
    managed_by_npm: bool,
) -> InstallMethod {
    let exe_str = normalize_path(canonical_exe);
    let launcher_str = launcher.map(normalize_path);
    let npm_path = launcher_str.as_deref().unwrap_or(&exe_str);

    if !managed_by_npm && !path_is_npm_cli(&exe_str) && !path_is_npm_cli(npm_path) {
        return InstallMethod::Standalone;
    }

    let check_ephemeral = |path: &str| {
        let lower = path.to_ascii_lowercase();
        lower.contains("/_npx/")
            || lower.contains("/pnpm/dlx/")
            || lower.contains("/dlx/")
            || lower.contains("/yarn/berry/cache/")
    };
    if check_ephemeral(npm_path) || check_ephemeral(&exe_str) {
        return InstallMethod::NpmEphemeral;
    }

    let pm = detect_package_manager(npm_path, &exe_str);
    let inspect_path = launcher.unwrap_or(canonical_exe);
    if is_local_npm_install(inspect_path, npm_path) {
        InstallMethod::NpmLocal(pm)
    } else {
        InstallMethod::NpmGlobal(pm)
    }
}

fn detect_package_manager(launcher_path: &str, exe_path: &str) -> PackageManager {
    let combined = format!(
        "{} {}",
        launcher_path.to_ascii_lowercase(),
        exe_path.to_ascii_lowercase()
    );
    if combined.contains("/.pnpm/") || combined.contains("/pnpm/") {
        PackageManager::Pnpm
    } else if combined.contains("/.bun/") {
        PackageManager::Bun
    } else if combined.contains("/yarn/") || combined.contains("/.yarn/") {
        PackageManager::Yarn
    } else {
        PackageManager::Npm
    }
}

fn is_local_npm_install(path: &Path, normalized: &str) -> bool {
    let lower = normalized.to_ascii_lowercase();
    let global_markers = [
        "/lib/node_modules/",
        "/pnpm/global/",
        "/.npm-global/",
        "/appdata/roaming/npm/",
        "/nvm/",
        "/volta/",
        "/.bun/install/global/",
        "/yarn/global/",
        "/.fnm/",
        "/.mise/",
        "/homebrew/",
        "/usr/local/",
    ];
    if global_markers.iter().any(|marker| lower.contains(marker)) {
        return false;
    }

    // Walk up to the directory containing `node_modules` and check whether it looks like a real
    // project (a package.json with a `name` field, unlike pnpm/yarn global manifests).
    let mut current = Some(path);
    while let Some(ancestor) = current {
        if ancestor
            .file_name()
            .is_some_and(|name| name == "node_modules")
        {
            if let Some(prefix) = ancestor.parent() {
                let manifest = prefix.join("package.json");
                if let Ok(bytes) = fs::read(manifest)
                    && let Ok(parsed) = serde_json::from_slice::<Value>(&bytes)
                {
                    return parsed["name"]
                        .as_str()
                        .is_some_and(|name| !name.trim().is_empty());
                }
            }
            return false;
        }
        current = ancestor.parent();
    }
    false
}

fn resolve_latest_version(
    method: InstallMethod,
    custom_base: Option<&DownloadSource>,
) -> Result<String> {
    if let Some(source) = custom_base {
        let bytes = download_bytes(source, "latest")?;
        let text = String::from_utf8_lossy(&bytes);
        return validate_version(&text);
    }

    if method.is_npm() {
        return resolve_latest_npm_version();
    }

    resolve_latest_github_version()
}

fn resolve_latest_github_version() -> Result<String> {
    let output = Command::new("curl")
        .args([
            "--fail",
            "--silent",
            "--show-error",
            "--location",
            "--head",
            "--max-time",
            "30",
            "--output",
            if cfg!(windows) { "NUL" } else { "/dev/null" },
            "--write-out",
            "%{url_effective}",
            LATEST_RELEASE_URL,
        ])
        .stdin(Stdio::null())
        .output()
        .map_err(|error| {
            Error::Message(format!(
                "curl is needed to check for updates ({error}): pass --version or install from \
                 https://github.com/kjmin-dev/xds/releases."
            ))
        })?;
    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(Error::Message(format!(
            "Could not check the latest release at {LATEST_RELEASE_URL}: {}",
            stderr.trim()
        )));
    }
    let effective = String::from_utf8_lossy(&output.stdout);
    let tag = effective
        .trim()
        .rsplit_once("/releases/tag/")
        .map(|(_, tag)| tag)
        .ok_or_else(|| {
            Error::Message(format!(
                "Could not determine the latest release version from {effective:?}."
            ))
        })?;
    validate_version(tag)
}

fn resolve_latest_npm_version() -> Result<String> {
    let npm = PackageManager::Npm.program();
    if let Ok(output) = Command::new(npm)
        .args(["view", NPM_PACKAGE, "version"])
        .stdin(Stdio::null())
        .output()
    {
        if output.status.success() {
            let text = String::from_utf8_lossy(&output.stdout);
            return validate_version(&text);
        }
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(Error::Message(format!(
            "Could not check the latest {NPM_PACKAGE} version on npm: {}",
            stderr.trim()
        )));
    }

    // Fallback when `npm` itself is not on PATH (for example, pnpm-only or bun-only setups).
    let output = Command::new("curl")
        .args([
            "--fail",
            "--silent",
            "--show-error",
            "--max-time",
            "30",
            NPM_LATEST_URL,
        ])
        .stdin(Stdio::null())
        .output()
        .map_err(|error| {
            Error::Message(format!(
                "Could not check the latest {NPM_PACKAGE} version ({error})."
            ))
        })?;
    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(Error::Message(format!(
            "Could not check the latest {NPM_PACKAGE} version at {NPM_LATEST_URL}: {}",
            stderr.trim()
        )));
    }
    let parsed: Value = serde_json::from_slice(&output.stdout).context(NPM_LATEST_URL)?;
    let version = parsed["version"].as_str().ok_or_else(|| {
        Error::Message(format!("{NPM_LATEST_URL} did not contain a version field."))
    })?;
    validate_version(version)
}

fn download_bytes(source: &DownloadSource, name: &str) -> Result<Vec<u8>> {
    match source {
        DownloadSource::Local(directory) => {
            let file = directory.join(name);
            fs::read(&file).context(file.display())
        }
        DownloadSource::Url(base) => {
            let url = format!("{base}/{name}");
            let work = tempfile::tempdir().context("a temporary directory")?;
            let destination = work.path().join(name);
            let output = Command::new("curl")
                .args([
                    "--fail",
                    "--silent",
                    "--show-error",
                    "--location",
                    "--max-time",
                    "60",
                    "--output",
                ])
                .arg(&destination)
                .arg(&url)
                .stdin(Stdio::null())
                .output()
                .map_err(|error| {
                    Error::Message(format!("curl is needed to download {url} ({error})."))
                })?;
            if !output.status.success() {
                let stderr = String::from_utf8_lossy(&output.stderr);
                return Err(Error::Message(format!(
                    "Could not download {url}: {}",
                    stderr.trim()
                )));
            }
            fs::read(&destination).context(destination.display())
        }
    }
}

fn update_standalone(
    canonical: &Path,
    version: &str,
    custom_base: Option<&DownloadSource>,
) -> Result<()> {
    let target = upgrade::release_target()?;
    let binary_name = if cfg!(windows) { "xds.exe" } else { "xds" };
    let archive = format!("xds-{target}.tar.gz");
    let source = custom_base
        .cloned()
        .unwrap_or_else(|| DownloadSource::Url(format!("{RELEASE_DOWNLOAD_BASE}/v{version}")));

    let bytes = download_bytes(&source, &archive)?;
    let listed = download_bytes(&source, &format!("{archive}.sha256"))?;
    // The checksum file holds "<checksum>  <name>", as sha256sum writes it.
    let expected = String::from_utf8_lossy(&listed)
        .split_whitespace()
        .next()
        .unwrap_or_default()
        .to_ascii_lowercase();
    let actual = format!("{:x}", Sha256::digest(&bytes));
    if expected.is_empty() || actual != expected {
        return Err(Error::Message(format!(
            "The checksum of {archive} does not match (got {actual}, expected {expected}). \
             Nothing was changed."
        )));
    }

    let binary_bytes = extract_binary(&bytes, binary_name, &archive)?;
    replace_binary(canonical, &binary_bytes, version)
}

fn extract_binary(archive_bytes: &[u8], binary_name: &str, label: &str) -> Result<Vec<u8>> {
    let mut tar = tar::Archive::new(GzDecoder::new(archive_bytes));
    for entry in tar.entries().context(label)? {
        let mut entry = entry.context(label)?;
        if entry.path().context(label)?.as_os_str() != binary_name {
            continue;
        }
        let mut contents = Vec::new();
        entry.read_to_end(&mut contents).context(label)?;
        return Ok(contents);
    }
    Err(Error::Message(format!(
        "{label} does not contain {binary_name}."
    )))
}

fn replace_binary(canonical: &Path, contents: &[u8], expected_version: &str) -> Result<()> {
    let parent = canonical.parent().ok_or_else(|| {
        Error::Message(format!(
            "Cannot determine the directory containing {}.",
            canonical.display()
        ))
    })?;
    let mut staged = tempfile::Builder::new()
        .prefix(".xds-update-")
        .suffix(if cfg!(windows) { ".exe" } else { "" })
        .tempfile_in(parent)
        .map_err(|error| {
            Error::Message(format!(
                "Cannot write to {} ({error}). Check permissions on that directory.",
                parent.display()
            ))
        })?;
    staged.write_all(contents).context(parent.display())?;
    staged.flush().context(parent.display())?;
    // Close the writable handle before executing or renaming: Linux fails with ETXTBSY and
    // Windows rejects executing a file with an open write handle.
    let staged_path = staged.into_temp_path();
    set_executable(&staged_path)?;

    let reported = upgrade::binary_version(&staged_path)?;
    if reported != expected_version {
        return Err(Error::Message(format!(
            "Downloaded binary reported version {reported}, expected {expected_version}. Nothing \
             was changed."
        )));
    }

    swap_into_place(staged_path, canonical)
}

#[cfg(unix)]
fn set_executable(path: &Path) -> Result<()> {
    use std::os::unix::fs::PermissionsExt as _;
    fs::set_permissions(path, fs::Permissions::from_mode(0o755)).context(path.display())
}

#[cfg(not(unix))]
#[expect(
    clippy::unnecessary_wraps,
    reason = "matches the Unix signature, which sets file permissions and can fail"
)]
const fn set_executable(_: &Path) -> Result<()> {
    Ok(())
}

#[cfg(unix)]
fn swap_into_place(staged: tempfile::TempPath, destination: &Path) -> Result<()> {
    staged.persist(destination).map_err(|error| {
        Error::Message(format!(
            "Could not replace {}: {}",
            destination.display(),
            error.error
        ))
    })?;
    Ok(())
}

#[cfg(not(unix))]
fn swap_into_place(staged: tempfile::TempPath, destination: &Path) -> Result<()> {
    // Windows forbids overwriting a running executable, but allows renaming it out of the way.
    let backup = destination.with_extension("exe.old");
    let _ = fs::remove_file(&backup);
    fs::rename(destination, &backup).context(destination.display())?;
    if let Err(error) = staged.persist(destination) {
        let _ = fs::rename(&backup, destination);
        return Err(Error::Message(format!(
            "Could not replace {}: {}",
            destination.display(),
            error.error
        )));
    }
    // Best effort: the renamed file may stay locked until this process exits.
    let _ = fs::remove_file(&backup);
    Ok(())
}

fn update_npm_global(pm: PackageManager, version: &str, quiet: bool) -> Result<()> {
    let spec = format!("{NPM_PACKAGE}@{version}");
    let args = pm.global_install_args(&spec);
    let display = pm.global_install_command(&spec);
    let mut command = Command::new(pm.program());
    command.args(&args).stdin(Stdio::null());
    if quiet {
        // Stdout owns the JSON or MCP protocol stream: never let the package manager write to it.
        let output = command.output().map_err(|error| {
            Error::Message(format!(
                "Could not run `{display}` ({error}). Run it manually to update."
            ))
        })?;
        if !output.status.success() {
            let stderr = String::from_utf8_lossy(&output.stderr);
            let stdout = String::from_utf8_lossy(&output.stdout);
            return Err(Error::Message(format!(
                "`{display}` failed:\n{}{}",
                stdout.trim(),
                stderr.trim()
            )));
        }
    } else {
        let status = command.status().map_err(|error| {
            Error::Message(format!(
                "Could not run `{display}` ({error}). Run it manually to update."
            ))
        })?;
        if !status.success() {
            return Err(Error::Message(format!(
                "`{display}` exited with status {status}."
            )));
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::path::Path;

    use tempfile::TempDir;

    use super::{InstallMethod, PackageManager, detect_install_method, validate_version};

    #[test]
    fn validates_and_normalizes_release_versions() {
        assert_eq!(validate_version("1.2.0").unwrap(), "1.2.0");
        assert_eq!(validate_version("v1.2.0\n").unwrap(), "1.2.0");
        assert_eq!(validate_version("1.3.0-rc.1").unwrap(), "1.3.0-rc.1");
        validate_version("").unwrap_err();
        validate_version("../1.2.0").unwrap_err();
        validate_version("1.2.0/extra").unwrap_err();
        validate_version("latest").unwrap_err();
    }

    #[test]
    fn detects_standalone_and_npm_install_methods() {
        assert_eq!(
            detect_install_method(Path::new("/Users/me/.local/bin/xds"), None, false),
            InstallMethod::Standalone
        );
        assert_eq!(
            detect_install_method(
                Path::new("/usr/local/lib/node_modules/@xds/cli-darwin-arm64/bin/xds"),
                Some(Path::new("/usr/local/lib/node_modules/@xds/cli/bin/xds.js")),
                true,
            ),
            InstallMethod::NpmGlobal(PackageManager::Npm)
        );
        assert_eq!(
            detect_install_method(
                Path::new(
                    "/Users/me/Library/pnpm/global/5/node_modules/@xds/cli-darwin-arm64/bin/xds"
                ),
                Some(Path::new(
                    "/Users/me/Library/pnpm/global/5/node_modules/@xds/cli/bin/xds.js"
                )),
                true,
            ),
            InstallMethod::NpmGlobal(PackageManager::Pnpm)
        );
        assert_eq!(
            detect_install_method(
                Path::new("/Users/me/.npm/_npx/abc123/node_modules/@xds/cli-darwin-arm64/bin/xds"),
                Some(Path::new(
                    "/Users/me/.npm/_npx/abc123/node_modules/@xds/cli/bin/xds.js"
                )),
                true,
            ),
            InstallMethod::NpmEphemeral
        );
        assert_eq!(
            detect_install_method(
                Path::new(
                    "C:\\Users\\me\\AppData\\Roaming\\npm\\node_modules\\@xds\\cli-win32-x64\\bin\\xds.exe"
                ),
                Some(Path::new(
                    "C:\\Users\\me\\AppData\\Roaming\\npm\\node_modules\\@xds\\cli\\bin\\xds.js"
                )),
                true,
            ),
            InstallMethod::NpmGlobal(PackageManager::Npm)
        );

        let project = TempDir::new().unwrap();
        fs::write(project.path().join("package.json"), r#"{"name":"my-app"}"#).unwrap();
        let launcher = project.path().join("node_modules/@xds/cli/bin/xds.js");
        let binary = project
            .path()
            .join("node_modules/@xds/cli-darwin-arm64/bin/xds");
        assert_eq!(
            detect_install_method(&binary, Some(&launcher), true),
            InstallMethod::NpmLocal(PackageManager::Npm)
        );
    }
}
