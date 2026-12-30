import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  type HostInstance,
  I18nManager,
  Modal,
  Pressable,
  type StyleProp,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLabels } from "./labels.ts";
import { useLatest, useReducedMotion } from "./motion.ts";
import {
  drawerClosers,
  type SizeClass,
  shellInsets,
  shellParts,
  sizeClassOf,
} from "./shellLayout.ts";
import { type ShellSlot, ShellSlotContext } from "./shellSlot.ts";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors, useTheme } from "./theme.ts";
import { useWindow } from "./windows.ts";

export type AppShellProps = {
  /** Optional screen title shown when no custom `topBar` is supplied. */
  title?: string;
  /** Top navigation bar slot. */
  topBar?: ReactNode;
  /** Sidebar slot, beside the content of an expanded shell. */
  sidebar?: ReactNode;
  /** Navigation rail slot, beside the content of a medium shell. */
  navigationRail?: ReactNode;
  /** Tab bar slot, under the content of a compact shell. */
  tabBar?: ReactNode;
  /**
   * What the drawer over the shell holds. A compact shell without this and without a `tabBar`
   * has its `sidebar` there.
   */
  drawer?: ReactNode;
  /** Whether the drawer is open. */
  drawerOpen?: boolean;
  /** Called when the drawer is dismissed. */
  onDrawerOpenChange?: (open: boolean) => void;
  /** How much room there is. `auto`, the default, goes by the shell's own width. */
  sizeClass?: "auto" | SizeClass;
  /** Called with the size class the shell first has, and each it changes to. */
  onSizeClassChange?: (sizeClass: SizeClass) => void;
  /** Main content area. It keeps its state as the shell changes its size class. */
  children: ReactNode;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
};

type Frame = { x: number; y: number; width: number; height: number };

/** The drawer's width is its own, whatever is in it. */
const DRAWER_SLOT: ShellSlot = { place: "drawer", fit: () => {} };

/**
 * The frame of an app: a bar over its content, and the navigation that suits the shell's own
 * width, under the content of a narrow one and beside it in a wide one. It keeps clear of the
 * status bar, the home indicator and the camera where it reaches under them. The drawer opens
 * over everything, and takes the back button and the screen reader until it closes.
 */
