import {
  CODE_BLOCK_PARTS,
  type CodeBlockBaseProps,
  classes,
  rootAttributes,
  rootPart,
  splitCodeLines,
} from "@acme/ui-core";
import { CopyButton } from "./CopyButton.tsx";
import type { RootProps } from "./root.ts";

export type CodeBlockProps = CodeBlockBaseProps &
  RootProps & {
    onCopy?: (value: string) => void;
  };

/** Displays formatted monospace code with optional header, line numbers, and copy action. */
export function CodeBlock(props: CodeBlockProps) {
  const {
    code,
    language,
    title,
    showLineNumbers = false,
    copyable = true,
    copyLabel,
    copiedLabel,
    onCopy,
    className,
    style,
  } = props;
  const lines = splitCodeLines(code);
  const showHeader = Boolean(title || language || copyable);

  return (
    <div
      {...rootAttributes(props)}
      className={classes(rootPart("CodeBlock"), className)}
      style={style}
    >
      {showHeader && (
        <div className={CODE_BLOCK_PARTS.header}>
          <div className={CODE_BLOCK_PARTS.meta}>
            {title && <span className={CODE_BLOCK_PARTS.title}>{title}</span>}
            {language && <span className={CODE_BLOCK_PARTS.language}>{language}</span>}
          </div>
          {copyable && (
            <CopyButton
              value={code}
              label={copyLabel}
              copiedLabel={copiedLabel}
              variant="ghost"
              size="sm"
              onCopy={onCopy}
            />
          )}
        </div>
      )}
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- scrollable code block must be keyboard-focusable */}
      <pre className={CODE_BLOCK_PARTS.pre} tabIndex={0}>
        <code className={CODE_BLOCK_PARTS.code}>
          {showLineNumbers
            ? lines.map((line, index) => (
                <span key={index} className={CODE_BLOCK_PARTS.line}>
                  <span className={CODE_BLOCK_PARTS.lineNumber} aria-hidden="true">
                    {index + 1}
                  </span>
                  <span className={CODE_BLOCK_PARTS.lineContent}>{line || " "}</span>
                </span>
              ))
            : code}
        </code>
      </pre>
    </div>
  );
}
