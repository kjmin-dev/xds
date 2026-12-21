import { ScrollView, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { useDefaults } from "./defaults.ts";
import { PartText as Text } from "./Text.tsx";
import { type Colors, themed, useColors } from "./theme.ts";

export type DiffLineType = "context" | "added" | "removed";

export type DiffLine = {
  type: DiffLineType;
  content: string;
  oldLine?: number;
  newLine?: number;
};

export type DiffViewLayout = "unified" | "split";

export type DiffViewProps = {
  label: string;
  lines: readonly DiffLine[];
  filename?: string;
  layout?: DiffViewLayout;
  showLineNumbers?: boolean;
  style?: StyleProp<ViewStyle>;
};

type SplitRow = {
  left?: DiffLine;
  right?: DiffLine;
};

function buildSplitRows(lines: readonly DiffLine[]): SplitRow[] {
  const rows: SplitRow[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line) break;
    if (line.type === "context") {
      rows.push({ left: line, right: line });
      i++;
      continue;
    }
    const removed: DiffLine[] = [];
    const added: DiffLine[] = [];
    while (i < lines.length) {
      const current = lines[i];
      if (!current || current.type !== "removed") break;
      removed.push(current);
      i++;
    }
    while (i < lines.length) {
      const current = lines[i];
      if (!current || current.type !== "added") break;
      added.push(current);
      i++;
    }
    const count = Math.max(removed.length, added.length);
    for (let j = 0; j < count; j++) {
      rows.push({ left: removed[j], right: added[j] });
    }
  }
  return rows;
}

function lineColors(
  colors: Colors,
  type: DiffLineType,
): { bg: string; fg: string; prefix: string } {
  switch (type) {
    case "added":
      return { bg: colors.diffAddedBg, fg: colors.diffAddedText, prefix: "+" };
    case "removed":
      return { bg: colors.diffRemovedBg, fg: colors.diffRemovedText, prefix: "-" };
    case "context":
      return { bg: "transparent", fg: colors.textPrimary, prefix: " " };
  }
}

const useStyles = themed(({ border, radius, space }) =>
  StyleSheet.create({
    root: {
      borderWidth: border.width.thin,
      borderRadius: radius.md,
      overflow: "hidden",
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: space[2],
      paddingHorizontal: space[3],
      paddingVertical: space[2],
      borderBottomWidth: border.width.thin,
    },
    counts: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[2],
    },
    body: {
      paddingVertical: space[1],
    },
    row: {
      flexDirection: "row",
      alignItems: "flex-start",
      paddingHorizontal: space[2],
      paddingVertical: space["0_5"],
      gap: space[2],
    },
    gutter: {
      minWidth: 24,
      textAlign: "right",
    },
    prefix: {
      width: 12,
      textAlign: "center",
    },
    splitRow: {
      flexDirection: "row",
    },
    splitCell: {
      minWidth: 200,
      flexDirection: "row",
      alignItems: "flex-start",
      paddingHorizontal: space[2],
      paddingVertical: space["0_5"],
      gap: space[2],
      borderRightWidth: border.width.thin,
    },
  }),
);

