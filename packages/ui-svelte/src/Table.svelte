<!--
  @component
  Rows of data under a row of column headers, to read and compare across. Supports sortable
  columns, optional sticky header/first column, pointer column resizing, row multi-selection,
  integrated pagination, expandable detail rows, per-column filtering, column visibility toggles
  and order, row grouping, and inline cell editing.
-->
<script module lang="ts">
  import type {
    TableBaseProps,
    TableCell,
    TableCellEdit,
    TableFilter,
    TableSort,
  } from "@acme/ui-core";
  import type { Snippet } from "svelte";
  import type { RootProps } from "./root.ts";

  export type {
    SortDirection,
    TableCell,
    TableCellEdit,
    TableColumn,
    TableFilter,
    TableRow,
    TableSort,
  } from "@acme/ui-core";

  export type TableProps = TableBaseProps &
    RootProps & {
      onSortChange?: (sort: TableSort) => void;
      onSelectedRowsChange?: (ids: string[]) => void;
      onPageChange?: (page: number) => void;
      onExpandedRowsChange?: (ids: string[]) => void;
      onFiltersChange?: (filters: TableFilter[]) => void;
      onHiddenColumnsChange?: (keys: string[]) => void;
      /** Called with the keys of all columns in their new order, once for each move. */
      onColumnOrderChange?: (keys: string[]) => void;
      onCellEdit?: (edit: TableCellEdit) => void;
      /**
       * Draws the cells of each column that is `custom`. It may hold controls: a press on one
       * does not press the row.
       */
      renderCell?: Snippet<[cell: TableCell]>;
      /** Makes each row one to press, with a button named by its first text, and gets its id. */
      onRowPress?: (id: string) => void;
    };
</script>

