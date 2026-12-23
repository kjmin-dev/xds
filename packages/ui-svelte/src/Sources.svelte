<script module lang="ts">
  import type { SourcesBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { SourceItem, SourcesVariant } from "@acme/ui-core";

  export type SourcesProps = SourcesBaseProps &
    RootProps & {
      onSelect?: (id: string) => void;
    };
</script>

<!--
  @component
  Inline citation pills, or a list of cited references. A pointer or the keyboard's focus on an
  inline citation shows its source beside it; a press chooses the source.
-->
<script lang="ts">
  import {
    SOURCES_PARTS,
    classes,
    hasSourcePreview,
    rootAttributes,
    rootPart,
  } from "@acme/ui-core";
  import { useDefaults } from "./defaults.svelte.ts";
  import HoverCard from "./HoverCard.svelte";
  import { useLabels } from "./labels.svelte.ts";
  import SourceCitation from "./SourceCitation.svelte";
  import SourceText from "./SourceText.svelte";

  let {
    label,
    items,
    variant: ownVariant,
    onSelect,
    class: className,
    style,
    ...rest
  }: SourcesProps = $props();

  const defaults = useDefaults("Sources");
  const labels = useLabels();
  const variant = $derived(ownVariant ?? defaults().variant ?? "inline");
  const resolvedLabel = $derived(label || labels().sources);
</script>

<div
  {...rootAttributes(rest)}
  role="region"
  aria-label={resolvedLabel}
  class={classes(rootPart("Sources"), className)}
  {style}
  data-variant={variant}
>
  <div class={SOURCES_PARTS.header}>
    <span class={SOURCES_PARTS.label}>{resolvedLabel}</span>
    <span class={SOURCES_PARTS.count}>{items.length}</span>
  </div>
  <ol class={SOURCES_PARTS.list}>
    {#each items as item, index (item.id)}
      {#snippet citation()}
        <SourceCitation
          {item}
          {index}
          snippet={variant === "list"}
          onPress={() => onSelect?.(item.id)}
        />
      {/snippet}
      <li class={SOURCES_PARTS.item}>
        {#if variant === "inline" && hasSourcePreview(item)}
          <HoverCard trigger={citation} class={SOURCES_PARTS.preview}>
            <SourceText {item} snippet />
          </HoverCard>
        {:else}
          {@render citation()}
        {/if}
      </li>
    {/each}
  </ol>
</div>
