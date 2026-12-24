import { arrowDown } from "@acme/tokens/icons";
import {
  CONVERSATION_PARTS,
  type ConversationBaseProps,
  classes,
  isControlled,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import type { ReactNode } from "react";
import { useConversationFeed } from "./conversation-feed.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import type { RootProps } from "./root.ts";

export type ConversationProps = ConversationBaseProps &
  RootProps & {
    /** The messages of a short feed, all drawn. */
    children?: ReactNode;
    /** The message at a place of a long feed, counted from the oldest. */
    renderItem?: (index: number) => ReactNode;
    /** Called after the jump control scrolled the feed to its end. */
    onJumpToLatest?: () => void;
    /** Called when the scroll reaches the feed's end and when it leaves it. */
    onAtBottomChange?: (atBottom: boolean) => void;
  };

/**
 * A feed of messages that stays at the newest one while the reader is there. A scroll up lets go
 * of it, and a control then offers the way back.
 *
 * Give a short feed its messages as `children`, and a long one `count` and `renderItem`: it draws
 * the messages near the ones in view. Give either a height, or a parent that has one.
 */
export function Conversation(props: ConversationProps) {
  const labels = useLabels();
  const {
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
    className,
    style,
  } = props;
  const feed = useConversationFeed({
    count: renderItem ? (count ?? 0) : undefined,
    itemKey,
    atBottom: isControlled(props, "atBottom") ? Boolean(props.atBottom) : undefined,
    onAtBottomChange,
  });
  const { scrollerRef, messagesRef, layout } = feed;

  const rows: ReactNode[] = [];
  if (layout && renderItem) {
    for (let index = layout.start; index < layout.end; index += 1) {
      rows.push(
        <div key={layout.keys[index]} data-index={index} className={CONVERSATION_PARTS.row}>
          {renderItem(index)}
        </div>,
      );
    }
  }

  return (
    <div
      {...rootAttributes(props)}
      className={classes(rootPart("Conversation"), className)}
      style={style}
      data-streaming={streaming ? "true" : "false"}
      data-at-bottom={feed.atBottom ? "true" : "false"}
      data-windowed={layout ? "" : undefined}
    >
      <div
        ref={scrollerRef}
        role="log"
        aria-live={feed.live ? "polite" : "off"}
        aria-label={label}
        aria-busy={streaming || undefined}
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the keyboard scrolls it
        tabIndex={0}
        className={CONVERSATION_PARTS.feed}
      >
        <div ref={messagesRef} className={CONVERSATION_PARTS.messages} style={feed.style}>
          {layout ? rows : children}
        </div>
        {/* Shown by the stylesheet while there are no messages before it. */}
        {empty && <div className={CONVERSATION_PARTS.empty}>{empty}</div>}
      </div>
      {!feed.atBottom && (
        <button
          type="button"
          className={CONVERSATION_PARTS.jump}
          onClick={() => {
            feed.jump();
            onJumpToLatest?.();
          }}
        >
          <Icon icon={arrowDown} size="sm" />
          <span>{jumpToLatestLabel ?? labels.jumpToLatest}</span>
        </button>
      )}
    </div>
  );
}
