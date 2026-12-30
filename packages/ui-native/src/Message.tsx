import {
  chevronLeft,
  chevronRight,
  copy,
  rotateCcw,
  thumbsDown,
  thumbsUp,
} from "@acme/tokens/icons";
import { memo, type ReactNode, useContext, useEffect, useState } from "react";
import {
  Animated,
  Linking,
  Text as NativeText,
  type StyleProp,
  StyleSheet,
  type TextStyle,
  useWindowDimensions,
  View,
  type ViewStyle,
} from "react-native";
import { CodeBlock } from "./CodeBlock.tsx";
import { IconButton } from "./IconButton.tsx";
import { useLabels } from "./labels.ts";
import {
  createMarkdownReader,
  holdsCursor,
  type MarkdownBlock,
  markdownLinks,
  type MarkdownRun,
  markdownTable,
  markdownText,
} from "./markdown.ts";
import { useLatest, usePulse } from "./motion.ts";
import { Spinner } from "./Spinner.tsx";
import { Table } from "./Table.tsx";
import { monoFamily, PartText as Text } from "./Text.tsx";
import { NewestMessage, type Theme, themed, useColors, useTheme } from "./theme.ts";

export type MessageRole = "user" | "assistant" | "system";
export type MessageFeedback = "up" | "down";

export type MessageProps = {
  role: MessageRole;
  content: string;
  /**
   * Draws `content` as Markdown: headings, lists, quotes, code, tables, links and emphasis. HTML in
   * it stays text, a picture is a link to it, and only `http`, `https` and `mailto` addresses open.
   */
  markdown?: boolean;
  author?: string;
  timestamp?: string;
  streaming?: boolean;
  branchIndex?: number;
  branchCount?: number;
  feedback?: MessageFeedback;
  children?: ReactNode;
  onBranchChange?: (index: number) => void;
  /**
   * Opens a link of a message in Markdown. Without it the system does, with `Linking.openURL`.
   */
  onLinkPress?: (href: string) => void;
  onCopy?: () => void;
  onRegenerate?: () => void;
  onFeedback?: (value: MessageFeedback) => void;
  style?: StyleProp<ViewStyle>;
};

/**
 * Where the next word appears. A view in the line of text and not a character of it: a view
 * pulses without the text being drawn again, and is not read out.
 */
function StreamingCursor({ color, size }: { color: string; size?: number }) {
  const { border, typography } = useTheme();
  const { fontScale } = useWindowDimensions();
  const pulse = usePulse();
  return (
    <Animated.View
      style={{
        width: border.width.thick,
        height: (size ?? typography.body.fontSize) * fontScale,
        backgroundColor: color,
        opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
      }}
    />
  );
}

/** The type a line of a message in Markdown is drawn in. */
type LineVariant = "body" | "body-strong" | "heading";

/** How each piece of a line is drawn, but for its color. */
function pieceStyle({ typography }: Theme, variant: LineVariant, run: MarkdownRun): TextStyle {
  const line = variant === "heading" ? typography.heading : typography.body;
  // A font that an app loads a file at a time has a family for its bold face.
  const { fontWeight, fontFamily }: TextStyle = typography.bodyStrong;
  return {
    ...(run.bold ? { fontWeight, ...(fontFamily ? { fontFamily } : {}) } : {}),
    ...(run.italic ? { fontStyle: "italic" } : {}),
    // One decoration takes the place of another, also of the text around it.
    ...(run.href || run.strike
      ? {
          textDecorationLine: !run.strike
            ? "underline"
            : run.href
              ? "underline line-through"
              : "line-through",
        }
      : {}),
    // As much smaller than its line as code is than a text of its own.
    ...(run.code
      ? {
          fontFamily: monoFamily(),
          fontSize: (line.fontSize * typography.detail.fontSize) / typography.body.fontSize,
        }
      : {}),
  };
}

type OpenLink = (href: string) => void;

