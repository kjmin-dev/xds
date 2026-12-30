<script module lang="ts">
  import type { MessageBaseProps, MessageFeedback } from "@acme/ui-core";
  import type { Snippet } from "svelte";
  import type { RootProps } from "./root.ts";

  export type { MessageFeedback, MessageRole } from "@acme/ui-core";

  export type MessageProps = MessageBaseProps &
    RootProps & {
      children?: Snippet;
      onBranchChange?: (index: number) => void;
      /**
       * Opens a link of a message in Markdown. Without it the browser does, in a tab of its own.
       */
      onLinkPress?: (href: string) => void;
      onCopy?: () => void;
      onRegenerate?: () => void;
      onFeedback?: (value: MessageFeedback) => void;
    };
</script>

<script lang="ts">
  import {
    chevronLeft,
    chevronRight,
    copy,
    rotateCcw,
    thumbsDown,
    thumbsUp,
  } from "@acme/tokens/icons";
  import {
    MESSAGE_PARTS,
    clampBranchIndex,
    createMarkdownReader,
    classes,
    messageAuthorLabel,
    messageBranchLabel,
    rootAttributes,
    rootPart,
  } from "@acme/ui-core";
  import Icon from "./Icon.svelte";
  import { useLabels } from "./labels.svelte.ts";
  import MessageMarkdown from "./MessageMarkdown.svelte";

  let {
    role,
    content,
    markdown = false,
    author,
    timestamp,
    streaming = false,
    branchIndex = 0,
    branchCount,
    feedback,
    children,
    onBranchChange,
    onLinkPress,
    onCopy,
    onRegenerate,
    onFeedback,
    class: className,
    style,
    ...rest
  }: MessageProps = $props();

  const labels = useLabels();
  const read = createMarkdownReader();
  const blocks = $derived(markdown ? read(content) : []);
  const resolvedAuthor = $derived(messageAuthorLabel(role, author, labels()));
  const hasBranches = $derived(branchCount !== undefined && branchCount > 1);
  const clampedBranch = $derived(hasBranches ? clampBranchIndex(branchIndex, branchCount ?? 0) : 0);
  const firstBranch = $derived(clampedBranch <= 0);
  const lastBranch = $derived(clampedBranch >= (branchCount ?? 1) - 1);
  const hasActions = $derived(Boolean(onCopy || onRegenerate || onFeedback));
</script>

<article
  {...rootAttributes(rest)}
  aria-busy={streaming || undefined}
  class={classes(rootPart("Message"), className)}
  {style}
  data-role={role}
  data-streaming={streaming ? "true" : "false"}
>
  <div class={MESSAGE_PARTS.header}>
    <span class={MESSAGE_PARTS.author}>{resolvedAuthor}</span>
    {#if timestamp}
      <span class={MESSAGE_PARTS.timestamp}>{timestamp}</span>
    {/if}
  </div>
  <div class={MESSAGE_PARTS.body}>
    {#if markdown}
      <div class={MESSAGE_PARTS.markdown}>
        <MessageMarkdown {blocks} {streaming} {onLinkPress} />
      </div>
    {:else}
      <p class={MESSAGE_PARTS.content}>
        {content}{#if streaming}<span class={MESSAGE_PARTS.cursor} aria-hidden="true"></span>{/if}
      </p>
    {/if}
    {#if children}
      <div class={MESSAGE_PARTS.extra}>
        {@render children()}
      </div>
    {/if}
  </div>
  {#if hasBranches || hasActions}
    <div class={MESSAGE_PARTS.footer}>
      {#if hasBranches}
        <div class={MESSAGE_PARTS.branches}>
          <!-- At an end it only says that it is disabled: the native attribute would drop the focus
            of the person who has just pressed it. -->
          <button
            type="button"
            class={MESSAGE_PARTS.action}
            aria-label={labels().previousBranch}
            aria-disabled={firstBranch || undefined}
            onclick={() => {
              if (!firstBranch) onBranchChange?.(clampedBranch - 1);
            }}
          >
            <Icon icon={chevronLeft} size="sm" />
          </button>
          <span class={MESSAGE_PARTS.branchLabel}>
            <span aria-hidden="true">{clampedBranch + 1} / {branchCount}</span>
            <span class="sr-only">
              {messageBranchLabel(labels().stepProgress, clampedBranch, branchCount ?? 0)}
            </span>
          </span>
          <button
            type="button"
            class={MESSAGE_PARTS.action}
            aria-label={labels().nextBranch}
            aria-disabled={lastBranch || undefined}
            onclick={() => {
              if (!lastBranch) onBranchChange?.(clampedBranch + 1);
            }}
          >
            <Icon icon={chevronRight} size="sm" />
          </button>
        </div>
      {/if}
      {#if hasActions}
        <div class={MESSAGE_PARTS.actions}>
          {#if onCopy}
            <button
              type="button"
              class={MESSAGE_PARTS.action}
              aria-label={labels().copy}
              onclick={() => onCopy()}
            >
              <Icon icon={copy} size="sm" />
            </button>
          {/if}
          {#if onRegenerate}
            <button
              type="button"
              class={MESSAGE_PARTS.action}
              aria-label={labels().regenerate}
              onclick={() => onRegenerate()}
            >
              <Icon icon={rotateCcw} size="sm" />
            </button>
          {/if}
          {#if onFeedback}
            <button
              type="button"
              class={MESSAGE_PARTS.action}
              aria-label={labels().helpful}
              aria-pressed={feedback === "up"}
              onclick={() => onFeedback("up")}
            >
              <Icon icon={thumbsUp} size="sm" />
            </button>
            <button
              type="button"
              class={MESSAGE_PARTS.action}
              aria-label={labels().notHelpful}
              aria-pressed={feedback === "down"}
              onclick={() => onFeedback("down")}
            >
              <Icon icon={thumbsDown} size="sm" />
            </button>
          {/if}
        </div>
      {/if}
    </div>
  {/if}
</article>
