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
  type MessageBaseProps,
  type MessageFeedback,
  clampBranchIndex,
  classes,
  messageAuthorLabel,
  messageBranchLabel,
  createMarkdownReader,
  holdsCursor,
  type MarkdownBlock,
  markdownHeading,
  markdownLinks,
  type MarkdownRun,
  markdownTable,
  pressMarkdownLink,
  rootPart,
} from "@acme/ui-core";
import { Dynamic } from "@solidjs/web";
import { createMemo, type Element, For, Show } from "solid-js";
import { CodeBlock } from "./CodeBlock.tsx";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";
import { Table } from "./Table.tsx";

export type { MessageFeedback, MessageRole } from "@acme/ui-core";

export type MessageProps = MessageBaseProps &
  RootProps & {
    children?: Element;
    onBranchChange?: (index: number) => void;
    /**
     * Opens a link of a message in Markdown. Without it the browser does, in a tab of its own.
     */
    onLinkPress?: (href: string) => void;
    onCopy?: () => void;
    onRegenerate?: () => void;
    onFeedback?: (value: MessageFeedback) => void;
  };

const ROOT = rootPart("Message");

type OnLinkPress = ((href: string) => void) | undefined;

const Cursor = () => <span class={MESSAGE_PARTS.cursor} aria-hidden="true" />;

function piece(run: MarkdownRun): Element {
  const code = () =>
    run.code ? <code class={MESSAGE_PARTS.inlineCode}>{run.text}</code> : run.text;
  const struck = () => (run.strike ? <s>{code()}</s> : code());
  const slanted = () => (run.italic ? <em>{struck()}</em> : struck());
  return run.bold ? <strong>{slanted()}</strong> : slanted();
}

function MarkdownText(props: { runs: readonly MarkdownRun[]; onLinkPress: OnLinkPress }) {
  return (
    <For each={markdownLinks(props.runs)}>
      {({ href, runs }) =>
        href === undefined ? (
          runs.map(piece)
        ) : (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            class={MESSAGE_PARTS.link}
            onClick={(event) => pressMarkdownLink(event, href, props.onLinkPress)}
          >
            {runs.map(piece)}
          </a>
        )
      }
    </For>
  );
}

/** The blocks one under another, with the cursor at the end of the last while more is coming. */
function MarkdownBlocks(props: {
  blocks: readonly MarkdownBlock[];
  streaming: boolean;
  onLinkPress: OnLinkPress;
}) {
  const last = () => props.blocks.at(-1);
  // A block that did not change is the same object again, and `For` keeps its elements.
  return (
    <>
      <For each={props.blocks}>
        {(block) => (
          <MarkdownPart
            block={block}
            streaming={props.streaming && block === last()}
            onLinkPress={props.onLinkPress}
          />
        )}
      </For>
      <Show when={props.streaming && !holdsCursor(last() ?? { type: "rule" })}>
        <p class={MESSAGE_PARTS.content}>
          <Cursor />
        </p>
      </Show>
    </>
  );
}

function MarkdownPart(props: {
  block: MarkdownBlock;
  streaming: boolean;
  onLinkPress: OnLinkPress;
}) {
  const block = props.block;
  switch (block.type) {
    case "paragraph":
      return (
        <p class={MESSAGE_PARTS.content}>
          <MarkdownText runs={block.runs} onLinkPress={props.onLinkPress} />
          <Show when={props.streaming}>
            <Cursor />
          </Show>
        </p>
      );
    case "heading":
      return (
        <Dynamic
          component={markdownHeading(block.level)}
          class={MESSAGE_PARTS.heading}
          data-level={block.level}
        >
          <MarkdownText runs={block.runs} onLinkPress={props.onLinkPress} />
          <Show when={props.streaming}>
            <Cursor />
          </Show>
        </Dynamic>
      );
    case "code":
      return <CodeBlock code={block.text} language={block.language} />;
    case "quote":
      return (
        <blockquote class={MESSAGE_PARTS.quote}>
          <MarkdownBlocks
            blocks={block.blocks}
            streaming={props.streaming && holdsCursor(block)}
            onLinkPress={props.onLinkPress}
          />
        </blockquote>
      );
    case "list": {
      const items = () => (
        <For each={block.items}>
          {(item, index) => (
            <li class={MESSAGE_PARTS.item}>
              <MarkdownBlocks
                blocks={item}
                streaming={
                  props.streaming && holdsCursor(block) && index() === block.items.length - 1
                }
                onLinkPress={props.onLinkPress}
              />
            </li>
          )}
        </For>
      );
      return block.start === undefined ? (
        <ul class={MESSAGE_PARTS.list}>{items()}</ul>
      ) : (
        <ol class={MESSAGE_PARTS.list} start={block.start}>
          {items()}
        </ol>
      );
    }
    case "table":
      return <Table {...markdownTable(block)} />;
    case "rule":
      return <hr class={MESSAGE_PARTS.rule} />;
  }
}

