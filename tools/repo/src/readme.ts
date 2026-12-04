// The list of components in the READMEs, written by `mise run tokens` from the contract.
//
// Every pull request that added a component used to add its name to one long line in each
// README, so any two open at once conflicted there. Written one name a line in alphabetical
// order, two new names land on different lines, and the list cannot fall behind the contract.
// Markdown joins the lines of a paragraph, so the page still reads as one sentence.

import { readFile } from "node:fs/promises";
import { join } from "node:path";

/** What comes before the last name in each README's language. */
const READMES = [
  { path: "README.md", last: "and " },
  { path: "README.ko.md", last: "" },
] as const;

// Inline, at the end of a line: a comment that starts a line would end the paragraph.
const REGION = /(<!-- components\b[^>]*-->\n)[\s\S]*?\n?( ?<!-- \/components -->)/;

type Contract = { components: { name: string; clients: Record<string, unknown> }[] };

/** The components that every client has, in alphabetical order. */
export function sharedComponents(contract: Contract): string[] {
  const clients = new Set(
    contract.components.flatMap((component) => Object.keys(component.clients)),
  );
  return contract.components
    .filter((component) => Object.keys(component.clients).length === clients.size)
    .map((component) => component.name)
    .toSorted((a, b) => a.localeCompare(b, "en"));
}

/** `readme` with the names between its markers, one a line, indented to its list item. */
export function writeList(readme: string, names: readonly string[], last: string, path: string) {
  if (!REGION.test(readme)) {
    throw new Error(
      `${path} has no "<!-- components -->" and "<!-- /components -->" around its list`,
    );
  }
  const lines = names.map((name, index) =>
    index < names.length - 1 ? `  ${name},` : `  ${last}${name}.`,
  );
  return readme.replace(
    REGION,
    (_, start: string) => `${start}${lines.join("\n")} <!-- /components -->`,
  );
}

/** Each README as the token build writes it. */
export async function readmeOutputs(root: string): Promise<[path: string, content: string][]> {
  const contract = JSON.parse(
    await readFile(join(root, "design/components.json"), "utf8"),
  ) as Contract;
  const names = sharedComponents(contract);
  return Promise.all(
    READMES.map(async ({ path, last }): Promise<[string, string]> => [
      path,
      writeList(await readFile(join(root, path), "utf8"), names, last, path),
    ]),
  );
}
