<!--
  @component
  Cuts long content off after a number of lines, with a toggle that shows the rest. Content that
  fits has no toggle. Without `expanded` it keeps its own state, from `defaultExpanded`.
-->
<script module lang="ts">
  import type { SpoilerBaseProps } from "@acme/ui-core";
  import type { Snippet } from "svelte";
  import type { RootProps } from "./root.ts";

  export type SpoilerProps = SpoilerBaseProps &
    RootProps & {
      children: Snippet;
      onExpandedChange?: (expanded: boolean) => void;
    };
</script>

<script lang="ts">
  import { classes, rootAttributes, rootPart, SPOILER_PARTS, watchSpoiler } from "@acme/ui-core";
  import { controllable } from "./controllable.svelte.ts";
  import { useLabels } from "./labels.svelte.ts";

  // `expanded` stays in the rest props, which tell whether the app gives it at all.
  let {
    label,
    maxLines = 3,
    defaultExpanded = false,
    expandLabel,
    collapseLabel,
    children,
    onExpandedChange,
    class: className,
    style,
    ...rest
  }: SpoilerProps = $props();

  const labels = useLabels();
  const contentId = $props.id();
  const expanded = controllable(
    () => rest,
    "expanded",
    () => rest.expanded ?? false,
    () => defaultExpanded,
    () => onExpandedChange,
  );
  let content = $state<HTMLDivElement>();
  let clamped = $state(false);
  $effect(() => (content ? watchSpoiler(content, (next) => (clamped = next)) : undefined));
</script>

<div
  {...rootAttributes(rest)}
  role="region"
  aria-label={label}
  class={classes(rootPart("Spoiler"), className)}
  {style}
  data-expanded={expanded.current ? "true" : "false"}
>
  <div
    bind:this={content}
    id={contentId}
    class={SPOILER_PARTS.content}
    style:--acme-spoiler-max-lines={maxLines}
  >
    {@render children()}
  </div>
  {#if clamped}
    <button
      type="button"
      class={SPOILER_PARTS.toggle}
      aria-expanded={expanded.current}
      aria-controls={contentId}
      onclick={() => expanded.set(!expanded.current)}
    >
      {expanded.current ? (collapseLabel ?? labels().showLess) : (expandLabel ?? labels().showMore)}
    </button>
  {/if}
</div>