<script lang="ts">
  import { gripVertical } from "@acme/tokens/icons";
  import {
    clampColumnWidth,
    columnGrowth,
    classes,
    columnSort,
    createRowScroller,
    dragTableColumn,
    expandIcon,
    filterTableRows,
    focusEditedCell,
    groupTableRows,
    hideableTableColumns,
    isVirtualTable,
    keepScrollInReach,
    keepTableGripFocus,
    moveTableColumn,
    nextSort,
    paginatedTableRows,
    pressesTableRow,
    rootAttributes,
    rootPart,
    setTableFilter,
    sortIcon,
    TABLE_PARTS,
    type TableRow,
    tableColumnHas,
    tableColumnStyle,
    tableEditKey,
    tableFilterValue,
    tableGripAttributes,
    tableGripKey,
    tablePressColumn,
    tableSelectAllState,
    toggleAllTableRows,
    toggleExpandedRow,
    toggleHiddenColumn,
    toggleTableRowSelection,
    type VisibleTableColumn,
    visibleTableColumns,
  } from "@acme/ui-core";
  import { flushSync } from "svelte";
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
    expandable = false,
    expandedRows,
    expandRowLabel,
    collapseRowLabel,
    filterable = false,
    filters,
    filterColumnLabel,
    columnToggle = false,
    hiddenColumns,
    columnsLabel,
    reorderableColumns = false,
    columnOrder,
    moveColumnLabel,
    groupBy,
    editable = false,
    editCellLabel,
    onSortChange,
    onSelectedRowsChange,
    onPageChange,
    onExpandedRowsChange,
    onFiltersChange,
    onHiddenColumnsChange,
    onColumnOrderChange,
    onCellEdit,
    renderCell,
    onRowPress,
    class: className,
    style,
    ...rest
  }: TableProps = $props();

  const labels = useLabels();
  let internalPage = $state(1);
  let columnWidths = $state<Record<string, number>>({});
  let internalExpandedRows = $state<string[]>([]);
  let internalFilters = $state<TableFilter[]>([]);
  let internalHiddenColumns = $state<string[]>([]);
  let internalColumnOrder = $state<string[]>([]);
  let editingCell = $state<{ rowId: string; columnKey: string } | null>(null);
  let draftValue = $state("");
  // The cell whose text is still to be handed over: a field that goes loses the focus too, after
  // its text was taken or given up, or once another cell is open.
  let openEdit: { rowId: string; columnKey: string } | null = null;

  const end = (align: string | undefined) => align === "end" && TABLE_PARTS.end;
  const activeExpandedRows = $derived(
    expandedRows !== undefined ? expandedRows : internalExpandedRows,
  );
  const activeFilters = $derived(filters !== undefined ? filters : internalFilters);
  const activeHiddenColumns = $derived(
    hiddenColumns !== undefined ? hiddenColumns : internalHiddenColumns,
  );
  const activeColumnOrder = $derived(columnOrder !== undefined ? columnOrder : internalColumnOrder);

  const visibleColumns = $derived(
    visibleTableColumns(columns, activeHiddenColumns, activeColumnOrder),
  );
  const pressColumn = $derived(onRowPress ? tablePressColumn(visibleColumns, editable) : undefined);
  const hideableColumns = $derived(hideableTableColumns(columns));
  const filteredRows = $derived(filterTableRows(rows, columns, activeFilters));
  const paged = $derived(
    paginatedTableRows(filteredRows, page ?? internalPage, pageSize, totalRows),
  );
  const visibleRows = $derived(paged.rows);
  const groups = $derived(groupBy ? groupTableRows(visibleRows, columns, groupBy) : []);
  const isGrouped = $derived(Boolean(groupBy && groups.length > 0));
  const showFilterRow = $derived(
    visibleColumns.some(({ column }) => tableColumnHas(column, "filterable", filterable)),
  );
  const selectAll = $derived(tableSelectAllState(visibleRows, selectedRows));
  const selectedSet = $derived(new Set(selectedRows));
  const expandedSet = $derived(new Set(activeExpandedRows));
  const colSpan = $derived(
    Math.max(1, visibleColumns.length + (selectable ? 1 : 0) + (expandable ? 1 : 0)),
  );
  const virtual = $derived(!isGrouped && !expandable && isVirtualTable(visibleRows));
  const scroller = createRowScroller({ rowHeight: 40, followAncestor: true });
  let body = $state<HTMLTableSectionElement>();
  let frame = $state<HTMLDivElement>();
  $effect(() => (frame ? keepScrollInReach(frame, frame.querySelector("table")) : undefined));
  const drawn = createVirtualRows(
    scroller,
    () => virtual,
    () => visibleRows,
    () => true,
    () => body,
    `tr.${TABLE_PARTS.row}`,
  );
  const effectiveMoveLabel = $derived(moveColumnLabel ?? labels().moveColumn);
  const effectiveResizeLabel = $derived(resizeColumnLabel ?? labels().resizeColumn);
  const effectiveSelectAllLabel = $derived(selectAllLabel ?? labels().selectAll);
  const effectiveSelectRowLabel = $derived(selectRowLabel ?? labels().selectRow);
  const effectiveExpandRowLabel = $derived(expandRowLabel ?? labels().expandRow);
  const effectiveCollapseRowLabel = $derived(collapseRowLabel ?? labels().collapseRow);
  const effectiveFilterColumnLabel = $derived(filterColumnLabel ?? labels().filterColumn);
  const effectiveColumnsLabel = $derived(columnsLabel ?? labels().columns);
  const effectiveEditCellLabel = $derived(editCellLabel ?? labels().editCell);

  function handlePageChange(nextPage: number) {
    if (page === undefined) internalPage = nextPage;
    onPageChange?.(nextPage);
  }

  function handleToggleExpand(rowId: string) {
    const next = toggleExpandedRow(activeExpandedRows, rowId);
    if (expandedRows === undefined) internalExpandedRows = next;
    onExpandedRowsChange?.(next);
  }

  function handleFilterChange(columnKey: string, value: string) {
    const next = setTableFilter(activeFilters, columnKey, value);
    if (filters === undefined) internalFilters = next;
    onFiltersChange?.(next);
  }

  function handleToggleColumn(columnKey: string) {
    const next = toggleHiddenColumn(activeHiddenColumns, columnKey);
    if (hiddenColumns === undefined) internalHiddenColumns = next;
    onHiddenColumnsChange?.(next);
  }

  function handleMoveColumn(from: number, to: number) {
    const next = moveTableColumn(columns, activeHiddenColumns, activeColumnOrder, from, to);
    if (columnOrder === undefined) internalColumnOrder = next;
    onColumnOrderChange?.(next);
  }

  function keyGrip(from: number, event: KeyboardEvent & { currentTarget: HTMLButtonElement }) {
    const to = tableGripKey(event, from, visibleColumns.length);
    if (to === undefined) return;
    event.preventDefault();
    if (to === from) return;
    keepTableGripFocus(event.currentTarget);
    handleMoveColumn(from, to);
  }

  function focusOnMount(node: HTMLInputElement) {
    if (document.activeElement !== node) node.focus();
  }

  function commitEdit(rowId: string, columnKey: string, value: string) {
    if (openEdit?.rowId !== rowId || openEdit.columnKey !== columnKey) return;
    openEdit = null;
    editingCell = null;
    onCellEdit?.({ rowId, column: columnKey, value });
  }

  function startEdit(rowId: string, columnKey: string, currentValue: string) {
    // A press leaves the open field first, and a click from a script or a screen reader does not.
    if (openEdit) commitEdit(openEdit.rowId, openEdit.columnKey, draftValue);
    openEdit = { rowId, columnKey };
    editingCell = { rowId, columnKey };
    draftValue = currentValue;
  }

  function cancelEdit() {
    openEdit = null;
    editingCell = null;
  }

  function handleEditKey(
    rowId: string,
    columnKey: string,
    event: KeyboardEvent & { currentTarget: HTMLInputElement },
  ) {
    const action = tableEditKey(event);
    if (!action) return;
    event.preventDefault();
    const { value, parentElement: cell } = event.currentTarget;
    if (action === "cancel") cancelEdit();
    else commitEdit(rowId, columnKey, value);
    // At once: a dialog around the table would put the focus that goes with the field elsewhere.
    flushSync();
    focusEditedCell(cell);
  }

  function startResize(key: string, event: PointerEvent) {
    const header = (event.currentTarget as HTMLElement | null)?.parentElement;
    if (!header) return;
    event.preventDefault();
    const startX = event.clientX;
    const growth = columnGrowth(header);
    const startWidth = columnWidths[key] ?? header.getBoundingClientRect().width;
    const onMove = (moveEvent: PointerEvent) => {
      columnWidths = {
        ...columnWidths,
        [key]: clampColumnWidth(startWidth + growth * (moveEvent.clientX - startX)),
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
    const step = event.key === "ArrowRight" ? 16 : -16;
    const delta = header ? step * columnGrowth(header) : step;
    columnWidths = { ...columnWidths, [key]: clampColumnWidth(current + delta) };
  }
</script>

{#snippet cellContent(row: TableRow, { column, index }: VisibleTableColumn)}
  {#if column.custom && renderCell}
    {@render renderCell({ rowId: row.id, column: column.key, value: row.cells[index] ?? "" })}
  {:else}
    {row.cells[index]}
  {/if}
{/snippet}

{#snippet dataRow(row: TableRow, rowIndex: number, isVirtualRow: boolean)}
  {@const isSelected = Boolean(selectable && selectedSet.has(row.id))}
  {@const isExpanded = Boolean(expandable && expandedSet.has(row.id))}
  <tr
    aria-rowindex={isVirtualRow ? drawn.start + rowIndex + 2 : undefined}
    aria-selected={selectable ? isSelected : undefined}
    class={classes(
      TABLE_PARTS.row,
      isSelected && TABLE_PARTS.rowSelected,
      pressColumn !== undefined && TABLE_PARTS.rowPressable,
    )}
    onclick={pressColumn === undefined
      ? undefined
      : (event) => {
          if (pressesTableRow(event.currentTarget, event)) onRowPress?.(row.id);
        }}
  >
    {#if expandable}
      <td class={classes(TABLE_PARTS.cell, TABLE_PARTS.expand)}>
        {#if row.details !== undefined}
          <button
            type="button"
            class={TABLE_PARTS.expandBtn}
            aria-expanded={isExpanded}
            aria-label={`${isExpanded ? effectiveCollapseRowLabel : effectiveExpandRowLabel}: ${row.cells[0] ?? row.id}`}
            onclick={() => handleToggleExpand(row.id)}
          >
            <Icon icon={expandIcon(isExpanded)} size="xs" />
          </button>
        {/if}
      </td>
    {/if}
    {#if selectable}
      <td class={classes(TABLE_PARTS.cell, TABLE_PARTS.select)}>
        <Checkbox
          aria-label={`${effectiveSelectRowLabel} ${row.cells[0] ?? row.id}`}
          checked={isSelected}
          onChange={() => onSelectedRowsChange?.(toggleTableRowSelection(selectedRows, row.id))}
        />
      </td>
    {/if}
    {#each visibleColumns as entry (entry.column.key)}
      {@const cellValue = row.cells[entry.index] ?? ""}
      {@const isEditable = tableColumnHas(entry.column, "editable", editable)}
      {@const isEditing =
        isEditable && editingCell?.rowId === row.id && editingCell?.columnKey === entry.column.key}
      <td class={classes(TABLE_PARTS.cell, end(entry.column.align))}>
        {#if isEditing}
          <input
            type="text"
            class={TABLE_PARTS.cellInput}
            aria-label={`${effectiveEditCellLabel}: ${entry.column.label}, ${row.cells[0] ?? row.id}`}
            data-uses-escape=""
            value={draftValue}
            use:focusOnMount
            oninput={(event) => {
              draftValue = event.currentTarget.value;
            }}
            onkeydown={(event) => handleEditKey(row.id, entry.column.key, event)}
            onblur={(event) => commitEdit(row.id, entry.column.key, event.currentTarget.value)}
          />
        {:else if isEditable}
          <button
            type="button"
            class={TABLE_PARTS.cellBtn}
            aria-label={`${effectiveEditCellLabel}: ${entry.column.label}, ${cellValue}`}
            onclick={() => startEdit(row.id, entry.column.key, cellValue)}
          >
            {cellValue}
          </button>
        {:else if entry.column.key === pressColumn}
          <button type="button" class={TABLE_PARTS.rowBtn} onclick={() => onRowPress?.(row.id)}>
            {@render cellContent(row, entry)}
          </button>
        {:else if entry.column.custom}
          {@render cellContent(row, entry)}
        {:else}
          {row.cells[entry.index]}
        {/if}
      </td>
    {/each}
  </tr>
  {#if isExpanded && row.details !== undefined}
    <tr class={TABLE_PARTS.detailRow}>
      <td class={TABLE_PARTS.detailCell} colspan={colSpan}>{row.details}</td>
    </tr>
  {/if}
{/snippet}

<div
  {...rootAttributes(rest)}
  bind:this={frame}
  class={classes(
    rootPart("Table"),
    stickyHeader && TABLE_PARTS.stickyHeader,
    stickyFirstColumn && TABLE_PARTS.stickyFirstColumn,
    className,
  )}
  {style}
>
  {#if columnToggle}
    <div class={TABLE_PARTS.toolbar} role="group" aria-label={effectiveColumnsLabel}>
      <span class={TABLE_PARTS.toolbarLabel}>{effectiveColumnsLabel}</span>
      {#each hideableColumns as column (column.key)}
        {@const isVisible = !activeHiddenColumns.includes(column.key)}
        <button
          type="button"
          class={TABLE_PARTS.columnToggle}
          aria-pressed={isVisible}
          onclick={() => handleToggleColumn(column.key)}
        >
          {column.label}
        </button>
      {/each}
    </div>
  {/if}
  <table
    class={TABLE_PARTS.table}
    aria-label={label}
    aria-rowcount={virtual ? visibleRows.length + 1 : undefined}
  >
    <thead>
      <tr class={TABLE_PARTS.row}>
        {#if expandable}
          <th
            scope="col"
            class={classes(TABLE_PARTS.header, TABLE_PARTS.expand)}
            aria-label={effectiveExpandRowLabel}
          ></th>
        {/if}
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
        {#each visibleColumns as entry, at (entry.column.key)}
          {@const column = entry.column}
          {@const direction = columnSort(sort, column.key)}
          {@const width = tableColumnStyle(column, columnWidths[column.key])}
          <th
            scope="col"
            aria-sort={direction}
            aria-label={reorderableColumns || resizableColumns ? column.label : undefined}
            class={classes(TABLE_PARTS.header, end(column.align))}
            style:width={width?.width}
            style:min-width={width?.["min-width"]}
          >
            {#if reorderableColumns}
              <button
                type="button"
                {...tableGripAttributes(effectiveMoveLabel, column, at, visibleColumns.length)}
                class={TABLE_PARTS.grip}
                onpointerdown={(event) => dragTableColumn(event, (to) => handleMoveColumn(at, to))}
                onkeydown={(event) => keyGrip(at, event)}
              >
                <Icon icon={gripVertical} size="xs" />
              </button>
              <!-- No line between the two: Svelte would draw it as a space before the label. -->
            {/if}{#if column.sortable}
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
      {#if showFilterRow}
        <tr class={TABLE_PARTS.filterRow}>
          {#if expandable}
            <td class={classes(TABLE_PARTS.filterCell, TABLE_PARTS.expand)}></td>
          {/if}
          {#if selectable}
            <td class={classes(TABLE_PARTS.filterCell, TABLE_PARTS.select)}></td>
          {/if}
          {#each visibleColumns as entry (entry.column.key)}
            <td class={TABLE_PARTS.filterCell}>
              {#if tableColumnHas(entry.column, "filterable", filterable)}
                <input
                  type="text"
                  class={TABLE_PARTS.filterInput}
                  aria-label={`${effectiveFilterColumnLabel}: ${entry.column.label}`}
                  placeholder={entry.column.label}
                  value={tableFilterValue(activeFilters, entry.column.key)}
                  oninput={(event) =>
                    handleFilterChange(entry.column.key, event.currentTarget.value)}
                />
              {/if}
            </td>
          {/each}
        </tr>
      {/if}
    </thead>
    <tbody bind:this={body}>
      {#if visibleRows.length === 0 && empty !== undefined}
        <tr class={TABLE_PARTS.row}>
          <td class={TABLE_PARTS.empty} colspan={colSpan}>{empty}</td>
        </tr>
      {:else if isGrouped}
        {#each groups as group (group.key)}
          <tr class={TABLE_PARTS.groupRow}>
            <td class={TABLE_PARTS.groupCell} colspan={colSpan}>
              {group.key} ({group.rows.length})
            </td>
          </tr>
          {#each group.rows as row, rowIndex (row.id)}
            {@render dataRow(row, rowIndex, false)}
          {/each}
        {/each}
      {:else}
        {#if virtual && drawn.before > 0}
          <tr aria-hidden="true" class="acme-table__spacer">
            <td colspan={colSpan} style={`height:${drawn.before}px`}></td>
          </tr>
        {/if}
        {#each drawn.items as row, rowIndex (row.id)}
          {@render dataRow(row, rowIndex, virtual)}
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
