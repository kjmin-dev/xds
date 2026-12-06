import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  analyzeAxTree,
  formatAxReport,
  parseAxArgs,
  type AxNode,
  type AxProbePayload,
} from "./ax-probe.ts";

describe("ax-probe", () => {
  test("parses CLI arguments and rejects invalid input", () => {
    assert.deepEqual(parseAxArgs(["--app", "acme", "--interactive-only", "--max-depth", "12"]), {
      app: "acme",
      json: false,
      interactiveOnly: true,
      maxDepth: 12,
      help: false,
    });
    assert.deepEqual(parseAxArgs(["--pid", "4242", "--json"]), {
      pid: 4242,
      json: true,
      interactiveOnly: false,
      maxDepth: 16,
      help: false,
    });
    assert.equal(parseAxArgs(["--help"]).help, true);
    assert.throws(() => parseAxArgs([]), /Provide either --app/);
    assert.throws(() => parseAxArgs(["--pid", "abc"]), /positive integer/);
    assert.throws(() => parseAxArgs(["--unknown"]), /Unknown option/);
  });

  test("detects unnamed interactive nodes, unnamed dialogs, modal dialogs, and focused node", () => {
    const root: AxNode = {
      role: "AXWindow",
      title: "Acme — Design preview",
      children: [
        {
          role: "AXButton",
          title: "Share",
          expanded: false,
          enabled: true,
          focused: true,
          children: [],
        },
        {
          role: "AXButton",
          enabled: true,
          children: [],
        },
        {
          role: "AXWindow",
          subrole: "AXDialog",
          title: "Confirm action",
          modal: true,
          children: [],
        },
        {
          role: "AXWindow",
          subrole: "AXDialog",
          children: [],
        },
      ],
    };

    const analysis = analyzeAxTree(root);
    assert.equal(analysis.totalNodes, 5);
    assert.equal(analysis.interactiveNodes, 2);
    assert.equal(analysis.dialogNodes, 2);
    assert.equal(analysis.modalDialogNodes, 1);
    assert.deepEqual(analysis.focusedNode, {
      role: "AXButton",
      name: "Share",
      path: 'AXWindow("Acme — Design preview") > AXButton("Share")',
    });
    assert.equal(analysis.issues.length, 2);
    assert.equal(analysis.issues[0]?.kind, "unnamed-interactive");
    assert.equal(analysis.issues[1]?.kind, "unnamed-dialog");

    const payload: AxProbePayload = {
      pid: 1001,
      appName: "acme",
      windowTitle: "Acme — Design preview",
      root,
    };
    const report = formatAxReport(payload, { interactiveOnly: true });
    assert.match(report, /App: acme \(pid 1001\)/);
    assert.match(report, /Anomalies \(2\):/);
    assert.match(report, /AXButton \[title="Share", focused, expanded=false\]/);
  });
});
