//! The built binary, run the way a script or CI would run it: no terminal on either end.

use std::fs;
use std::path::Path;
use std::process::Stdio;

mod common;
use common::{run, xds};

use serde_json::Value;

use tempfile::TempDir;

fn is_empty(directory: &Path) -> bool {
    !directory.exists() || directory.read_dir().expect("a directory").next().is_none()
}

#[test]
fn prints_its_version() {
    let (output, stdout, _) = run(xds().arg("--version"));
    assert!(output.status.success());
    assert_eq!(stdout.trim(), format!("xds {}", env!("CARGO_PKG_VERSION")));
}

#[test]
fn every_command_has_help() {
    for arguments in [
        vec!["--help"],
        vec!["list", "--help"],
        vec!["themes", "--help"],
        vec!["create", "--help"],
        vec!["add", "--help"],
        vec!["remove", "--help"],
        vec!["upgrade", "--help"],
        vec!["diff", "--help"],
        vec!["theme", "--help"],
        vec!["check-theme", "--help"],
        vec!["export-theme", "--help"],
        vec!["check-variants", "--help"],
        vec!["export-variants", "--help"],
        vec!["tokens", "--help"],
        vec!["components", "--help"],
        vec!["contrast", "--help"],
        vec!["doctor", "--help"],
        vec!["self-update", "--help"],
        vec!["mcp", "--help"],
    ] {
        let (output, stdout, _) = run(xds().args(&arguments));
        assert!(output.status.success(), "{arguments:?}");
        assert!(stdout.contains("Usage:"), "{arguments:?}");
        assert!(stdout.contains("--no-color"), "{arguments:?}");
        assert!(stdout.contains("--json"), "{arguments:?}");
    }
    let (_, stdout, _) = run(xds().args(["create", "--help"]));
    for flag in [
        "--name",
        "--title",
        "--targets",
        "--wrap",
        "--theme",
        "--theme-file",
        "--variants-file",
        "--yes",
        "--dry-run",
        "--force",
    ] {
        assert!(stdout.contains(flag), "{flag}");
    }
}

#[test]
fn lists_targets_and_themes_without_color_when_piped() {
    let (output, stdout, _) = run(xds().arg("list"));
    assert!(output.status.success());
    for expected in [
        "desktop-electron",
        "desktop-tauri",
        "web-react",
        "web-solid",
        "web-vue",
        "web-svelte",
        "desktop-gpui",
        "mobile-react-native",
        "dart-flutter",
        "kotlin-compose",
        "ios-swiftui",
        "indigo",
        "ocean",
        "(default)",
    ] {
        assert!(stdout.contains(expected), "{expected}");
    }
    assert!(
        !stdout.contains('\x1b'),
        "piped output has no escape sequences"
    );
    // The default target is marked like the default theme.
    let web = stdout
        .lines()
        .find(|line| line.trim_start().starts_with("web-react "))
        .expect("a line for web-react");
    assert!(web.ends_with(" (default)"), "{web}");
    for id in ["web-solid", "web-vue", "web-svelte"] {
        let line = stdout
            .lines()
            .find(|line| line.trim_start().starts_with(&format!("{id} ")))
            .unwrap_or_else(|| panic!("a line for {id}"));
        assert!(!line.ends_with(" (default)"), "{line}");
    }
}

#[test]
fn create_without_a_terminal_names_the_missing_flags() {
    let temp = TempDir::new().expect("a temporary directory");
    let directory = temp.path().join("project");

    let (output, _, stderr) = run(xds().arg("create").arg(&directory));
    assert_eq!(output.status.code(), Some(1));
    assert!(
        stderr.contains("--name") && stderr.contains("--targets"),
        "{stderr}"
    );
    assert!(stderr.contains("--yes"), "{stderr}");
    assert!(is_empty(&directory));

    let (output, _, stderr) = run(xds()
        .arg("create")
        .arg(&directory)
        .args(["--name", "orbit"]));
    assert_eq!(output.status.code(), Some(1));
    assert!(
        stderr.contains("--targets") && !stderr.contains("--name"),
        "{stderr}"
    );
    assert!(is_empty(&directory));

    // With both, nothing is asked: the theme has a default.
    let (output, stdout, stderr) = run(xds().arg("create").arg(&directory).args([
        "--name",
        "orbit",
        "--targets",
        "web-react,desktop-gpui",
    ]));
    assert!(output.status.success(), "{stderr}");
    assert!(
        stdout.contains("mise install") && stdout.contains("mise run check"),
        "{stdout}"
    );
    assert!(
        stdout.contains("mise run //web:dev") && stdout.contains("mise run //desktop:dev"),
        "{stdout}"
    );
    assert!(!stdout.contains("//mobile"), "{stdout}");
    // Both stacks are formatted by the same command, which is asked for once.
    assert_eq!(stdout.matches("mise run fmt").count(), 1, "{stdout}");
    assert!(directory.join(".xds.json").is_file());
}

#[test]
fn a_dry_run_lists_the_files_and_writes_nothing() {
    let temp = TempDir::new().expect("a temporary directory");
    let directory = temp.path().join("project");
    let (output, stdout, _) = run(xds().arg("create").arg(&directory).args([
        "--name",
        "orbit",
        "--targets",
        "all",
        "--dry-run",
    ]));
    assert!(output.status.success());
    assert!(
        stdout.contains("  crates/orbit-ui/Cargo.toml\n"),
        "{stdout}"
    );
    assert!(stdout.contains("  .xds.json\n"), "{stdout}");
    assert!(stdout.contains("nothing was written"), "{stdout}");
    assert!(is_empty(&directory));
}

#[test]
fn says_the_generated_files_are_stale_when_node_is_missing() {
    let temp = TempDir::new().expect("a temporary directory");
    let directory = temp.path().join("project");
    // An empty directory as PATH: there is no `node` to find.
    let (output, stdout, stderr) = run(xds()
        .env("PATH", temp.path())
        .arg("create")
        .arg(&directory)
        .args([
            "--name",
            "orbit",
            "--targets",
            "web-react",
            "--theme",
            "ocean",
        ]));
    assert!(output.status.success(), "{stderr}");
    assert!(
        stdout.contains("stale") && stdout.contains("mise run tokens"),
        "{stdout}"
    );

    // The same for `theme`, and the palette is changed all the same.
    let before = fs::read(directory.join("design/tokens/palette.json")).expect("a palette");
    let (output, stdout, stderr) = run(xds()
        .env("PATH", temp.path())
        .args(["theme", "plum", "--project"])
        .arg(&directory));
    assert!(output.status.success(), "{stderr}");
    assert!(
        stdout.contains("stale") && stdout.contains("mise run tokens"),
        "{stdout}"
    );
    assert_ne!(
        fs::read(directory.join("design/tokens/palette.json")).expect("a palette"),
        before
    );
}

#[test]
fn theme_without_a_terminal_needs_a_name() {
    let temp = TempDir::new().expect("a temporary directory");
    let directory = temp.path().join("project");
    let (output, stdout, stderr) = run(xds().arg("create").arg(&directory).args([
        "--name",
        "orbit",
        "--targets",
        "kotlin-compose",
    ]));
    assert!(output.status.success(), "{stderr}");
    assert!(
        !stdout.contains("mise run fmt"),
        "the Kotlin stack has no formatter: {stdout}"
    );

    let (output, _, stderr) = run(xds().arg("theme").arg("--project").arg(&directory));
    assert_eq!(output.status.code(), Some(1));
    assert!(
        stderr.contains("xds theme <name>") && stderr.contains("ocean"),
        "{stderr}"
    );
}

