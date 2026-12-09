import { ScrollView, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { CopyButton } from "./CopyButton.tsx";
import { PartText as Text } from "./Text.tsx";
import { themed, useColors } from "./theme.ts";

export type CodeBlockProps = {
  code: string;
  language?: string;
  title?: string;
  showLineNumbers?: boolean;
  copyable?: boolean;
  copyLabel?: string;
  copiedLabel?: string;
  onCopy?: (value: string) => void;
  style?: StyleProp<ViewStyle>;
};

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
    meta: {
      flexDirection: "row",
      alignItems: "center",
      gap: space[2],
      flexShrink: 1,
    },
    body: {
      padding: space[3],
    },
    line: {
      flexDirection: "row",
      gap: space[3],
    },
    lineNumber: {
      minWidth: 20,
      textAlign: "right",
    },
  }),
);

export function CodeBlock(props: CodeBlockProps) {
  const styles = useStyles();
  const colors = useColors();
  const {
    code,
    language,
    title,
    showLineNumbers = false,
    copyable = true,
    copyLabel,
    copiedLabel,
    onCopy,
    style,
  } = props;
  const lines = code.replace(/\r\n?/g, "\n").split("\n");
  const showHeader = Boolean(title || language || copyable);

  return (
    <View
      style={[
        styles.root,
        { borderColor: colors.borderDefault, backgroundColor: colors.kbdBackground },
        style,
      ]}
    >
      {showHeader && (
        <View
          style={[
            styles.header,
            {
              borderBottomColor: colors.borderDefault,
              backgroundColor: colors.backgroundSurface,
            },
          ]}
        >
          <View style={styles.meta}>
            {title ? <Text variant="label">{title}</Text> : null}
            {language ? (
              <Text variant="footnote" tone="secondary">
                {language.toUpperCase()}
              </Text>
            ) : null}
          </View>
          {copyable ? (
            <CopyButton
              value={code}
              label={copyLabel}
              copiedLabel={copiedLabel}
              variant="ghost"
              size="sm"
              onCopy={onCopy}
            />
          ) : null}
        </View>
      )}
      <ScrollView horizontal contentContainerStyle={styles.body}>
        <View>
          {showLineNumbers ? (
            lines.map((line, index) => (
              <View key={index} style={styles.line}>
                <Text variant="detail" tone="secondary" style={styles.lineNumber}>
                  {String(index + 1)}
                </Text>
                <Text variant="detail">{line || " "}</Text>
              </View>
            ))
          ) : (
            <Text variant="detail">{code}</Text>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
