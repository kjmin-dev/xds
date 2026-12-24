<script module lang="ts">
  import type { ConversationBaseProps } from "@acme/ui-core";
  import type { Snippet } from "svelte";
  import type { RootProps } from "./root.ts";

  export type ConversationProps = ConversationBaseProps &
    RootProps & {
      /** The messages of a short feed, all drawn. */
      children?: Snippet;
      /** The message at a place of a long feed, counted from the oldest. */
      renderItem?: Snippet<[index: number]>;
      /** Called after the jump control scrolled the feed to its end. */
      onJumpToLatest?: () => void;
      /** Called when the scroll reaches the feed's end and when it leaves it. */
      onAtBottomChange?: (atBottom: boolean) => void;
    };
</script>

<!--
  @component
  A feed of messages that stays at the newest one while the reader is there. A scroll up lets go
  of it, and a control then offers the way back.

  Give a short feed its messages as `children`, and a long one `count` and `renderItem`: it draws
  the messages near the ones in view. Give either a height, or a parent that has one.
-->
<script lang="ts">
  import { arrowDown } from "@acme/tokens/icons";
  import {
    CONVERSATION_PARTS,
    classes,
    isControlled,
    rootAttributes,
    rootPart,
  } from "@acme/ui-core";
  import { createConversationFeed } from "./conversation-feed.svelte.ts";
  import Icon from "./Icon.svelte";
  import { useLabels } from "./labels.svelte.ts";

  // `atBottom` stays in the rest, where whether it is given at all can be asked.
  let {
    label,
    empty,
    streaming = false,
    jumpToLatestLabel,
    children,
    count,
    itemKey,
    renderItem,
    onJumpToLatest,
    onAtBottomChange,
    class: className,
    style,
    ...rest
  }: ConversationProps = $props();

  const labels = useLabels();
  let scroller = $state<HTMLDivElement>();
  let messages = $state<HTMLDivElement>();
  const feed = createConversationFeed({
    count: () => (renderItem ? (count ?? 0) : undefined),
    itemKey: () => itemKey,
    atBottom: () => (isControlled(rest, "atBottom") ? Boolean(rest.atBottom) : undefined),
    onAtBottomChange: (atBottom) => onAtBottomChange?.(atBottom),
    scroller: () => scroller,
    messages: () => messages,
  });
  const rows = $derived.by(() => {
    const { layout } = feed;
    if (!layout) return [];
    return layout.keys
      .slice(layout.start, layout.end)
      .map((key, place) => ({ key, index: layout.start + place }));
  });

  function handleJump() {
    feed.jump();
    onJumpToLatest?.();
  }
</script>

<div
  {...rootAttributes(rest)}
  class={classes(rootPart("Conversation"), className)}
  {style}
  data-streaming={streaming ? "true" : "false"}
  data-at-bottom={feed.atBottom ? "true" : "false"}
  data-windowed={feed.layout ? "" : undefined}
>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -- the keyboard scrolls it -->
  <div
    bind:this={scroller}
    role="log"
    aria-live={feed.live ? "polite" : "off"}
    aria-label={label}
    aria-busy={streaming || undefined}
    tabindex="0"
    class={CONVERSATION_PARTS.feed}
  >
    <div bind:this={messages} class={CONVERSATION_PARTS.messages} style={feed.style}>
      {#if renderItem}
        {#each rows as { key, index } (key)}
          <div data-index={index} class={CONVERSATION_PARTS.row}>{@render renderItem(index)}</div>
        {/each}
      {:else}
        {@render children?.()}
      {/if}
    </div>
    <!-- Shown by the stylesheet while there are no messages before it. -->
    {#if empty}
      <div class={CONVERSATION_PARTS.empty}>{empty}</div>
    {/if}
  </div>
  {#if !feed.atBottom}
    <button type="button" class={CONVERSATION_PARTS.jump} onclick={handleJump}>
      <Icon icon={arrowDown} size="sm" />
      <span>{jumpToLatestLabel ?? labels().jumpToLatest}</span>
    </button>
  {/if}
</div>