#[test]
fn themes_prints_colors_only_when_asked() {
    let (output, stdout, _) = run(xds().args(["themes", "ocean"]));
    assert!(output.status.success());
    assert!(!stdout.contains('\x1b'));
    assert!(
        stdout.contains("#045ebc"),
        "the plain form lists hex values: {stdout}"
    );

    let (_, stdout, _) = run(xds()
        .args(["themes", "ocean"])
        .env("FORCE_COLOR", "1")
        .env("COLORTERM", "truecolor"));
    assert!(
        stdout.contains("\x1b[0;1;38;2;"),
        "24-bit colors when forced"
    );
    assert!(stdout.contains("Light") && stdout.contains("Dark"));

    for arguments in [
        vec!["themes", "ocean", "--no-color"],
        vec!["--no-color", "themes", "ocean"],
    ] {
        let (_, stdout, _) = run(xds().args(&arguments).env("FORCE_COLOR", "1"));
        assert!(!stdout.contains('\x1b'), "{arguments:?}: --no-color wins");
    }
    let (_, stdout, _) = run(xds()
        .args(["themes", "ocean"])
        .env("FORCE_COLOR", "1")
        .env("NO_COLOR", "1"));
    assert!(!stdout.contains('\x1b'), "NO_COLOR wins");

    let (output, _, stderr) = run(xds().args(["themes", "neon"]));
    assert_eq!(output.status.code(), Some(1));
    assert!(stderr.contains("There is no theme"), "{stderr}");
}

#[test]
fn rejects_a_name_that_would_not_work() {
    let temp = TempDir::new().expect("a temporary directory");
    let directory = temp.path().join("project");
    let (output, _, stderr) =
        run(xds()
            .arg("create")
            .arg(&directory)
            .args(["--name", "My-App", "--targets", "all"]));
    assert_eq!(output.status.code(), Some(1));
    assert!(stderr.contains("lowercase"), "{stderr}");
    assert!(is_empty(&directory));
}

fn parse(text: &str) -> Value {
    serde_json::from_str(text).unwrap_or_else(|error| panic!("not JSON ({error}): {text}"))
}

#[test]
fn json_output_is_one_document_and_nothing_else() {
    let temp = TempDir::new().expect("a temporary directory");

    let (output, stdout, stderr) = run(xds().args(["list", "--json"]).current_dir(temp.path()));
    assert!(output.status.success(), "{stderr}");
    let list = parse(&stdout);
    // Every target of template.json, where `default` may be left out.
    let manifest = parse(include_str!("../../template.json"));
    let expected: Vec<(&Value, bool)> = manifest["targets"]
        .as_array()
        .expect("targets")
        .iter()
        .map(|target| (&target["id"], target["default"] == true))
        .collect();
    let listed: Vec<(&Value, bool)> = list["targets"]
        .as_array()
        .expect("targets")
        .iter()
        .map(|target| (&target["id"], target["default"].as_bool().expect("a flag")))
        .collect();
    assert_eq!(listed, expected);
    assert!(list["themes"][0]["accent"]["600"].is_string(), "{stdout}");

    let (output, stdout, _) = run(xds().args(["themes", "ocean", "--json"]));
    assert!(output.status.success());
    assert_eq!(parse(&stdout)["themes"][0]["name"], "ocean");

    // Outside a project the answers come from the template inside the binary.
    let (output, stdout, _) = run(xds()
        .args(["tokens", "button.primary", "--json"])
        .current_dir(temp.path()));
    assert!(output.status.success());
    let tokens = parse(&stdout);
    assert_eq!(tokens["source"], "template");
    assert_eq!(
        tokens["tokens"][0]["path"],
        "color.button.primary.background"
    );
    assert_eq!(tokens["tokens"][0]["values"]["light"], "#4f46e5");

    let (output, stdout, _) = run(xds()
        .args([
            "components",
            "button",
            "--client",
            "web-react",
            "--code",
            "--json",
        ])
        .current_dir(temp.path()));
    assert!(output.status.success());
    let client = &parse(&stdout)["component"]["clients"]["web-react"];
    assert_eq!(client["source"], "packages/ui/src/Button.tsx");
    assert!(
        client["code"]
            .as_str()
            .expect("code")
            .contains("export function Button")
    );

    // Where a component is and how it differs come from the contract, as it is written there.
    let (output, stdout, _) = run(xds()
        .args(["components", "menu", "--json"])
        .current_dir(temp.path()));
    assert!(output.status.success());
    let difference = &parse(&stdout)["component"]["differences"][0];
    assert_eq!(difference["input"], "touch");
    assert_eq!(difference["kind"], "adapts");
    let (output, stdout, _) = run(xds()
        .args(["components", "--json"])
        .current_dir(temp.path()));
    assert!(output.status.success());
    let summary_bytes = stdout.len();
    let summary = parse(&stdout);
    let summary_list = summary["components"].as_array().expect("components");
    let top_bar = summary_list
        .iter()
        .find(|component| component["name"] == "TopBar")
        .expect("TopBar");
    assert_eq!(top_bar["reach"], "touch only");
    assert!(top_bar["clients"].is_array());
    assert!(top_bar.get("options").is_none());

    let (output, stdout, _) = run(xds()
        .args(["components", "--full", "--json"])
        .current_dir(temp.path()));
    assert!(output.status.success());
    assert!(
        summary_bytes * 4 < stdout.len(),
        "default --json list should stay much smaller than --full ({summary_bytes} vs {})",
        stdout.len()
    );
    let full = parse(&stdout);
    let full_button = full["components"]
        .as_array()
        .expect("components")
        .iter()
        .find(|component| component["name"] == "Button")
        .expect("Button");
    assert!(full_button["options"].is_object());
    assert!(full_button["clients"].is_object());

    let (output, stdout, _) = run(xds().args(["components"]).current_dir(temp.path()));
    assert!(output.status.success());
    let line_after = |name: &str| {
        let mut lines = stdout.lines();
        lines
            .find(|line| line.starts_with(&format!("{name} ")))
            .and_then(|_| lines.next())
            .unwrap_or_default()
            .to_owned()
    };
    assert!(line_after("TopBar").ends_with("(touch only)"), "{stdout}");
    assert!(
        line_after("Tooltip").ends_with("(pointer only)"),
        "{stdout}"
    );
    assert!(!line_after("Button").contains("only"), "{stdout}");
    let (output, stdout, _) = run(xds().args(["components", "menu"]).current_dir(temp.path()));
    assert!(output.status.success());
    assert!(
        stdout.contains("differs   adapts, touch clients: "),
        "{stdout}"
    );
}

#[test]
fn json_create_reports_the_files_and_reads_the_project_afterwards() {
    let temp = TempDir::new().expect("a temporary directory");
    let directory = temp.path().join("project");
    let create = |dry_run: bool| {
        let mut command = xds();
        command.arg("create").arg(&directory).args([
            "--name",
            "orbit",
            "--targets",
            "web-react",
            "--json",
        ]);
        if dry_run {
            command.arg("--dry-run");
        }
        run(&mut command)
    };

    let (output, stdout, stderr) = create(true);
    assert!(output.status.success(), "{stderr}");
    let planned = parse(&stdout);
    assert_eq!(planned["dryRun"], true);
    assert!(is_empty(&directory));

    let (output, stdout, stderr) = create(false);
    assert!(output.status.success(), "{stderr}");
    let created = parse(&stdout);
    assert_eq!(created["dryRun"], false);
    assert_eq!(created["files"], planned["files"]);
    assert_eq!(created["targets"][0], "web-react");
    assert_eq!(created["nextSteps"][0], "mise trust");

    // In the project the same commands read the project's own files.
    let (output, stdout, _) = run(xds().args(["components", "--json"]).current_dir(&directory));
    assert!(output.status.success());
    let components = parse(&stdout);
    assert_eq!(components["source"], "project");
    let names: Vec<&str> = components["components"]
        .as_array()
        .expect("components")
        .iter()
        .filter_map(|component| component["name"].as_str())
        .collect();
    assert!(
        names.contains(&"Button") && !names.contains(&"TabBar"),
        "{names:?}"
    );

    let (output, stdout, stderr) = run(xds().args(["doctor", "--json"]).current_dir(&directory));
    let report = parse(&stdout);
    assert_eq!(
        output.status.success(),
        report["ok"] == true,
        "{stdout}{stderr}"
    );
    let record = &report["checks"][0];
    assert_eq!(record["name"], "record");
    assert_eq!(record["status"], "ok", "{stdout}");

    let (output, stdout, _) = run(xds()
        .args(["add", "kotlin-compose", "--json"])
        .current_dir(&directory));
    assert!(output.status.success());
    let added = parse(&stdout);
    assert_eq!(added["added"][0], "kotlin-compose");
    assert!(added["newFiles"].as_u64().expect("a count") > 0);

    // A difference that names a client xds does not know fails the check of the contract.
    let path = directory.join("design/components.json");
    let mut contract: Value =
        serde_json::from_str(&fs::read_to_string(&path).expect("the contract")).expect("JSON");
    contract["components"][0]["differences"] =
        serde_json::json!([{ "clients": ["web-angular"], "kind": "only", "note": "x" }]);
    fs::write(&path, contract.to_string()).expect("written");
    let (output, stdout, _) = run(xds().args(["doctor", "--json"]).current_dir(&directory));
    assert!(!output.status.success());
    let report = parse(&stdout);
    let check = report["checks"]
        .as_array()
        .expect("checks")
        .iter()
        .find(|check| check["name"] == "components")
        .expect("a components check");
    assert_eq!(check["status"], "failed", "{stdout}");
    assert!(
        check["detail"]
            .as_str()
            .expect("a detail")
            .contains("web-angular"),
        "{stdout}"
    );
}

