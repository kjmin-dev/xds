import assert from "node:assert/strict";
import { test } from "node:test";
import { nextToggleValues, normalizeToggleValues } from "./toggleGroupValues.ts";

const OPTIONS = [
  { value: "bold", label: "Bold" },
  { value: "italic", label: "Italic" },
  { value: "underline", label: "Underline", disabled: true },
  { value: "code", label: "Code" },
] as const;

test("normalizeToggleValues filters unknown items, preserves options order, and respects multiple", () => {
  assert.deepEqual(normalizeToggleValues(OPTIONS, ["code", "bold", "code"], true), [
    "bold",
    "code",
  ]);
  assert.deepEqual(normalizeToggleValues(OPTIONS, ["code", "bold"], false), ["bold"]);
  assert.deepEqual(normalizeToggleValues(OPTIONS, [], true), []);
});

test("nextToggleValues supports deselecting all items in single mode", () => {
  assert.deepEqual(nextToggleValues(OPTIONS, [], "italic", false), ["italic"]);
  assert.deepEqual(nextToggleValues(OPTIONS, ["italic"], "italic", false), []);
  assert.deepEqual(nextToggleValues(OPTIONS, ["italic"], "bold", false), ["bold"]);
});

test("nextToggleValues toggles items in options order in multiple mode and skips disabled items", () => {
  assert.deepEqual(nextToggleValues(OPTIONS, ["code"], "bold", true), ["bold", "code"]);
  assert.deepEqual(nextToggleValues(OPTIONS, ["bold", "code"], "bold", true), ["code"]);
  assert.deepEqual(nextToggleValues(OPTIONS, ["bold"], "underline", true), ["bold"]);
});
