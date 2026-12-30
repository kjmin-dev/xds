<!--
  @component
  An item of a Menu, or of a submenu. Only for Menu: the index does not export it.
-->
<script lang="ts">
  import { check, chevronRight } from "@acme/tokens/icons";
  import { type MenuItem, menuItemClass } from "@acme/ui-core";
  import Icon from "./Icon.svelte";
  import { useLabels } from "./labels.svelte.ts";

  let { item, row }: { item: Exclude<MenuItem, "separator">; row: object } = $props();

  const labels = useLabels();
</script>

<div {...row} class={menuItemClass(item.danger)}>
  {#if item.icon}
    <Icon icon={item.icon} size="sm" class="acme-menu__item-icon" />
  {/if}
  <span class="flex-1">{item.label}</span>
  {#if item.shortcut}<kbd class="acme-menu__shortcut">{item.shortcut}</kbd>{/if}
  <!-- Named, so a screen reader hears the state that the check shows. -->
  {#if item.selected}
    <Icon icon={check} size="sm" label={labels().stateSelected} />
  {/if}
  {#if item.items}
    <Icon icon={chevronRight} size="sm" class="acme-menu__item-icon acme-menu__chevron" />
  {/if}
</div>
