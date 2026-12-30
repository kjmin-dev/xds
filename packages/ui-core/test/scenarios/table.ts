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

export const CREW_COUNT = 40;

const CREW_COLUMNS = [
  { key: "name", label: "Name" },
  { key: "city", label: "City" },
  { key: "team", label: "Department" },
  { key: "role", label: "Responsibility" },
] as const;

const crew = (count: number): TableRow[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `crew-${index}`,
    cells: [`Ada-${index}`, `Constantinople ${index}`, `Infrastructure ${index}`, "Engineering"],
    details: "Joined early.",
  }));

type StickyState = { selectedRows: string[] };

/**
 * Tables in a narrow frame and longer than their own height: one whose header and first column
 * stay, with the cells of controls before it, one whose do not, and one of very many rows.
 */
export function tableSticky(): Screen {
  const { ui, el, screen } = builder<StickyState>();
  const narrow = { style: { width: "320px" } };
  return screen({ selectedRows: ["crew-1"] }, [
    el(
      "div",
      narrow,
      ui.Table({
        label: "Crew",
        columns: CREW_COLUMNS,
        rows: crew(CREW_COUNT),
        stickyHeader: true,
        stickyFirstColumn: true,
        filterable: true,
        expandable: true,
        selectable: true,
        selectedRows: (state) => state.selectedRows,
        onSelectedRowsChange: (_, selectedRows) => ({ selectedRows }),
      }),
    ),
    el("div", narrow, ui.Table({ label: "Guests", columns: CREW_COLUMNS, rows: crew(3) })),
    el(
      "div",
      narrow,
      ui.Table({
        label: "Archive",
        columns: CREW_COLUMNS,
        rows: crew(1000),
        stickyHeader: true,
      }),
    ),
  ]);
}

type RowsState = { selected: string[]; asked: string };

/** A table that shows its rows page by page, which are chosen and whose columns are resized. */
export function tableRows(): Screen {
  const { ui, el, screen } = builder<RowsState>();
  const names = ["Ada", "Alan", "Edsger", "Grace", "Katherine"];
  return screen({ selected: ["ada", "elsewhere"], asked: "none" }, [
    ui.Table({
      label: "People",
      columns: [
        { key: "name", label: "Name" },
        { key: "role", label: "Role" },
      ],
      rows: names.map((name) => ({ id: name.toLowerCase(), cells: [name, "Engineer"] })),
      selectable: true,
      selectedRows: (state) => state.selected,
      onSelectedRowsChange: (_, selected) => ({ selected }),
      pageSize: 2,
      onPageChange: (_, page) => ({ asked: String(page) }),
      resizableColumns: true,
    }),
    el("p", {}, "Chosen: ", (state) => state.selected.join(" ")),
    el("p", {}, "Page: ", (state) => state.asked),
  ]);
}

type EditsState = { edits: string; draws: number; open: boolean };

const PEOPLE = [
  { id: "ada", cells: ["Ada", "Engineer", "London"] },
  { id: "alan", cells: ["Alan", "Logician", "Bletchley"] },
];

/**
 * Tables whose cells are edited: one that turns its flags on, and whose columns say yes, no and
 * nothing, one that leaves them off, and one in a dialog. The owner takes no edit, and gives new
 * objects for the same rows each time it draws.
 */
export function tableEdits(): Screen {
  const { ui, el, screen } = builder<EditsState>();
  const rows = ({ draws }: EditsState) =>
    PEOPLE.map((row) => ({ ...row, details: `Draw ${draws}` }));
  const onCellEdit = ({ edits }: EditsState, { rowId, column, value }: TableCellEdit) => ({
    edits: `${edits} ${rowId}:${column}=${value}`,
  });
  return screen({ edits: "", draws: 0, open: false }, [
    ui.Table({
      label: "Flags on",
      columns: [
        { key: "name", label: "Name" },
        { key: "role", label: "Role", editable: false, filterable: false, hideable: false },
        { key: "city", label: "City", editable: true, filterable: true, hideable: true },
      ],
      rows,
      editable: true,
      filterable: true,
      columnToggle: true,
      onCellEdit,
    }),
    ui.Table({
      label: "Flags off",
      columns: [
        { key: "name", label: "Name" },
        { key: "role", label: "Role", editable: false, filterable: false },
        { key: "city", label: "City", editable: true, filterable: true },
      ],
      rows,
      onCellEdit,
    }),
    el("output", { "aria-label": "Edits" }, ({ edits }) => edits),
    ui.Button({ onPress: ({ draws }) => ({ draws: draws + 1 }) }, "Draw again"),
    ui.Button({ onPress: () => ({ open: true }) }, "Open dialog"),
    ui.Dialog(
      { open: ({ open }) => open, onClose: () => ({ open: false }), title: "People" },
      ui.Table({
        label: "In a dialog",
        columns: [{ key: "name", label: "Name", editable: true }],
        rows,
        onCellEdit,
      }),
    ),
  ]);
}

