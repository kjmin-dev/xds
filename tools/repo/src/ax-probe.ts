// Live macOS NSAccessibility (AXUIElement) bridge inspector for the four desktop clients
// (GPUI, Compose desktop, Electron, and Tauri).
//
//   node tools/repo/src/ax-probe.ts --app acme [--interactive-only] [--json] [--max-depth 24]
//   node tools/repo/src/ax-probe.ts --pid 12345 [--press "Delete a draft"] [--observe-ms 1000]

import { execFileSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export interface AxNode {
  role: string;
  subrole?: string | null;
  roleDescription?: string | null;
  title?: string | null;
  description?: string | null;
  value?: string | null;
  help?: string | null;
  enabled?: boolean | null;
  focused?: boolean | null;
  expanded?: boolean | null;
  modal?: boolean | null;
  selected?: boolean | null;
  children: AxNode[];
}

export interface AxObservedEvent {
  notification: string;
  role: string;
  subrole?: string | null;
  name?: string | null;
  announcement?: string | null;
  priority?: number | null;
}

export interface AxProbePayload {
  pid: number;
  appName: string;
  windowTitle?: string | null;
  root: AxNode;
  pressed?: string | null;
  events?: AxObservedEvent[] | null;
}

export interface AxCliOptions {
  pid?: number;
  app?: string;
  json: boolean;
  interactiveOnly: boolean;
  maxDepth: number;
  waitMs: number;
  press?: string;
  observeMs: number;
  help: boolean;
}

export interface AxIssue {
  kind: "unnamed-interactive" | "unnamed-dialog";
  role: string;
  subrole?: string;
  path: string;
}

export interface AxAnalysis {
  totalNodes: number;
  interactiveNodes: number;
  dialogNodes: number;
  modalDialogNodes: number;
  focusedNode: { role: string; name: string; path: string } | null;
  issues: AxIssue[];
}

const INTERACTIVE_ROLES = new Set([
  "AXButton",
  "AXCheckBox",
  "AXComboBox",
  "AXDisclosureTriangle",
  "AXIncrementor",
  "AXLink",
  "AXMenuButton",
  "AXMenuItem",
  "AXPopUpButton",
  "AXRadioButton",
  "AXSlider",
  "AXTab",
  "AXTextArea",
  "AXTextField",
]);

// macOS native window traffic-light buttons are OS-owned chrome without client-supplied titles.
const WINDOW_CHROME_SUBROLES = new Set([
  "AXCloseButton",
  "AXFullScreenButton",
  "AXMinimizeButton",
  "AXZoomButton",
]);

function isWindowChromeButton(node: AxNode): boolean {
  return (
    node.role === "AXButton" &&
    typeof node.subrole === "string" &&
    WINDOW_CHROME_SUBROLES.has(node.subrole)
  );
}

function isDialogNode(node: AxNode): boolean {
  return (
    node.role === "AXSheet" ||
    node.role === "AXDialog" ||
    node.subrole === "AXDialog" ||
    node.subrole === "AXApplicationDialog" ||
    node.subrole === "AXSystemDialog"
  );
}

export function nodeAccessibleName(node: AxNode): string {
  const name = (node.title ?? node.description ?? "").trim();
  return name;
}

export function parseAxArgs(argv: readonly string[]): AxCliOptions {
  const options: AxCliOptions = {
    json: false,
    interactiveOnly: false,
    maxDepth: 24,
    waitMs: 350,
    observeMs: 1000,
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      options.help = true;
    } else if (arg === "--json") {
      options.json = true;
    } else if (arg === "--interactive-only") {
      options.interactiveOnly = true;
    } else if (arg === "--pid") {
      const next = argv[++i];
      const parsed = Number(next);
      if (!next || !Number.isInteger(parsed) || parsed <= 0) {
        throw new Error("--pid requires a positive integer");
      }
      options.pid = parsed;
    } else if (arg === "--app") {
      const next = argv[++i];
      if (!next) throw new Error("--app requires an application name");
      options.app = next;
    } else if (arg === "--max-depth") {
      const next = argv[++i];
      const parsed = Number(next);
      if (!next || !Number.isInteger(parsed) || parsed <= 0) {
        throw new Error("--max-depth requires a positive integer");
      }
      options.maxDepth = parsed;
    } else if (arg === "--wait-ms") {
      const next = argv[++i];
      const parsed = Number(next);
      if (!next || !Number.isInteger(parsed) || parsed < 0) {
        throw new Error("--wait-ms requires a non-negative integer");
      }
      options.waitMs = parsed;
    } else if (arg === "--press") {
      const next = argv[++i];
      if (!next) throw new Error("--press requires a control name");
      options.press = next;
    } else if (arg === "--observe-ms") {
      const next = argv[++i];
      const parsed = Number(next);
      if (!next || !Number.isInteger(parsed) || parsed < 0) {
        throw new Error("--observe-ms requires a non-negative integer");
      }
      options.observeMs = parsed;
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }
  if (!options.help && options.pid === undefined && !options.app) {
    throw new Error("Provide either --app <name> or --pid <pid>");
  }
  return options;
}

export function analyzeAxTree(root: AxNode): AxAnalysis {
  let totalNodes = 0;
  let interactiveNodes = 0;
  let dialogNodes = 0;
  let modalDialogNodes = 0;
  let focusedNode: AxAnalysis["focusedNode"] = null;
  const issues: AxIssue[] = [];

  function visit(node: AxNode, path: string): void {
    totalNodes += 1;
    const name = nodeAccessibleName(node);
    const label = name ? `${node.role}("${name}")` : node.role;
    const currentPath = path ? `${path} > ${label}` : label;

    if (node.focused) {
      focusedNode = { role: node.role, name, path: currentPath };
    }
    if (INTERACTIVE_ROLES.has(node.role) && !isWindowChromeButton(node)) {
      interactiveNodes += 1;
      if (!name) {
        issues.push({
          kind: "unnamed-interactive",
          role: node.role,
          subrole: node.subrole ?? undefined,
          path: currentPath,
        });
      }
    }
    if (isDialogNode(node)) {
      dialogNodes += 1;
      if (node.modal) modalDialogNodes += 1;
      if (!name) {
        issues.push({
          kind: "unnamed-dialog",
          role: node.role,
          subrole: node.subrole ?? undefined,
          path: currentPath,
        });
      }
    }
    for (const child of node.children) {
      visit(child, currentPath);
    }
  }

  visit(root, "");
  return {
    totalNodes,
    interactiveNodes,
    dialogNodes,
    modalDialogNodes,
    focusedNode,
    issues,
  };
}

export function formatAxReport(
  payload: AxProbePayload,
  options: { interactiveOnly?: boolean } = {},
): string {
  const analysis = analyzeAxTree(payload.root);
  const lines: string[] = [
    `App: ${payload.appName} (pid ${payload.pid})`,
    `Window: ${payload.windowTitle ?? "(untitled)"}`,
    `Nodes: ${analysis.totalNodes} total, ${analysis.interactiveNodes} interactive, ${analysis.dialogNodes} dialog(s) (${analysis.modalDialogNodes} modal)`,
    `Focused: ${
      analysis.focusedNode
        ? `${analysis.focusedNode.role} ${analysis.focusedNode.name ? `"${analysis.focusedNode.name}"` : "(unnamed)"}`
        : "(none)"
    }`,
  ];

  if (analysis.issues.length === 0) {
    lines.push("Anomalies: none");
  } else {
    lines.push(`Anomalies (${analysis.issues.length}):`);
    for (const issue of analysis.issues) {
      lines.push(`  - [${issue.kind}] ${issue.path}`);
    }
  }

  if (payload.pressed) {
    const events = payload.events ?? [];
    lines.push(`Pressed: "${payload.pressed}" (${events.length} event(s))`);
    for (const event of events) {
      const target = `${event.role}${event.subrole ? `:${event.subrole}` : ""}`;
      const detail = event.announcement
        ? `announcement=${JSON.stringify(event.announcement)}${event.priority !== null && event.priority !== undefined ? ` priority=${event.priority}` : ""}`
        : event.name
          ? `name=${JSON.stringify(event.name)}`
          : "";
      lines.push(`  - ${event.notification} ${target}${detail ? ` (${detail})` : ""}`);
    }
  }

  lines.push("");
  lines.push("Tree:");
  function dump(node: AxNode, depth: number): void {
    const show =
      !options.interactiveOnly ||
      (INTERACTIVE_ROLES.has(node.role) && !isWindowChromeButton(node)) ||
      isDialogNode(node);
    if (show) {
      const attrs: string[] = [];
      if (node.subrole) attrs.push(`subrole=${node.subrole}`);
      if (node.title) attrs.push(`title=${JSON.stringify(node.title)}`);
      if (node.description) attrs.push(`desc=${JSON.stringify(node.description)}`);
      if (node.value) attrs.push(`value=${JSON.stringify(node.value)}`);
      if (node.enabled === false) attrs.push("disabled");
      if (node.focused) attrs.push("focused");
      if (node.expanded !== null && node.expanded !== undefined) {
        attrs.push(`expanded=${String(node.expanded)}`);
      }
      if (node.modal) attrs.push("modal");
      if (node.selected) attrs.push("selected");
      const indent = "  ".repeat(depth);
      lines.push(`${indent}${node.role}${attrs.length > 0 ? ` [${attrs.join(", ")}]` : ""}`);
    }
    for (const child of node.children) {
      dump(child, show ? depth + 1 : depth);
    }
  }
  dump(payload.root, 0);
  return lines.join("\n");
}

function usage(): string {
  return [
    "Usage: node tools/repo/src/ax-probe.ts (--app <name> | --pid <pid>) [options]",
    "",
    "Options:",
    "  --app <name>        Match a running macOS app by name or executable (e.g. acme, MainKt, Acme, acme-desktop-tauri)",
    "  --pid <pid>         Inspect a specific process ID",
    "  --interactive-only  Print only interactive controls and dialogs in the tree dump",
    "  --max-depth <n>     Maximum AX tree depth to walk (default: 24)",
    "  --wait-ms <n>       Warmup retry wait in ms for lazy AX bridges (default: 350)",
    "  --press <name>      Invoke AXPress on a named control and record live AXObserver events",
    "  --observe-ms <n>    Duration in ms to observe AX events after --press (default: 1000)",
    "  --json              Emit raw JSON payload plus analysis summary",
    "  -h, --help          Show this help message",
  ].join("\n");
}

function main(): void {
  let options: AxCliOptions;
  try {
    options = parseAxArgs(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    console.error(usage());
    process.exit(1);
  }
  if (options.help) {
    console.log(usage());
    return;
  }
  if (process.platform !== "darwin") {
    console.error("ax-probe.ts inspects macOS NSAccessibility (AXUIElement) and requires macOS.");
    process.exit(1);
  }

  const here = dirname(fileURLToPath(import.meta.url));
  const swiftScript = join(here, "ax-probe.swift");
  const swiftArgs = [
    swiftScript,
    "--max-depth",
    String(options.maxDepth),
    "--wait-ms",
    String(options.waitMs),
  ];
  if (options.pid !== undefined) {
    swiftArgs.push("--pid", String(options.pid));
  } else if (options.app) {
    swiftArgs.push("--app", options.app);
  }
  if (options.press) {
    swiftArgs.push("--press", options.press, "--observe-ms", String(options.observeMs));
  }

  let raw: string;
  try {
    raw = execFileSync("swift", swiftArgs, {
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      stdio: ["ignore", "pipe", "inherit"],
    });
  } catch (error) {
    const status = (error as { status?: number }).status ?? 1;
    process.exit(status);
  }

  const payload = JSON.parse(raw) as AxProbePayload;
  if (options.json) {
    console.log(JSON.stringify({ ...payload, analysis: analyzeAxTree(payload.root) }, null, 2));
  } else {
    console.log(formatAxReport(payload, { interactiveOnly: options.interactiveOnly }));
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main();
}
