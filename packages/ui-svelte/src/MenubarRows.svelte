<!--
  @component
  The rows of a Menubar's open menu, or of a submenu in it, whose machine is `service`. Only for
  Menubar: the index does not export it.
-->
<script lang="ts">
  import {
    CLOSED_SUBMENU,
    createItemPropsCache,
    MENUBAR_PARTS,
    type MenubarItem,
    menubarItemValue,
    submenuId,
  } from "@acme/ui-core";
  import * as menu from "@zag-js/menu";
  import { normalizeProps } from "@zag-js/svelte";
  import MenubarRow from "./MenubarRow.svelte";
  import MenubarSubmenu, { type Bar } from "./MenubarSubmenu.svelte";

  let {
    id,
    items,
    service,
    bar,
  }: {
    /** The id of the menu they are in. */
    id: string;
    items: readonly MenubarItem[];
    service: menu.Service;
    bar: Bar;
  } = $props();

  const api = $derived(menu.connect(service, normalizeProps));
  const keep = createItemPropsCache();
  const rowProps = (item: MenubarItem) => {
    const { disabled } = item;
    const row = api.getItemProps({ value: menubarItemValue(id, item), disabled });
    return keep(item.id, item.items && disabled ? { ...row, ...CLOSED_SUBMENU } : row);
  };
</script>

{#each items as item (item.id)}
  {#if item.separator}
    <div {...api.getSeparatorProps()} class={MENUBAR_PARTS.separator}></div>
  {:else if item.items && !item.disabled}
    <MenubarSubmenu
      id={submenuId(id, item.id)}
      {item}
      row={rowProps(item)}
      parent={service}
      {bar}
    />
  {:else}
    <MenubarRow {item} row={rowProps(item)} />
  {/if}
{/each}
