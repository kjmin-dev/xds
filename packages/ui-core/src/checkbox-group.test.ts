import assert from "node:assert/strict";
import { test } from "node:test";
import { checkboxGroupValues } from "./checkbox-group.ts";
test("checkbox groups return unique option order and remove unchecked values", () => {
  const options = [
    { value: "a", label: "A" },
    { value: "b", label: "B" },
  ];
  assert.deepEqual(checkboxGroupValues(options, ["b", "b", "unknown"], "a", true), ["a", "b"]);
  assert.deepEqual(checkboxGroupValues(options, ["a", "b"], "a", false), ["b"]);
});
