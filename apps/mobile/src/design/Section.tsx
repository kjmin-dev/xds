import { Text, themed } from "@acme/ui-native";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

export function Section({ title, children }: { title: string; children: ReactNode }) {
  const layout = useLayout();
  return (
    <View style={layout.section}>
      <Text variant="title" heading>
        {title}
      </Text>
      {children}
    </View>
  );
}

/** What every section lays out with. A style only one section uses belongs in its own file. */
export const useLayout = themed(({ space }) =>
  StyleSheet.create({
    section: {
      gap: space[3],
    },
    row: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: space[2],
    },
  }),
);
