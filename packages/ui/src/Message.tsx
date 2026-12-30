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
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import { Fragment, memo, type ReactNode, useState } from "react";
import { CodeBlock } from "./CodeBlock.tsx";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import type { RootProps } from "./root.ts";
import { Table } from "./Table.tsx";

export type { MessageFeedback, MessageRole } from "@acme/ui-core";

export type MessageProps = MessageBaseProps &
  RootProps & {
    children?: ReactNode;
    onBranchChange?: (index: number) => void;
    /**
     * Opens a link of a message in Markdown. Without it the browser does, in a tab of its own.
     */
    onLinkPress?: (href: string) => void;
    onCopy?: () => void;
    onRegenerate?: () => void;
    onFeedback?: (value: MessageFeedback) => void;
  };

type OnLinkPress = ((href: string) => void) | undefined;

const CURSOR = <span className={MESSAGE_PARTS.cursor} aria-hidden="true" />;

function MarkdownPiece({ run }: { run: MarkdownRun }) {
  let piece: ReactNode = run.text;
  if (run.code) piece = <code className={MESSAGE_PARTS.inlineCode}>{piece}</code>;
  if (run.strike) piece = <s>{piece}</s>;
  if (run.italic) piece = <em>{piece}</em>;
  if (run.bold) piece = <strong>{piece}</strong>;
  return piece;
}

function MarkdownText(props: { runs: readonly MarkdownRun[]; onLinkPress: OnLinkPress }) {
  const { runs, onLinkPress } = props;
  return markdownLinks(runs).map(({ href, runs: linked }, index) => {
    const pieces = linked.map((run, at) => <MarkdownPiece key={at} run={run} />);
    if (href === undefined) return <Fragment key={index}>{pieces}</Fragment>;
    return (
      <a
        key={index}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={MESSAGE_PARTS.link}
        onClick={(event) => pressMarkdownLink(event, href, onLinkPress)}
      >
        {pieces}
      </a>
    );
  });
}

type MarkdownProps = {
  blocks: readonly MarkdownBlock[];
  streaming: boolean;
  onLinkPress: OnLinkPress;
};

/** The blocks one under another, with the cursor at the end of the last while more is coming. */
function MarkdownBlocks({ blocks, streaming, onLinkPress }: MarkdownProps) {
  const last = blocks.at(-1);
  return (
    <>
      {blocks.map((block, index) => (
        <MarkdownPart
          key={index}
          block={block}
          streaming={streaming && block === last}
          onLinkPress={onLinkPress}
        />
      ))}
      {streaming && !(last && holdsCursor(last)) && (
        <p className={MESSAGE_PARTS.content}>{CURSOR}</p>
      )}
    </>
  );
}

/** One block, drawn again only when it changes: the reader gives those that did not again. */
const MarkdownPart = memo(
  (props: { block: MarkdownBlock; streaming: boolean; onLinkPress: OnLinkPress }) => {
    const { block, streaming, onLinkPress } = props;
    switch (block.type) {
      case "paragraph":
        return (
          <p className={MESSAGE_PARTS.content}>
            <MarkdownText runs={block.runs} onLinkPress={onLinkPress} />
            {streaming && CURSOR}
          </p>
        );
      case "heading": {
        const Heading = markdownHeading(block.level);
        return (
          // oxlint-disable-next-line react/static-components -- the name of an element, `h3` to `h6`
          <Heading className={MESSAGE_PARTS.heading} data-level={block.level}>
            <MarkdownText runs={block.runs} onLinkPress={onLinkPress} />
            {streaming && CURSOR}
          </Heading>
        );
      }
      case "code":
        return <CodeBlock code={block.text} language={block.language} />;
      case "quote":
        return (
          <blockquote className={MESSAGE_PARTS.quote}>
            <MarkdownBlocks
              blocks={block.blocks}
              streaming={streaming && holdsCursor(block)}
              onLinkPress={onLinkPress}
            />
          </blockquote>
        );
      case "list": {
        const List = block.start === undefined ? "ul" : "ol";
        return (
          <List
            className={MESSAGE_PARTS.list}
            {...(block.start === undefined ? {} : { start: block.start })}
          >
            {block.items.map((item, index) => (
              <li key={index} className={MESSAGE_PARTS.item}>
                <MarkdownBlocks
                  blocks={item}
                  streaming={streaming && holdsCursor(block) && index === block.items.length - 1}
                  onLinkPress={onLinkPress}
                />
              </li>
            ))}
          </List>
        );
      }
      case "table":
        return <Table {...markdownTable(block)} />;
      case "rule":
        return <hr className={MESSAGE_PARTS.rule} />;
    }
  },
);