export function AppShell({
  title,
  topBar,
  sidebar,
  navigationRail,
  tabBar,
  drawer,
  drawerOpen = false,
  onDrawerOpenChange,
  sizeClass: given = "auto",
  onSizeClassChange,
  children,
  style,
}: AppShellProps) {
  const styles = useStyles();
  const colors = useColors();
  const { space } = useTheme();
  const labels = useLabels();
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const rootRef = useRef<HostInstance>(null);
  const [frame, setFrame] = useState<Frame>();

  const measure = () => {
    const box = rootRef.current?.getBoundingClientRect();
    if (!box) return;
    const next = { x: box.x, y: box.y, width: box.width, height: box.height };
    setFrame((last) =>
      last &&
      last.x === next.x &&
      last.y === next.y &&
      last.width === next.width &&
      last.height === next.height
        ? last
        : next,
    );
  };
  // Before the first frame is drawn, so that no other size class is seen first.
  useLayoutEffect(measure, []);

  const sizeClass = given === "auto" ? sizeClassOf(frame?.width ?? window.width) : given;
  const known = given !== "auto" || frame !== undefined;
  const latestRef = useLatest(onSizeClassChange);
  useEffect(() => {
    if (known) latestRef.current?.(sizeClass);
  }, [known, sizeClass, latestRef]);

  const parts = shellParts(sizeClass, {
    sidebar: sidebar != null,
    navigationRail: navigationRail != null,
    tabBar: tabBar != null,
    drawer: drawer != null,
  });
  const covered = frame
    ? shellInsets(insets, frame, window)
    : { top: 0, right: 0, bottom: 0, left: 0 };
  const inHeader = topBar != null || title !== undefined;
  const across = { paddingLeft: covered.left, paddingRight: covered.right };
  const drawerContent = parts.drawer === "drawer" ? drawer : parts.drawer && sidebar;
  const closers = drawerClosers(onDrawerOpenChange);
  const [fitted, setFitted] = useState<number>();
  const besideSlot = useMemo<ShellSlot>(() => ({ place: "beside", fit: setFitted }), []);
  const drawerWindow = useWindow(drawerOpen && drawerContent != null);

  return (
    <View
      ref={rootRef}
      collapsable={false}
      onLayout={measure}
      style={[
        styles.root,
        { backgroundColor: colors.backgroundBase, borderColor: colors.borderDefault },
        style,
      ]}
    >
      {inHeader && (
        <View
          role="banner"
          style={[
            styles.header,
            across,
            {
              paddingTop: covered.top,
              backgroundColor: colors.backgroundSurface,
              borderBottomColor: colors.borderDefault,
            },
          ]}
        >
          {topBar ?? (
            <Text variant="title" heading numberOfLines={1} style={styles.title}>
              {title}
            </Text>
          )}
        </View>
      )}

      {/* The content is the second child whether or not there is one before it, so that it
          stays the same view, with its state, as the navigation changes. */}
      <View
        style={[
          styles.body,
          across,
          {
            paddingTop: inHeader ? 0 : covered.top,
            paddingBottom: parts.tabBar ? 0 : covered.bottom,
          },
        ]}
      >
        {parts.beside !== undefined && (
          <View
            role="navigation"
            accessibilityLabel={labels.navigation}
            style={[
              styles.beside,
              parts.beside === "sidebar" && [
                styles.sidebar,
                { backgroundColor: colors.backgroundSurface },
              ],
              { borderEndColor: colors.borderDefault },
              fitted !== undefined && { width: fitted, padding: 0 },
            ]}
          >
            <ShellSlotContext value={besideSlot}>
              {parts.beside === "sidebar" ? sidebar : navigationRail}
            </ShellSlotContext>
          </View>
        )}
        <View role="main" style={styles.main}>
          {children}
        </View>
      </View>

      {parts.tabBar && (
        <View
          role="navigation"
          accessibilityLabel={labels.navigation}
          style={[
            styles.footer,
            across,
            { paddingBottom: covered.bottom, borderTopColor: colors.borderDefault },
          ]}
        >
          {tabBar}
        </View>
      )}

      {drawerWindow.drawn && (
        // A window of its own: the screen reader and the back button are the drawer's while it
        // is open, and go back to where they were as it closes.
        <Modal
          {...drawerWindow.modal}
          transparent
          statusBarTranslucent
          animationType={reduced ? "none" : "fade"}
          {...closers.window}
        >
          <Pressable
            accessible={false}
            importantForAccessibility="no"
            style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]}
            {...closers.scrim}
          />
          <View
            role="dialog"
            aria-modal
            accessibilityViewIsModal
            accessibilityLabel={labels.navigation}
            style={[
              styles.drawer,
              {
                paddingTop: insets.top + space[4],
                paddingBottom: insets.bottom + space[4],
                // The drawer is at the start edge, and an inset is of the left or the right.
                paddingStart: (I18nManager.isRTL ? insets.right : insets.left) + space[4],
                backgroundColor: colors.backgroundRaised,
                borderEndColor: colors.borderDefault,
              },
            ]}
            {...closers.panel}
          >
            <ShellSlotContext value={DRAWER_SLOT}>{drawerContent}</ShellSlotContext>
          </View>
        </Modal>
      )}
    </View>
  );
}

const useStyles = themed(({ border, radius, size, space }) =>
  StyleSheet.create({
    root: {
      width: "100%",
      borderWidth: border.width.thin,
      borderRadius: radius.lg,
      overflow: "hidden",
    },
    header: {
      borderBottomWidth: border.width.thin,
    },
    title: {
      marginHorizontal: space[4],
      marginVertical: space[3],
    },
    body: {
      flexDirection: "row",
      flexGrow: 1,
      flexShrink: 1,
    },
    beside: {
      borderEndWidth: border.width.thin,
    },
    sidebar: {
      width: size.touch.sidebar,
      // In a shell that is made expanded without the room, the content keeps some.
      flexShrink: 1,
      padding: space[3],
    },
    main: {
      flexGrow: 1,
      flexShrink: 1,
      flexBasis: size.touch.sidebar,
      padding: space[4],
    },
    footer: {
      borderTopWidth: border.width.thin,
    },
    drawer: {
      position: "absolute",
      top: 0,
      bottom: 0,
      start: 0,
      width: "75%",
      maxWidth: size.touch.sidebar + 2 * space[8],
      paddingEnd: space[4],
      borderEndWidth: border.width.thin,
    },
  }),
);
