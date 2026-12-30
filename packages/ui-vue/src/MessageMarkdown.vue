<script setup lang="ts">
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
import { type FunctionalComponent, h, type VNodeChild } from "vue";
import CodeBlock from "./CodeBlock.vue";
import Table from "./Table.vue";

// The blocks of a message in Markdown one under another, with the cursor at the end of the last
// while more is coming. It draws the blocks in a quote and in a list with itself.
defineProps<{
  blocks: readonly MarkdownBlock[];
  streaming: boolean;
  onLinkPress?: ((href: string) => void) | undefined;
}>();

function piece(run: MarkdownRun): VNodeChild {
  let drawn: VNodeChild = run.text;
  if (run.code) drawn = h("code", { class: MESSAGE_PARTS.inlineCode }, [drawn]);
  if (run.strike) drawn = h("s", [drawn]);
  if (run.italic) drawn = h("em", [drawn]);
  if (run.bold) drawn = h("strong", [drawn]);
  return drawn;
}

// Drawn by a function: a template would put its own spaces between the pieces.
const MarkdownText: FunctionalComponent<{
  runs: readonly MarkdownRun[];
  cursor: boolean;
  open: ((href: string) => void) | undefined;
}> = ({ runs, cursor, open }) => [
  ...markdownLinks(runs).flatMap(({ href, runs: linked }) =>
    href === undefined
      ? linked.map(piece)
      : [
          h(
            "a",
            {
              href,
              target: "_blank",
              rel: "noopener noreferrer",
              class: MESSAGE_PARTS.link,
              onClick: (event: MouseEvent) => pressMarkdownLink(event, href, open),
            },
            linked.map(piece),
          ),
        ],
  ),
  cursor ? h("span", { class: MESSAGE_PARTS.cursor, "aria-hidden": "true" }) : undefined,
];
MarkdownText.props = ["runs", "cursor", "open"];
</script>

<template>
  <template v-for="(block, index) in blocks" :key="index">
    <p v-if="block.type === 'paragraph'" :class="MESSAGE_PARTS.content">
      <MarkdownText
        :runs="block.runs"
        :cursor="streaming && index === blocks.length - 1"
        :open="onLinkPress"
      />
    </p>
    <component
      :is="markdownHeading(block.level)"
      v-else-if="block.type === 'heading'"
      :class="MESSAGE_PARTS.heading"
      :data-level="block.level"
    >
      <MarkdownText
        :runs="block.runs"
        :cursor="streaming && index === blocks.length - 1"
        :open="onLinkPress"
      />
    </component>
    <CodeBlock v-else-if="block.type === 'code'" :code="block.text" :language="block.language" />
    <blockquote v-else-if="block.type === 'quote'" :class="MESSAGE_PARTS.quote">
      <MessageMarkdown
        :blocks="block.blocks"
        :streaming="streaming && index === blocks.length - 1 && holdsCursor(block)"
        :on-link-press="onLinkPress"
      />
    </blockquote>
    <component
      :is="block.start === undefined ? 'ul' : 'ol'"
      v-else-if="block.type === 'list'"
      :class="MESSAGE_PARTS.list"
      :start="block.start"
    >
      <li v-for="(item, at) in block.items" :key="at" :class="MESSAGE_PARTS.item">
        <MessageMarkdown
          :blocks="item"
          :streaming="
            streaming &&
            index === blocks.length - 1 &&
            holdsCursor(block) &&
            at === block.items.length - 1
          "
          :on-link-press="onLinkPress"
        />
      </li>
    </component>
    <Table v-else-if="block.type === 'table'" v-bind="markdownTable(block)" />
    <hr v-else :class="MESSAGE_PARTS.rule" />
  </template>
  <p
    v-if="streaming && !holdsCursor(blocks.at(-1) ?? { type: 'rule' })"
    :class="MESSAGE_PARTS.content"
  >
    <MarkdownText :runs="[]" :cursor="true" :open="undefined" />
  </p>
</template>
