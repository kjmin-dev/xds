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
  import { classes, rootAttributes, rootPart, SPOILER_PARTS } from "@acme/ui-core";
  import { useLabels } from "./labels.svelte.ts";

  let {
    label,
    maxLines = 3,
    expanded,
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
  let internal = $state<boolean | undefined>(undefined);
  const isExpanded = $derived(expanded !== undefined ? expanded : (internal ?? defaultExpanded));

  function toggle() {
    const next = !isExpanded;
    if (expanded === undefined) internal = next;
    onExpandedChange?.(next);
  }
</script>

<div
  {...rootAttributes(rest)}
  role="region"
  aria-label={label}
  class={classes(rootPart("Spoiler"), className)}
  {style}
  data-expanded={isExpanded ? "true" : "false"}
>
  <div id={contentId} class={SPOILER_PARTS.content} style={`--acme-spoiler-max-lines:${maxLines}`}>
    {@render children()}
  </div>
  <button
    type="button"
    class={SPOILER_PARTS.toggle}
    aria-expanded={isExpanded}
    aria-controls={contentId}
    onclick={toggle}
  >
    {isExpanded ? (collapseLabel ?? labels().showLess) : (expandLabel ?? labels().showMore)}
  </button>
</div>
