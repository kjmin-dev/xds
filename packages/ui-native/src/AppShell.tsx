import type { ReactNode } from "react";
import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors } from "./theme.ts";

export type AppShellProps = {
  /** Optional screen title shown when no custom `topBar` is supplied. */
  title?: string;
  /** Top navigation bar slot. */
  topBar?: ReactNode;
  /** Persistent sidebar slot shown beside the main content. */
  sidebar?: ReactNode;
  /** Compact vertical navigation rail slot. */
  navigationRail?: ReactNode;
  /** Bottom tab bar slot. */
  tabBar?: ReactNode;
  /** Slide-over drawer slot shown while `drawerOpen` is true. */
  drawer?: ReactNode;
  /** Whether the slide-over drawer is open. */
  drawerOpen?: boolean;
  /** Called when the drawer is opened or dismissed. */
  onDrawerOpenChange?: (open: boolean) => void;
  /** Main content area. */
  children: ReactNode;
  /** Put on the component's root view, after its own style. */
  style?: StyleProp<ViewStyle>;
};

/**
 * Top-level responsive application chrome combining an optional top bar, navigation rail,
 * sidebar, main content region, bottom tab bar, and slide-over drawer.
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
  children,
  style,
}: AppShellProps) {
  const styles = useStyles();
  const colors = useColors();

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: colors.backgroundBase,
          borderColor: colors.borderDefault,
        },
        style,
      ]}
    >
      {topBar !== undefined ? (
        <View style={[styles.header, { borderBottomColor: colors.borderDefault }]}>{topBar}</View>
      ) : title !== undefined ? (
        <View
          style={[
            styles.defaultHeader,
            { backgroundColor: colors.backgroundSurface, borderBottomColor: colors.borderDefault },
          ]}
        >
          <Text variant="title" heading numberOfLines={1}>
            {title}
          </Text>
        </View>
      ) : null}

      <View style={styles.body}>
        {navigationRail !== undefined && (
          <View style={[styles.rail, { borderEndColor: colors.borderDefault }]}>
            {navigationRail}
          </View>
        )}
        {sidebar !== undefined && (
          <View
            style={[
              styles.sidebar,
              {
                backgroundColor: colors.backgroundSurface,
                borderEndColor: colors.borderDefault,
              },
            ]}
          >
            {sidebar}
          </View>
        )}
        <View style={styles.main}>{children}</View>
      </View>

      {tabBar !== undefined && (
        <View style={[styles.footer, { borderTopColor: colors.borderDefault }]}>{tabBar}</View>
      )}

      {drawer !== undefined && drawerOpen && (
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <Pressable
            accessible={false}
            importantForAccessibility="no"
            onPress={() => onDrawerOpenChange?.(false)}
            style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]}
          />
          <View
            role="dialog"
            aria-modal
            accessibilityViewIsModal
            style={[
              styles.drawer,
              {
                backgroundColor: colors.backgroundRaised,
                borderEndColor: colors.borderDefault,
              },
            ]}
          >
            {drawer}
          </View>
        </View>
      )}
    </View>
  );
}

const useStyles = themed(({ border, radius, space }) =>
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
    defaultHeader: {
      paddingHorizontal: space[4],
      paddingVertical: space[3],
      borderBottomWidth: border.width.thin,
    },
    body: {
      flexDirection: "row",
      flex: 1,
      minHeight: 140,
    },
    rail: {
      borderEndWidth: border.width.thin,
    },
    sidebar: {
      borderEndWidth: border.width.thin,
      padding: space[3],
    },
    main: {
      flex: 1,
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
      maxWidth: 280,
      padding: space[4],
      borderEndWidth: border.width.thin,
    },
  }),
);
