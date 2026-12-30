import {
  CODE_BLOCK_PARTS,
  type CodeBlockBaseProps,
  classes,
  codeLines,
  type CodeToken,
  codeTokenClass,
  codeTokens,
  rootPart,
} from "@acme/ui-core";
import { For, Show } from "solid-js";
import { CopyButton } from "./CopyButton.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type CodeBlockProps = CodeBlockBaseProps &
  RootProps & {
    onCopy?: (value: string) => void;
  };

const ROOT = rootPart("CodeBlock");

/** The pieces of code, those that are colored in an element of their own. */
function Tokens(props: { tokens: readonly CodeToken[] }) {
  return (
    <For each={props.tokens}>
      {(token) =>
        token.kind ? <span class={codeTokenClass(token)}>{token.text}</span> : token.text
      }
    </For>
  );
}

export function CodeBlock(props: CodeBlockProps) {
  const copyable = () => props.copyable ?? true;
  const showHeader = () => Boolean(props.title || props.language || copyable());

  return (
    <div {...rootAttributes(props)} class={classes(ROOT, props.class)} style={props.style}>
      <Show when={showHeader()}>
        <div class={CODE_BLOCK_PARTS.header}>
          <div class={CODE_BLOCK_PARTS.meta}>
            <Show when={props.title}>
              <span class={CODE_BLOCK_PARTS.title}>{props.title}</span>
            </Show>
            <Show when={props.language}>
              <span class={CODE_BLOCK_PARTS.language}>{props.language}</span>
            </Show>
          </div>
          <Show when={copyable()}>
            <CopyButton
              value={props.code}
              label={props.copyLabel}
              copiedLabel={props.copiedLabel}
              variant="ghost"
              size="sm"
              onCopy={props.onCopy}
            />
          </Show>
        </div>
      </Show>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- scrollable code block must be keyboard reachable */}
      <pre class={CODE_BLOCK_PARTS.pre} tabindex={0}>
        <code class={CODE_BLOCK_PARTS.code}>
          <Show
            when={props.showLineNumbers}
            fallback={<Tokens tokens={codeTokens(props.code, props.language)} />}
          >
            <For each={codeLines(props.code, props.language)}>
              {(line, index) => (
                <span class={CODE_BLOCK_PARTS.line}>
                  <span class={CODE_BLOCK_PARTS.lineNumber} data-line={index() + 1} />
                  <span class={CODE_BLOCK_PARTS.lineContent}>
                    {line.length > 0 ? <Tokens tokens={line} /> : " "}
                  </span>
                </span>
              )}
            </For>
          </Show>
        </code>
      </pre>
    </div>
  );
}
