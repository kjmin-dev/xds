<!--
  @component
  Rows of data under a row of column headers, to read and compare across. Supports sortable
  columns, optional sticky header/first column, pointer column resizing, row multi-selection,
  and integrated pagination.
-->
<script module lang="ts">
  import type { TableBaseProps, TableSort } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { SortDirection, TableColumn, TableRow, TableSort } from "@acme/ui-core";

  export type TableProps = TableBaseProps &
    RootProps & {
      onSortChange?: (sort: TableSort) => void;
      onSelectedRowsChange?: (ids: string[]) => void;
      onPageChange?: (page: number) => void;
    };
</script>

<script lang="ts">
  import {
    clampColumnWidth,
    classes,
    columnSort,
    createRowScroller,
    isVirtualTable,
    nextSort,
    paginatedTableRows,
    rootAttributes,
    rootPart,
    sortIcon,
    TABLE_PARTS,
    tableSelectAllState,
    toggleAllTableRows,
    toggleTableRowSelection,
  } from "@acme/ui-core";
  import Checkbox from "./Checkbox.svelte";
  import Icon from "./Icon.svelte";
  import { useLabels } from "./labels.svelte.ts";
  import Pagination from "./Pagination.svelte";
  import { createVirtualRows } from "./virtual-rows.svelte.ts";

  let {
    label,
    columns,
    rows,
    sort,
    empty,
    stickyHeader = false,
    stickyFirstColumn = false,
    resizableColumns = false,
    resizeColumnLabel,
    selectable = false,
    selectedRows,
    selectAllLabel,
    selectRowLabel,
    page,
    pageSize,
    totalRows,
    onSortChange,
    onSelectedRowsChange,
    onPageChange,
    class: className,
    style,
    ...rest
  }: TableProps = $props();

  const labels = useLabels();
  let internalPage = $state(1);
  let columnWidths = $state<Record<string, number>>({});

  const end = (align: string | undefined) => align === "end" && TABLE_PARTS.end;
  const paged = $derived(paginatedTableRows(rows, page ?? internalPage, pageSize, totalRows));
  const visibleRows = $derived(paged.rows);
  const selectAll = $derived(tableSelectAllState(visibleRows, selectedRows));
  const colSpan = $derived(columns.length + (selectable ? 1 : 0));
  const virtual = $derived(isVirtualTable(visibleRows));
  const scroller = createRowScroller({ rowHeight: 40, followAncestor: true });
  let body = $state<HTMLTableSectionElement>();
  const drawn = createVirtualRows(
    scroller,
    () => virtual,
    () => visibleRows,
    () => true,
    () => body,
    `tr.${TABLE_PARTS.row}`,
  );
  const effectiveResizeLabel = $derived(resizeColumnLabel ?? labels().resizeColumn);
  const effectiveSelectAllLabel = $derived(selectAllLabel ?? labels().selectAll);
  const effectiveSelectRowLabel = $derived(selectRowLabel ?? labels().selectRow);

  function handlePageChange(nextPage: number) {
    if (page === undefined) internalPage = nextPage;
    onPageChange?.(nextPage);
  }

  function startResize(key: string, event: PointerEvent) {
    const header = (event.currentTarget as HTMLElement | null)?.parentElement;
    if (!header) return;
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = columnWidths[key] ?? header.getBoundingClientRect().width;
    const onMove = (moveEvent: PointerEvent) => {
      columnWidths = {
        ...columnWidths,
        [key]: clampColumnWidth(startWidth + (moveEvent.clientX - startX)),
      };
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  function keyResize(key: string, event: KeyboardEvent) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const header = (event.currentTarget as HTMLElement | null)?.parentElement;
    const current = columnWidths[key] ?? header?.getBoundingClientRect().width ?? 160;
    const delta = event.key === "ArrowRight" ? 16 : -16;
    columnWidths = { ...columnWidths, [key]: clampColumnWidth(current + delta) };
  }
</script>

<div
  {...rootAttributes(rest)}
  class={classes(
    rootPart("Table"),
    stickyHeader && TABLE_PARTS.stickyHeader,
    stickyFirstColumn && TABLE_PARTS.stickyFirstColumn,
    className,
  )}
  {style}
>
  <table
    class={TABLE_PARTS.table}
    aria-label={label}
    aria-rowcount={virtual ? visibleRows.length + 1 : undefined}
  >
    <thead>
      <tr class={TABLE_PARTS.row}>
        {#if selectable}
          <th scope="col" class={classes(TABLE_PARTS.header, TABLE_PARTS.select)}>
            <Checkbox
              aria-label={effectiveSelectAllLabel}
              checked={selectAll.checked}
              indeterminate={selectAll.indeterminate}
              onChange={() => onSelectedRowsChange?.(toggleAllTableRows(visibleRows, selectedRows))}
            />
          </th>
        {/if}
        {#each columns as column (column.key)}
          {@const direction = columnSort(sort, column.key)}
          {@const width = columnWidths[column.key]}
          <th
            scope="col"
            aria-sort={direction}
            class={classes(TABLE_PARTS.header, end(column.align))}
            style={width ? `width: ${width}px; min-width: ${width}px;` : undefined}
          >
            {#if column.sortable}
              <button
                type="button"
                class={TABLE_PARTS.sort}
                onclick={() => onSortChange?.(nextSort(sort, column.key))}
              >
                {column.label}
                <Icon icon={sortIcon(direction)} size="xs" />
              </button>
            {:else}
              {column.label}
            {/if}
            {#if resizableColumns}
              <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
              <div
                role="separator"
                tabindex="0"
                aria-orientation="vertical"
                aria-label={`${effectiveResizeLabel}: ${column.label}`}
                class={TABLE_PARTS.resize}
                onpointerdown={(event) => startResize(column.key, event)}
                onkeydown={(event) => keyResize(column.key, event)}
              ></div>
            {/if}
          </th>
        {/each}
      </tr>
    </thead>
    <tbody bind:this={body}>
      {#if visibleRows.length === 0 && empty !== undefined}
        <tr class={TABLE_PARTS.row}>
          <td class={TABLE_PARTS.empty} colspan={colSpan}>{empty}</td>
        </tr>
      {:else}
        {#if virtual && drawn.before > 0}
          <tr aria-hidden="true" class="acme-table__spacer">
            <td colspan={colSpan} style={`height:${drawn.before}px`}></td>
          </tr>
        {/if}
        {#each drawn.items as row, rowIndex (row.id)}
          {@const isSelected = Boolean(selectable && selectedRows?.includes(row.id))}
          <tr
            aria-rowindex={virtual ? drawn.start + rowIndex + 2 : undefined}
            aria-selected={selectable ? isSelected : undefined}
            class={classes(TABLE_PARTS.row, isSelected && TABLE_PARTS.rowSelected)}
          >
            {#if selectable}
              <td class={classes(TABLE_PARTS.cell, TABLE_PARTS.select)}>
                <Checkbox
                  aria-label={`${effectiveSelectRowLabel} ${row.cells[0] ?? row.id}`}
                  checked={isSelected}
                  onChange={() =>
                    onSelectedRowsChange?.(toggleTableRowSelection(selectedRows, row.id))}
                />
              </td>
            {/if}
            {#each columns as column, index (column.key)}
              <td class={classes(TABLE_PARTS.cell, end(column.align))}>{row.cells[index]}</td>
            {/each}
          </tr>
        {/each}
        {#if virtual && drawn.after > 0}
          <tr aria-hidden="true" class="acme-table__spacer">
            <td colspan={colSpan} style={`height:${drawn.after}px`}></td>
          </tr>
        {/if}
      {/if}
    </tbody>
  </table>
  {#if pageSize && pageSize > 0 && paged.pageCount > 1}
    <div class={TABLE_PARTS.footer}>
      <Pagination count={paged.pageCount} value={paged.page} onChange={handlePageChange} />
    </div>
  {/if}
</div>
