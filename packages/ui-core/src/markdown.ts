/** A piece of a line and how it is drawn. */
export type MarkdownRun = {
  readonly text: string;
  readonly bold?: true;
  readonly italic?: true;
  readonly strike?: true;
  readonly code?: true;
  /** Where the text leads: an address with `http`, `https` or `mailto`, and no other. */
  readonly href?: string;
};

export type MarkdownBlock =
  | { readonly type: "paragraph"; readonly runs: readonly MarkdownRun[] }
  | { readonly type: "heading"; readonly level: number; readonly runs: readonly MarkdownRun[] }
  | { readonly type: "code"; readonly language?: string; readonly text: string }
  | { readonly type: "quote"; readonly blocks: readonly MarkdownBlock[] }
  | {
      readonly type: "list";
      /** The number of the first item, in a list that is numbered. */
      readonly start?: number;
      readonly items: readonly (readonly MarkdownBlock[])[];
    }
  | { readonly type: "rule" }
  | {
      readonly type: "table";
      readonly align: readonly ("start" | "end")[];
      readonly header: readonly string[];
      readonly rows: readonly (readonly string[])[];
    };

type Style = Omit<MarkdownRun, "text">;

/** How deep quotes, lists and marks may go in each other. */
const MAX_DEPTH = 8;
const MAX_ADDRESS = 2048;
/** A row has every column of its table, so few characters ask for as many cells as they like. */
const MAX_COLUMNS = 64;

