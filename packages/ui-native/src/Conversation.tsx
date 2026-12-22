import { arrowDown } from "@acme/tokens/icons";
import {
  Children,
  type ComponentRef,
  Fragment,
  isValidElement,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  AccessibilityInfo,
  FlatList,
  Pressable,
  ScrollView,
  type ScrollViewProps,
  type StyleProp,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewStyle,
} from "react-native";
import {
  catchesUp,
  FEED_PAGE,
  type FeedFollow,
  type FeedVoice,
  feedChanged,
  feedFrom,
  feedHeld,
  feedResized,
  feedScrolled,
  feedSentToEnd,
  FOLLOWING,
  saysMessage,
  sentBack,
  wantsEarlier,
} from "./conversationFeed.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./labels.ts";
import { useLatest, useReducedMotion } from "./motion.ts";
import { PartText as Text } from "./Text.tsx";
import { NewestMessage, themed, useColors } from "./theme.ts";

export type ConversationProps = {
  /** Names the feed for a screen reader. */
  label: string;
  /** Said in place of the messages while there are none. */
  empty?: string;
  /** A message is arriving: the feed is busy, for a screen reader. */
  streaming?: boolean;
  /**
   * Whether the feed is at its end, which it then follows. Without it the feed goes by its own
   * scroll position.
   */
  atBottom?: boolean;
  /** The jump control's text: `jumpToLatest` of `Labels`. */
  jumpToLatestLabel?: string;
  /** The messages of a short feed, all drawn. */
  children?: ReactNode;
  /** How many messages `renderItem` draws. A long feed draws those near the ones in view. */
  count?: number;
  /**
   * What tells a message from the others, by its place. With it the feed keeps its place when
   * earlier messages are put before those it has.
   */
  itemKey?: (index: number) => string;
  /** The message at a place, from the oldest. */
  renderItem?: (index: number) => ReactNode;
  /** Called after the jump control scrolled the feed to its end. */
  onJumpToLatest?: () => void;
  /** Called when the scroll reaches the feed's end and when it leaves it. */
  onAtBottomChange?: (atBottom: boolean) => void;
  /**
   * Put on the component's root view, after its own style. The feed scrolls within the height
   * this or the parent gives it, and is never taller than the window.
   */
  style?: StyleProp<ViewStyle>;
};

const byIndex = (index: number) => String(index);

// Earlier messages come in above the ones in view, and the first of those stays where it is.
const KEEP_PLACE = { minIndexForVisible: 0 };

/**
 * A feed of messages that stays at the newest one while the reader is there. A scroll up lets
 * go of it, and a control then offers the way back.
 *
 * Give a short feed its messages as `children`, and a long one `count` and `renderItem`. The
 * list then opens on the last messages, and takes earlier ones as the reader nears its top.
 */
