<!--
  @component
  The blocks of a message in Markdown one under another, with the cursor at the end of the last
  while more is coming. It draws the blocks in a quote and in a list with itself.
-->
<script lang="ts">
  import {
    holdsCursor,
    type MarkdownBlock,
    type MarkdownRun,
    markdownHeading,
    markdownLinks,
    markdownTable,
    MESSAGE_PARTS,
    pressMarkdownLink,
  } from "@acme/ui-core";
  import CodeBlock from "./CodeBlock.svelte";
  import MessageMarkdown from "./MessageMarkdown.svelte";
  import Table from "./Table.svelte";

  type Props = {
    blocks: readonly MarkdownBlock[];
    streaming: boolean;
    onLinkPress?: ((href: string) => void) | undefined;
  };
  let { blocks, streaming, onLinkPress }: Props = $props();

  const last = $derived(blocks.length - 1);
  const alone = $derived(streaming && !holdsCursor(blocks.at(-1) ?? { type: "rule" }));
</script>

{#snippet cursor()}<span class={MESSAGE_PARTS.cursor} aria-hidden="true"></span>{/snippet}

{#snippet coded(run: MarkdownRun)}{#if run.code}<code class={MESSAGE_PARTS.inlineCode}
      >{run.text}</code
    >{:else}{run.text}{/if}{/snippet}

{#snippet struck(run: MarkdownRun)}{#if run.strike}<s>{@render coded(run)}</s>{:else}{@render coded(
      run,
    )}{/if}{/snippet}

{#snippet slanted(run: MarkdownRun)}{#if run.italic}<em>{@render struck(run)}</em
    >{:else}{@render struck(run)}{/if}{/snippet}

{#snippet piece(run: MarkdownRun)}{#if run.bold}<strong>{@render slanted(run)}</strong
    >{:else}{@render slanted(run)}{/if}{/snippet}

{#snippet words(
  runs: readonly MarkdownRun[],
  ends: boolean,
)}{#each markdownLinks(runs) as link, at (at)}{#if link.href === undefined}{#each link.runs as run, part (part)}{@render piece(
          run,
        )}{/each}{:else}{@const href = link.href}<a
        {href}
        target="_blank"
        rel="noopener noreferrer"
        class={MESSAGE_PARTS.link}
        onclick={(event) => pressMarkdownLink(event, href, onLinkPress)}
        >{#each link.runs as run, part (part)}{@render piece(run)}{/each}</a
      >{/if}{/each}{#if ends}{@render cursor()}{/if}{/snippet}

{#each blocks as block, index (index)}
  {@const ends = streaming && index === last}
  {#if block.type === "paragraph"}
    <p class={MESSAGE_PARTS.content}>{@render words(block.runs, ends)}</p>
  {:else if block.type === "heading"}
    <svelte:element
      this={markdownHeading(block.level)}
      class={MESSAGE_PARTS.heading}
      data-level={block.level}>{@render words(block.runs, ends)}</svelte:element
    >
  {:else if block.type === "code"}
    <CodeBlock code={block.text} language={block.language} />
  {:else if block.type === "quote"}
    <blockquote class={MESSAGE_PARTS.quote}>
      <MessageMarkdown blocks={block.blocks} streaming={ends && holdsCursor(block)} {onLinkPress} />
    </blockquote>
  {:else if block.type === "list"}
    <svelte:element
      this={block.start === undefined ? "ul" : "ol"}
      class={MESSAGE_PARTS.list}
      start={block.start}
    >
      {#each block.items as item, at (at)}
        <li class={MESSAGE_PARTS.item}>
          <MessageMarkdown
            blocks={item}
            streaming={ends && holdsCursor(block) && at === block.items.length - 1}
            {onLinkPress}
          />
        </li>
      {/each}
    </svelte:element>
  {:else if block.type === "table"}
    <Table {...markdownTable(block)} />
  {:else}
    <hr class={MESSAGE_PARTS.rule} />
  {/if}
{/each}
{#if alone}
  <p class={MESSAGE_PARTS.content}>{@render cursor()}</p>
{/if}
