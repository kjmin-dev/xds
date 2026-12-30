<!--
  @component
  The rows of a Menu, or of a submenu, whose machine is `service`. Only for Menu: the index does not
  export it.
-->
<script lang="ts">
  import {
    CLOSED_SUBMENU,
    createItemPropsCache,
    type MenuItem,
    menuItemValue,
    submenuId,
  } from "@acme/ui-core";
  import * as menu from "@zag-js/menu";
  import { normalizeProps } from "@zag-js/svelte";
  import MenuRow from "./MenuRow.svelte";
  import MenuSubmenu from "./MenuSubmenu.svelte";

  let {
    id,
    items,
    service,
  }: {
    /** The id of the menu they are in. */
    id: string;
    items: readonly MenuItem[];
    service: menu.Service;
  } = $props();

  const api = $derived(menu.connect(service, normalizeProps));
  // The items' props as they last were while they draw the same, so that a step of the highlight
  // sets the attributes and the handlers of the two items it moves between, not of every item.
  const keep = createItemPropsCache();
  const rowProps = (item: Exclude<MenuItem, "separator">, index: number) => {
    const { disabled } = item;
    const row = api.getItemProps({ value: menuItemValue(id, items, index), disabled });
    return keep(`item:${index}`, item.items && disabled ? { ...row, ...CLOSED_SUBMENU } : row);
  };
</script>

{#each items as item, index (index)}
  {#if item === "separator"}
    <div {...api.getSeparatorProps()} class="acme-menu__separator"></div>
  {:else if item.items && !item.disabled}
    <MenuSubmenu id={submenuId(id, index)} {item} row={rowProps(item, index)} parent={service} />
  {:else}
    <MenuRow {item} row={rowProps(item, index)} />
  {/if}
{/each}
