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
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import type { ReactNode } from "react";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import type { RootProps } from "./root.ts";

export type { MessageFeedback, MessageRole } from "@acme/ui-core";

export type MessageProps = MessageBaseProps &
  RootProps & {
    children?: ReactNode;
    onBranchChange?: (index: number) => void;
    onCopy?: () => void;
    onRegenerate?: () => void;
    onFeedback?: (value: MessageFeedback) => void;
  };

/** Single conversation message with role styling, streaming state, branch navigation, and actions. */
export function Message(props: MessageProps) {
  const labels = useLabels();
  const {
    role,
    content,
    author,
    timestamp,
    streaming = false,
    branchIndex = 0,
    branchCount,
    feedback,
    children,
    onBranchChange,
    onCopy,
    onRegenerate,
    onFeedback,
    className,
    style,
  } = props;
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
        <p className={MESSAGE_PARTS.content}>
          {content}
          {streaming && <span className={MESSAGE_PARTS.cursor} aria-hidden="true" />}
        </p>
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
