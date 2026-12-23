<!--
  @component
  The control of a source of Sources, which the HoverCard around it opens from.
-->
<script lang="ts">
  import { SOURCES_PARTS, type SourceItem } from "@acme/ui-core";
  import SourceText from "./SourceText.svelte";
  import { withTrigger } from "./trigger.svelte.ts";

  let {
    item,
    index,
    snippet,
    onPress,
  }: { item: SourceItem; index: number; snippet: boolean; onPress: () => void } = $props();

  const attributes = withTrigger(() => ({ class: SOURCES_PARTS.button, onclick: onPress }));
</script>

<button {...attributes()} type="button">
  <span class={SOURCES_PARTS.index}>{index + 1}</span>
  <span class={SOURCES_PARTS.content}><SourceText {item} {snippet} /></span>
</button>
