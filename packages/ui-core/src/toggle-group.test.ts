import assert from "node:assert/strict";
import { test } from "node:test";
import { toggleGroupNextValues, toggleGroupTabStop, toggleGroupValues } from "./toggle-group.ts";

const OPTIONS = [
  { value: "bold", label: "Bold" },
  { value: "italic", label: "Italic", disabled: true },
  { value: "underline", label: "Underline" },
] as const;

test("toggleGroupValues keeps values in options order and filters unknown entries", () => {
  assert.deepEqual(toggleGroupValues(OPTIONS, ["underline", "bold", "missing" as "bold"], true), [
    "bold",
    "underline",
  ]);
});

test("toggleGroupValues caps single-selection groups to at most one value", () => {
  assert.deepEqual(toggleGroupValues(OPTIONS, ["underline", "bold"], false), ["bold"]);
  assert.deepEqual(toggleGroupValues(OPTIONS, [], false), []);
});

test("toggleGroupNextValues toggles single and multiple selections in stable options order", () => {
  assert.deepEqual(toggleGroupNextValues(OPTIONS, ["bold"], "underline", true), [
    "bold",
    "underline",
  ]);
  assert.deepEqual(toggleGroupNextValues(OPTIONS, ["bold", "underline"], "bold", true), [
    "underline",
  ]);
  assert.deepEqual(toggleGroupNextValues(OPTIONS, ["bold"], "underline", false), ["underline"]);
  assert.deepEqual(toggleGroupNextValues(OPTIONS, ["bold"], "bold", false), []);
});

test("toggleGroupTabStop prefers focused, then active, then first enabled option", () => {
  assert.equal(toggleGroupTabStop(OPTIONS, ["bold"], "underline"), "underline");
  assert.equal(toggleGroupTabStop(OPTIONS, ["underline"], "italic"), "underline");
  assert.equal(toggleGroupTabStop(OPTIONS, [], undefined), "bold");
  assert.equal(toggleGroupTabStop(OPTIONS, ["bold"], "bold", true), undefined);
});