export function Message(props: MessageProps) {
  const read = createMarkdownReader();
  const blocks = createMemo(() => (props.markdown ? read(props.content) : []));
  const labels = useLabels();
  const streaming = () => Boolean(props.streaming);
  const hasBranches = () => props.branchCount !== undefined && props.branchCount > 1;
  const clampedBranch = () =>
    hasBranches() ? clampBranchIndex(props.branchIndex ?? 0, props.branchCount ?? 0) : 0;
  const firstBranch = () => clampedBranch() <= 0;
  const lastBranch = () => clampedBranch() >= (props.branchCount ?? 1) - 1;
  const hasActions = () => Boolean(props.onCopy || props.onRegenerate || props.onFeedback);

  return (
    <article
      {...rootAttributes(props)}
      aria-busy={streaming() ? "true" : undefined}
      class={classes(ROOT, props.class)}
      style={props.style}
      data-role={props.role}
      data-streaming={streaming() ? "true" : "false"}
    >
      <div class={MESSAGE_PARTS.header}>
        <span class={MESSAGE_PARTS.author}>
          {messageAuthorLabel(props.role, props.author, labels())}
        </span>
        <Show when={props.timestamp}>
          {(ts) => <span class={MESSAGE_PARTS.timestamp}>{ts()}</span>}
        </Show>
      </div>
      <div class={MESSAGE_PARTS.body}>
        <Show
          when={props.markdown}
          fallback={
            <p class={MESSAGE_PARTS.content}>
              {props.content}
              <Show when={streaming()}>
                <Cursor />
              </Show>
            </p>
          }
        >
          <div class={MESSAGE_PARTS.markdown}>
            <MarkdownBlocks
              blocks={blocks()}
              streaming={streaming()}
              onLinkPress={props.onLinkPress}
            />
          </div>
        </Show>
        <Show when={props.children}>
          <div class={MESSAGE_PARTS.extra}>{props.children}</div>
        </Show>
      </div>
      <Show when={hasBranches() || hasActions()}>
        <div class={MESSAGE_PARTS.footer}>
          <Show when={hasBranches()}>
            <div class={MESSAGE_PARTS.branches}>
              {/* At an end it only says that it is disabled: the native attribute would drop the
                focus of the person who has just pressed it. */}
              <button
                type="button"
                class={MESSAGE_PARTS.action}
                aria-label={labels().previousBranch}
                aria-disabled={firstBranch() ? "true" : undefined}
                onClick={() => {
                  if (!firstBranch()) props.onBranchChange?.(clampedBranch() - 1);
                }}
              >
                <Icon icon={chevronLeft} size="sm" />
              </button>
              <span class={MESSAGE_PARTS.branchLabel}>
                <span aria-hidden="true">
                  {clampedBranch() + 1} / {props.branchCount}
                </span>
                <span class="sr-only">
                  {messageBranchLabel(
                    labels().stepProgress,
                    clampedBranch(),
                    props.branchCount ?? 0,
                  )}
                </span>
              </span>
              <button
                type="button"
                class={MESSAGE_PARTS.action}
                aria-label={labels().nextBranch}
                aria-disabled={lastBranch() ? "true" : undefined}
                onClick={() => {
                  if (!lastBranch()) props.onBranchChange?.(clampedBranch() + 1);
                }}
              >
                <Icon icon={chevronRight} size="sm" />
              </button>
            </div>
          </Show>
          <Show when={hasActions()}>
            <div class={MESSAGE_PARTS.actions}>
              <Show when={props.onCopy}>
                <button
                  type="button"
                  class={MESSAGE_PARTS.action}
                  aria-label={labels().copy}
                  onClick={() => props.onCopy?.()}
                >
                  <Icon icon={copy} size="sm" />
                </button>
              </Show>
              <Show when={props.onRegenerate}>
                <button
                  type="button"
                  class={MESSAGE_PARTS.action}
                  aria-label={labels().regenerate}
                  onClick={() => props.onRegenerate?.()}
                >
                  <Icon icon={rotateCcw} size="sm" />
                </button>
              </Show>
              <Show when={props.onFeedback}>
                <button
                  type="button"
                  class={MESSAGE_PARTS.action}
                  aria-label={labels().helpful}
                  aria-pressed={props.feedback === "up" ? "true" : "false"}
                  onClick={() => props.onFeedback?.("up")}
                >
                  <Icon icon={thumbsUp} size="sm" />
                </button>
                <button
                  type="button"
                  class={MESSAGE_PARTS.action}
                  aria-label={labels().notHelpful}
                  aria-pressed={props.feedback === "down" ? "true" : "false"}
                  onClick={() => props.onFeedback?.("down")}
                >
                  <Icon icon={thumbsDown} size="sm" />
                </button>
              </Show>
            </div>
          </Show>
        </div>
      </Show>
    </article>
  );
}
