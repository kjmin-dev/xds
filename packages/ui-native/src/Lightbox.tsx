import { chevronLeft, chevronRight, image, x } from "@acme/tokens/icons";
import { useState } from "react";
import {
  I18nManager,
  Image,
  Modal,
  Pressable,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "./Button.tsx";
import { Icon } from "./Icon.tsx";
import { IconButton } from "./IconButton.tsx";
import { useLabels } from "./labels.ts";
import { itemStep } from "./lightboxItems.ts";
import { useReducedMotion } from "./motion.ts";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors, useTheme } from "./theme.ts";
import { useWindow } from "./windows.ts";

export type LightboxItem = {
  id: string;
  src?: string;
  alt: string;
  caption?: string;
};

export type LightboxProps = {
  /** Whether the fullscreen media viewer is open. */
  open: boolean;
  /** Media items to browse. */
  items: readonly LightboxItem[];
  /** Zero-based index of the active item. */
  index?: number;
  /** Label for the close button. Falls back to `Labels.close`. */
  closeLabel?: string;
  /** Label for the previous item button. Falls back to `Labels.previousSlide`. */
  previousLabel?: string;
  /** Label for the next item button. Falls back to `Labels.nextSlide`. */
  nextLabel?: string;
  /** Called when the user navigates to another item. */
  onIndexChange?: (index: number) => void;
  /** Called when the lightbox is dismissed. */
  onOpenChange?: (open: boolean) => void;
  /** Put on the dialog surface, after its own style. */
  style?: StyleProp<ViewStyle>;
};

function clampIndex(index: number | undefined, length: number): number {
  if (length <= 0) return 0;
  return Math.max(0, Math.min(Math.trunc(index ?? 0), length - 1));
}

/**
 * Fullscreen modal media viewer with zoom toggle, previous/next navigation, item counter, and
 * captions.
 */
export function Lightbox({
  open,
  items,
  index,
  closeLabel,
  previousLabel,
  nextLabel,
  onIndexChange,
  onOpenChange,
  style,
}: LightboxProps) {
  const styles = useStyles();
  const colors = useColors();
  const { space } = useTheme();
  const labels = useLabels();
  const insets = useSafeAreaInsets();
  const [zoomed, setZoomed] = useState(false);
  const reduced = useReducedMotion();
  const rtl = I18nManager.isRTL;

  const window = useWindow(open && items.length > 0);
  if (!window.drawn) return null;

  const safeIndex = clampIndex(index, items.length);
  const current = items[safeIndex];
  if (!current) return null;

  const resolvedClose = closeLabel ?? labels.close;
  const resolvedPrevious = previousLabel ?? labels.previousSlide;
  const resolvedNext = nextLabel ?? labels.nextSlide;

  const close = () => {
    setZoomed(false);
    onOpenChange?.(false);
  };

  const previous = itemStep(safeIndex, -1, items.length);
  const next = itemStep(safeIndex, 1, items.length);
  const goTo = (to: number | undefined) => {
    if (to === undefined) return;
    setZoomed(false);
    onIndexChange?.(to);
  };

  return (
    <Modal
      {...window.modal}
      transparent
      statusBarTranslucent
      animationType={reduced ? "none" : "fade"}
      onRequestClose={close}
    >
      <View
        role="dialog"
        aria-modal
        accessibilityViewIsModal
        aria-label={current.alt}
        onAccessibilityEscape={close}
        style={[
          styles.backdrop,
          {
            backgroundColor: colors.scrim,
            paddingTop: insets.top + space[3],
            paddingBottom: insets.bottom + space[3],
            paddingLeft: insets.left + space[3],
            paddingRight: insets.right + space[3],
          },
        ]}
      >
        <View style={[styles.surface, { backgroundColor: colors.backgroundRaised }, style]}>
          <View style={styles.header}>
            <Text variant="label" tone="secondary">
              {safeIndex + 1} / {items.length}
            </Text>
            <View style={styles.headerActions}>
              <Button
                variant="secondary"
                size="sm"
                label={zoomed ? "1x" : labels.zoom}
                onPress={() => setZoomed((value) => !value)}
              />
              <IconButton
                icon={x}
                label={resolvedClose}
                variant="ghost"
                size="sm"
                onPress={close}
              />
            </View>
          </View>

          <View style={styles.stage}>
            {items.length > 1 && (
              <IconButton
                icon={rtl ? chevronRight : chevronLeft}
                label={resolvedPrevious}
                disabled={previous === undefined}
                variant="secondary"
                size="sm"
                onPress={() => goTo(previous)}
              />
            )}

            <Pressable
              role="button"
              aria-label={current.alt}
              accessibilityHint={labels.zoom}
              onPress={() => setZoomed((value) => !value)}
              style={[styles.mediaWrap, { backgroundColor: colors.thumbnailBackground }]}
            >
              {current.src !== undefined ? (
                <Image
                  source={{ uri: current.src }}
                  accessibilityLabel={current.alt}
                  resizeMode="contain"
                  style={[styles.image, zoomed ? { transform: [{ scale: 1.75 }] } : undefined]}
                />
              ) : (
                <View style={styles.placeholder}>
                  <Icon icon={image} size="xl" color={colors.thumbnailIcon} />
                  <Text variant="detail" tone="secondary">
                    {current.alt}
                  </Text>
                </View>
              )}
            </Pressable>

            {items.length > 1 && (
              <IconButton
                icon={rtl ? chevronLeft : chevronRight}
                label={resolvedNext}
                disabled={next === undefined}
                variant="secondary"
                size="sm"
                onPress={() => goTo(next)}
              />
            )}
          </View>

          {current.caption !== undefined && (
            <Text variant="detail" tone="secondary" style={styles.caption}>
              {current.caption}
            </Text>
          )}
        </View>
      </View>
    </Modal>
  );
}

const useStyles = themed(({ radius, space }) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
    },
    surface: {
      width: "100%",
      maxWidth: 520,
      borderRadius: radius.lg,
      padding: space[4],
      gap: space[3],
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: space[2],
    },
    headerActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[2],
    },
    stage: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[2],
    },
    mediaWrap: {
      flex: 1,
      aspectRatio: 4 / 3,
      borderRadius: radius.md,
      overflow: "hidden",
      alignItems: "center",
      justifyContent: "center",
    },
    image: {
      width: "100%",
      height: "100%",
    },
    placeholder: {
      alignItems: "center",
      justifyContent: "center",
      gap: space[2],
      padding: space[4],
    },
    caption: {
      textAlign: "center",
    },
  }),
);