export function DiffView({
  label,
  lines,
  filename,
  layout: givenLayout,
  showLineNumbers = true,
  style,
}: DiffViewProps) {
  const defaults = useDefaults("DiffView");
  const layout = givenLayout ?? defaults.layout ?? "unified";
  const styles = useStyles();
  const colors = useColors();

  let addedCount = 0;
  let removedCount = 0;
  for (const line of lines) {
    if (line.type === "added") addedCount++;
    else if (line.type === "removed") removedCount++;
  }

  const splitRows = layout === "split" ? buildSplitRows(lines) : [];

  return (
    <View
      accessibilityLabel={label}
      style={[
        styles.root,
        {
          backgroundColor: colors.backgroundSurface,
          borderColor: colors.borderDefault,
        },
        style,
      ]}
    >
      {filename ? (
        <View
          style={[
            styles.header,
            {
              backgroundColor: colors.backgroundBase,
              borderBottomColor: colors.borderDefault,
            },
          ]}
        >
          <Text variant="label">{filename}</Text>
          <View style={styles.counts}>
            <Text variant="footnote" tone="inherit" style={{ color: colors.diffAddedText }}>
              {`+${addedCount}`}
            </Text>
            <Text variant="footnote" tone="inherit" style={{ color: colors.diffRemovedText }}>
              {`-${removedCount}`}
            </Text>
          </View>
        </View>
      ) : null}
      <ScrollView horizontal contentContainerStyle={styles.body}>
        <View>
          {layout === "unified"
            ? lines.map((line, index) => {
                const palette = lineColors(colors, line.type);
                return (
                  <View key={index} style={[styles.row, { backgroundColor: palette.bg }]}>
                    {showLineNumbers ? (
                      <>
                        <Text
                          variant="footnote"
                          tone="inherit"
                          style={[styles.gutter, { color: colors.diffGutter }]}
                        >
                          {line.oldLine !== undefined ? String(line.oldLine) : ""}
                        </Text>
                        <Text
                          variant="footnote"
                          tone="inherit"
                          style={[styles.gutter, { color: colors.diffGutter }]}
                        >
                          {line.newLine !== undefined ? String(line.newLine) : ""}
                        </Text>
                      </>
                    ) : null}
                    <Text
                      variant="detail"
                      tone="inherit"
                      style={[styles.prefix, { color: palette.fg }]}
                    >
                      {palette.prefix}
                    </Text>
                    <Text variant="detail" tone="inherit" style={{ color: palette.fg }}>
                      {line.content || " "}
                    </Text>
                  </View>
                );
              })
            : splitRows.map((row, index) => {
                const leftPalette = row.left ? lineColors(colors, row.left.type) : null;
                const rightPalette = row.right ? lineColors(colors, row.right.type) : null;
                return (
                  <View key={index} style={styles.splitRow}>
                    <View
                      style={[
                        styles.splitCell,
                        {
                          backgroundColor: leftPalette ? leftPalette.bg : "transparent",
                          borderRightColor: colors.borderDefault,
                        },
                      ]}
                    >
                      {showLineNumbers ? (
                        <Text
                          variant="footnote"
                          tone="inherit"
                          style={[styles.gutter, { color: colors.diffGutter }]}
                        >
                          {row.left?.oldLine !== undefined ? String(row.left.oldLine) : ""}
                        </Text>
                      ) : null}
                      <Text
                        variant="detail"
                        tone="inherit"
                        style={[
                          styles.prefix,
                          { color: leftPalette ? leftPalette.fg : colors.textSecondary },
                        ]}
                      >
                        {leftPalette ? leftPalette.prefix : " "}
                      </Text>
                      <Text
                        variant="detail"
                        tone="inherit"
                        style={{ color: leftPalette ? leftPalette.fg : colors.textSecondary }}
                      >
                        {row.left?.content || " "}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.splitCell,
                        {
                          backgroundColor: rightPalette ? rightPalette.bg : "transparent",
                          borderRightColor: "transparent",
                        },
                      ]}
                    >
                      {showLineNumbers ? (
                        <Text
                          variant="footnote"
                          tone="inherit"
                          style={[styles.gutter, { color: colors.diffGutter }]}
                        >
                          {row.right?.newLine !== undefined ? String(row.right.newLine) : ""}
                        </Text>
                      ) : null}
                      <Text
                        variant="detail"
                        tone="inherit"
                        style={[
                          styles.prefix,
                          { color: rightPalette ? rightPalette.fg : colors.textSecondary },
                        ]}
                      >
                        {rightPalette ? rightPalette.prefix : " "}
                      </Text>
                      <Text
                        variant="detail"
                        tone="inherit"
                        style={{ color: rightPalette ? rightPalette.fg : colors.textSecondary }}
                      >
                        {row.right?.content || " "}
                      </Text>
                    </View>
                  </View>
                );
              })}
        </View>
      </ScrollView>
    </View>
  );
}
