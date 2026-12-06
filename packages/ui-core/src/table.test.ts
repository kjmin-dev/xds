import assert from "node:assert/strict";
import { test } from "node:test";
import { arrowDown, arrowUp, arrowUpDown } from "@acme/tokens/icons";
import { columnSort, nextSort, sortIcon } from "./table.ts";

test("a press asks for the rows ascending, then the other way", () => {
  assert.deepEqual(nextSort(undefined, "name"), { column: "name", direction: "ascending" });
  const ascending = { column: "name", direction: "ascending" } as const;
  assert.deepEqual(nextSort(ascending, "name"), { column: "name", direction: "descending" });
  assert.deepEqual(nextSort({ column: "name", direction: "descending" }, "name"), ascending);
  assert.deepEqual(nextSort(ascending, "size"), { column: "size", direction: "ascending" });
});

test("only the column the rows are sorted by has an order and an arrow of its own", () => {
  const sort = { column: "size", direction: "descending" } as const;
  assert.equal(columnSort(sort, "size"), "descending");
  assert.equal(columnSort(sort, "name"), undefined);
  assert.equal(sortIcon("ascending"), arrowUp);
  assert.equal(sortIcon("descending"), arrowDown);
  assert.equal(sortIcon(undefined), arrowUpDown);
});
