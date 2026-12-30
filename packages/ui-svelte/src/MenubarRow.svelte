<!--
  @component
  An item of a Menubar's open menu, or of a submenu in it. Only for Menubar: the index does not
  export it.
-->
<script lang="ts">
  import { chevronRight } from "@acme/tokens/icons";
  import { MENUBAR_PARTS, type MenubarItem, menubarItemClass } from "@acme/ui-core";
  import Icon from "./Icon.svelte";

  let { item, row }: { item: MenubarItem; row: object } = $props();
</script>

<div {...row} class={menubarItemClass(item.danger)}>
  <span class={MENUBAR_PARTS.itemLabel}>{item.label}</span>
  {#if item.shortcut}<kbd class={MENUBAR_PARTS.shortcut}>{item.shortcut}</kbd>{/if}
  {#if item.items}<Icon icon={chevronRight} size="sm" class={MENUBAR_PARTS.chevron} />{/if}
</div>
