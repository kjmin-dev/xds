import assert from "node:assert/strict";
import { test } from "node:test";
import {
  filterTableRows,
  groupTableRows,
  moveTableColumn,
  selectionState,
  tablePage,
  toggleAllRows,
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

test("the app hides any column, also one that a person cannot", () => {
  const visible = visibleTableColumns(COLUMNS, ["name", "size"]);
  assert.deepEqual(
    visible.map((c) => ({ key: c.column.key, index: c.index })),
    [{ key: "owner", index: 1 }],
  );
});

const PLANETS = [
  { key: "name", label: "Name" },
  { key: "kind", label: "Kind" },
  { key: "moons", label: "Moons" },
];

test("the columns are in the order given, those it does not name after the rest", () => {
  const keys = (order?: string[], hidden?: string[]) =>
    visibleTableColumns(PLANETS, hidden, order).map(
      ({ column, index }) => `${column.key} ${index}`,
    );
  assert.deepEqual(keys(), ["name 0", "kind 1", "moons 2"]);
  assert.deepEqual(keys(["moons"]), ["moons 2", "name 0", "kind 1"]);
  assert.deepEqual(keys(["moons", "gone", "kind"]), ["moons 2", "kind 1", "name 0"]);
  assert.deepEqual(keys(["moons", "kind", "name"], ["kind"]), ["moons 2", "name 0"]);
});

test("a column moves among the visible ones, and a hidden one keeps its place", () => {
  assert.deepEqual(moveTableColumn(PLANETS, undefined, undefined, 0, 2), ["kind", "moons", "name"]);
  assert.deepEqual(moveTableColumn(PLANETS, undefined, ["moons"], 0, 1), ["name", "moons", "kind"]);
  assert.deepEqual(moveTableColumn(PLANETS, ["kind"], undefined, 0, 1), ["moons", "kind", "name"]);
  assert.deepEqual(moveTableColumn(PLANETS, [], [], 1, 1), ["name", "kind", "moons"]);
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

// behavior: Table.selectsRows
test("a row and all the rows shown are selected and let go, and other pages keep theirs", () => {
  assert.deepEqual(toggleStringItem(["9"], "1"), ["9", "1"]);
  assert.deepEqual(toggleStringItem(["9", "1"], "1"), ["9"]);

  assert.deepEqual(toggleAllRows(ROWS, ["9", "2"]), ["9", "2", "1", "3"]);
  assert.deepEqual(toggleAllRows(ROWS, ["9", "2", "1", "3"]), ["9"]);
  assert.deepEqual(toggleAllRows(ROWS, undefined), ["1", "2", "3"]);

  const state = (...ids: string[]) => selectionState(ROWS, new Set(ids));
  assert.deepEqual(state("9"), { all: false, some: false });
  assert.deepEqual(state("9", "2"), { all: false, some: true });
  assert.deepEqual(state("1", "2", "3"), { all: true, some: false });
  assert.deepEqual(selectionState([], new Set(["1"])), { all: false, some: false });
});

// behavior: Table.filtersWithoutAccents
test("a filter finds a cell without its accents", () => {
  const people = [
    { id: "1", cells: ["José", "Ana", "1"] },
    { id: "2", cells: ["Müller", "Ana", "2"] },
  ];
  const found = (value: string) =>
    filterTableRows(COLUMNS, people, [{ column: "name", value }]).map(({ id }) => id);
  assert.deepEqual(found("jose"), ["1"]);
  assert.deepEqual(found("MULLER"), ["2"]);
  assert.deepEqual(found("zoe"), []);
});

// behavior: Table.paginates
test("a page holds its rows, and with totalRows the app brings each page itself", () => {
  const page = (given: number, totalRows?: number) => {
    const { rows, ...rest } = tablePage(ROWS, { page: given, pageSize: 2, totalRows });
    return { ids: rows.map((row) => row.id), ...rest };
  };
  assert.deepEqual(page(1), { ids: ["1", "2"], page: 1, pageCount: 2 });
  assert.deepEqual(page(2), { ids: ["3"], page: 2, pageCount: 2 });
  assert.deepEqual(page(7), { ids: ["3"], page: 2, pageCount: 2 }, "past the last page");
  assert.deepEqual(page(4, 9), { ids: ["1", "2", "3"], page: 4, pageCount: 5 });
  assert.equal(
    tablePage(ROWS, { page: 2, pageSize: undefined, totalRows: undefined }).pageCount,
    1,
  );
});
