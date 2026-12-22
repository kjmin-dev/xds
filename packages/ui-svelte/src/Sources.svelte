<script module lang="ts">
  import type { SourcesBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { SourceItem, SourcesVariant } from "@acme/ui-core";

  export type SourcesProps = SourcesBaseProps &
    RootProps & {
      onSelect?: (id: string) => void;
    };
</script>

<script lang="ts">
  import { SOURCES_PARTS, classes, rootAttributes, rootPart, sourceDomain } from "@acme/ui-core";
  import { useDefaults } from "./defaults.svelte.ts";
  import { useLabels } from "./labels.svelte.ts";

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
      {@const domain = sourceDomain(item)}
      <li class={SOURCES_PARTS.item}>
        <button type="button" class={SOURCES_PARTS.button} onclick={() => onSelect?.(item.id)}>
          <span class={SOURCES_PARTS.index}>{index + 1}</span>
          <span class={SOURCES_PARTS.content}>
            <span class={SOURCES_PARTS.title}>{item.title}</span>
            {#if domain}
              <span class={SOURCES_PARTS.domain}>{domain}</span>
            {/if}
            {#if variant === "list" && item.snippet}
              <span class={SOURCES_PARTS.snippet}>{item.snippet}</span>
            {/if}
          </span>
        </button>
      </li>
    {/each}
  </ol>
</div>