#[test]
fn json_errors_go_to_stderr_with_the_documented_exit_codes() {
    // A failure.
    let (output, stdout, stderr) = run(xds().args(["themes", "nope", "--json"]));
    assert_eq!(output.status.code(), Some(1));
    assert!(stdout.is_empty(), "{stdout}");
    let error = parse(&stderr);
    assert_eq!(error["error"]["kind"], "error");
    assert!(
        error["error"]["message"]
            .as_str()
            .expect("a message")
            .contains("nope")
    );

    // Wrong arguments.
    let (output, stdout, stderr) = run(xds().args(["contrast", "#fff", "--json"]));
    assert_eq!(output.status.code(), Some(2));
    assert!(stdout.is_empty(), "{stdout}");
    assert_eq!(parse(&stderr)["error"]["kind"], "usage");

    // A check that did not pass is a result, not an error: stdout, and exit 1.
    let (output, stdout, stderr) =
        run(xds().args(["contrast", "#84848f", "#ffffff", "--min", "4.5", "--json"]));
    assert_eq!(output.status.code(), Some(1));
    assert!(stderr.is_empty(), "{stderr}");
    let result = parse(&stdout);
    assert_eq!(result["ok"], false);
    assert_eq!(result["results"][0]["ratio"], 3.69);
    assert_eq!(result["results"][0]["passes"]["ui"], true);

    // Tokens are measured in both modes.
    let (output, stdout, _) = run(xds().args([
        "contrast",
        "text.secondary",
        "background.surface",
        "--min",
        "4.5",
        "--json",
    ]));
    assert!(output.status.success());
    let result = parse(&stdout);
    assert_eq!(result["results"][0]["mode"], "light");
    assert_eq!(result["results"][1]["mode"], "dark");
}

