<script module lang="ts">
  import type { SortableListBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { SortableListItem } from "@acme/ui-core";

  export type SortableListProps = SortableListBaseProps &
    RootProps & {
      onReorder?: (ids: string[]) => void;
    };
</script>

<script lang="ts">
  import { arrowDown, arrowUp } from "@acme/tokens/icons";
  import {
    classes,
    reorderSortableIds,
    rootAttributes,
    rootPart,
    SORTABLE_LIST_PARTS,
  } from "@acme/ui-core";
  import Icon from "./Icon.svelte";
  import { useLabels } from "./labels.svelte.ts";

  let {
    label,
    items,
    disabled = false,
    moveUpLabel,
    moveDownLabel,
    onReorder,
    class: className,
    style,
    ...rest
  }: SortableListProps = $props();

  const labels = useLabels();
  const resolvedUp = $derived(moveUpLabel ?? labels().moveUp);
  const resolvedDown = $derived(moveDownLabel ?? labels().moveDown);
</script>

<ul
  {...rootAttributes(rest)}
  aria-label={label}
  class={classes(rootPart("SortableList"), className)}
  {style}
>
  {#each items as item, index (item.id)}
    {@const itemDisabled = disabled || Boolean(item.disabled)}
    <li class={SORTABLE_LIST_PARTS.item} data-disabled={itemDisabled ? "true" : undefined}>
      <div class={SORTABLE_LIST_PARTS.text}>
        <span class={SORTABLE_LIST_PARTS.label}>{item.label}</span>
        {#if item.description}
          <span class={SORTABLE_LIST_PARTS.description}>{item.description}</span>
        {/if}
      </div>
      <div class={SORTABLE_LIST_PARTS.actions}>
        <button
          type="button"
          class={SORTABLE_LIST_PARTS.moveButton}
          aria-label={`${resolvedUp} ${item.label}`}
          disabled={itemDisabled || index === 0}
          onclick={() => onReorder?.(reorderSortableIds(items, index, index - 1))}
        >
          <Icon icon={arrowUp} size="sm" />
        </button>
        <button
          type="button"
          class={SORTABLE_LIST_PARTS.moveButton}
          aria-label={`${resolvedDown} ${item.label}`}
          disabled={itemDisabled || index === items.length - 1}
          onclick={() => onReorder?.(reorderSortableIds(items, index, index + 1))}
        >
          <Icon icon={arrowDown} size="sm" />
        </button>
      </div>
    </li>
  {/each}
</ul>