type CellsState = { selected: string[]; pressed: string; stopped: string; edits: string };

const SERVICES = [
  { id: "api", cells: ["Gateway", "Running", "4", ""], details: "Two regions." },
  { id: "mail", cells: ["Mail", "Stopped", "1", ""], details: "One region." },
];

/**
 * A table of rows to press, some of whose cells the app draws: a badge, and a button. One whose
 * first column is edited, one whose first column the app draws, and one with nowhere to press.
 */
export function tableCells(): Screen {
  const { ui, el, screen } = builder<CellsState>();
  const onRowPress = ({ pressed }: CellsState, id: string) => ({ pressed: `${pressed} ${id}` });
  return screen({ selected: [], pressed: "", stopped: "", edits: "" }, [
    ui.Table({
      label: "Services",
      columns: [
        { key: "name", label: "Service" },
        { key: "state", label: "State", custom: true, filterable: true },
        { key: "copies", label: "Copies", align: "end", editable: true },
        { key: "action", label: "Action", custom: true, minWidth: 240 },
      ],
      rows: SERVICES,
      expandable: true,
      selectable: true,
      selectedRows: (state) => state.selected,
      onSelectedRowsChange: (_, selected) => ({ selected }),
      renderCell: (_, { rowId, column, value }) =>
        column === "state"
          ? ui.Badge({ tone: value === "Running" ? "success" : "neutral" }, value)
          : ui.Button(
              {
                size: "sm",
                "aria-label": `Stop ${rowId}`,
                onPress: ({ stopped }) => ({ stopped: `${stopped} ${rowId}` }),
              },
              "Stop",
            ),
      onRowPress,
    }),
    ui.Table({
      label: "Edited first",
      columns: [
        { key: "name", label: "Service", editable: true },
        { key: "state", label: "State", custom: true },
        { key: "copies", label: "Copies" },
      ],
      rows: SERVICES,
      renderCell: (_, { value }) => ui.Badge({}, value),
      onRowPress,
    }),
    ui.Table({
      label: "Drawn alone",
      columns: [{ key: "name", label: "Service", custom: true }],
      rows: SERVICES,
      editable: true,
      renderCell: (_, { value }) => ui.Badge({}, value),
      onRowPress,
    }),
    ui.Table({
      label: "All edited",
      columns: [{ key: "name", label: "Service" }],
      rows: SERVICES,
      editable: true,
      onRowPress,
    }),
    el("output", { "aria-label": "Pressed" }, ({ pressed }) => pressed),
    el("output", { "aria-label": "Stopped" }, ({ stopped }) => stopped),
  ]);
}

/**
 * A table whose columns are put in order, which keeps it itself, with one column that can be
 * hidden; and one that is wider than its frame, whose order the screen keeps and shows.
 */
export function tableColumnOrder(): Screen {
  const { ui, el, screen } = builder<{ order: string[]; moves: number }>();
  const columns = [
    { key: "name", label: "Name", sortable: true },
    { key: "kind", label: "Kind" },
    { key: "moons", label: "Moons", align: "end" as const },
    { key: "year", label: "Year", align: "end" as const },
  ];
  const rows = [
    { id: "jupiter", cells: ["Jupiter", "Gas", "95", "12"] },
    { id: "earth", cells: ["Earth", "Rocky", "1", "1"] },
  ];
  return screen({ order: ["moons", "name"], moves: 0 }, [
    ui.Table({
      label: "Planets",
      columns,
      rows,
      reorderableColumns: true,
      hiddenColumns: ["kind"],
    }),
    el(
      "div",
      { style: { width: "320px" } },
      ui.Table({
        label: "Wide",
        columns: columns.map((column) => ({ ...column, minWidth: 160 })),
        rows,
        reorderableColumns: true,
        columnOrder: (state) => state.order,
        onColumnOrderChange: (state, order) => ({ order, moves: state.moves + 1 }),
      }),
    ),
    ui.Text({}, (state) => `Order: ${state.order.join(" ")} (${state.moves})`),
  ]);
}