/** A link in a line. It is a text in a text, so it wraps with the words around it. */
function MarkdownLink(props: { href: string; open: OpenLink; children: ReactNode }) {
  const { href, open, children } = props;
  const colors = useColors();
  const [held, setHeld] = useState(false);
  return (
    <NativeText
      role="link"
      onPress={() => open(href)}
      onPressIn={() => setHeld(true)}
      onPressOut={() => setHeld(false)}
      // iOS greys a pressed nested text by default; the pressed color already shows the press.
      suppressHighlighting
      style={{ color: held ? colors.linkTextPressed : colors.linkText }}
    >
      {children}
    </NativeText>
  );
}

type LineProps = {
  runs: readonly MarkdownRun[];
  variant: LineVariant;
  color: string;
  streaming: boolean;
  open: OpenLink;
};

/** A paragraph or a heading: one text, which wraps and is selected as one. */
function MarkdownLine({ runs, variant, color, streaming, open }: LineProps) {
  const theme = useTheme();
  const { typography } = theme;
  const size = variant === "heading" ? typography.heading.fontSize : typography.body.fontSize;
  return (
    <Text
      variant={variant}
      tone="inherit"
      heading={variant !== "body"}
      selectable
      style={{ color }}
    >
      {markdownLinks(runs).map(({ href, runs: linked }, index) => {
        const pieces = linked.map((run, at) => {
          const style = pieceStyle(theme, variant, run);
          if (Object.keys(style).length === 0) return run.text;
          return (
            <NativeText key={at} style={style}>
              {run.text}
            </NativeText>
          );
        });
        if (href === undefined) return pieces;
        return (
          <MarkdownLink key={index} href={href} open={open}>
            {pieces}
          </MarkdownLink>
        );
      })}
      {streaming ? <StreamingCursor color={color} size={size} /> : null}
    </Text>
  );
}

type BlocksProps = {
  blocks: readonly MarkdownBlock[];
  color: string;
  streaming: boolean;
  open: OpenLink;
};

/** The blocks one under another, with the cursor at the end of the last while more is coming. */
function MarkdownBlocks({ blocks, color, streaming, open }: BlocksProps) {
  const last = blocks.at(-1);
  return (
    <>
      {blocks.map((block, index) => (
        <MarkdownPart
          key={index}
          block={block}
          color={color}
          streaming={streaming && block === last}
          open={open}
        />
      ))}
      {streaming && !(last && holdsCursor(last)) ? (
        <MarkdownLine runs={[]} variant="body" color={color} streaming open={open} />
      ) : null}
    </>
  );
}

/**
 * How much room the numbers of a list take, so that its items start on one line. A digit is no
 * wider than two thirds of its size in the fonts of the platforms, and the dot after it half of
 * that.
 */
function numbersRoom({ typography, space }: Theme, last: number, fontScale: number): number {
  const width = (String(last).length * 2 + 1) * (typography.body.fontSize / 3) * fontScale;
  return Math.max(space[6], width + space[2]);
}

/** Whether there is code or a table in the blocks, which scroll sideways in the width they get. */
function scrollsSideways(blocks: readonly MarkdownBlock[]): boolean {
  return blocks.some((block) => {
    if (block.type === "quote") return scrollsSideways(block.blocks);
    if (block.type === "list") return block.items.some(scrollsSideways);
    return block.type === "code" || block.type === "table";
  });
}

