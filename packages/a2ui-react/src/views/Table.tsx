import { Table } from "@acme/ui";
import { items, type View } from "./helpers.tsx";

// The agent sorts the rows, so the table shows its sort and asks for another: a press on a
// sortable column's header, a change of the selection or of the page writes what the person asked
// for to the path the agent bound, then sends the action, whose context reads it. The web's
// aria-sort says the order, so `ascendingLabel` and `descendingLabel`, which are for the
// platforms that have no such property, are not passed.
export const view: View<"Table"> = ({ props }) => (
  <Table
    label={props.label ?? ""}
    columns={(props.columns ?? []).map((column, index) => ({
      key: column.key ?? String(index),
      label: column.label ?? "",
      align: column.align,
      sortable: column.sortable,
    }))}
    rows={items(props.rows).map((row, index) => ({
      id: row.id ?? String(index),
      // A row read from the data model is whatever the agent put there.
      cells: Array.isArray(row.cells) ? row.cells.map(String) : [],
    }))}
    sort={
      props.sort?.column && props.sort.direction
        ? { column: props.sort.column, direction: props.sort.direction }
        : undefined
    }
    onSortChange={(sort) => {
      props.setSort(sort);
      void props.onSortChange?.();
    }}
    empty={props.empty}
    stickyHeader={props.stickyHeader}
    stickyFirstColumn={props.stickyFirstColumn}
    resizableColumns={props.resizableColumns}
    resizeColumnLabel={props.resizeColumnLabel}
    selectable={props.selectable}
    selectedRows={props.selectedRows}
    onSelectedRowsChange={(ids) => {
      props.setSelectedRows(ids);
      void props.onSelectedRowsChange?.();
    }}
    selectAllLabel={props.selectAllLabel}
    selectRowLabel={props.selectRowLabel}
    page={props.page}
    pageSize={props.pageSize}
    totalRows={props.totalRows}
    onPageChange={(page) => {
      props.setPage(page);
      void props.onPageChange?.();
    }}
  />
);
