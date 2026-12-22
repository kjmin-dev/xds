import assert from "node:assert/strict";
import { test } from "node:test";
import {
  filterTableRows,
  groupTableRows,
  toggleStringItem,
  upsertTableFilter,
  visibleTableColumns,
} from "./tableHelpers.ts";

const COLUMNS = [
  { key: "name", label: "Name", hideable: false },
  { key: "owner", label: "Owner" },
  { key: "size", label: "Size", align: "end" as const },
];

const ROWS = [
  { id: "1", cells: ["Project brief.pdf", "Ada Lovelace", "2.4 MB"], details: "Specs" },
  { id: "2", cells: ["Budget 2026.xlsx", "Grace Hopper", "860 KB"] },
  { id: "3", cells: ["Logo.svg", "Ada Lovelace", "48 KB"] },
];

test("visibleTableColumns respects hiddenColumns and hideable: false", () => {
  const visible = visibleTableColumns(COLUMNS, ["name", "size"]);
  assert.deepEqual(
    visible.map((c) => ({ key: c.column.key, index: c.index })),
    [
      { key: "name", index: 0 },
      { key: "owner", index: 1 },
    ],
  );
});

test("filterTableRows applies case-insensitive substring filters", () => {
  const filtered = filterTableRows(COLUMNS, ROWS, [
    { column: "owner", value: "ada" },
    { column: "name", value: "LOGO" },
  ]);
  assert.deepEqual(
    filtered.map((r) => r.id),
    ["3"],
  );
  assert.equal(filterTableRows(COLUMNS, ROWS, [{ column: "owner", value: "   " }]).length, 3);
});

test("upsertTableFilter adds, updates, and clears column filters", () => {
  const added = upsertTableFilter([], "owner", "ada");
  assert.deepEqual(added, [{ column: "owner", value: "ada" }]);
  const updated = upsertTableFilter(added, "owner", "grace");
  assert.deepEqual(updated, [{ column: "owner", value: "grace" }]);
  const cleared = upsertTableFilter(updated, "owner", "");
  assert.deepEqual(cleared, []);
});

test("toggleStringItem toggles membership without mutating input", () => {
  const initial = ["1"];
  assert.deepEqual(toggleStringItem(initial, "2"), ["1", "2"]);
  assert.deepEqual(toggleStringItem(["1", "2"], "1"), ["2"]);
  assert.deepEqual(initial, ["1"]);
});

test("groupTableRows groups rows in first-seen order", () => {
  const groups = groupTableRows(COLUMNS, ROWS, "owner");
  assert.deepEqual(
    groups?.map((g) => ({ key: g.key, ids: g.rows.map((r) => r.id) })),
    [
      { key: "Ada Lovelace", ids: ["1", "3"] },
      { key: "Grace Hopper", ids: ["2"] },
    ],
  );
  assert.equal(groupTableRows(COLUMNS, ROWS, undefined), null);
  assert.equal(groupTableRows(COLUMNS, ROWS, "missing"), null);
});
