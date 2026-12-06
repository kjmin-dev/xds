import assert from "node:assert/strict";
import { test } from "node:test";
import { contextMenuActions, opensContextMenu } from "./menuTrigger.ts";

test("a control held for a menu offers one action, named as the menu is, that opens it", () => {
  assert.deepEqual(contextMenuActions("File actions"), [
    { name: "longpress", label: "File actions" },
  ]);
});

test("the trigger keeps its own actions, and only one opens the menu", () => {
  assert.deepEqual(
    contextMenuActions("File actions", [
      { name: "activate" },
      { name: "longpress", label: "Preview" },
      { name: "archive", label: "Archive" },
    ]),
    [
      { name: "activate" },
      { name: "archive", label: "Archive" },
      { name: "longpress", label: "File actions" },
    ],
  );
});

test("only the long press action opens the menu", () => {
  assert.equal(opensContextMenu("longpress"), true);
  assert.equal(opensContextMenu("activate"), false);
  assert.equal(opensContextMenu("archive"), false);
});
