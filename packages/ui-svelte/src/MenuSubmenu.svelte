<!--
  @component
  The row of a Menu's item that has `items`, and the menu it opens beside itself: when the pointer
  rests on the row, at a press, and with the arrow key that points there, Enter or Space. Only for
  Menu: the index does not export it.
-->
<script lang="ts">
  import {
    chooseMenuItem,
    clickSubmenuRow,
    createItemPropsCache,
    keepListKeys,
    type MenuItem,
  } from "@acme/ui-core";
  import * as menu from "@zag-js/menu";
  import { mergeProps, normalizeProps } from "@zag-js/svelte";
  import MenuRow from "./MenuRow.svelte";
  import MenuRows from "./MenuRows.svelte";
  import Portal from "./Portal.svelte";
  import { createPresence } from "./presence.svelte.ts";
  import { createSubmenu } from "./submenu.svelte.ts";

  let {
    id,
    item,
    row,
    parent,
  }: {
    id: string;
    item: Extract<MenuItem, { items: readonly MenuItem[] }>;
    /** What the menu it is in gives the row. */
    row: object;
    parent: menu.Service;
  } = $props();

  const service = createSubmenu(() => ({
    id,
    label: item.label,
    parent,
    onSelect: ({ value }) => chooseMenuItem(item.items, value),
  }));
  const api = $derived(menu.connect(service, normalizeProps));
  let surface = $state<HTMLDivElement>();
  let list = $state<HTMLDivElement>();
  const present = createPresence(
    () => api.open,
    () => [surface],
  );
  // As in MenuRows: the highlight inside the submenu changes nothing on its row.
  const keep = createItemPropsCache();
  const rowProps = $derived(
    keep(
      "row",
      mergeProps(row, api.getTriggerProps(), {
        onclick: (event: MouseEvent) => clickSubmenuRow(event, service),
      }),
    ),
  );
  const content = $derived(
    mergeProps(api.getContentProps(), {
      class: "acme-menu",
      // This handler runs before Zag's.
      onkeydown: (event: KeyboardEvent) =>
        keepListKeys(event, list, ".acme-menu__item:not([data-disabled])", (value) =>
          api.setHighlightedValue(value),
        ),
    }),
  );
</script>

<MenuRow {item} row={rowProps} />
{#if present()}
  <Portal>
    <div {...api.getPositionerProps()} class="acme-menu__positioner">
      <!-- Shown until its exit animation ends, as the menu itself is. -->
      <div {...content} bind:this={surface} hidden={false}>
        <div {...api.getListProps()} bind:this={list} class="acme-menu__list">
          <MenuRows {id} items={item.items} {service} />
        </div>
      </div>
    </div>
  </Portal>
{/if}
