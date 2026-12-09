<script module lang="ts">
  import type { CodeBlockBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type CodeBlockProps = CodeBlockBaseProps &
    RootProps & {
      onCopy?: (value: string) => void;
    };
</script>

<script lang="ts">
  import {
    CODE_BLOCK_PARTS,
    classes,
    rootAttributes,
    rootPart,
    splitCodeLines,
  } from "@acme/ui-core";
  import CopyButton from "./CopyButton.svelte";

  let {
    code,
    language,
    title,
    showLineNumbers = false,
    copyable = true,
    copyLabel,
    copiedLabel,
    onCopy,
    class: className,
    style,
    ...rest
  }: CodeBlockProps = $props();

  const lines = $derived(splitCodeLines(code));
  const showHeader = $derived(Boolean(title || language || copyable));
</script>

<div {...rootAttributes(rest)} class={classes(rootPart("CodeBlock"), className)} {style}>
  {#if showHeader}
    <div class={CODE_BLOCK_PARTS.header}>
      <div class={CODE_BLOCK_PARTS.meta}>
        {#if title}
          <span class={CODE_BLOCK_PARTS.title}>{title}</span>
        {/if}
        {#if language}
          <span class={CODE_BLOCK_PARTS.language}>{language}</span>
        {/if}
      </div>
      {#if copyable}
        <CopyButton
          value={code}
          label={copyLabel}
          {copiedLabel}
          variant="ghost"
          size="sm"
          {onCopy}
        />
      {/if}
    </div>
  {/if}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <pre class={CODE_BLOCK_PARTS.pre} tabindex="0"><code class={CODE_BLOCK_PARTS.code}
      >{#if showLineNumbers}{#each lines as line, index (index)}<span class={CODE_BLOCK_PARTS.line}
            ><span class={CODE_BLOCK_PARTS.lineNumber} aria-hidden="true">{index + 1}</span><span
              class={CODE_BLOCK_PARTS.lineContent}>{line || " "}</span
            ></span
          >{/each}{:else}{code}{/if}</code
    ></pre>
</div>
