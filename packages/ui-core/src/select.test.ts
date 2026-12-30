import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createOptionScroller,
  listedOptions,
  optionGroupId,
  optionGroupProps,
  optionLines,
  optionSections,
  orderedValues,
  pageLineValue,
  revealOptionLine,
  selectedLabels,
} from "./select.ts";
import type { RowScroller } from "./virtual-rows.ts";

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

const PLACES = listedOptions([
  { value: "any", label: "Anywhere", heading: "not a name" },
  { value: "seoul", label: "Seoul", group: "Asia", description: "Asia's largest" },
  { value: "berlin", label: "Berlin", group: "Europe", disabled: true },
  { value: "busan", label: "Busan", group: "Asia" },
]);
const LINES = optionLines(PLACES);

test("a list has a line for each option, and one for the name over each group", () => {
  assert.deepEqual(
    LINES.map((line) => ("heading" in line ? line.heading : `${line.index} ${line.option.label}`)),
    ["0 Anywhere", "Asia", "1 Seoul", "2 Busan", "Europe", "3 Berlin"],
  );
  assert.deepEqual(
    LINES.map((line) => "description" in line && line.description !== undefined),
    [false, false, true, false, false, false],
  );
});

test("the lines drawn are in the group they belong to, whose name may be out of view", () => {
  const sections = optionSections(LINES.slice(2));
  assert.deepEqual(
    sections.map(({ label, named, rows }) => [label, named, rows.map((row) => row.index)]),
    [
      ["Asia", undefined, [1, 2]],
      ["Europe", 3, [3]],
    ],
  );
  assert.deepEqual(optionGroupProps("field", sections[0] as (typeof sections)[0]), {
    role: "group",
    "aria-label": "Asia",
  });
  assert.deepEqual(optionGroupProps("field", sections[1] as (typeof sections)[1]), {
    role: "group",
    "aria-labelledby": optionGroupId("field", 3),
  });
  // One that stands apart is in no group's section, nor in that of the options without one.
  const apart = optionSections(optionLines(PLACES.slice(0, 1)), () => true);
  assert.notEqual(apart[0]?.key, optionSections(LINES)[0]?.key);
});

/** A scroller that is asked for a row, and knows no more than which. */
const asked = (page: number) => {
  const rows: number[] = [];
  const scroller: RowScroller = {
    ...createOptionScroller(),
    reveal: ({ index }) => rows.push(index),
    page: (index) => {
      rows.push(index);
      return page;
    },
  };
  return { rows, scroller };
};

test("an option is found past the names over it, and the first brings its name", () => {
  const { rows, scroller } = asked(0);
  for (const index of [0, 1, 2, 3]) revealOptionLine(scroller, LINES, { index });
  assert.deepEqual(rows, [0, 2, 3, 5]);
  const named = optionLines(PLACES.slice(1));
  revealOptionLine(scroller, named, { index: 0 });
  assert.equal(rows.at(-1), 0);
});

test("a page key stops at an option that can be chosen, not at a name", () => {
  // Down from Seoul to the name of Europe: past it is one that cannot be chosen, so back.
  const down = asked(4);
  assert.equal(pageLineValue(down.scroller, LINES, "seoul", 1), "busan");
  assert.equal(down.rows[0], 2);
  assert.equal(pageLineValue(asked(1).scroller, LINES, "busan", -1), "any");
  assert.equal(pageLineValue(asked(5).scroller, LINES, null, 1), "busan");
});
