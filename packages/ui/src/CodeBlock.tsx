import {
  CODE_BLOCK_PARTS,
  type CodeBlockBaseProps,
  classes,
  codeLines,
  type CodeToken,
  codeTokenClass,
  codeTokens,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import { CopyButton } from "./CopyButton.tsx";
import type { RootProps } from "./root.ts";

export type CodeBlockProps = CodeBlockBaseProps &
  RootProps & {
    onCopy?: (value: string) => void;
  };

/** The pieces of code, those that are colored in an element of their own. */
function Tokens({ tokens }: { tokens: readonly CodeToken[] }) {
  return tokens.map((token, index) =>
    token.kind ? (
      <span key={index} className={codeTokenClass(token)}>
        {token.text}
      </span>
    ) : (
      token.text
    ),
  );
}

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
          {showLineNumbers ? (
            codeLines(code, language).map((line, index) => (
              <span key={index} className={CODE_BLOCK_PARTS.line}>
                <span className={CODE_BLOCK_PARTS.lineNumber} data-line={index + 1} />
                <span className={CODE_BLOCK_PARTS.lineContent}>
                  {line.length > 0 ? <Tokens tokens={line} /> : " "}
                </span>
              </span>
            ))
          ) : (
            <Tokens tokens={codeTokens(code, language)} />
          )}
        </code>
      </pre>
    </div>
  );
}
