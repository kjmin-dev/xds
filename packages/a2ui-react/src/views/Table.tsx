import { Table } from "@acme/ui";
import { type View } from "./helpers.tsx";

// The agent sorts the rows, so the headers show its sort and ask for none: the web's
// aria-sort says the order, and `ascendingLabel` and `descendingLabel` are for the platforms
// that have no such property.
export const view: View<"Table"> = ({ props }) => (
  <Table
    label={props.label ?? ""}
    columns={(props.columns ?? []).map((column, index) => ({
      key: column.key ?? String(index),
      label: column.label ?? "",
      align: column.align,
    }))}
    rows={(props.rows ?? []).map((row, index) => ({
      id: row.id ?? String(index),
      cells: row.cells ?? [],
    }))}
    sort={
      props.sort?.column && props.sort.direction
        ? { column: props.sort.column, direction: props.sort.direction }
        : undefined
    }
    empty={props.empty}
    stickyHeader={props.stickyHeader}
    stickyFirstColumn={props.stickyFirstColumn}
    resizableColumns={props.resizableColumns}
    resizeColumnLabel={props.resizeColumnLabel}
    selectable={props.selectable}
    selectedRows={props.selectedRows}
    selectAllLabel={props.selectAllLabel}
    selectRowLabel={props.selectRowLabel}
    page={props.page}
    pageSize={props.pageSize}
    totalRows={props.totalRows}
  />
);
