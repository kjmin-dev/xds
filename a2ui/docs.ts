// What the extension's documents say of the catalogs and the cases, written by `mise run tokens`
// from the contract and the cases themselves.
//
// The counts and lists were written by hand, and fell behind: the documents said 65 components
// and ten cases while the contract had 74 and there were 22. Between a pair of markers a value
// is the generator's, so `mise run check:generated` fails when a component or a case is added
// and a document is not written again:
//
//   <!-- a2ui:core-count -->57<!-- /a2ui -->           inline, in a sentence or a table's cell
//   <!-- a2ui:cases -->                                  a block, on lines of its own
//   …
//   <!-- /a2ui -->

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { CaseFile } from "./cases.ts";

/** The documents with markers. */
export const DOCUMENTS = ["docs/a2ui.md", "docs/a2ui-react.md"] as const;

const REGION = /(<!-- a2ui:([\w-]+) -->)([\s\S]*?)(<!-- \/a2ui -->)/g;

type Document = { components: Record<string, unknown> };

export type Facts = {
  /** Every component of the contract, by name. */
  contract: string[];
  /** The components the contract leaves out of every catalog. */
  omitted: string[];
  catalogs: Record<"core" | "pointer" | "touch", Document>;
  cases: CaseFile[];
};

/** Names as a sentence lists them: `A, B and C`. */
export function sentence(names: readonly string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

const sorted = (names: readonly string[]) => names.toSorted((a, b) => a.localeCompare(b, "en"));

/** Each marker's value. A block starts and ends with a line break, so its markers keep their lines. */
export function values(facts: Facts): Record<string, string> {
  const names = (catalog: Document) => sorted(Object.keys(catalog.components));
  const cell = (text: string) => text.replaceAll("|", "\\|");
  return {
    "contract-count": String(facts.contract.length),
    "core-count": String(names(facts.catalogs.core).length),
    "pointer-names": sentence(names(facts.catalogs.pointer)),
    "touch-names": sentence(names(facts.catalogs.touch)),
    "omitted-names": sentence(sorted(facts.omitted)),
    "case-count": String(facts.cases.length),
    cases: [
      "",
      "| Case | What it shows |",
      "| --- | --- |",
      ...facts.cases.map((entry) => `| \`${entry.name}\` | ${cell(entry.description)} |`),
      "",
    ].join("\n"),
  };
}

/** `text` with the value of each marker between it and its end. */
export function writeRegions(text: string, facts: Facts, path: string): string {
  const known = values(facts);
  let found = 0;
  const written = text.replace(REGION, (_, start: string, key: string, __: string, end: string) => {
    const value = known[key];
    if (value === undefined)
      throw new Error(`${path}: there is no "a2ui:${key}": ${Object.keys(known).join(", ")}`);
    found += 1;
    return `${start}${value}${end}`;
  });
  if (found === 0) throw new Error(`${path} has no "<!-- a2ui:… -->" markers`);
  // A marker the pattern did not pair is one that lost its end, and would take the text after it
  // into the next region.
  const starts = text.match(/<!-- a2ui:[\w-]+ -->/g)?.length ?? 0;
  const ends = text.match(/<!-- \/a2ui -->/g)?.length ?? 0;
  if (starts !== found || ends !== found)
    throw new Error(`${path}: ${starts} markers start and ${ends} end, and ${found} are pairs`);
  return written;
}

/** Each document as the token build writes it. */
export async function docOutputs(
  root: string,
  facts: Facts,
): Promise<[path: string, content: string][]> {
  return Promise.all(
    DOCUMENTS.map(async (path): Promise<[string, string]> => [
      path,
      writeRegions(await readFile(join(root, path), "utf8"), facts, path),
    ]),
  );
}
