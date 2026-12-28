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

test("the chosen values are gone through once, however many options there are", () => {
  // An app's list may be a proxy that answers for each item it is asked for, such as Svelte's
  // `$state`, where a search of it for every option takes a second in a long list.
  const options = Array.from({ length: 100 }, (_, index) => ({
    value: `option-${index}`,
    label: `Option ${index}`,
  }));
  let reads = 0;
  const values = new Proxy(
    options.map((option) => option.value),
    {
      get(target, key, receiver) {
        if (typeof key === "string" && /^\d+$/.test(key)) reads++;
        return Reflect.get(target, key, receiver);
      },
    },
  );
  assert.equal(orderedValues(options, values).length, 100);
  assert.equal(reads, 100);
  assert.equal(selectedLabels(options, values)?.split(", ").length, 100);
  assert.equal(reads, 200);
});
