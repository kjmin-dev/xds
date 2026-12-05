import assert from "node:assert/strict";
import { test } from "node:test";
import { parseNumberField, stepNumberField } from "./number-field-state.ts";
test("number edits distinguish empty, incomplete, localized and invalid values", () => {
  assert.equal(parseNumberField("", "en-US"), null);
  assert.equal(parseNumberField("-", "en-US"), undefined);
  assert.equal(parseNumberField("1.", "en-US"), 1);
  assert.equal(parseNumberField("1,5", "de-DE"), 1.5);
  assert.equal(parseNumberField("12abc", "en-US"), undefined);
  assert.equal(parseNumberField("Infinity", "en-US"), undefined);
});
test("stepping initializes an empty field, rounds decimal tails and stops at bounds", () => {
  assert.equal(stepNumberField(null, 1, 0.1, 1, 3), 1);
  assert.equal(stepNumberField(0.1, 1, 0.2), 0.3);
  assert.equal(stepNumberField(3, 1, 0.1, 0, 3), 3);
  assert.equal(stepNumberField(-2, -1, 0.1, -2, 3), -2);
});
