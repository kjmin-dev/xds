<!--
  @component
  A list whose rows a person puts in order: by dragging one by its handle, or with the buttons at
  its end, which are what the keyboard and a screen reader use. A disabled row keeps its place.
-->
<script module lang="ts">
  import type { SortableListBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { SortableListItem } from "@acme/ui-core";

  export type SortableListProps = SortableListBaseProps &
    RootProps & {
      /** Called with the ids in their new order, once for each move. */
      onReorder?: (ids: string[]) => void;
    };
</script>

<script lang="ts">
  import { arrowDown, arrowUp, gripVertical } from "@acme/tokens/icons";
  import {
    classes,
    dragSortableRow,
    moveSortableRow,
    nextSortablePlace,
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
    {@const still = disabled || Boolean(item.disabled)}
    <li
      class={SORTABLE_LIST_PARTS.item}
      data-value={item.id}
      data-disabled={still ? "true" : undefined}
    >
      <span
        aria-hidden="true"
        class={SORTABLE_LIST_PARTS.handle}
        onpointerdown={(event) => {
          if (!still) dragSortableRow(event, items, onReorder);
        }}
      >
        <Icon icon={gripVertical} size="sm" />
      </span>
      <div class={SORTABLE_LIST_PARTS.text}>
        <span class={SORTABLE_LIST_PARTS.label}>{item.label}</span>
        {#if item.description}
          <span class={SORTABLE_LIST_PARTS.description}>{item.description}</span>
        {/if}
      </div>
      <div class={SORTABLE_LIST_PARTS.actions}>
        <button
          type="button"
          class={classes(SORTABLE_LIST_PARTS.moveButton, SORTABLE_LIST_PARTS.moveUp)}
          aria-label={`${resolvedUp} ${item.label}`}
          disabled={still || nextSortablePlace(items, index, -1) === undefined}
          onclick={(event) => moveSortableRow(event.currentTarget, items, index, -1, onReorder)}
        >
          <Icon icon={arrowUp} size="sm" />
        </button>
        <button
          type="button"
          class={classes(SORTABLE_LIST_PARTS.moveButton, SORTABLE_LIST_PARTS.moveDown)}
          aria-label={`${resolvedDown} ${item.label}`}
          disabled={still || nextSortablePlace(items, index, 1) === undefined}
          onclick={(event) => moveSortableRow(event.currentTarget, items, index, 1, onReorder)}
        >
          <Icon icon={arrowDown} size="sm" />
        </button>
      </div>
    </li>
  {/each}
</ul>
