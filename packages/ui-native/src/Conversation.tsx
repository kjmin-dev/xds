import { arrowDown } from "@acme/tokens/icons";
import { type ComponentRef, type ReactNode, useRef, useState } from "react";
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./labels.ts";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors } from "./theme.ts";

export type ConversationProps = {
  label: string;
  empty?: string;
  streaming?: boolean;
  atBottom?: boolean;
  jumpToLatestLabel?: string;
  children?: ReactNode;
  onJumpToLatest?: () => void;
  style?: StyleProp<ViewStyle>;
};

const BOTTOM_THRESHOLD = 24;

const useStyles = themed(({ border, radius, space }) =>
  StyleSheet.create({
    root: {
      position: "relative",
      borderWidth: border.width.thin,
      borderRadius: radius.md,
      overflow: "hidden",
    },
    scroll: {
      flexGrow: 1,
    },
    content: {
      padding: space[3],
      gap: space[3],
    },
    empty: {
      padding: space[6],
      alignItems: "center",
      justifyContent: "center",
    },
    jumpWrap: {
      position: "absolute",
      bottom: space[3],
      alignSelf: "center",
    },
    jumpButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[1],
      paddingHorizontal: space[3],
      paddingVertical: space["1_5"],
      borderRadius: radius.full,
      borderWidth: border.width.thin,
    },
  }),
);

export function Conversation({
  label,
  empty,
  streaming = false,
  atBottom: controlledAtBottom,
  jumpToLatestLabel: givenJumpLabel,
  children,
  onJumpToLatest,
  style,
}: ConversationProps) {
  const styles = useStyles();
  const colors = useColors();
  const labels = useLabels();
  const jumpLabel = givenJumpLabel ?? labels.jumpToLatest;
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [uncontrolledAtBottom, setUncontrolledAtBottom] = useState(true);
  const isAtBottom = controlledAtBottom ?? uncontrolledAtBottom;

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (controlledAtBottom !== undefined) return;
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const nearBottom =
      contentOffset.y + layoutMeasurement.height >= contentSize.height - BOTTOM_THRESHOLD;
    setUncontrolledAtBottom(nearBottom);
  };

  const handleContentSizeChange = () => {
    if (streaming && isAtBottom) {
      scrollRef.current?.scrollToEnd({ animated: false });
    }
  };

  const handleJump = () => {
    scrollRef.current?.scrollToEnd({ animated: true });
    if (controlledAtBottom === undefined) {
      setUncontrolledAtBottom(true);
    }
    onJumpToLatest?.();
  };

  const hasChildren = children !== undefined && children !== null && children !== false;

  return (
    <View
      accessibilityLabel={label}
      accessibilityLiveRegion="polite"
      accessibilityState={{ busy: streaming }}
      style={[
        styles.root,
        {
          backgroundColor: colors.backgroundBase,
          borderColor: colors.borderDefault,
        },
        style,
      ]}
    >
      {hasChildren ? (
        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={styles.content}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          onContentSizeChange={handleContentSizeChange}
        >
          {children}
        </ScrollView>
      ) : empty ? (
        <View style={styles.empty}>
          <Text variant="detail" tone="secondary">
            {empty}
          </Text>
        </View>
      ) : null}
      {!isAtBottom ? (
        <View style={styles.jumpWrap}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={jumpLabel}
            onPress={handleJump}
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