const PUNCTUATION = /[!-/:-@[-`{-~]/;
const SAFE_ADDRESS = /^(?:https?:\/\/|mailto:)[^\s<>]+$/i;
/** An address in the text itself ends before the punctuation of its sentence. */
const BARE_ADDRESS = /^https?:\/\/[^\s<>]*[^\s<>.,:;!?'")\]*_~`]/i;
const isSpace = (char: string | undefined) => char === undefined || /\s/.test(char);
const isWord = (char: string | undefined) => char !== undefined && /[\p{L}\p{N}_]/u.test(char);

/** How many times the character at `at` is repeated from there. */
function runLength(text: string, at: number): number {
  let end = at;
  while (text[end] === text[at] && end < text.length) end++;
  return end - at;
}

/** Where the code that opens with `length` backticks at `at` closes, or -1. */
function codeEnd(text: string, at: number, length: number): number {
  for (let i = at + length; i < text.length; i++) {
    if (text[i] !== "`") continue;
    const run = runLength(text, i);
    if (run === length) return i;
    i += run - 1;
  }
  return -1;
}

/** Where what opens with `length` of `mark` before `from` closes, or -1. */
function emphasisEnd(text: string, from: number, mark: string, length: number): number {
  for (let i = from; i < text.length; i++) {
    const char = text[i];
    if (char === "\\") i++;
    else if (char === "`") {
      const run = runLength(text, i);
      const end = codeEnd(text, i, run);
      i = (end < 0 ? i : end) + run - 1;
    } else if (char === mark) {
      const run = runLength(text, i);
      const after = text[i + run];
      const closes = !isSpace(text[i - 1]) && (mark !== "_" || !isWord(after));
      // Of a longer run the inner emphasis takes the first ones: `**a *b***`.
      if (closes && run >= length && i + run - length > from) return i + run - length;
      i += run - 1;
    }
  }
  return -1;
}

/** The text and the address of a link whose text opens at `at` with `[`, and where it ends. */
function linkAt(
  text: string,
  at: number,
): { label: string; href: string; end: number } | undefined {
  let depth = 0;
  let close = at;
  for (; close < text.length; close++) {
    if (text[close] === "\\") close++;
    else if (text[close] === "[" && ++depth > MAX_DEPTH) return undefined;
    else if (text[close] === "]" && --depth === 0) break;
  }
  if (text[close + 1] !== "(") return undefined;
  let start = close + 2;
  while (text[start] === " ") start++;
  // An address may hold brackets of its own: `…/Rust_(language)`.
  let open = 0;
  let end = start;
  for (; end < text.length && !isSpace(text[end]); end++) {
    // No address goes on for this long, and looking for its end would for each that does not end.
    if (open > MAX_DEPTH || end - start > MAX_ADDRESS) return undefined;
    if (text[end] === "(") open++;
    else if (text[end] === ")" && --open < 0) break;
  }
  const title = /^(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/.exec(text.slice(end));
  if (!title) return undefined;
  const href = text.slice(start, end).replace(/^<(.*)>$/, "$1");
  return { label: text.slice(at + 1, close), href, end: end + title[0].length };
}

/**
 * The pieces of a text. What is further than `MAX_DEPTH` marks deep stays text, so that no message
 * can ask for more than the reader can hold.
 */
export function markdownRuns(text: string, style: Style = {}, depth = 0): MarkdownRun[] {
  if (depth > MAX_DEPTH) return text ? [{ text, ...style }] : [];
  // The marks that nothing closes from here on, which are not looked for again.
  const unclosed = new Set<string>();
  const runs: MarkdownRun[] = [];
  let plain = "";
  const push = (run: MarkdownRun) => {
    if (run.text) runs.push(run);
  };
  const flush = () => {
    push({ text: plain, ...style });
    plain = "";
  };
  let at = 0;
  while (at < text.length) {
    const char = text[at] ?? "";
    const next = text[at + 1];
    if (char === "\\" && next !== undefined && PUNCTUATION.test(next)) {
      plain += next;
      at += 2;
      continue;
    }
    if (char === "`") {
      const length = runLength(text, at);
      const mark = `\`${length}`;
      const end = unclosed.has(mark) ? -1 : codeEnd(text, at, length);
      if (end < 0) unclosed.add(mark);
      if (end >= 0) {
        flush();
        const code = text.slice(at + length, end).replaceAll("\n", " ");
        // A space on both sides is there to keep a backtick of the code from the quotes.
        const padded = code.startsWith(" ") && code.endsWith(" ") && /[^ ]/.test(code);
        const inner = padded ? code.slice(1, -1) : code;
        push({ text: inner, ...style, code: true });
        at = end + length;
      } else {
        plain += text.slice(at, at + length);
        at += length;
      }
      continue;
    }
    // A picture is not loaded, which would tell its server that the message was read: its text is
    // a link to it.
    const bracket = char === "!" && next === "[" ? at + 1 : char === "[" ? at : -1;
    if (bracket >= 0) {
      const link = linkAt(text, bracket);
      if (link) {
        flush();
        const label = link.label || link.href;
        const href = SAFE_ADDRESS.test(link.href) ? link.href : style.href;
        for (const run of markdownRuns(label, href ? { ...style, href } : style, depth + 1)) {
          push(run);
        }
        at = link.end;
        continue;
      }
    }
    if (char === "<") {
      const address = /^<([^\s<>]+)>/.exec(text.slice(at));
      if (address?.[1] && SAFE_ADDRESS.test(address[1])) {
        flush();
        push({ text: address[1].replace(/^mailto:/i, ""), ...style, href: address[1] });
        at += address[0].length;
        continue;
      }
    }
    if ((char === "h" || char === "H") && !style.href && !isWord(text[at - 1])) {
      const address = BARE_ADDRESS.exec(text.slice(at))?.[0];
      if (address) {
        flush();
        push({ text: address, ...style, href: address });
        at += address.length;
        continue;
      }
    }
    if (char === "*" || char === "_" || char === "~") {
      const length = runLength(text, at);
      const before = text[at - 1];
      const opens = !isSpace(text[at + length]) && (char !== "_" || !isWord(before));
      const taken = char === "~" ? (length === 2 ? 2 : 0) : Math.min(length, 3);
      const mark = `${char}${taken}`;
      const sought = opens && taken > 0 && !unclosed.has(mark);
      const end = sought ? emphasisEnd(text, at + taken, char, taken) : -1;
      if (sought && end < 0) unclosed.add(mark);
      if (end >= 0) {
        flush();
        const inner: Style = {
          ...style,
          ...(char === "~" ? { strike: true } : {}),
          ...(char !== "~" && taken !== 1 ? { bold: true } : {}),
          ...(char !== "~" && taken !== 2 ? { italic: true } : {}),
        };
        for (const run of markdownRuns(text.slice(at + taken, end), inner, depth + 1)) push(run);
        at = end + taken;
      } else {
        plain += text.slice(at, at + length);
        at += length;
      }
      continue;
    }
    plain += char;
    at++;
  }
  flush();
  return runs;
}

// What a message is read with goes over a line once. Two parts that both take the same characters
// would try every way to share them before they give up on a line, so each part that repeats ends
// where what it takes does.
const FENCE = /^ {0,3}(`{3,}(?!`)|~{3,}(?!~))\s*(?!\s)([^\s`]*)(?![^\s`])[^`]*$/;
const HEADING = /^ {0,3}(#{1,6})( .*)?$/;
const RULE = /^ {0,3}(?:(?:-\s*){3,}|(?:\*\s*){3,}|(?:_\s*){3,})$/;
const QUOTE = /^ {0,3}> ?/;
const ITEM = /^( {0,3})(?:([-*+])|(\d{1,9})[.)])(?:( +)|$)/;
const DIVIDER = /^\|?\s*:?-+:?(?:\s*\|\s*:?-+:?)*(?:\s*\|)?$/;

const isBlank = (line: string | undefined) => line === undefined || line.trim() === "";

/** The cells of a row of a table: between the bars that are neither escaped nor in code. */
function cells(line: string): string[] {
  const found: string[] = [];
  let cell = "";
  const text = line.trim().replace(/^\|/, "");
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "\\" && text[i + 1] === "|") {
      cell += "|";
      i++;
    } else if (text[i] === "|") {
      found.push(cell);
      cell = "";
    } else cell += text[i];
  }
  if (cell.trim() !== "" || !text.endsWith("|")) found.push(cell);
  // A cell is text, as everywhere in a table.
  return found.map((one) =>
    markdownRuns(one.trim())
      .map((run) => run.text)
      .join(""),
  );
}

/**
 * The blocks of a message written in Markdown: what agents write of CommonMark and of GitHub's
 * tables. HTML stays text, and so does whatever is not closed yet while the message streams in.
 * The other clients read the same, which `design/markdown-cases.json` holds them to.
 */
export function markdownBlocks(content: string): MarkdownBlock[] {
  return blocksOf(content.replace(/\r\n?/g, "\n").replaceAll("\t", "    ").split("\n"), 0);
}

function blocksOf(lines: readonly string[], depth: number): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = [];
  let paragraph: string[] = [];
  const flush = () => {
    // A line of its own stays one: people and agents end one where they mean it.
    if (paragraph.length > 0) {
      const text = paragraph.map((line) => line.trim()).join("\n");
      blocks.push({ type: "paragraph", runs: markdownRuns(text) });
    }
    paragraph = [];
  };
  let at = 0;
  while (at < lines.length) {
    const line = lines[at] ?? "";
    if (isBlank(line)) {
      flush();
      at++;
      continue;
    }
    const fence = FENCE.exec(line);
    if (fence?.[1]) {
      flush();
      const mark = fence[1];
      const closes = new RegExp(`^ {0,3}${mark[0]}{${mark.length},}\\s*$`);
      const inside: string[] = [];
      for (at++; at < lines.length && !closes.test(lines[at] ?? ""); at++) {
        inside.push(lines[at] ?? "");
      }
      at++;
      const text = inside.join("\n");
      blocks.push({ type: "code", ...(fence[2] ? { language: fence[2] } : {}), text });
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading?.[1]) {
      flush();
      // It may be closed by as many marks as one likes.
      const runs = markdownRuns(
        (heading[2] ?? "")
          .trim()
          .replace(/(?:^| )#+$/, "")
          .trim(),
      );
      blocks.push({ type: "heading", level: heading[1].length, runs });
      at++;
      continue;
    }
    if (RULE.test(line)) {
      flush();
      blocks.push({ type: "rule" });
      at++;
      continue;
    }
    if (depth < MAX_DEPTH && QUOTE.test(line)) {
      flush();
      const inside: string[] = [];
      for (; QUOTE.test(lines[at] ?? ""); at++) inside.push((lines[at] ?? "").replace(QUOTE, ""));
      blocks.push({ type: "quote", blocks: blocksOf(inside, depth + 1) });
      continue;
    }
    // Within a paragraph a number starts a list only at one, so that a year does not.
    const item = depth < MAX_DEPTH ? ITEM.exec(line) : null;
    if (item && (paragraph.length === 0 || (item[4] && (item[2] || item[3] === "1")))) {
      flush();
      const items: MarkdownBlock[][] = [];
      const kind = item[2] ?? "number";
      while (at < lines.length) {
        const start = ITEM.exec(lines[at] ?? "");
        if (!start || (start[2] ?? "number") !== kind || RULE.test(lines[at] ?? "")) break;
        const indent = start[0].length + (start[4] ? 0 : 1);
        const inside = [(lines[at] ?? "").slice(start[0].length)];
        for (at++; at < lines.length; at++) {
          const next = lines[at] ?? "";
          const depth = next.length - next.trimStart().length;
          if (isBlank(next)) {
            // A line between items, or in one that goes on after it.
            const after = lines[at + 1];
            if (isBlank(after)) break;
            inside.push("");
          } else if (depth >= Math.min(indent, 2) || (depth > 0 && ITEM.test(next.trimStart()))) {
            inside.push(next.slice(Math.min(depth, indent)));
          } else if (ITEM.test(next) || isBlank(lines[at - 1])) break;
          else if (FENCE.test(next) || HEADING.test(next) || QUOTE.test(next) || RULE.test(next))
            break;
          else inside.push(next);
        }
        items.push(blocksOf(inside, depth + 1));
        while (at < lines.length && isBlank(lines[at])) at++;
      }
      blocks.push({
        type: "list",
        ...(kind === "number" ? { start: Number(item[3]) } : {}),
        items,
      });
      continue;
    }
    const divider = lines[at + 1];
    if (
      paragraph.length === 0 &&
      line.includes("|") &&
      divider !== undefined &&
      DIVIDER.test(divider.trim())
    ) {
      const header = cells(line);
      const align = cells(divider).map((mark): "start" | "end" =>
        mark.endsWith(":") ? "end" : "start",
      );
      if (header.length === align.length && header.length <= MAX_COLUMNS) {
        const rows: string[][] = [];
        for (at += 2; at < lines.length && (lines[at] ?? "").includes("|"); at++) {
          const row = cells(lines[at] ?? "");
          rows.push(header.map((_, index) => row[index] ?? ""));
        }
        blocks.push({ type: "table", align, header, rows });
        continue;
      }
    }
    paragraph.push(line);
    at++;
  }
  flush();
  return blocks;
}

/** What a message in Markdown says, without its marks: for a screen reader, or to copy. */
export function markdownText(blocks: readonly MarkdownBlock[]): string {
  const said = (runs: readonly MarkdownRun[]) => runs.map(({ text }) => text).join("");
  return blocks
    .flatMap((block) => {
      switch (block.type) {
        case "paragraph":
        case "heading":
          return said(block.runs);
        case "code":
          return block.text;
        case "quote":
          return markdownText(block.blocks);
        case "list":
          return block.items.map(markdownText);
        case "table":
          return [block.header, ...block.rows].map((row) => row.join(" "));
        // A rule says nothing.
        default:
          return [];
      }
    })
    .join("\n");
}

/**
 * Reads a message as it streams in: a block that is as it was is the same object again, so that a
 * component draws only what changed, and what a person has selected in the rest stays selected.
 */
export function createMarkdownReader(): (content: string) => readonly MarkdownBlock[] {
  let content = "";
  let blocks: readonly MarkdownBlock[] = [];
  let written: string[] = [];
  return (next) => {
    if (next === content) return blocks;
    const before = blocks;
    const said = written;
    const read = markdownBlocks(next);
    written = read.map((block) => JSON.stringify(block));
    blocks = read.map(
      (block, index) => (written[index] === said[index] ? before[index] : block) ?? block,
    );
    content = next;
    return blocks;
  };
}

/** The pieces of a text by the link they are in, so that one link is one element. */
export function markdownLinks(
  runs: readonly MarkdownRun[],
): { href: string | undefined; runs: readonly MarkdownRun[] }[] {
  const links: { href: string | undefined; runs: MarkdownRun[] }[] = [];
  for (const run of runs) {
    const last = links.at(-1);
    if (last && last.href === run.href) last.runs.push(run);
    else links.push({ href: run.href, runs: [run] });
  }
  return links;
}

/** A table of a message as the Table draws it, named by its columns. */
export function markdownTable(block: Extract<MarkdownBlock, { type: "table" }>) {
  return {
    label: block.header.join(", "),
    columns: block.header.map((label, index) => ({
      key: String(index),
      label,
      align: block.align[index] ?? ("start" as const),
    })),
    rows: block.rows.map((cells, index) => ({ id: String(index), cells: [...cells] })),
  };
}

/** The element of a heading: below those of the page and of the feed the message is in. */
export function markdownHeading(level: number): "h3" | "h4" | "h5" | "h6" {
  return (["h3", "h4", "h5"] as const)[level - 1] ?? "h6";
}

/** Whether the cursor of a message that streams in goes on after the text of this block. */
export function holdsCursor(block: MarkdownBlock): boolean {
  if (block.type === "list") return (block.items.at(-1)?.length ?? 0) > 0;
  if (block.type === "quote") return block.blocks.length > 0;
  return block.type === "paragraph" || block.type === "heading";
}

/**
 * For a click on a link: gives an app that opens links itself the address, and leaves the browser
 * the ones that a person opens elsewhere.
 */
export function pressMarkdownLink(
  event:
    | MouseEvent
    | {
        button: number;
        metaKey: boolean;
        ctrlKey: boolean;
        shiftKey: boolean;
        altKey: boolean;
        preventDefault: () => void;
      },
  href: string,
  onLinkPress: ((href: string) => void) | undefined,
): void {
  if (!onLinkPress || event.button !== 0) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  onLinkPress(href);
}
