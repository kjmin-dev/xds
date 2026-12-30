import {
  chevronLeft,
  chevronRight,
  copy,
  rotateCcw,
  thumbsDown,
  thumbsUp,
} from "@acme/tokens/icons";
import { type ReactNode, useContext, useEffect } from "react";
import {
  Animated,
  type StyleProp,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewStyle,
} from "react-native";
import { IconButton } from "./IconButton.tsx";
import { useLabels } from "./labels.ts";
import { usePulse } from "./motion.ts";
import { Spinner } from "./Spinner.tsx";
import { PartText as Text } from "./Text.tsx";
import { NewestMessage, themed, useColors, useTheme } from "./theme.ts";

export type MessageRole = "user" | "assistant" | "system";
export type MessageFeedback = "up" | "down";

export type MessageProps = {
  role: MessageRole;
  content: string;
  author?: string;
  timestamp?: string;
  streaming?: boolean;
  branchIndex?: number;
  branchCount?: number;
  feedback?: MessageFeedback;
  children?: ReactNode;
  onBranchChange?: (index: number) => void;
  onCopy?: () => void;
  onRegenerate?: () => void;
  onFeedback?: (value: MessageFeedback) => void;
  style?: StyleProp<ViewStyle>;
};

/**
 * Where the next word appears. A view in the line of text and not a character of it: a view
 * pulses without the text being drawn again, and is not read out.
 */
function StreamingCursor({ color }: { color: string }) {
  const { border, typography } = useTheme();
  const { fontScale } = useWindowDimensions();
  const pulse = usePulse();
  return (
    <Animated.View
      style={{
        width: border.width.thick,
        height: typography.body.fontSize * fontScale,
        backgroundColor: color,
        opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
      }}
    />
  );
}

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
  author,
  timestamp,
  streaming = false,
  branchIndex,
  branchCount,
  feedback,
  children,
  onBranchChange,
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

  const name = author ?? labels[role];
  const sayNewest = useContext(NewestMessage);
  useEffect(() => {
    sayNewest?.(`${name}. ${content}`, streaming);
  }, [sayNewest, name, content, streaming]);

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
      <Text variant="body" tone="inherit" selectable style={{ color: textColor }}>
        {content}
        {streaming ? <StreamingCursor color={textColor} /> : null}
      </Text>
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
