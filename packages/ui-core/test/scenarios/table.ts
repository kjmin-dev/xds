import { builder, type Screen } from "../../src/preview/model.ts";
import type { TableCellEdit, TableFilter, TableRow, TableSort } from "../../src/table.ts";

export const PLANETS = [
  { id: "mercury", name: "Mercury", moons: 0 },
  { id: "earth", name: "Earth", moons: 1 },
  { id: "jupiter", name: "Jupiter", moons: 95 },
] as const;

export const NO_PLANETS = "No planets yet.";

const INITIAL_DATAGRID_ROWS: readonly TableRow[] = [
  { id: "mercury", cells: ["Mercury", "Rocky", "0"], details: "Smallest planet." },
  { id: "jupiter", cells: ["Jupiter", "Gas", "95"], details: "Largest planet." },
  { id: "earth", cells: ["Earth", "Rocky", "1"], details: "Home planet." },
];

type TableScenarioState = {
  sort: TableSort | undefined;
  gridRows: readonly TableRow[];
  expandedRows: string[];
  filters: TableFilter[];
  hiddenColumns: string[];
  lastEdit: string;
};

/**
 * A table of planets whose sort the screen keeps and applies to the rows, an empty one,
 * a DataGrid table exercising expand, filter, column toggle, and inline edit, and a grouped table.
 */
export function table(): Screen {
  const { ui, el, screen } = builder<TableScenarioState>();
  const rows = (sort: TableSort | undefined) => {
    const sorted = [...PLANETS];
    if (sort?.column === "moons") sorted.sort((a, b) => a.moons - b.moons);
    if (sort?.column === "name") sorted.sort((a, b) => a.name.localeCompare(b.name));
    if (sort?.direction === "descending") sorted.reverse();
    return sorted.map((planet) => ({ id: planet.id, cells: [planet.name, String(planet.moons)] }));
  };
  return screen(
    {
      sort: undefined,
      gridRows: INITIAL_DATAGRID_ROWS,
      expandedRows: [],
      filters: [],
      hiddenColumns: [],
      lastEdit: "none",
    },
    [
      ui.Table({
        label: "Planets",
        columns: [
          { key: "name", label: "Planet", sortable: true },
          { key: "moons", label: "Moons", align: "end", sortable: true },
        ],
        rows: (state) => rows(state.sort),
        sort: (state) => state.sort,
        onSortChange: (_, sort) => ({ sort }),
      }),
      el("p", {}, "Sorted: ", (state) =>
        state.sort ? `${state.sort.column} ${state.sort.direction}` : "none",
      ),
      ui.Table({
        label: "Moons",
        columns: [{ key: "name", label: "Moon" }],
        rows: [],
        empty: NO_PLANETS,
      }),
      ui.Table({
        label: "Solar Grid",
        columns: [
          { key: "name", label: "Planet", filterable: true, hideable: false },
          { key: "kind", label: "Kind", filterable: true },
          { key: "moons", label: "Moons", align: "end", editable: true },
        ],
        rows: (state) => state.gridRows,
        expandable: true,
        expandedRows: (state) => state.expandedRows,
        onExpandedRowsChange: (_, expandedRows) => ({ expandedRows }),
        filters: (state) => state.filters,
        onFiltersChange: (_, filters) => ({ filters }),
        columnToggle: true,
        hiddenColumns: (state) => state.hiddenColumns,
        onHiddenColumnsChange: (_, hiddenColumns) => ({ hiddenColumns }),
        onCellEdit: (state, edit: TableCellEdit) => {
          const colIndex = edit.column === "name" ? 0 : edit.column === "kind" ? 1 : 2;
          const gridRows = state.gridRows.map((row) =>
            row.id === edit.rowId
              ? {
                  ...row,
                  cells: row.cells.map((c, idx) => (idx === colIndex ? edit.value : c)),
                }
              : row,
          );
          return {
            gridRows,
            lastEdit: `${edit.rowId}:${edit.column}=${edit.value}`,
          };
        },
      }),
      el("p", {}, "Last edit: ", (state) => state.lastEdit),
      ui.Table({
        label: "Grouped Planets",
        columns: [
          { key: "name", label: "Planet" },
          { key: "kind", label: "Kind" },
          { key: "moons", label: "Moons", align: "end" },
        ],
        rows: INITIAL_DATAGRID_ROWS,
        groupBy: "kind",
      }),
    ],
  );
}
