import assert from "node:assert/strict";
import { test } from "node:test";
import { nativeSelectDefault } from "./native-select.ts";

test("starts on its placeholder, or on the first option that can be chosen", () => {
  const options = [
    { value: "a", label: "A", disabled: true },
    { value: "b", label: "B" },
  ];
  assert.equal(nativeSelectDefault(options, "Choose"), "");
  assert.equal(nativeSelectDefault(options, undefined), "b");
  assert.equal(nativeSelectDefault([], undefined), "");
});
