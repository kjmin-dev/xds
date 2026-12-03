<!--
  @component
  Moves through a list split into pages: a step back, the first and the last pages, the page
  shown with an ellipsis for those left out, and a step on. A navigation landmark; the page shown
  is marked as the current page. Without `value` it keeps its own, from `defaultValue`.
-->
<script module lang="ts">
  import type { PaginationBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type PaginationProps = PaginationBaseProps &
    RootProps & {
      /** Called with the page to show, from 1. */
      onChange?: (value: number) => void;
    };
</script>

<script lang="ts">
  import {
    clampPage,
    classes,
    PAGINATION_PARTS,
    PAGINATION_STEPS,
    paginationEntries,
    rootAttributes,
    rootPart,
  } from "@acme/ui-core";
  import { controllable } from "./controllable.svelte.ts";
  import Icon from "./Icon.svelte";
  import { useLabels } from "./labels.svelte.ts";

  // `value` stays in the rest, where whether it is given at all can be asked.
  let {
    count,
    defaultValue,
    label,
    previousLabel,
    nextLabel,
    onChange,
    class: className,
    style,
    ...rest
  }: PaginationProps = $props();

  const control = controllable<number | undefined, number>(
    () => rest,
    "value",
    () => rest.value,
    () => defaultValue ?? 1,
    () => onChange,
  );
  const labels = useLabels();
  const page = $derived(clampPage(control.current ?? 1, count));
  const last = $derived(Math.max(1, Math.floor(count)));
  const entries = $derived(paginationEntries(page, count));
  const go = (next: number) => {
    if (next !== page && next >= 1 && next <= last) control.set(next);
  };
</script>

<nav
  {...rootAttributes(rest)}
  aria-label={label ?? labels().pagination}
  class={classes(rootPart("Pagination"), className)}
  {style}
>
  <ul class={PAGINATION_PARTS.list}>
    <li>
      <button
        type="button"
        class={PAGINATION_PARTS.step}
        aria-label={previousLabel ?? labels().previousPage}
        aria-disabled={page <= 1 ? true : undefined}
        onclick={() => go(page - 1)}
      >
        <Icon name={PAGINATION_STEPS.previous} size={PAGINATION_STEPS.size} />
      </button>
    </li>
    <!-- A gap is known by where it is; a page by its number. -->
    {#each entries as entry, index (entry === "gap" ? `gap-${index}` : entry)}
      <li>
        {#if entry === "gap"}
          <span class={PAGINATION_PARTS.gap} aria-hidden="true">…</span>
        {:else}
          <button
            type="button"
            class={PAGINATION_PARTS.page}
            aria-current={entry === page ? "page" : undefined}
            onclick={() => go(entry)}
          >
            {entry}
          </button>
        {/if}
      </li>
    {/each}
    <li>
      <button
        type="button"
        class={PAGINATION_PARTS.step}
        aria-label={nextLabel ?? labels().nextPage}
        aria-disabled={page >= last ? true : undefined}
        onclick={() => go(page + 1)}
      >
        <Icon name={PAGINATION_STEPS.next} size={PAGINATION_STEPS.size} />
      </button>
    </li>
  </ul>
</nav>
