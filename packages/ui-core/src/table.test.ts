import assert from "node:assert/strict";
import { test } from "node:test";
import { arrowDown, arrowUp, arrowUpDown, chevronDown, chevronRight } from "@acme/tokens/icons";
import {
  columnSort,
  expandIcon,
  filterTableRows,
  groupTableRows,
  moveTableColumn,
  nextSort,
  setTableFilter,
  sortIcon,
  type TableColumn,
  type TableRow,
  tableDropPlace,
  tableFilterValue,
  toggleExpandedRow,
  toggleHiddenColumn,
  visibleTableColumns,
} from "./table.ts";

const COLUMNS: readonly TableColumn[] = [
  { key: "name", label: "Name" },
  { key: "kind", label: "Kind" },
  { key: "moons", label: "Moons", align: "end" },
];

const ROWS: readonly TableRow[] = [
  { id: "mercury", cells: ["Mercury", "Rocky", "0"], details: "Closest to the Sun." },
  { id: "jupiter", cells: ["Jupiter", "Gas", "95"], details: "Largest planet." },
  { id: "earth", cells: ["Earth", "Rocky", "1"], details: "Home." },
  { id: "saturn", cells: ["Saturn", "Gas", "146"] },
];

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
  assert.equal(expandIcon(true), chevronDown);
  assert.equal(expandIcon(false), chevronRight);
});

test("visibleTableColumns preserves original cell indices when columns are hidden", () => {
  assert.deepEqual(
    visibleTableColumns(COLUMNS, undefined).map((entry) => [entry.column.key, entry.index]),
    [
      ["name", 0],
      ["kind", 1],
      ["moons", 2],
    ],
  );
  assert.deepEqual(
    visibleTableColumns(COLUMNS, ["kind"]).map((entry) => [entry.column.key, entry.index]),
    [
      ["name", 0],
      ["moons", 2],
    ],
  );
});

test("filterTableRows matches case-insensitively across multiple columns", () => {
  assert.equal(filterTableRows(ROWS, COLUMNS, undefined), ROWS);
  assert.equal(filterTableRows(ROWS, COLUMNS, [{ column: "name", value: "   " }]), ROWS);
  assert.deepEqual(
    filterTableRows(ROWS, COLUMNS, [{ column: "kind", value: "rock" }]).map((r) => r.id),
    ["mercury", "earth"],
  );
  assert.deepEqual(
    filterTableRows(ROWS, COLUMNS, [
      { column: "kind", value: "ROCKY" },
      { column: "name", value: "ear" },
    ]).map((r) => r.id),
    ["earth"],
  );
  assert.deepEqual(
    filterTableRows(ROWS, COLUMNS, [{ column: "unknown", value: "foo" }]).map((r) => r.id),
    ["mercury", "jupiter", "earth", "saturn"],
  );
});

test("a filter finds a cell without its accents", () => {
  const people = [
    { id: "1", cells: ["José  Núñez"] },
    { id: "2", cells: ["Müller"] },
  ];
  const found = (value: string) =>
    filterTableRows(people, COLUMNS, [{ column: "name", value }]).map(({ id }) => id);
  assert.deepEqual(found("jose nunez"), ["1"]);
  assert.deepEqual(found("MULLER"), ["2"]);
  assert.deepEqual(found("müller"), ["2"]);
  assert.deepEqual(found("zoe"), []);
});

test("groupTableRows preserves first-seen group order", () => {
  assert.deepEqual(groupTableRows(ROWS, COLUMNS, undefined), []);
  assert.deepEqual(groupTableRows(ROWS, COLUMNS, "missing"), []);
  const groups = groupTableRows(ROWS, COLUMNS, "kind");
  assert.deepEqual(
    groups.map((g) => ({ key: g.key, ids: g.rows.map((r) => r.id) })),
    [
      { key: "Rocky", ids: ["mercury", "earth"] },
      { key: "Gas", ids: ["jupiter", "saturn"] },
    ],
  );
});

test("toggleExpandedRow, toggleHiddenColumn, and setTableFilter update state immutably", () => {
  assert.deepEqual(toggleExpandedRow(undefined, "earth"), ["earth"]);
  assert.deepEqual(toggleExpandedRow(["earth", "mars"], "earth"), ["mars"]);

  assert.deepEqual(toggleHiddenColumn(undefined, "kind"), ["kind"]);
  assert.deepEqual(toggleHiddenColumn(["kind", "moons"], "kind"), ["moons"]);

  const f1 = setTableFilter(undefined, "name", "ear");
  assert.deepEqual(f1, [{ column: "name", value: "ear" }]);
  assert.equal(tableFilterValue(f1, "name"), "ear");
  assert.equal(tableFilterValue(f1, "kind"), "");

  const f2 = setTableFilter(f1, "kind", "rock");
  assert.deepEqual(f2, [
    { column: "name", value: "ear" },
    { column: "kind", value: "rock" },
  ]);

  const f3 = setTableFilter(f2, "name", "mer");
  assert.deepEqual(f3, [
    { column: "name", value: "mer" },
    { column: "kind", value: "rock" },
  ]);

  const f4 = setTableFilter(f3, "name", "");
  assert.deepEqual(f4, [{ column: "kind", value: "rock" }]);
});

test("the columns are in the order given, those it does not name after the rest", () => {
  const keys = (order?: string[], hidden?: string[]) =>
    visibleTableColumns(COLUMNS, hidden, order).map(
      ({ column, index }) => `${column.key} ${index}`,
    );
  assert.deepEqual(keys(), ["name 0", "kind 1", "moons 2"]);
  assert.deepEqual(keys(["moons"]), ["moons 2", "name 0", "kind 1"]);
  assert.deepEqual(keys(["moons", "gone", "kind"]), ["moons 2", "kind 1", "name 0"]);
  assert.deepEqual(keys(["moons", "kind", "name"], ["kind"]), ["moons 2", "name 0"]);
});

test("a column moves among the visible ones, and a hidden one keeps its place", () => {
  assert.deepEqual(moveTableColumn(COLUMNS, undefined, undefined, 0, 2), ["kind", "moons", "name"]);
  assert.deepEqual(moveTableColumn(COLUMNS, undefined, ["moons"], 0, 1), ["name", "moons", "kind"]);
  assert.deepEqual(moveTableColumn(COLUMNS, ["kind"], undefined, 0, 1), ["moons", "kind", "name"]);
  assert.deepEqual(moveTableColumn(COLUMNS, [], [], 1, 1), ["name", "kind", "moons"]);
});

test("a column is let go after those whose middle the pointer is past", () => {
  const headers = [
    { start: 0, size: 100 },
    { start: 100, size: 40 },
    { start: 140, size: 200 },
  ];
  const from = (index: number, at: number) => tableDropPlace(headers, index, at);
  assert.deepEqual(
    [10, 119, 121, 239, 241, 999].map((at) => from(0, at)),
    [0, 0, 1, 1, 2, 2],
  );
  assert.deepEqual(
    [-5, 49, 51, 119, 300].map((at) => from(2, at)),
    [0, 0, 1, 1, 2],
  );
});
