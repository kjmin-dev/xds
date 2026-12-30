import {
  Text as NativeText,
  ScrollView,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";
import { type CodeTokenKind, codeTokens } from "./codeTokens.ts";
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
      flexDirection: "row",
      gap: space[3],
      padding: space[3],
    },
    lineNumbers: {
      minWidth: space[6],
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
  const text = code.replace(/\r\n?/g, "\n");
  const partColors: Record<CodeTokenKind, string> = {
    comment: colors.codeBlockComment,
    keyword: colors.codeBlockKeyword,
    number: colors.codeBlockNumber,
    string: colors.codeBlockString,
  };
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
              <Text variant="footnote" tone="secondary" mono>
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
        {/* The numbers are a text of their own beside the code, which is selected without them.
            No line wraps, so each stays beside its own. */}
        {showLineNumbers ? (
          <Text variant="detail" tone="secondary" mono style={styles.lineNumbers}>
            {text
              .split("\n")
              .map((_, index) => index + 1)
              .join("\n")}
          </Text>
        ) : null}
        <Text variant="detail" mono selectable>
          {codeTokens(text, language).map((token, index) =>
            token.kind ? (
              <NativeText key={index} style={{ color: partColors[token.kind] }}>
                {token.text}
              </NativeText>
            ) : (
              token.text
            ),
          )}
        </Text>
      </ScrollView>
    </View>
  );
}
