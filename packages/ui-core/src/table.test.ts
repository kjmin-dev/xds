import assert from "node:assert/strict";
import { test } from "node:test";
import { arrowDown, arrowUp, arrowUpDown, chevronDown, chevronRight } from "@acme/tokens/icons";
import {
  columnSort,
  expandIcon,
  filterTableRows,
  groupTableRows,
  nextSort,
  setTableFilter,
  sortIcon,
  type TableColumn,
  type TableRow,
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
