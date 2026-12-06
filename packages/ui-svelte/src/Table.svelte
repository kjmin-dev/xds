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
    nextSort,
    rootAttributes,
    rootPart,
    sortIcon,
    TABLE_PARTS,
  } from "@acme/ui-core";
  import Icon from "./Icon.svelte";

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
</script>

<div {...rootAttributes(rest)} class={classes(rootPart("Table"), className)} {style}>
  <table class={TABLE_PARTS.table} aria-label={label}>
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
    <tbody>
      {#if rows.length === 0 && empty !== undefined}
        <tr class={TABLE_PARTS.row}>
          <td class={TABLE_PARTS.empty} colspan={columns.length}>{empty}</td>
        </tr>
      {:else}
        {#each rows as row (row.id)}
          <tr class={TABLE_PARTS.row}>
            {#each columns as column, index (column.key)}
              <td class={classes(TABLE_PARTS.cell, end(column.align))}>{row.cells[index]}</td>
            {/each}
          </tr>
        {/each}
      {/if}
    </tbody>
  </table>
</div>