/// Talks to `xds mcp` the way a client does: one JSON-RPC message per line on stdin, and the
/// answers read back from stdout.
#[test]
fn mcp_serves_the_tools_over_stdio() {
    use std::io::{BufRead as _, BufReader, Write as _};

    let temp = TempDir::new().expect("a temporary directory");
    let mut child = xds()
        .arg("mcp")
        .current_dir(temp.path())
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .expect("xds mcp starts");
    let mut stdin = child.stdin.take().expect("stdin");
    let mut stdout = BufReader::new(child.stdout.take().expect("stdout"));
    let mut send = |message: Value| {
        writeln!(stdin, "{message}").expect("xds mcp reads");
        stdin.flush().expect("flushes");
    };
    let mut answer = |id: u64| -> Value {
        loop {
            let mut line = String::new();
            assert!(
                stdout.read_line(&mut line).expect("a line") > 0,
                "xds mcp hung up"
            );
            let message = parse(&line);
            if message["id"] == id {
                return message;
            }
        }
    };
    let call = |id: u64, name: &str, arguments: Value| {
        serde_json::json!({
            "jsonrpc": "2.0",
            "id": id,
            "method": "tools/call",
            "params": { "name": name, "arguments": arguments },
        })
    };
    // The text of a tool result, parsed: every tool answers with the command's JSON.
    let result = |message: &Value| -> Value {
        assert_eq!(message["result"]["isError"], false, "{message}");
        parse(
            message["result"]["content"][0]["text"]
                .as_str()
                .expect("text"),
        )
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
    let hello = answer(1);
    assert_eq!(hello["result"]["serverInfo"]["name"], "xds", "{hello}");
    send(serde_json::json!({ "jsonrpc": "2.0", "method": "notifications/initialized" }));

    send(serde_json::json!({ "jsonrpc": "2.0", "id": 2, "method": "tools/list" }));
    let listed = answer(2);
    let mut names: Vec<&str> = listed["result"]["tools"]
        .as_array()
        .expect("tools")
        .iter()
        .filter_map(|tool| tool["name"].as_str())
        .collect();
    names.sort_unstable();
    assert_eq!(
        names,
        [
            "a2ui_catalog",
            "a2ui_examples",
            "a2ui_mcp_app",
            "a2ui_validate",
            "add",
            "check_theme",
            "check_variants",
            "component",
            "components",
            "contrast",
            "create",
            "doctor",
            "eject",
            "eject_diff",
            "eject_upgrade",
            "ejected",
            "export_theme",
            "export_variants",
            "init_variants",
            "list",
            "remove",
            "self_update",
            "theme",
            "tokens",
            "upgrade"
        ]
    );

    send(call(
        3,
        "tokens",
        serde_json::json!({ "query": "button.primary.text" }),
    ));
    let tokens = result(&answer(3));
    assert_eq!(tokens["source"], "template");
    assert_eq!(tokens["tokens"][0]["values"]["light"], "#ffffff");

    send(call(31, "components", serde_json::json!({})));
    let summary_list = result(&answer(31));
    let summary_button = summary_list["components"]
        .as_array()
        .expect("components")
        .iter()
        .find(|component| component["name"] == "Button")
        .expect("Button");
    assert!(summary_button["clients"].is_array());
    assert!(summary_button.get("options").is_none());

    send(call(32, "components", serde_json::json!({ "full": true })));
    let full_list = result(&answer(32));
    let full_button = full_list["components"]
        .as_array()
        .expect("components")
        .iter()
        .find(|component| component["name"] == "Button")
        .expect("Button");
    assert!(full_button["options"].is_object());

    send(call(
        4,
        "component",
        serde_json::json!({ "name": "Switch", "client": "web-react", "code": true }),
    ));
    let component = result(&answer(4));
    assert!(
        component["component"]["clients"]["web-react"]["code"]
            .as_str()
            .expect("code")
            .contains("role=\"switch\"")
    );

    // The A2UI catalog is the published document itself, which an agent writes messages from.
    send(call(
        40,
        "a2ui_catalog",
        serde_json::json!({ "name": "pointer" }),
    ));
    let catalog = result(&answer(40));
    assert_eq!(
        catalog["catalogId"],
        "https://xds.studiocyf.app/a2ui/v1/pointer.json"
    );
    assert!(catalog["components"]["Tooltip"].is_object());

    // An agent that writes A2UI messages asks whether they hold, and reads what to change.
    send(call(
        41,
        "a2ui_validate",
        serde_json::json!({ "messages": [
            { "version": "1.0", "createSurface": {
                "surfaceId": "s", "catalogId": "https://xds.studiocyf.app/a2ui/v1/catalog.json" } },
            { "version": "1.0", "updateComponents": { "surfaceId": "s", "components": [
                { "id": "root", "component": "Button", "label": "Save", "tone": "loud" },
            ] } },
        ] }),
    ));
    let checked = result(&answer(41));
    assert_eq!(checked["valid"], false, "{checked}");
    assert_eq!(checked["findings"][0]["code"], "schema");
    assert_eq!(
        checked["findings"][0]["path"],
        "/1/updateComponents/components/0"
    );
    send(call(
        42,
        "a2ui_examples",
        serde_json::json!({ "name": "booking" }),
    ));
    let example = result(&answer(42));
    send(call(
        43,
        "a2ui_validate",
        serde_json::json!({ "messages": example[0]["messages"], "strict": true }),
    ));
    assert_eq!(result(&answer(43))["valid"], true);

    // A theme is checked, and written for a client only when the tool is told to write it.
    let theme = temp.path().join("brand.json");
    let version = env!("CARGO_PKG_VERSION");
    fs::write(
        &theme,
        serde_json::json!({ "version": version, "preset": "ocean" }).to_string(),
    )
    .expect("a theme file");
    send(call(
        41,
        "check_theme",
        serde_json::json!({ "file": theme }),
    ));
    assert_eq!(result(&answer(41))["ok"], true);
    let kotlin = temp.path().join("Brand.kt");
    let export = |write: bool| serde_json::json!({ "file": theme, "format": "compose", "out": kotlin, "write": write });
    send(call(42, "export_theme", export(false)));
    let planned = result(&answer(42));
    assert!(
        planned["kotlin"]
            .as_str()
            .expect("the Kotlin file")
            .contains("val BrandTheme"),
        "{planned}"
    );
    assert_eq!(planned["would_write"], kotlin.to_str().expect("a path"));
    assert!(!kotlin.exists());
    send(call(43, "export_theme", export(true)));
    assert_eq!(result(&answer(43))["out"], kotlin.to_str().expect("a path"));
    assert!(kotlin.is_file());
    send(call(
        44,
        "export_theme",
        serde_json::json!({ "file": theme, "format": "swiftui" }),
    ));
    assert_eq!(answer(44)["result"]["isError"], true);

    // Visual variants are checked and exported (dry-run unless `write: true`), and can extend A2UI.
    let variants = temp.path().join("xds.variants.json");
    fs::write(&variants, sample_variants_manifest().to_string()).expect("a variants file");
    send(call(
        45,
        "check_variants",
        serde_json::json!({ "file": variants }),
    ));
    let checked_variants = result(&answer(45));
    assert_eq!(checked_variants["ok"], true, "{checked_variants}");
    assert_eq!(checked_variants["variants"][0]["name"], "promotion");

    let variants_ts = temp.path().join("variants.ts");
    send(call(
        46,
        "export_variants",
        serde_json::json!({ "file": variants, "format": "web", "out": variants_ts, "write": false }),
    ));
    let planned_variants = result(&answer(46));
    assert!(
        planned_variants["typescript"]
            .as_str()
            .expect("ts")
            .contains("promotionButton"),
        "{planned_variants}"
    );
    assert_eq!(planned_variants["needsCss"], true);
    assert_eq!(
        planned_variants["would_write"],
        variants_ts.to_str().expect("a path")
    );
    assert!(!variants_ts.exists());

    send(call(
        47,
        "export_variants",
        serde_json::json!({ "file": variants, "format": "web", "out": variants_ts, "write": true }),
    ));
    assert_eq!(
        result(&answer(47))["out"],
        variants_ts.to_str().expect("a path")
    );
    assert!(variants_ts.is_file());

    send(call(
        48,
        "a2ui_catalog",
        serde_json::json!({
            "variants": variants,
            "catalog_id": "https://shop.example.com/a2ui/v1/catalog.json"
        }),
    ));
    let extended_catalog = result(&answer(48));
    assert_eq!(
        extended_catalog["catalogId"],
        "https://shop.example.com/a2ui/v1/catalog.json"
    );
    assert!(
        extended_catalog["x-xds-extension"]["variants"]["Button"]
            .as_array()
            .expect("variants")
            .contains(&serde_json::json!("promotion"))
    );

    // A tool that writes does nothing until it is told to.
    let directory = temp.path().join("project");
    let arguments = |write: bool| {
        serde_json::json!({
            "directory": directory,
            "name": "orbit",
            "targets": ["kotlin-compose"],
            "write": write,
        })
    };
    send(call(5, "create", arguments(false)));
    assert_eq!(result(&answer(5))["dryRun"], true);
    assert!(is_empty(&directory));
    send(call(6, "create", arguments(true)));
    assert_eq!(result(&answer(6))["dryRun"], false);
    assert!(directory.join(".xds.json").is_file());

    send(call(
        7,
        "theme",
        serde_json::json!({ "name": "ocean", "project": directory }),
    ));
    let themed = result(&answer(7));
    assert_eq!(themed["dryRun"], true);
    assert_eq!(themed["changed"], true);
    send(call(
        8,
        "add",
        serde_json::json!({ "targets": ["web-react"], "project": directory }),
    ));
    let added = result(&answer(8));
    assert_eq!(added["dryRun"], true);
    assert!(!directory.join("apps/web").exists());
    let record = fs::read_to_string(directory.join(".xds.json")).expect("a record");
    assert!(
        record.contains("\"indigo\"") && !record.contains("web-react"),
        "{record}"
    );

    // A mistake comes back as a tool error, not as a dead server.
    send(call(
        9,
        "theme",
        serde_json::json!({ "name": "nope", "project": directory }),
    ));
    let failed = answer(9);
    assert_eq!(failed["result"]["isError"], true, "{failed}");

    send(call(
        10,
        "remove",
        serde_json::json!({ "targets": ["kotlin-compose"], "project": directory }),
    ));
    let removal = answer(10);
    // The project's one target cannot go, and a dry run would not have written it anyway.
    assert_eq!(removal["result"]["isError"], true, "{removal}");
    assert!(directory.join("kotlin").is_dir());

    drop(stdin);
    assert!(child.wait().expect("xds mcp exits").success());
}

#[test]
fn exports_a_checked_theme_as_a_stylesheet_for_the_library_or_a_project() {
    let temp = TempDir::new().unwrap();
    let theme = temp.path().join("Brand Theme.json");
    let project = temp.path().join("my-project");
    let (created, _, stderr) = run(xds().arg("create").arg(&project).args([
        "--name",
        "orbit",
        "--targets",
        "web-react",
        "--yes",
    ]));
    assert!(created.status.success(), "{stderr}");
    let version = env!("CARGO_PKG_VERSION");
    let mut file = serde_json::json!({ "version": version, "preset": "ocean" });
    fs::write(&theme, file.to_string()).unwrap();

    // Outside a project the stylesheet is for the published library.
    let (output, stdout, stderr) = run(xds()
        .current_dir(temp.path())
        .arg("export-theme")
        .arg(&theme));
    assert!(output.status.success(), "{stderr}");
    assert!(stdout.contains("@layer xds.theme {"), "{stdout}");
    assert!(
        stdout.contains(r#"[data-xds-theme="brand-theme"] {"#),
        "{stdout}"
    );
    assert!(stdout.contains("--xds-color-accent-default: "), "{stdout}");
    assert!(stdout.contains("@media (pointer: coarse)"), "{stdout}");
    assert!(!stdout.contains("acme"), "{stdout}");

    // In a project it carries the project's name and sits in no layer.
    let css = temp.path().join("brand.css");
    let (output, stdout, stderr) = run(xds()
        .current_dir(&project)
        .args(["--json", "export-theme", "--name", "brand", "--out"])
        .arg(&css)
        .arg(&theme));
    assert!(output.status.success(), "{stderr}");
    let report: Value = serde_json::from_str(&stdout).unwrap();
    assert_eq!(report["source"], "project");
    assert_eq!(report["name"], "brand");
    let written = fs::read_to_string(&css).unwrap();
    assert!(
        written.contains(r#":root[data-orbit-theme="brand"],"#),
        "{written}"
    );
    assert!(written.contains("--orbit-size-control-md: "), "{written}");
    assert!(!written.contains("@layer"), "{written}");

    // A theme that fails a contrast check is not written.
    fs::remove_file(&css).unwrap();
    file["light"] = serde_json::json!({ "color.text.primary": "{color.background.base}" });
    fs::write(&theme, file.to_string()).unwrap();
    let (output, stdout, _) = run(xds()
        .current_dir(&project)
        .args(["--json", "export-theme", "--out"])
        .arg(&css)
        .arg(&theme));
    assert_eq!(output.status.code(), Some(1));
    let report: Value = serde_json::from_str(&stdout).unwrap();
    assert_eq!(report["ok"], false);
    assert!(!css.exists());

    let (output, _, stderr) = run(xds()
        .current_dir(temp.path())
        .args(["export-theme", "--name", "Not a name"])
        .arg(&theme));
    assert_eq!(output.status.code(), Some(1));
    assert!(stderr.contains("lowercase letters"), "{stderr}");
}

#[test]
fn exports_a_checked_theme_as_a_kotlin_value_for_the_library_or_a_project() {
    let temp = TempDir::new().unwrap();
    let theme = temp.path().join("brand.json");
    let project = temp.path().join("my-project");
    let (created, _, stderr) = run(xds().arg("create").arg(&project).args([
        "--name",
        "orbit",
        "--targets",
        "kotlin-compose",
        "--yes",
    ]));
    assert!(created.status.success(), "{stderr}");
    let version = env!("CARGO_PKG_VERSION");
    let file = serde_json::json!({ "version": version, "preset": "ocean" });
    fs::write(&theme, file.to_string()).unwrap();

    // Outside a project the value is for the published library's types.
    let (output, stdout, stderr) = run(xds()
        .current_dir(temp.path())
        .args(["export-theme", "--format", "compose"])
        .arg(&theme));
    assert!(output.status.success(), "{stderr}");
    assert!(stdout.contains("\npackage xds.themes\n"), "{stdout}");
    assert!(stdout.contains("\nimport xds.tokens.Theme\n"), "{stdout}");
    assert!(
        stdout.contains("\nval BrandTheme: Theme = Theme(\n"),
        "{stdout}"
    );
    assert!(
        stdout.contains("private object BrandDarkColors : Colors {"),
        "{stdout}"
    );
    assert!(!stdout.contains("acme"), "{stdout}");

    // In a project it refers to the project's own token types, in the package it is given.
    let kotlin = temp.path().join("BrandTheme.kt");
    let (output, stdout, stderr) = run(xds()
        .current_dir(&project)
        .args(["--json", "export-theme", "--format", "compose"])
        .args(["--package", "com.example.orbit.brand", "--out"])
        .arg(&kotlin)
        .arg(&theme));
    assert!(output.status.success(), "{stderr}");
    let report: Value = serde_json::from_str(&stdout).unwrap();
    assert_eq!(report["source"], "project");
    assert_eq!(report["name"], "brand");
    let written = fs::read_to_string(&kotlin).unwrap();
    assert!(
        written.contains("\npackage com.example.orbit.brand\n"),
        "{written}"
    );
    assert!(
        written.contains("\nimport orbit.tokens.Sizes\n"),
        "{written}"
    );

    // Without --out and with --json, the file is in the result.
    let (output, stdout, stderr) = run(xds()
        .current_dir(&project)
        .args(["--json", "export-theme", "--format", "compose"])
        .arg(&theme));
    assert!(output.status.success(), "{stderr}");
    let report: Value = serde_json::from_str(&stdout).unwrap();
    assert!(
        report["kotlin"]
            .as_str()
            .unwrap()
            .contains("package orbit.themes"),
        "{report}"
    );

    let (output, _, stderr) = run(xds()
        .current_dir(temp.path())
        .args(["export-theme", "--package", "brand"])
        .arg(&theme));
    assert_eq!(output.status.code(), Some(1));
    assert!(stderr.contains("--format compose"), "{stderr}");
}

#[test]
fn exports_a_checked_theme_as_a_typescript_value_for_the_library_or_a_project() {
    let temp = TempDir::new().unwrap();
    let theme = temp.path().join("brand.json");
    let project = temp.path().join("my-project");
    let (created, _, stderr) = run(xds().arg("create").arg(&project).args([
        "--name",
        "orbit",
        "--targets",
        "mobile-react-native",
        "--yes",
    ]));
    assert!(created.status.success(), "{stderr}");
    let version = env!("CARGO_PKG_VERSION");
    let file = serde_json::json!({ "version": version, "preset": "ocean" });
    fs::write(&theme, file.to_string()).unwrap();

    // Outside a project the value is typed by the published library.
    let (output, stdout, stderr) = run(xds()
        .current_dir(temp.path())
        .args(["export-theme", "--format", "react-native"])
        .arg(&theme));
    assert!(output.status.success(), "{stderr}");
    assert!(
        stdout.contains("import type { Theme } from \"@xds/react-native\";"),
        "{stdout}"
    );
    assert!(
        stdout.contains("export const brandTheme: Theme = {"),
        "{stdout}"
    );
    assert!(!stdout.contains("acme"), "{stdout}");

    // In a project it is typed by the project's own tokens.
    let module = temp.path().join("brand.ts");
    let (output, stdout, stderr) = run(xds()
        .current_dir(&project)
        .args([
            "--json",
            "export-theme",
            "--format",
            "react-native",
            "--out",
        ])
        .arg(&module)
        .arg(&theme));
    assert!(output.status.success(), "{stderr}");
    let report: Value = serde_json::from_str(&stdout).unwrap();
    assert_eq!(report["source"], "project");
    let written = fs::read_to_string(&module).unwrap();
    assert!(
        written.contains("import type { Theme } from \"@orbit/tokens\";"),
        "{written}"
    );
    assert!(!written.contains("Fonts"), "{written}");

    // The fonts the app loaded, named by the file, are written beside the theme.
    let file = serde_json::json!({
        "version": version,
        "preset": "ocean",
        "react-native": { "fonts": { "regular": "Inter_400Regular", "bold": "Inter_700Bold" } },
    });
    fs::write(&theme, file.to_string()).unwrap();
    for directory in [temp.path(), project.as_path()] {
        let (output, stdout, stderr) = run(xds()
            .current_dir(directory)
            .args(["export-theme", "--format", "react-native"])
            .arg(&theme));
        assert!(output.status.success(), "{stderr}");
        assert!(
            stdout.contains("export const brandFonts = {\n  \"regular\": \"Inter_400Regular\",\n  \"bold\": \"Inter_700Bold\"\n} as const;"),
            "{stdout}"
        );
    }
    let (output, stdout, stderr) = run(xds()
        .current_dir(temp.path())
        .args(["export-theme", "--format", "css"])
        .arg(&theme));
    assert!(output.status.success(), "{stderr}");
    assert!(!stdout.contains("Inter"), "{stdout}");
}

#[test]
fn exports_a_checked_theme_as_a_rust_constant_for_the_library_or_a_project() {
    let temp = TempDir::new().unwrap();
    let theme = temp.path().join("brand.json");
    let project = temp.path().join("my-project");
    let (created, _, stderr) = run(xds().arg("create").arg(&project).args([
        "--name",
        "orbit",
        "--targets",
        "desktop-gpui",
        "--yes",
    ]));
    assert!(created.status.success(), "{stderr}");
    let version = env!("CARGO_PKG_VERSION");
    let file = serde_json::json!({ "version": version, "preset": "ocean" });
    fs::write(&theme, file.to_string()).unwrap();

    // Outside a project the constant is typed by the published library.
    let (output, stdout, stderr) = run(xds()
        .current_dir(temp.path())
        .args(["export-theme", "--format", "gpui"])
        .arg(&theme));
    assert!(output.status.success(), "{stderr}");
    assert!(stdout.contains("\nuse xds_ui::tokens::{"), "{stdout}");
    assert!(
        stdout.contains("\npub const BRAND_THEME: Theme = Theme {\n    light: Colors {\n"),
        "{stdout}"
    );
    assert!(stdout.contains("\n    dark: Colors {\n"), "{stdout}");
    assert!(!stdout.contains("acme"), "{stdout}");

    // In a project it is typed by the project's own crate.
    let rust = temp.path().join("brand.rs");
    let (output, stdout, stderr) = run(xds()
        .current_dir(&project)
        .args(["--json", "export-theme", "--format", "gpui", "--out"])
        .arg(&rust)
        .arg(&theme));
    assert!(output.status.success(), "{stderr}");
    let report: Value = serde_json::from_str(&stdout).unwrap();
    assert_eq!(report["source"], "project");
    let written = fs::read_to_string(&rust).unwrap();
    assert!(written.contains("\nuse orbit_ui::tokens::{"), "{written}");

    // Without --out and with --json, the file is in the result.
    let (output, stdout, stderr) = run(xds()
        .current_dir(&project)
        .args(["--json", "export-theme", "--format", "gpui"])
        .arg(&theme));
    assert!(output.status.success(), "{stderr}");
    let report: Value = serde_json::from_str(&stdout).unwrap();
    assert!(
        report["rust"]
            .as_str()
            .unwrap()
            .contains("pub const BRAND_THEME: Theme"),
        "{report}"
    );
}

#[test]
fn exports_a_checked_theme_as_a_dart_constant_for_the_library_or_a_project() {
    let temp = TempDir::new().unwrap();
    let theme = temp.path().join("brand.json");
    let project = temp.path().join("my-project");
    let (created, _, stderr) = run(xds().arg("create").arg(&project).args([
        "--name",
        "orbit",
        "--targets",
        "dart-flutter",
        "--yes",
    ]));
    assert!(created.status.success(), "{stderr}");
    let version = env!("CARGO_PKG_VERSION");
    let file = serde_json::json!({ "version": version, "preset": "ocean" });
    fs::write(&theme, file.to_string()).unwrap();

    // Outside a project the constant is typed by the published library.
    let (output, stdout, stderr) = run(xds()
        .current_dir(temp.path())
        .args(["export-theme", "--format", "flutter"])
        .arg(&theme));
    assert!(output.status.success(), "{stderr}");
    assert!(
        stdout.contains("\nimport 'package:xds_ui/tokens.dart';\n"),
        "{stdout}"
    );
    assert!(
        stdout.contains("\nconst brandTheme = ThemeTokens(\n  light: ColorTokens(\n"),
        "{stdout}"
    );
    assert!(stdout.contains("\n  dark: ColorTokens(\n"), "{stdout}");
    assert!(!stdout.contains("acme"), "{stdout}");

    // In a project it is typed by the project's own package.
    let dart = temp.path().join("brand.dart");
    let (output, stdout, stderr) = run(xds()
        .current_dir(&project)
        .args(["--json", "export-theme", "--format", "flutter", "--out"])
        .arg(&dart)
        .arg(&theme));
    assert!(output.status.success(), "{stderr}");
    let report: Value = serde_json::from_str(&stdout).unwrap();
    assert_eq!(report["source"], "project");
    let written = fs::read_to_string(&dart).unwrap();
    assert!(
        written.contains("\nimport 'package:orbit_ui/tokens.dart';\n"),
        "{written}"
    );

    // Without --out and with --json, the file is in the result.
    let (output, stdout, stderr) = run(xds()
        .current_dir(&project)
        .args(["--json", "export-theme", "--format", "flutter"])
        .arg(&theme));
    assert!(output.status.success(), "{stderr}");
    let report: Value = serde_json::from_str(&stdout).unwrap();
    assert!(
        report["dart"]
            .as_str()
            .unwrap()
            .contains("const brandTheme = ThemeTokens("),
        "{report}"
    );
}

#[test]
fn exports_a_theme_as_a_swift_file_for_the_library_or_a_project() {
    let temp = TempDir::new().unwrap();
    let theme = temp.path().join("brand.json");
    let project = temp.path().join("my-project");
    let (created, _, stderr) = run(xds().arg("create").arg(&project).args([
        "--name",
        "orbit",
        "--targets",
        "ios-swiftui",
        "--yes",
    ]));
    assert!(created.status.success(), "{stderr}");
    let version = env!("CARGO_PKG_VERSION");
    let file = serde_json::json!({ "version": version, "preset": "ocean" });
    fs::write(&theme, file.to_string()).unwrap();

    // Outside a project the constant is typed by the published library.
    let (output, stdout, stderr) = run(xds()
        .current_dir(temp.path())
        .args(["export-theme", "--format", "swift"])
        .arg(&theme));
    assert!(output.status.success(), "{stderr}");
    assert!(stdout.contains("\nimport XdsUI\n"), "{stdout}");
    assert!(
        stdout.contains("\npublic let brandTheme = ThemeTokens(\n"),
        "{stdout}"
    );
    assert!(stdout.contains("static let brand = brandTheme"), "{stdout}");
    assert!(!stdout.contains("acme"), "{stdout}");

    // In a project it is typed by the project's own module.
    let swift = temp.path().join("BrandTheme.swift");
    let (output, stdout, stderr) = run(xds()
        .current_dir(&project)
        .args(["--json", "export-theme", "--format", "swift", "--out"])
        .arg(&swift)
        .arg(&theme));
    assert!(output.status.success(), "{stderr}");
    let report: Value = serde_json::from_str(&stdout).unwrap();
    assert_eq!(report["source"], "project");
    let written = fs::read_to_string(&swift).unwrap();
    assert!(written.contains("\nimport OrbitUI\n"), "{written}");

    // Without --out and with --json, the file is in the result.
    let (output, stdout, stderr) = run(xds()
        .current_dir(&project)
        .args(["--json", "export-theme", "--format", "swift"])
        .arg(&theme));
    assert!(output.status.success(), "{stderr}");
    let report: Value = serde_json::from_str(&stdout).unwrap();
    assert!(
        report["swift"]
            .as_str()
            .unwrap()
            .contains("public let brandTheme = ThemeTokens("),
        "{report}"
    );
}

#[test]
fn checks_a_theme_from_a_project_or_the_embedded_release_without_applying_it() {
    let temp = TempDir::new().unwrap();
    let theme = temp.path().join("brand theme.json");
    let project = temp.path().join("my-project");
    let (created, _, stderr) =
        run(xds()
            .arg("create")
            .arg(&project)
            .args(["--targets", "web-react", "--yes"]));
    assert!(created.status.success(), "{stderr}");
    let check = |root: &Path| {
        run(xds()
            .current_dir(root)
            .args(["check-theme", "--json"])
            .arg(&theme))
    };
    let version = env!("CARGO_PKG_VERSION");
    let mut file = serde_json::json!({ "version": version, "preset": "ocean" });
    fs::write(&theme, file.to_string()).unwrap();
    for (dir, source) in [(temp.path(), "template"), (project.as_path(), "project")] {
        let (output, stdout, stderr) = check(dir);
        assert!(output.status.success(), "{stderr}");
        let report: Value = serde_json::from_str(&stdout).unwrap();
        assert_eq!(
            report,
            serde_json::json!({ "source": source, "version": version, "ok": true, "failures": [] })
        );
    }

    let palette = project.join("design/tokens/palette.json");
    let before = fs::read(&palette).unwrap();
    file["dark"] = serde_json::json!({ "color.text.primary": "{color.background.base}" });
    fs::write(&theme, file.to_string()).unwrap();
    let (output, stdout, stderr) = run(xds()
        .current_dir(temp.path())
        .args(["--json", "check-theme"])
        .arg(&theme)
        .arg("--project")
        .arg(&project));
    assert_eq!(output.status.code(), Some(1));
    assert!(stderr.is_empty(), "{stderr}");
    let report: Value = serde_json::from_str(&stdout).unwrap();
    assert_eq!(report["ok"], false);
    assert!(
        report["failures"]
            .as_array()
            .unwrap()
            .iter()
            .any(|s| s.as_str().unwrap().contains("(dark)"))
    );
    assert_eq!(fs::read(palette).unwrap(), before);

    // A versioned project must regenerate a missing or stale contract. Legacy projects
    // can derive it from their DTCG sources using the checker's release version.
    let contract = project.join("design/theme-contract.json");
    let mut data: Value = serde_json::from_slice(&fs::read(&contract).unwrap()).unwrap();
    data["version"] = "99.0.0".into();
    fs::write(&contract, data.to_string()).unwrap();
    let (output, _, stderr) = check(&project);
    assert_eq!(output.status.code(), Some(1));
    assert!(stderr.contains("requires xds 99.0.0"), "{stderr}");
    data["version"] = version.into();
    data["colors"]
        .as_object_mut()
        .unwrap()
        .shift_remove("color.glass.tint");
    fs::write(&contract, data.to_string()).unwrap();
    assert!(check(&project).2.contains("differs from the tokens"));
    fs::remove_file(&contract).unwrap();
    assert!(check(&project).2.contains("is missing"));
    let config = project.join("design/build.json");
    let mut old: Value = serde_json::from_slice(&fs::read(&config).unwrap()).unwrap();
    old.as_object_mut().unwrap().shift_remove("contractVersion");
    fs::write(&config, old.to_string()).unwrap();
    fs::write(
        &theme,
        serde_json::json!({ "version": version, "preset": "indigo" }).to_string(),
    )
    .unwrap();
    assert!(check(&project).0.status.success());

    fs::write(&theme, "{").unwrap();
    let (output, stdout, stderr) = check(temp.path());
    assert_eq!(output.status.code(), Some(1));
    assert_eq!(stdout, "");
    assert_eq!(
        serde_json::from_str::<Value>(&stderr).unwrap()["error"]["kind"],
        "error"
    );
}

fn srgb(hex: &str) -> Value {
    let digits = hex.strip_prefix('#').expect("hex color");
    let r = f64::from(u8::from_str_radix(&digits[0..2], 16).unwrap()) / 255.0;
    let g = f64::from(u8::from_str_radix(&digits[2..4], 16).unwrap()) / 255.0;
    let b = f64::from(u8::from_str_radix(&digits[4..6], 16).unwrap()) / 255.0;
    serde_json::json!({
        "colorSpace": "srgb",
        "components": [r, g, b],
        "alpha": 1.0,
        "hex": hex,
    })
}

fn sample_variants_manifest() -> Value {
    let version = env!("CARGO_PKG_VERSION");
    serde_json::json!({
        "schemaVersion": 1,
        "contractVersion": version,
        "extensionId": "example-shop",
        "tokens": {
            "light": {
                "color.promo.background": {
                    "$value": srgb("#b45309"),
                    "$description": "Promotional fill in light mode."
                },
                "color.promo.background-hover": { "$value": srgb("#92400e") },
                "color.promo.background-pressed": { "$value": srgb("#78350f") },
                "color.promo.text": { "$value": srgb("#ffffff") }
            },
            "dark": {
                "color.promo.background": { "$value": srgb("#fbbf24") },
                "color.promo.background-hover": { "$value": srgb("#f59e0b") },
                "color.promo.background-pressed": { "$value": srgb("#d97706") },
                "color.promo.text": { "$value": srgb("#111827") }
            },
            "darkContrast": {
                "color.promo.background": { "$value": srgb("#fde047") },
                "color.promo.background-hover": { "$value": srgb("#facc15") },
                "color.promo.background-pressed": { "$value": srgb("#eab308") }
            }
        },
        "components": {
            "Button": {
                "variants": {
                    "promotion": {
                        "description": "High-emphasis promotional action.",
                        "extends": "primary",
                        "appearance": {
                            "background": "{color.promo.background}",
                            "foreground": "{color.promo.text}",
                            "states": {
                                "hover": { "background": "{color.promo.background-hover}" },
                                "pressed": { "background": "{color.promo.background-pressed}" }
                            }
                        }
                    },
                    "ghost-danger": {
                        "description": "Low-emphasis destructive action.",
                        "extends": "ghost",
                        "appearance": {
                            "foreground": "{color.status.danger}",
                            "states": {
                                "hover": { "background": "{color.status.danger-subtle}" },
                                "pressed": { "background": "{color.status.danger-subtle}" }
                            }
                        }
                    }
                }
            }
        }
    })
}

#[test]
fn checks_and_exports_visual_variants_across_all_formats_and_clients() {
    let temp = TempDir::new().unwrap();
    let manifest_path = temp.path().join("xds.variants.json");
    fs::write(&manifest_path, sample_variants_manifest().to_string()).unwrap();

    // 1. Validate against all built-in presets outside a project.
    let (output, stdout, stderr) = run(xds()
        .current_dir(temp.path())
        .args(["--json", "check-variants", "--all-presets"])
        .arg(&manifest_path));
    assert!(output.status.success(), "{stdout}{stderr}");
    let checked: Value = serde_json::from_str(&stdout).unwrap();
    assert_eq!(checked["source"], "template");
    assert_eq!(checked["ok"], true);
    assert_eq!(checked["variants"].as_array().unwrap().len(), 2);

    // 2. Export all 8 formats outside a project (published library targets).
    let (output, stdout, stderr) = run(xds()
        .current_dir(temp.path())
        .args(["export-variants", "--format", "web", "--library", "svelte"])
        .arg(&manifest_path));
    assert!(output.status.success(), "{stderr}");
    assert!(
        stdout.contains("import type { CustomButtonVariant } from \"@xds/svelte\";"),
        "{stdout}"
    );
    assert!(stdout.contains("export const promotionButton:"), "{stdout}");
    assert!(!stdout.contains("acme"), "{stdout}");

    let (output, stdout, stderr) = run(xds()
        .current_dir(temp.path())
        .args(["export-variants", "--format", "css"])
        .arg(&manifest_path));
    assert!(output.status.success(), "{stderr}");
    assert!(stdout.contains("@layer xds.variants {"), "{stdout}");
    assert!(
        stdout.contains("--xds-ext-color-promo-background:"),
        "{stdout}"
    );
    assert!(stdout.contains("[data-contrast=\"more\"]"), "{stdout}");
    assert!(!stdout.contains("acme"), "{stdout}");

    let (output, stdout, stderr) = run(xds()
        .current_dir(temp.path())
        .args(["export-variants", "--format", "react-native"])
        .arg(&manifest_path));
    assert!(output.status.success(), "{stderr}");
    assert!(
        stdout.contains("import type { CustomButtonVariant } from \"@xds/react-native\";"),
        "{stdout}"
    );

    let (output, stdout, stderr) = run(xds()
        .current_dir(temp.path())
        .args([
            "export-variants",
            "--format",
            "compose",
            "--package",
            "com.example.shop",
        ])
        .arg(&manifest_path));
    assert!(output.status.success(), "{stderr}");
    assert!(stdout.contains("package com.example.shop\n"), "{stdout}");
    assert!(
        stdout.contains("import xds.tokens.ColorToken\n"),
        "{stdout}"
    );
    assert!(
        stdout.contains("import xds.ui.CustomButtonVariant\n"),
        "{stdout}"
    );
    assert!(stdout.contains("object XdsVariants {"), "{stdout}");

    let (output, stdout, stderr) = run(xds()
        .current_dir(temp.path())
        .args(["export-variants", "--format", "flutter"])
        .arg(&manifest_path));
    assert!(output.status.success(), "{stderr}");
    assert!(
        stdout.contains("import 'package:xds_ui/tokens.dart';"),
        "{stdout}"
    );
    assert!(
        stdout.contains("import 'package:xds_ui/xds_ui.dart';"),
        "{stdout}"
    );
    assert!(
        stdout.contains("abstract final class XdsVariants {"),
        "{stdout}"
    );

    let (output, stdout, stderr) = run(xds()
        .current_dir(temp.path())
        .args(["export-variants", "--format", "gpui"])
        .arg(&manifest_path));
    assert!(output.status.success(), "{stderr}");
    assert!(
        stdout.contains("use xds_ui::tokens::ColorToken;"),
        "{stdout}"
    );
    assert!(
        stdout.contains("use xds_ui::CustomButtonVariant;"),
        "{stdout}"
    );
    assert!(
        stdout.contains("pub const PROMOTION: CustomButtonVariant"),
        "{stdout}"
    );

    let (output, stdout, stderr) = run(xds()
        .current_dir(temp.path())
        .args(["export-variants", "--format", "swift"])
        .arg(&manifest_path));
    assert!(output.status.success(), "{stderr}");
    assert!(stdout.contains("import XdsUI\n"), "{stdout}");
    assert!(
        stdout.contains("static let promotion = CustomButtonVariant("),
        "{stdout}"
    );
    assert!(stdout.contains("public enum XdsVariants {"), "{stdout}");

    // 3. A2UI extended catalog requires a non-xds catalog ID and extends Button + IconButton.
    let (output, _, stderr) = run(xds()
        .current_dir(temp.path())
        .args(["a2ui", "catalog", "--variants"])
        .arg(&manifest_path)
        .args([
            "--catalog-id",
            "https://xds.studiocyf.app/a2ui/v1/custom.json",
        ]));
    assert_eq!(output.status.code(), Some(1));
    assert!(stderr.contains("built-in catalog namespace"), "{stderr}");

    let (output, stdout, stderr) = run(xds()
        .current_dir(temp.path())
        .args(["--json", "a2ui", "catalog", "--variants"])
        .arg(&manifest_path)
        .args([
            "--catalog-id",
            "https://shop.example.com/a2ui/v1/catalog.json",
        ]));
    assert!(output.status.success(), "{stderr}");
    let catalog: Value = serde_json::from_str(&stdout).unwrap();
    assert_eq!(
        catalog["catalogId"],
        "https://shop.example.com/a2ui/v1/catalog.json"
    );
    assert_eq!(
        catalog["x-xds-extension"]["variants"]["IconButton"],
        serde_json::json!(["promotion", "ghost-danger"])
    );

    // 4. Inspect commands (`tokens`, `contrast`, `components`) read manifest extensions cleanly.
    let (output, stdout, stderr) = run(xds()
        .current_dir(temp.path())
        .args(["--json", "tokens", "--tier", "extension", "--variants"])
        .arg(&manifest_path));
    assert!(output.status.success(), "{stderr}");
    let ext_tokens: Value = serde_json::from_str(&stdout).unwrap();
    assert_eq!(ext_tokens["tokens"].as_array().unwrap().len(), 4);
    assert_eq!(ext_tokens["tokens"][0]["tier"], "extension");

    let (output, stdout, stderr) = run(xds()
        .current_dir(temp.path())
        .args([
            "--json",
            "contrast",
            "color.promo.text",
            "color.promo.background",
            "--min",
            "4.5",
            "--variants",
        ])
        .arg(&manifest_path));
    assert!(output.status.success(), "{stdout}{stderr}");
    let contrast: Value = serde_json::from_str(&stdout).unwrap();
    assert_eq!(contrast["ok"], true);

    let (output, stdout, stderr) = run(xds()
        .current_dir(temp.path())
        .args(["--json", "components", "Button", "--variants"])
        .arg(&manifest_path));
    assert!(output.status.success(), "{stderr}");
    let comp: Value = serde_json::from_str(&stdout).unwrap();
    assert_eq!(
        comp["component"]["options"]["variant"],
        serde_json::json!(["primary", "secondary", "ghost", "danger"])
    );
    assert_eq!(
        comp["component"]["extensions"]["variants"]
            .as_array()
            .unwrap()
            .len(),
        2
    );

    // 5. `check-theme --variants` catches a theme change that breaks custom variant contrast.
    let bad_theme = temp.path().join("bad-theme.json");
    fs::write(
        &bad_theme,
        serde_json::json!({
            "version": env!("CARGO_PKG_VERSION"),
            "preset": "indigo",
            "light": {
                "color.status.danger": srgb("#fee2e2"),
                "color.status.danger-subtle": srgb("#fee2e2")
            }
        })
        .to_string(),
    )
    .unwrap();
    let (output, stdout, _) = run(xds()
        .current_dir(temp.path())
        .args(["--json", "check-theme", "--variants"])
        .arg(&manifest_path)
        .arg(&bad_theme));
    assert_eq!(output.status.code(), Some(1));
    let theme_report: Value = serde_json::from_str(&stdout).unwrap();
    assert_eq!(theme_report["ok"], false);
    assert!(
        theme_report["failures"]
            .as_array()
            .unwrap()
            .iter()
            .any(|msg| msg.as_str().unwrap().contains("Button.ghost-danger")),
        "{theme_report}"
    );
}

#[test]
fn create_with_variants_file_writes_manifest_and_doctor_verifies_it() {
    let temp = TempDir::new().unwrap();
    let manifest_path = temp.path().join("variants.json");
    fs::write(&manifest_path, sample_variants_manifest().to_string()).unwrap();

    let project = temp.path().join("orbit-app");
    let (output, stdout, stderr) = run(xds()
        .arg("create")
        .arg(&project)
        .args([
            "--name",
            "orbit",
            "--targets",
            "web-react",
            "--yes",
            "--variants-file",
        ])
        .arg(&manifest_path));
    assert!(output.status.success(), "{stdout}{stderr}");
    assert!(project.join("design/variants.json").is_file());

    // Inside the project, doctor validates design/variants.json and export uses project names.
    let (output, stdout, stderr) = run(xds().current_dir(&project).args(["--json", "doctor"]));
    assert!(output.status.success(), "{stdout}{stderr}");
    let report: Value = serde_json::from_str(&stdout).unwrap();
    let check = report["checks"]
        .as_array()
        .unwrap()
        .iter()
        .find(|c| c["name"] == "variants")
        .expect("variants check");
    assert_eq!(check["status"], "ok", "{report}");

    let (output, stdout, stderr) = run(xds().current_dir(&project).args([
        "export-variants",
        "--format",
        "css",
        "design/variants.json",
    ]));
    assert!(output.status.success(), "{stderr}");
    assert!(
        stdout.contains("--orbit-ext-color-promo-background:"),
        "{stdout}"
    );
    assert!(!stdout.contains("@layer"), "{stdout}");
}

#[test]
fn init_variants_scaffolds_a_manifest_that_passes_check_variants() {
    let dir = tempfile::tempdir().expect("tempdir");

    // Dry-run validates and writes nothing.
    let (output, stdout, stderr) = run(xds()
        .args([
            "--json",
            "init-variants",
            "--yes",
            "--dry-run",
            "--components",
            "button,badge,banner,text,card,chip,tooltip",
            "--preset",
            "amber",
            "--project",
        ])
        .arg(dir.path()));
    assert!(output.status.success(), "{stdout}{stderr}");
    let dry: Value = serde_json::from_str(&stdout).unwrap();
    assert_eq!(dry["dryRun"], true);
    assert_eq!(dry["checked"], true);
    assert!(!dir.path().join("xds.variants.json").exists());

    // Every starter preset with all 7 components passes `check-variants --all-presets --strict`.
    for preset in ["amber", "emerald", "crimson", "cobalt"] {
        let out_file = dir.path().join(format!("{preset}.variants.json"));
        let (output, stdout, stderr) = run(xds()
            .args([
                "--json",
                "init-variants",
                "--yes",
                "--components",
                "button,badge,banner,text,card,chip,tooltip",
                "--preset",
                preset,
                "--out",
            ])
            .arg(&out_file)
            .arg("--project")
            .arg(dir.path()));
        assert!(output.status.success(), "{preset}: {stdout}{stderr}");
        let res: Value = serde_json::from_str(&stdout).unwrap();
        assert_eq!(res["checked"], true, "{preset}: {res}");
        assert!(out_file.is_file());

        let (check_out, check_stdout, check_stderr) = run(xds()
            .args(["check-variants", "--all-presets", "--strict"])
            .arg(&out_file));
        assert!(
            check_out.status.success(),
            "{preset} failed --all-presets --strict: {check_stdout}{check_stderr}"
        );
    }

    // Refuses to overwrite without --force.
    let existing = dir.path().join("amber.variants.json");
    let (output, _, _) = run(xds()
        .args(["init-variants", "--yes", "--out"])
        .arg(&existing)
        .arg("--project")
        .arg(dir.path()));
    assert!(!output.status.success());
}
