<script module lang="ts">
  import type { BarListBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { BarListItem, BarListRow, BarListSize, BarListTone } from "@acme/ui-core";

  export type BarListProps = BarListBaseProps &
    RootProps & {
      onSelect?: (id: string) => void;
    };
</script>

<script lang="ts">
  import { BAR_LIST_PARTS, barListRows, classes, rootAttributes, rootPart } from "@acme/ui-core";
  import { useDefaults } from "./defaults.svelte.ts";

  const props: BarListProps = $props();
  const defaults = useDefaults("BarList");

  const tone = $derived(props.tone ?? defaults().tone ?? "accent");
  const size = $derived(props.size ?? defaults().size ?? "md");
  const showValues = $derived(props.showValues ?? true);
  const rows = $derived(barListRows(props.items, props.max, props.sort ?? false));
  const root = $derived(rootAttributes(props));
</script>

<ul
  {...root}
  aria-label={props.label}
  data-tone={tone}
  data-size={size}
  class={classes(rootPart("BarList"), props.class)}
  style={props.style}
>
  {#each rows as row (row.item.id)}
    <li class={BAR_LIST_PARTS.row}>
      {#if props.onSelect}
        <button
          type="button"
          class={BAR_LIST_PARTS.button}
          onclick={() => props.onSelect?.(row.item.id)}
        >
          <span class={BAR_LIST_PARTS.bar} style={`width: ${row.percent}%`} aria-hidden="true"
          ></span>
          <span class={BAR_LIST_PARTS.content}>
            <span class={BAR_LIST_PARTS.label}>{row.item.label}</span>
            {#if showValues}
              <span class={BAR_LIST_PARTS.value}>{row.displayValue}</span>
            {/if}
          </span>
        </button>
      {:else}
        <span class={BAR_LIST_PARTS.bar} style={`width: ${row.percent}%`} aria-hidden="true"></span>
        <span class={BAR_LIST_PARTS.content}>
          <span class={BAR_LIST_PARTS.label}>{row.item.label}</span>
          {#if showValues}
            <span class={BAR_LIST_PARTS.value}>{row.displayValue}</span>
          {/if}
        </span>
      {/if}
    </li>
  {/each}
</ul>
