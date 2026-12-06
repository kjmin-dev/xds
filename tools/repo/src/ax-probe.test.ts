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
    assert.deepEqual(
      parseAxArgs([
        "--app",
        "acme",
        "--interactive-only",
        "--max-depth",
        "12",
        "--wait-ms",
        "500",
        "--press",
        "Delete a draft",
        "--observe-ms",
        "750",
      ]),
      {
        app: "acme",
        json: false,
        interactiveOnly: true,
        maxDepth: 12,
        waitMs: 500,
        press: "Delete a draft",
        observeMs: 750,
        help: false,
      },
    );
    assert.deepEqual(parseAxArgs(["--pid", "4242", "--json"]), {
      pid: 4242,
      json: true,
      interactiveOnly: false,
      maxDepth: 24,
      waitMs: 350,
      observeMs: 1000,
      help: false,
    });
    assert.equal(parseAxArgs(["--help"]).help, true);
    assert.throws(() => parseAxArgs([]), /Provide either --app/);
    assert.throws(() => parseAxArgs(["--pid", "abc"]), /positive integer/);
    assert.throws(() => parseAxArgs(["--wait-ms", "-1"]), /non-negative integer/);
    assert.throws(() => parseAxArgs(["--observe-ms", "nope"]), /non-negative integer/);
    assert.throws(() => parseAxArgs(["--press"]), /control name/);
    assert.throws(() => parseAxArgs(["--unknown"]), /Unknown option/);
  });

  test("detects unnamed interactive nodes, dialogs (including AXApplicationDialog), and ignores macOS chrome buttons", () => {
    const root: AxNode = {
      role: "AXWindow",
      title: "Acme — Design preview",
      children: [
        { role: "AXButton", subrole: "AXCloseButton", enabled: true, children: [] },
        { role: "AXButton", subrole: "AXMinimizeButton", enabled: true, children: [] },
        { role: "AXButton", subrole: "AXFullScreenButton", enabled: true, children: [] },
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
          role: "AXGroup",
          subrole: "AXApplicationDialog",
          title: "Delete the weekly report?",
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
    assert.equal(analysis.totalNodes, 9);
    assert.equal(analysis.interactiveNodes, 2);
    assert.equal(analysis.dialogNodes, 3);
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
      pressed: "Delete a draft",
      events: [
        {
          notification: "AXAnnouncementRequested",
          role: "AXWindow",
          subrole: "AXStandardWindow",
          announcement: "The draft was deleted.",
          priority: 50,
        },
      ],
    };
    const report = formatAxReport(payload, { interactiveOnly: true });
    assert.match(report, /App: acme \(pid 1001\)/);
    assert.match(report, /Anomalies \(2\):/);
    assert.match(report, /Pressed: "Delete a draft" \(1 event\(s\)\)/);
    assert.match(report, /announcement="The draft was deleted\." priority=50/);
    assert.match(report, /AXButton \[title="Share", focused, expanded=false\]/);
    assert.doesNotMatch(report, /AXCloseButton/);
  });
});