/** One block, drawn again only when it changes: the reader gives those that did not again. */
const MarkdownPart = memo(
  ({
    block,
    color,
    streaming,
    open,
  }: Omit<BlocksProps, "blocks"> & {
    block: MarkdownBlock;
  }) => {
    const styles = useStyles();
    const colors = useColors();
    const theme = useTheme();
    const { fontScale } = useWindowDimensions();
    switch (block.type) {
      case "paragraph":
      case "heading": {
        const variant =
          block.type === "paragraph" ? "body" : block.level === 1 ? "heading" : "body-strong";
        return (
          <MarkdownLine
            runs={block.runs}
            variant={variant}
            color={color}
            streaming={streaming}
            open={open}
          />
        );
      }
      case "code":
        return (
          <CodeBlock
            code={block.text}
            {...(block.language === undefined ? {} : { language: block.language })}
          />
        );
      case "quote":
        return (
          <View style={[styles.quote, { borderColor: colors.borderStrong }]}>
            <MarkdownBlocks
              blocks={block.blocks}
              color={color}
              streaming={streaming && holdsCursor(block)}
              open={open}
            />
          </View>
        );
      case "list": {
        const { start, items } = block;
        // Not the least it may be: a message as wide as its content is measured without that.
        const width =
          start === undefined
            ? theme.space[6]
            : numbersRoom(theme, start + items.length - 1, fontScale);
        return (
          <View role="list" style={styles.list}>
            {items.map((item, index) => (
              <View key={index} role="listitem" style={styles.item}>
                {/* A number says where the item is; a dot says nothing. */}
                <View style={[styles.marker, { width }]} aria-hidden={start === undefined}>
                  <Text variant="body" tone="inherit" style={{ color }}>
                    {start === undefined ? "•" : `${start + index}.`}
                  </Text>
                </View>
                <View style={styles.itemBlocks}>
                  <MarkdownBlocks
                    blocks={item}
                    color={color}
                    streaming={streaming && holdsCursor(block) && index === items.length - 1}
                    open={open}
                  />
                </View>
              </View>
            ))}
          </View>
        );
      }
      case "table":
        return <Table {...markdownTable(block)} />;
      case "rule":
        return <View style={[styles.rule, { borderColor: colors.borderStrong }]} />;
    }
  },
);

const useStyles = themed(({ border, radius, space }) =>
  StyleSheet.create({
    root: {
      borderRadius: radius.md,
      padding: space[3],
      gap: space[2],
    },
    user: {
      alignSelf: "flex-end",
      maxWidth: "88%",
    },
    // What scrolls sideways has no width of its own to give a message, nor its height then.
    userFilled: {
      width: "88%",
    },
    assistant: {
      alignSelf: "stretch",
      borderWidth: border.width.thin,
    },
    system: {
      alignSelf: "stretch",
      borderWidth: border.width.thin,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: space[2],
    },
    headerLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[2],
      flexShrink: 1,
    },
    slots: {
      gap: space[2],
    },
    blocks: {
      gap: space[3],
    },
    list: {
      gap: space[1],
    },
    item: {
      flexDirection: "row",
      alignItems: "flex-start",
    },
    marker: {
      alignItems: "flex-end",
      paddingEnd: space[2],
    },
    itemBlocks: {
      flexShrink: 1,
      flexGrow: 1,
      gap: space[1],
    },
    quote: {
      borderStartWidth: border.width.thick,
      paddingStart: space[3],
      gap: space[2],
    },
    rule: {
      borderTopWidth: border.width.thin,
    },
    footer: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      flexWrap: "wrap",
      gap: space[2],
    },
    branchNav: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[1],
    },
    actions: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[1],
    },
  }),
);

