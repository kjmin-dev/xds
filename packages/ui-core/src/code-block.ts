export type CodeBlockBaseProps = {
  code: string;
  language?: string;
  title?: string;
  showLineNumbers?: boolean;
  copyable?: boolean;
  copyLabel?: string;
  copiedLabel?: string;
};

export const CODE_BLOCK_PARTS = {
  root: "acme-code-block",
  header: "acme-code-block__header",
  meta: "acme-code-block__meta",
  title: "acme-code-block__title",
  language: "acme-code-block__language",
  pre: "acme-code-block__pre",
  code: "acme-code-block__code",
  line: "acme-code-block__line",
  lineNumber: "acme-code-block__line-number",
  lineContent: "acme-code-block__line-content",
} as const;

export function splitCodeLines(code: string): string[] {
  return code.replace(/\r\n?/g, "\n").split("\n");
}
