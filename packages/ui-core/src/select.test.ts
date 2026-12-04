import assert from "node:assert/strict";
import { test } from "node:test";
import { orderedValues, selectedLabels } from "./select.ts";

const DAYS = [
  { value: "mon", label: "Monday" },
  { value: "tue", label: "Tuesday" },
  { value: "wed", label: "Wednesday" },
] as const;

test("a select with several chosen shows their labels in the options' order", () => {
  assert.equal(selectedLabels(DAYS, ["wed", "mon"]), "Monday, Wednesday");
  assert.equal(selectedLabels(DAYS, ["tue"]), "Tuesday");
});

test("with none chosen the field has no text, for the placeholder", () => {
  assert.equal(selectedLabels(DAYS, []), undefined);
  // A value no option has is not shown.
  assert.equal(selectedLabels(DAYS, ["sun" as "mon"]), undefined);
});

test("the values are reported in the options' order, without one no option has", () => {
  assert.deepEqual(orderedValues(DAYS, ["wed", "mon"]), ["mon", "wed"]);
  assert.deepEqual(orderedValues(DAYS, ["sun" as "mon", "tue"]), ["tue"]);
});
