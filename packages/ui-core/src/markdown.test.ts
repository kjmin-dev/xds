import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  createMarkdownReader,
  type MarkdownBlock,
  markdownBlocks,
  markdownLinks,
  markdownRuns,
  markdownText,
  pressMarkdownLink,
} from "./markdown.ts";

const { cases } = JSON.parse(
  readFileSync(new URL("../../../design/markdown-cases.json", import.meta.url), "utf8"),
) as { cases: { name: string; markdown: string; text: string; blocks: MarkdownBlock[] }[] };

test("the blocks of a message are those of the cases every client is held to", () => {
  // behavior: Message.drawsMarkdown
  for (const { name, markdown, text, blocks } of cases) {
    assert.deepEqual(markdownBlocks(markdown), blocks, name);
    assert.equal(markdownText(blocks), text, name);
  }
});

test("no address runs a script, whatever it is written as", () => {
  // behavior: Message.opensSafeLinks
  const written = [
    "[a](javascript:alert(1))",
    "[a](JavaScript:alert)",
    "[a](\tjavascript:alert)",
    "[a](data:text/html,x)",
    "[a](file:///etc/passwd)",
    "[a](//evil.example)",
    "[a](/admin)",
    "<javascript:alert(1)>",
    "![a](data:image/png;base64,x)",
  ];
  for (const text of written) {
    assert.deepEqual(
      markdownRuns(text).filter(({ href }) => href !== undefined),
      [],
      text,
    );
  }
});

test("what no person writes is read in no time, and no deeper than it can be drawn", () => {
  const depth = (blocks: readonly MarkdownBlock[]): number =>
    Math.max(
      0,
      ...blocks.map((block) =>
        block.type === "quote"
          ? 1 + depth(block.blocks)
          : block.type === "list"
            ? 1 + Math.max(...block.items.map(depth))
            : 0,
      ),
    );
  const started = performance.now();
  for (const piece of [
    "*a ",
    "`a ``b ",
    "[",
    ">",
    "**__",
    "- ",
    "|-",
    "# ",
    "[a](",
    "~~a ",
    "1. ",
  ]) {
    assert.ok(depth(markdownBlocks(piece.repeat(20_000))) <= 8, piece);
  }
  const many = (piece: string) => piece.repeat(20_000);
  for (const text of [
    `\`\`\`${many("a")}\``,
    `\`\`\`${many(" ")}\``,
    `${many("~")}a\``,
    `\` ${many("a")}\``,
    `|\n-${many(" ")}x`,
    `${many("|a")}\n${many("|-")}\n${many("|\n")}`,
  ]) {
    assert.ok(markdownBlocks(text).length > 0, text.slice(0, 8));
  }
  assert.ok(performance.now() - started < 3000);
});

test("a block that is as it was is the same object again as the message goes on", () => {
  const read = createMarkdownReader();
  const [first, second] = read("# One\n\nTwo **thr");
  const next = read("# One\n\nTwo **three**\n\nFour");
  assert.equal(next[0], first);
  assert.notEqual(next[1], second);
  assert.equal(next.length, 3);
  assert.equal(read("# One\n\nTwo **three**\n\nFour"), next);
});

test("a link is one, whatever its text is drawn in", () => {
  const links = markdownLinks(markdownRuns("see [the `cli` *now*](https://x.co) and"));
  assert.deepEqual(
    links.map(({ href, runs }) => [href, runs.length]),
    [
      [undefined, 1],
      ["https://x.co", 4],
      [undefined, 1],
    ],
  );
});

test("an app gets a plain press on a link, and the browser the others", () => {
  const press = (
    keys: Partial<Record<"metaKey" | "ctrlKey" | "shiftKey" | "altKey", true>>,
    button = 0,
  ) => {
    const opened: string[] = [];
    let prevented = false;
    const none = { metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };
    const event = { ...none, ...keys, button, preventDefault: () => (prevented = true) };
    pressMarkdownLink(event, "https://x.co", (href) => opened.push(href));
    return [opened.length, prevented];
  };
  assert.deepEqual(press({}), [1, true]);
  assert.deepEqual(press({ metaKey: true }), [0, false]);
  assert.deepEqual(press({ ctrlKey: true }), [0, false]);
  assert.deepEqual(press({}, 1), [0, false]);
});
