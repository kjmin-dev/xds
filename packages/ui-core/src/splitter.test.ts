import assert from "node:assert/strict";
import test from "node:test";
import { splitterOptions } from "./splitter.ts";

test("normalizes sizes against adjacent constraints, including invalid and missing values", () => {
  const base = {
    label: "Files",
    panels: [
      { id: "a:b", children: "", minSize: 20 },
      { id: "b", children: "", maxSize: 60 },
    ],
  };
  assert.deepEqual(splitterOptions({ ...base, sizes: [0, 100] }).size, [40, 60]);
  assert.deepEqual(splitterOptions({ ...base, sizes: [NaN, Infinity] }).size, [50, 50]);
  assert.equal(splitterOptions(base).panels[0]?.id, "a%3Ab");
  assert.deepEqual(splitterOptions({ ...base, panels: [] }).defaultSize, []);
  assert.deepEqual(
    splitterOptions({ ...base, panels: base.panels.slice(0, 1), sizes: [24] }).size,
    [100],
  );
});
