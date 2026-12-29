import { Table } from "@acme/ui";
import { givenTexts, items, report, type View } from "./helpers.tsx";

// The agent sorts the rows, so the table shows its sort and asks for another: a press on a
// sortable column's header, a change of the selection or of the page writes what the person asked
// for to the path the agent bound, then sends the action, whose context reads it. The web's
// aria-sort says the order, so `ascendingLabel` and `descendingLabel`, which are for the
// platforms that have no such property, are not passed.
export const view: View<"Table"> = ({ props }) => (
  <Table
    label={props.label ?? ""}
    columns={items(props.columns).map((column, index) => ({
      key: column.key ?? String(index),
      label: column.label ?? "",
      align: column.align,
      sortable: column.sortable,
      filterable: column.filterable,
      editable: column.editable,
      hideable: column.hideable,
    }))}
    rows={items(props.rows).map((row, index) => ({
      id: row.id ?? String(index),
      // A row read from the data model is whatever the agent put there.
      cells: Array.isArray(row.cells) ? row.cells.map(String) : [],
      details: row.details,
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
    selectedRows={givenTexts(props.selectedRows)}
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
    expandable={props.expandable}
    expandedRows={givenTexts(props.expandedRows)}
    onExpandedRowsChange={(ids) => {
      props.setExpandedRows(ids);
      void props.onExpandedRowsChange?.();
    }}
    expandRowLabel={props.expandRowLabel}
    collapseRowLabel={props.collapseRowLabel}
    filterable={props.filterable}
    filters={
      props.filters
        ? items(props.filters).flatMap((filter) =>
            filter.column !== undefined && filter.value !== undefined
              ? [{ column: filter.column, value: filter.value }]
              : [],
          )
        : undefined
    }
    onFiltersChange={(filters) => {
      props.setFilters(filters);
      void props.onFiltersChange?.();
    }}
    filterColumnLabel={props.filterColumnLabel}
    columnToggle={props.columnToggle}
    hiddenColumns={givenTexts(props.hiddenColumns)}
    onHiddenColumnsChange={(keys) => {
      props.setHiddenColumns(keys);
      void props.onHiddenColumnsChange?.();
    }}
    columnsLabel={props.columnsLabel}
    reorderableColumns={props.reorderableColumns}
    columnOrder={givenTexts(props.columnOrder)}
    onColumnOrderChange={(keys) => {
      props.setColumnOrder(keys);
      void props.onColumnOrderChange?.();
    }}
    moveColumnLabel={props.moveColumnLabel}
    groupBy={props.groupBy}
    editable={props.editable}
    onCellEdit={report(props.setCellEdit, props.onCellEdit)}
    editCellLabel={props.editCellLabel}
  />
);
