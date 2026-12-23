import assert from "node:assert/strict";
import { test } from "node:test";
import { barListRows } from "./bar-list.ts";

test("barListRows normalizes percentages against max item value", () => {
  const rows = barListRows([
    { id: "a", label: "Direct", value: 50 },
    { id: "b", label: "Search", value: 100, formattedValue: "100 visits" },
  ]);
  assert.equal(rows[0]?.percent, 50);
  assert.equal(rows[0]?.displayValue, "50");
  assert.equal(rows[1]?.percent, 100);
  assert.equal(rows[1]?.displayValue, "100 visits");
});

test("barListRows supports explicit max and descending sort", () => {
  const rows = barListRows(
    [
      { id: "a", label: "A", value: 20 },
      { id: "b", label: "B", value: 80 },
    ],
    200,
    true,
  );
  assert.equal(rows[0]?.item.id, "b");
  assert.equal(rows[0]?.percent, 40);
  assert.equal(rows[1]?.item.id, "a");
  assert.equal(rows[1]?.percent, 10);
});

test("a value without words of its own is written as the page's language writes numbers", () => {
  const [row] = barListRows([{ id: "a", label: "Direct", value: 12345.678 }]);
  const format = new Intl.NumberFormat(navigator.language, { maximumFractionDigits: 2 });
  assert.equal(row?.displayValue, format.format(12345.678));
});
