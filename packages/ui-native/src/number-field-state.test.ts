import assert from "node:assert/strict";
import { test } from "node:test";
import { parseNumberField, stepNumberField } from "./number-field-state.ts";
test("number edits distinguish empty, incomplete, localized and invalid values", () => {
  assert.equal(parseNumberField("", "en-US"), null);
  assert.equal(parseNumberField("   ", "en-US"), null);
  assert.equal(parseNumberField("-", "en-US"), undefined);
  assert.equal(parseNumberField("1.", "en-US"), 1);
  assert.equal(parseNumberField(" 42 ", "en-US"), 42);
  assert.equal(parseNumberField("1,5", "de-DE"), 1.5);
  assert.equal(parseNumberField("1 234,5", "fr-FR"), 1234.5);
  assert.equal(parseNumberField("1\u202f234,5", "fr-FR"), 1234.5);
  assert.equal(parseNumberField("1\u00a0234,5", "fr-FR"), 1234.5);
  assert.equal(parseNumberField("1 2", "en-US"), undefined);
  assert.equal(parseNumberField("\u221212,5", "sv-SE"), -12.5);
  assert.equal(parseNumberField("\u22127", "en-US"), -7);
  assert.equal(Object.is(parseNumberField("-0", "en-US"), 0), true);
  assert.equal(parseNumberField("12abc", "en-US"), undefined);
  assert.equal(parseNumberField("Infinity", "en-US"), undefined);
});
// behavior: NumberField.readsSeparators
test("a separator of thousands counts only where it groups them", () => {
  for (const text of ["1,5", "3,14", "1,2345", "1234,567", ",500", "1,,000", "1.5,000", "1,"]) {
    assert.equal(parseNumberField(text, "en-US"), undefined, text);
  }
  assert.equal(parseNumberField("1.5", "de-DE"), undefined);
  assert.equal(parseNumberField("1,2.3", "de-DE"), undefined);
  assert.equal(parseNumberField("1 5", "fr-FR"), undefined);
  assert.equal(parseNumberField("1,500", "en-US"), 1500);
  assert.equal(parseNumberField("-12,345,678.25", "en-US"), -12345678.25);
  assert.equal(parseNumberField("1.234,5", "de-DE"), 1234.5);
  // India groups by two above the thousands.
  assert.equal(parseNumberField("12,34,567", "en-IN"), 1234567);
});
test("stepping initializes an empty field, rounds decimal tails and stops at bounds", () => {
  assert.equal(stepNumberField(null, 1, 0.1, 1, 3), 1);
  assert.equal(stepNumberField(0.1, 1, 0.2), 0.3);
  assert.equal(stepNumberField(3, 1, 0.1, 0, 3), 3);
  assert.equal(stepNumberField(-2, -1, 0.1, -2, 3), -2);
});