export function Message({
  role,
  content,
  markdown = false,
  author,
  timestamp,
  streaming = false,
  branchIndex,
  branchCount,
  feedback,
  children,
  onBranchChange,
  onLinkPress,
  onCopy,
  onRegenerate,
  onFeedback,
  style,
}: MessageProps) {
  const styles = useStyles();
  const colors = useColors();
  const labels = useLabels();

  const surfaceStyle =
    role === "user"
      ? { backgroundColor: colors.messageUserBg }
      : role === "assistant"
        ? { backgroundColor: colors.messageAssistantBg, borderColor: colors.borderDefault }
        : { backgroundColor: colors.backgroundBase, borderColor: colors.borderDefault };

  const textColor =
    role === "user"
      ? colors.messageUserText
      : role === "assistant"
        ? colors.messageAssistantText
        : colors.textSecondary;

  const [read] = useState(createMarkdownReader);
  const blocks = markdown ? read(content) : undefined;
  const latestLinkPress = useLatest(onLinkPress);
  // The same function however often the app makes its own, so that no block is drawn again for it.
  const open: OpenLink = (href) => {
    if (latestLinkPress.current) latestLinkPress.current(href);
    // An address that no app on the device opens does nothing, as with a Link.
    else Linking.openURL(href).catch(() => {});
  };

  const name = author ?? labels[role];
  const text = blocks ? markdownText(blocks) : content;
  const sayNewest = useContext(NewestMessage);
  useEffect(() => {
    sayNewest?.(`${name}. ${text}`, streaming);
  }, [sayNewest, name, text, streaming]);

  const showHeader = Boolean(author || timestamp || streaming);
  const showBranches = branchIndex !== undefined && branchCount !== undefined && branchCount > 1;
  const showFooter = Boolean(showBranches || onCopy || onRegenerate || onFeedback);

  return (
    <View
      accessibilityLabel={name}
      accessibilityState={{ busy: streaming }}
      style={[
        styles.root,
        role === "user" ? styles.user : role === "assistant" ? styles.assistant : styles.system,
        role === "user" && blocks && scrollsSideways(blocks) ? styles.userFilled : null,
        surfaceStyle,
        style,
      ]}
    >
      {showHeader ? (
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            {author ? (
              <Text variant="label" tone="inherit" style={{ color: textColor }}>
                {author}
              </Text>
            ) : null}
            {streaming ? <Spinner size="sm" /> : null}
          </View>
          {timestamp ? (
            <Text variant="footnote" tone="secondary">
              {timestamp}
            </Text>
          ) : null}
        </View>
      ) : null}
      {blocks ? (
        <View style={styles.blocks}>
          <MarkdownBlocks blocks={blocks} color={textColor} streaming={streaming} open={open} />
        </View>
      ) : (
        <Text variant="body" tone="inherit" selectable style={{ color: textColor }}>
          {content}
          {streaming ? <StreamingCursor color={textColor} /> : null}
        </Text>
      )}
      {children ? <View style={styles.slots}>{children}</View> : null}
      {showFooter ? (
        <View style={styles.footer}>
          {showBranches ? (
            <View style={styles.branchNav}>
              <IconButton
                variant="ghost"
                size="sm"
                icon={chevronLeft}
                label={labels.previousBranch}
                disabled={branchIndex <= 0}
                onPress={() => onBranchChange?.(branchIndex - 1)}
              />
              <Text variant="footnote" tone="secondary">
                {`${branchIndex + 1} / ${branchCount}`}
              </Text>
              <IconButton
                variant="ghost"
                size="sm"
                icon={chevronRight}
                label={labels.nextBranch}
                disabled={branchIndex >= branchCount - 1}
                onPress={() => onBranchChange?.(branchIndex + 1)}
              />
            </View>
          ) : (
            <View />
          )}
          <View style={styles.actions}>
            {onCopy ? (
              <IconButton
                variant="ghost"
                size="sm"
                icon={copy}
                label={labels.copy}
                onPress={onCopy}
              />
            ) : null}
            {onRegenerate ? (
              <IconButton
                variant="ghost"
                size="sm"
                icon={rotateCcw}
                label={labels.regenerate}
                onPress={onRegenerate}
              />
            ) : null}
            {onFeedback ? (
              <>
                <IconButton
                  variant={feedback === "up" ? "secondary" : "ghost"}
                  size="sm"
                  icon={thumbsUp}
                  label={labels.helpful}
                  onPress={() => onFeedback("up")}
                />
                <IconButton
                  variant={feedback === "down" ? "secondary" : "ghost"}
                  size="sm"
                  icon={thumbsDown}
                  label={labels.notHelpful}
                  onPress={() => onFeedback("down")}
                />
              </>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}