/** Single conversation message with role styling, streaming state, branch navigation, and actions. */
export function Message(props: MessageProps) {
  const labels = useLabels();
  const {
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
    className,
    style,
  } = props;
  const [read] = useState(createMarkdownReader);
  const resolvedAuthor = messageAuthorLabel(role, author, labels);
  const hasBranches = branchCount !== undefined && branchCount > 1;
  const clampedBranch = hasBranches ? clampBranchIndex(branchIndex, branchCount) : 0;
  const firstBranch = clampedBranch <= 0;
  const lastBranch = clampedBranch >= (branchCount ?? 1) - 1;
  const hasActions = Boolean(onCopy || onRegenerate || onFeedback);
  const showFooter = hasBranches || hasActions;

  return (
    <article
      {...rootAttributes(props)}
      aria-busy={streaming || undefined}
      className={classes(rootPart("Message"), className)}
      style={style}
      data-role={role}
      data-streaming={streaming ? "true" : "false"}
    >
      <div className={MESSAGE_PARTS.header}>
        <span className={MESSAGE_PARTS.author}>{resolvedAuthor}</span>
        {timestamp && <span className={MESSAGE_PARTS.timestamp}>{timestamp}</span>}
      </div>
      <div className={MESSAGE_PARTS.body}>
        {markdown ? (
          <div className={MESSAGE_PARTS.markdown}>
            <MarkdownBlocks
              blocks={read(content)}
              streaming={streaming}
              onLinkPress={onLinkPress}
            />
          </div>
        ) : (
          <p className={MESSAGE_PARTS.content}>
            {content}
            {streaming && CURSOR}
          </p>
        )}
        {children && <div className={MESSAGE_PARTS.extra}>{children}</div>}
      </div>
      {showFooter && (
        <div className={MESSAGE_PARTS.footer}>
          {hasBranches && (
            <div className={MESSAGE_PARTS.branches}>
              {/* At an end it only says that it is disabled: the native attribute would drop the
                focus of the person who has just pressed it. */}
              <button
                type="button"
                className={MESSAGE_PARTS.action}
                aria-label={labels.previousBranch}
                aria-disabled={firstBranch || undefined}
                onClick={() => {
                  if (!firstBranch) onBranchChange?.(clampedBranch - 1);
                }}
              >
                <Icon icon={chevronLeft} size="sm" />
              </button>
              <span className={MESSAGE_PARTS.branchLabel}>
                <span aria-hidden="true">
                  {clampedBranch + 1} / {branchCount}
                </span>
                <span className="sr-only">
                  {messageBranchLabel(labels.stepProgress, clampedBranch, branchCount)}
                </span>
              </span>
              <button
                type="button"
                className={MESSAGE_PARTS.action}
                aria-label={labels.nextBranch}
                aria-disabled={lastBranch || undefined}
                onClick={() => {
                  if (!lastBranch) onBranchChange?.(clampedBranch + 1);
                }}
              >
                <Icon icon={chevronRight} size="sm" />
              </button>
            </div>
          )}
          {hasActions && (
            <div className={MESSAGE_PARTS.actions}>
              {onCopy && (
                <button
                  type="button"
                  className={MESSAGE_PARTS.action}
                  aria-label={labels.copy}
                  onClick={onCopy}
                >
                  <Icon icon={copy} size="sm" />
                </button>
              )}
              {onRegenerate && (
                <button
                  type="button"
                  className={MESSAGE_PARTS.action}
                  aria-label={labels.regenerate}
                  onClick={onRegenerate}
                >
                  <Icon icon={rotateCcw} size="sm" />
                </button>
              )}
              {onFeedback && (
                <>
                  <button
                    type="button"
                    className={MESSAGE_PARTS.action}
                    aria-label={labels.helpful}
                    aria-pressed={feedback === "up"}
                    onClick={() => onFeedback("up")}
                  >
                    <Icon icon={thumbsUp} size="sm" />
                  </button>
                  <button
                    type="button"
                    className={MESSAGE_PARTS.action}
                    aria-label={labels.notHelpful}
                    aria-pressed={feedback === "down"}
                    onClick={() => onFeedback("down")}
                  >
                    <Icon icon={thumbsDown} size="sm" />
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </article>
  );
}