export function Conversation({
  label,
  empty,
  streaming = false,
  atBottom,
  jumpToLatestLabel: givenJumpLabel,
  children,
  count,
  itemKey,
  renderItem,
  onJumpToLatest,
  onAtBottomChange,
  style,
}: ConversationProps) {
  const styles = useStyles();
  const colors = useColors();
  const labels = useLabels();
  const reduced = useReducedMotion();
  const { height } = useWindowDimensions();
  const jumpLabel = givenJumpLabel ?? labels.jumpToLatest;
  const listRef = useRef<FlatList<number>>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const follow = useRef<FeedFollow>(FOLLOWING);
  const [ownAtBottom, setOwnAtBottom] = useState(true);
  const following = atBottom ?? ownAtBottom;

  const keyOf = itemKey ?? byIndex;
  const total = count ?? 0;
  const [range, setRange] = useState(() => feedFrom(total - FEED_PAGE, total, keyOf));
  const current = feedChanged(range, total, keyOf);
  if (current !== range) setRange(current);

  const toEnd = (animated = false) => {
    follow.current = feedSentToEnd(follow.current);
    // The scroll view's own end, and not the list's: the list estimates rows it has not drawn.
    const view = renderItem ? listRef.current?.getScrollResponder() : scrollRef.current;
    view?.scrollToEnd({ animated });
  };
  const moved = (next: FeedFollow) => {
    const { atBottom: before } = follow.current;
    follow.current = next;
    if (next.atBottom !== before) {
      setOwnAtBottom(next.atBottom);
      onAtBottomChange?.(next.atBottom);
    }
    if (wantsEarlier(current, next)) setRange(feedFrom(current.start - FEED_PAGE, total, keyOf));
  };
  const catchUp = () => {
    if (catchesUp(follow.current, atBottom ?? follow.current.atBottom)) toEnd();
  };
  const resized = (size: Parameters<typeof feedResized>[1]) => {
    // The scroll that let go may not have been drawn yet, so the ref and not the state says it.
    const stays = atBottom ?? follow.current.atBottom;
    moved(feedResized(follow.current, size, stays));
    catchUp();
  };

  const latestRef = useLatest(toEnd);
  useEffect(() => {
    // The app says the feed is at its end, and the scroll view is not there.
    if (atBottom && !follow.current.atBottom) latestRef.current();
  }, [atBottom, latestRef]);

  const voice = useRef<FeedVoice>({ opened: false, said: undefined });
  useEffect(() => {
    voice.current.opened = true;
  }, []);
  const say = useCallback((key: string, text: string, incomplete: boolean) => {
    if (saysMessage(voice.current, key, incomplete)) {
      // Behind what is being said, such as the button that sent the question.
      AccessibilityInfo.announceForAccessibilityWithOptions(text, { queue: true });
    }
  }, []);

  const jump = () => {
    moved(feedSentToEnd(follow.current, true));
    toEnd(!reduced);
    onJumpToLatest?.();
  };

  const scroll = {
    style: styles.scroll,
    contentContainerStyle: styles.content,
    // A feed inside a page that scrolls takes the drags that start on it, on Android too.
    nestedScrollEnabled: true,
    // A tap on a message's button while the keyboard is up is that button's.
    keyboardShouldPersistTaps: "handled",
    maintainVisibleContentPosition: KEEP_PLACE,
    scrollEventThrottle: 16,
    onScroll: ({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }) => {
      const before = follow.current;
      moved(
        feedScrolled(before, {
          offset: contentOffset.y,
          content: contentSize.height,
          viewport: layoutMeasurement.height,
        }),
      );
      if (sentBack(before, follow.current)) toEnd();
    },
    onContentSizeChange: (_width, content) => resized({ content }),
    // The keyboard takes room from the feed, and the newest message stays in what is left.
    onLayout: ({ nativeEvent }) => resized({ viewport: nativeEvent.layout.height }),
    onScrollBeginDrag: () => {
      follow.current = feedHeld(follow.current, true);
    },
    onScrollEndDrag: () => {
      follow.current = feedHeld(follow.current, false);
      catchUp();
    },
    // A jump ends where the end was as it began, and more may have come in since.
    onMomentumScrollEnd: catchUp,
  } satisfies ScrollViewProps;

  const messages = renderItem ? [] : flatten(children);
  const hasMessages = renderItem ? total > 0 : messages.length > 0;

  return (
    <View
      role="log"
      // Read by VoiceOver on the way into the feed; what arrives is said by the messages.
      accessibilityLabel={label}
      accessibilityState={{ busy: streaming }}
      style={[
        styles.root,
        {
          maxHeight: height,
          backgroundColor: colors.backgroundBase,
          borderColor: colors.borderDefault,
        },
        style,
      ]}
    >
      {!hasMessages ? (
        empty ? (
          <View style={styles.empty}>
            <Text variant="detail" tone="secondary">
              {empty}
            </Text>
          </View>
        ) : null
      ) : renderItem ? (
        <FlatList
          ref={listRef}
          {...scroll}
          data={Array.from({ length: total - current.start }, (_, row) => current.start + row)}
          keyExtractor={(index) => keyOf(index)}
          renderItem={({ item }) => (
            <FeedMessage name={keyOf(item)} newest={item === total - 1} say={say}>
              {renderItem(item)}
            </FeedMessage>
          )}
          ItemSeparatorComponent={Gap}
          // A page is drawn whole, so that its rows are measured before the feed moves to its
          // end or holds its place below them.
          initialNumToRender={FEED_PAGE}
          windowSize={5}
        />
      ) : (
        <ScrollView
          ref={scrollRef}
          {...scroll}
          contentContainerStyle={[styles.content, styles.gap]}
        >
          {messages.map(({ key, node }, index) => (
            <FeedMessage key={key} name={key} newest={index === messages.length - 1} say={say}>
              {node}
            </FeedMessage>
          ))}
        </ScrollView>
      )}
      {hasMessages && !following ? (
        <View style={styles.jumpWrap} pointerEvents="box-none">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={jumpLabel}
            onPress={jump}
            style={({ pressed }) => [
              styles.jumpButton,
              {
                backgroundColor: pressed
                  ? colors.buttonSecondaryBackgroundPressed
                  : colors.backgroundRaised,
                borderColor: colors.borderControl,
              },
            ]}
          >
            <Icon icon={arrowDown} size="xs" color={colors.textPrimary} />
            <Text variant="footnote" tone="inherit" style={{ color: colors.textPrimary }}>
              {jumpLabel}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

/** One message of the feed. The newest is told how to say itself to a screen reader. */
function FeedMessage({
  name,
  newest,
  say,
  children,
}: {
  name: string;
  newest: boolean;
  say: (key: string, text: string, incomplete: boolean) => void;
  children: ReactNode;
}) {
  const sayThis = useCallback(
    (text: string, incomplete: boolean) => say(name, text, incomplete),
    [name, say],
  );
  return <NewestMessage value={newest ? sayThis : undefined}>{children}</NewestMessage>;
}

/** The space between two rows of the list, which measures each row with what follows it. */
function Gap() {
  return <View style={useStyles().between} />;
}

/** The messages among the children, those of a fragment each on its own, with their keys. */
function flatten(children: ReactNode, within = ""): { key: string; node: ReactNode }[] {
  return Children.toArray(children).flatMap((node, index) => {
    const key = `${within}${isValidElement(node) ? node.key : index}`;
    return isValidElement<{ children?: ReactNode }>(node) && node.type === Fragment
      ? flatten(node.props.children, `${key}/`)
      : [{ key, node }];
  });
}

const useStyles = themed(({ border, radius, size, space }) =>
  StyleSheet.create({
    root: {
      position: "relative",
      flexShrink: 1,
      borderWidth: border.width.thin,
      borderRadius: radius.md,
      overflow: "hidden",
    },
    scroll: {
      flexGrow: 1,
      flexShrink: 1,
    },
    content: {
      padding: space[3],
    },
    gap: {
      gap: space[3],
    },
    between: {
      height: space[3],
    },
    empty: {
      padding: space[6],
      alignItems: "center",
      justifyContent: "center",
    },
    jumpWrap: {
      position: "absolute",
      bottom: space[3],
      left: 0,
      right: 0,
      alignItems: "center",
    },
    jumpButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[1],
      minHeight: size.touch.controlSm,
      paddingHorizontal: space[3],
      paddingVertical: space["1_5"],
      borderRadius: radius.full,
      borderWidth: border.width.thin,
    },
  }),
);
