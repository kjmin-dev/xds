<!--
  @component
  The row of a Menubar's item that has `items`, and the menu it opens beside itself. Only for
  Menubar: the index does not export it.
-->
<script module lang="ts">
  import type { MenubarItem, MenubarMenu } from "@acme/ui-core";
  import type { Service } from "@zag-js/menu";

  /** The bar, for what is done with a choice in a submenu, and the keys that go on from it. */
  export type Bar = {
    readonly id: string;
    readonly menus: readonly MenubarMenu[];
    readonly service: Service;
  };
</script>

<script lang="ts">
  import {
    clickSubmenuRow,
    createItemPropsCache,
    MENUBAR_PARTS,
    moveMenubarMenu,
  } from "@acme/ui-core";
  import * as menu from "@zag-js/menu";
  import { mergeProps, normalizeProps } from "@zag-js/svelte";
  import MenubarRow from "./MenubarRow.svelte";
  import MenubarRows from "./MenubarRows.svelte";
  import Portal from "./Portal.svelte";
  import { createPresence } from "./presence.svelte.ts";
  import { createSubmenu } from "./submenu.svelte.ts";

  let {
    id,
    item,
    row,
    parent,
    bar,
  }: {
    id: string;
    item: MenubarItem;
    /** What the menu it is in gives the row. */
    row: object;
    parent: menu.Service;
    bar: Bar;
  } = $props();

  const service = createSubmenu(() => ({
    id,
    label: item.label,
    parent,
    onSelect: (details) => bar.service.prop("onSelect")?.(details),
  }));
  const api = $derived(menu.connect(service, normalizeProps));
  let popup = $state<HTMLDivElement>();
  const present = createPresence(
    () => api.open,
    () => [popup],
  );
  // As in MenubarRows: the highlight inside the submenu changes nothing on its row.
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
      // This handler runs before Zag's.
      onkeydown: (event: KeyboardEvent) =>
        moveMenubarMenu(event, menu.connect(bar.service, normalizeProps), bar.menus, bar.id, true),
    }),
  );
</script>

<MenubarRow {item} row={rowProps} />
{#if present()}
  <Portal>
    <div {...api.getPositionerProps()} class={MENUBAR_PARTS.positioner}>
      <!-- Shown through its exit animation, as the menu itself is. -->
      <div {...content} bind:this={popup} hidden={false} class={MENUBAR_PARTS.popup}>
        <div {...api.getListProps()} class={MENUBAR_PARTS.list}>
          <MenubarRows {id} items={item.items ?? []} {service} {bar} />
        </div>
      </div>
    </div>
  </Portal>
{/if}
