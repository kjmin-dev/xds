<script module lang="ts">
  import type { ConversationBaseProps } from "@acme/ui-core";
  import type { Snippet } from "svelte";
  import type { RootProps } from "./root.ts";

  export type ConversationProps = ConversationBaseProps &
    RootProps & {
      children?: Snippet;
      onJumpToLatest?: () => void;
    };
</script>

<script lang="ts">
  import { arrowDown } from "@acme/tokens/icons";
  import {
    CONVERSATION_PARTS,
    classes,
    isScrolledToBottom,
    rootAttributes,
    rootPart,
  } from "@acme/ui-core";
  import Icon from "./Icon.svelte";
  import { useLabels } from "./labels.svelte.ts";

  let {
    label,
    empty,
    streaming = false,
    atBottom,
    jumpToLatestLabel,
    children,
    onJumpToLatest,
    class: className,
    style,
    ...rest
  }: ConversationProps = $props();

  const labels = useLabels();
  let uncontrolledAtBottom = $state(true);
  const isAtBottom = $derived(atBottom !== undefined ? atBottom : uncontrolledAtBottom);
  let feedEl = $state<HTMLDivElement | null>(null);

  $effect(() => {
    if (!streaming || !isAtBottom || !feedEl) return;
    feedEl.scrollTop = feedEl.scrollHeight;
  });

  function handleScroll() {
    if (atBottom !== undefined || !feedEl) return;
    uncontrolledAtBottom = isScrolledToBottom(
      feedEl.scrollTop,
      feedEl.clientHeight,
      feedEl.scrollHeight,
    );
  }

  function handleJump() {
    if (feedEl) feedEl.scrollTop = feedEl.scrollHeight;
    if (atBottom === undefined) uncontrolledAtBottom = true;
    onJumpToLatest?.();
  }
</script>

<div
  {...rootAttributes(rest)}
  class={classes(rootPart("Conversation"), className)}
  {style}
  data-streaming={streaming ? "true" : "false"}
  data-at-bottom={isAtBottom ? "true" : "false"}
>
  <div
    bind:this={feedEl}
    role="log"
    aria-live="polite"
    aria-label={label}
    aria-busy={streaming || undefined}
    class={CONVERSATION_PARTS.feed}
    onscroll={handleScroll}
  >
    {#if children}
      {@render children()}
    {:else if empty}
      <div class={CONVERSATION_PARTS.empty}>{empty}</div>
    {/if}
  </div>
  {#if !isAtBottom}
    <button type="button" class={CONVERSATION_PARTS.jump} onclick={handleJump}>
      <Icon icon={arrowDown} size="sm" />
      <span>{jumpToLatestLabel ?? labels().jumpToLatest}</span>
    </button>
  {/if}
</div>
