<!--
  @component
  What Sources says of a source: its title and its domain, and with `snippet` a few of its words.
-->
<script lang="ts">
  import { SOURCES_PARTS, type SourceItem, sourceDomain } from "@acme/ui-core";

  let { item, snippet }: { item: SourceItem; snippet: boolean } = $props();

  const domain = $derived(sourceDomain(item));
</script>

<span class={SOURCES_PARTS.title}>{item.title}</span>
{#if domain}
  <span class={SOURCES_PARTS.domain}>{domain}</span>
{/if}
{#if snippet && item.snippet}
  <span class={SOURCES_PARTS.snippet}>{item.snippet}</span>
{/if}
