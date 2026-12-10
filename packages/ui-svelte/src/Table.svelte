<!--
  @component
  Rows of data under a row of column headers, to read and compare across. The header of a
  sortable column is a button that asks for the rows sorted by it (`onSortChange`), ascending
  first and then the other way, and the header they are sorted by says so with `aria-sort` and an
  arrow. The rows are shown in the order given. Where the columns do not fit, the table scrolls
  sideways.
-->
<script module lang="ts">
  import type { TableBaseProps, TableSort } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { SortDirection, TableColumn, TableRow, TableSort } from "@acme/ui-core";

  export type TableProps = TableBaseProps &
    RootProps & {
      /** The sort a press on a sortable column's header asks for; the app sorts the rows. */
      onSortChange?: (sort: TableSort) => void;
    };
</script>

<script lang="ts">
  import {
    classes,
    columnSort,
    createRowScroller,
    isVirtualTable,
    nextSort,
    rootAttributes,
    rootPart,
    sortIcon,
    TABLE_PARTS,
  } from "@acme/ui-core";
  import Icon from "./Icon.svelte";
  import { createVirtualRows } from "./virtual-rows.svelte.ts";

  let {
    label,
    columns,
    rows,
    sort,
    empty,
    onSortChange,
    class: className,
    style,
    ...rest
  }: TableProps = $props();

  const end = (align: string | undefined) => align === "end" && TABLE_PARTS.end;
  const virtual = $derived(isVirtualTable(rows));
  const scroller = createRowScroller({ rowHeight: 40, followAncestor: true });
  let body = $state<HTMLTableSectionElement>();
  const drawn = createVirtualRows(
    scroller,
    () => virtual,
    () => rows,
    () => true,
    () => body,
    `tr.${TABLE_PARTS.row}`,
  );
</script>

<div {...rootAttributes(rest)} class={classes(rootPart("Table"), className)} {style}>
  <table
    class={TABLE_PARTS.table}
    aria-label={label}
    aria-rowcount={virtual ? rows.length + 1 : undefined}
  >
    <thead>
      <tr class={TABLE_PARTS.row}>
        {#each columns as column (column.key)}
          {@const direction = columnSort(sort, column.key)}
          <th
            scope="col"
            aria-sort={direction}
            class={classes(TABLE_PARTS.header, end(column.align))}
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
          </th>
        {/each}
      </tr>
    </thead>
    <tbody bind:this={body}>
      {#if rows.length === 0 && empty !== undefined}
        <tr class={TABLE_PARTS.row}>
          <td class={TABLE_PARTS.empty} colspan={columns.length}>{empty}</td>
        </tr>
      {:else}
        {#if virtual && drawn.before > 0}
          <tr aria-hidden="true" class="acme-table__spacer">
            <td colspan={columns.length} style={`height:${drawn.before}px`}></td>
          </tr>
        {/if}
        {#each drawn.items as row, rowIndex (row.id)}
          <tr
            aria-rowindex={virtual ? drawn.start + rowIndex + 2 : undefined}
            class={TABLE_PARTS.row}
          >
            {#each columns as column, index (column.key)}
              <td class={classes(TABLE_PARTS.cell, end(column.align))}>{row.cells[index]}</td>
            {/each}
          </tr>
        {/each}
        {#if virtual && drawn.after > 0}
          <tr aria-hidden="true" class="acme-table__spacer">
            <td colspan={columns.length} style={`height:${drawn.after}px`}></td>
          </tr>
        {/if}
      {/if}
    </tbody>
  </table>
</div>
