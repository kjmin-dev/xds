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
  rootPart,
} from "@acme/ui-core";
import { type Element, Show } from "solid-js";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type { MessageFeedback, MessageRole } from "@acme/ui-core";

export type MessageProps = MessageBaseProps &
  RootProps & {
    children?: Element;
    onBranchChange?: (index: number) => void;
    onCopy?: () => void;
    onRegenerate?: () => void;
    onFeedback?: (value: MessageFeedback) => void;
  };

const ROOT = rootPart("Message");

export function Message(props: MessageProps) {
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
        <p class={MESSAGE_PARTS.content}>
          {props.content}
          <Show when={streaming()}>
            <span class={MESSAGE_PARTS.cursor} aria-hidden="true" />
          </Show>
        </p>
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
