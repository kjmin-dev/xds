import {
  // keep-sorted start case=no ignore_prefixes=type
  Card,
  Skeleton,
  themed,
  useTheme,
  // keep-sorted end
} from "@acme/ui-native";
import { StyleSheet, View } from "react-native";
import { Section } from "./Section.tsx";

export function SkeletonSection() {
  const styles = useStyles();
  const { size, space } = useTheme();
  return (
    <Section title="Skeleton">
      {/* The card says that it is loading; the shapes are hidden from a screen reader. */}
      <Card>
        <View accessible aria-label="Loading" style={styles.loading}>
          <View style={styles.loadingHeader}>
            <Skeleton shape="circle" height={size.touch.avatarLg} />
            <View style={styles.loadingLines}>
              <Skeleton width="60%" />
              <Skeleton width="40%" />
            </View>
          </View>
          <Skeleton shape="rect" height={space[16] * 2} />
          <Skeleton />
          <Skeleton />
          <Skeleton width="70%" />
        </View>
      </Card>
    </Section>
  );
}

const useStyles = themed(({ space }) =>
  StyleSheet.create({
    loading: {
      gap: space[3],
    },
    loadingHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[3],
    },
    loadingLines: {
      flex: 1,
      gap: space[2],
    },
  }),
);
