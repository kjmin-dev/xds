import assert from "node:assert/strict";
import { test } from "node:test";
import { toggleGroupValues } from "./toggle-group.ts";

const OPTIONS = [
  { value: "bold", label: "Bold" },
  { value: "italic", label: "Italic" },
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
