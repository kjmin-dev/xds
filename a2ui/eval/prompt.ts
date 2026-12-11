// What an agent is told before it is asked for a surface: how to answer, the catalogs it may
// draw from, and, when a run gives them, example streams. This is the configuration a run
// measures: a catalog's descriptions and instructions reach a model here and nowhere else, so two
// runs that differ in a catalog differ in what this writes.

export type CatalogDocument = { catalogId: string; components: Record<string, unknown> };

export type Example = {
  name: string;
  title: string;
  description: string;
  components: string[];
  messages: unknown[];
};

/**
 * The part of the prompt every task of a run shares, which is most of it: it is cached, so a run
 * pays for the catalogs once. `main` is the catalog a surface is created with.
 */
export function instructions(main: CatalogDocument, others: readonly CatalogDocument[]): string {
  const documents = [main, ...others];
  return [
    "You draw user interfaces for an app by writing A2UI 1.0 messages. The app's renderer applies your messages and draws each component with the app's own design system.",
    "",
    "Answer with one JSON array of A2UI messages and nothing else: no prose before or after it, and no code fence. The app parses your whole answer as JSON.",
    "",
    `Create one surface with \`createSurface\`, with \`"catalogId": "${main.catalogId}"\`, and give it its components with \`updateComponents\`. One component has the ID \`root\`. A component's ID is an identifier: letters, digits and \`_\`. Every message has \`"version": "1.0"\`.`,
    "",
    "Each catalog below is a JSON Schema document: `components` are what you may draw, with their props, `functions` are what a check or a value may call, and `instructions` say how to use them. Follow each catalog's instructions.",
    "",
    ...documents.flatMap((document) => [
      `<catalog id="${document.catalogId}">`,
      JSON.stringify(document),
      "</catalog>",
      "",
    ]),
  ].join("\n");
}

/** The examples as the prompt gives them, after the catalogs. */
export function examplesText(examples: readonly Example[]): string {
  if (examples.length === 0) return "";
  return [
    "These are streams the app's renderer draws as they are. Each is an answer to a request like the one it describes.",
    "",
    ...examples.flatMap((example) => [
      `<example description=${JSON.stringify(example.description)}>`,
      JSON.stringify(example.messages),
      "</example>",
      "",
    ]),
  ].join("\n");
}

/**
 * The first `count` examples, in their order, without the one a task is scored against: an
 * example that is the answer to the request would measure whether a model can copy.
 */
export function pickExamples(
  all: readonly Example[],
  count: number,
  reference: string | undefined,
): Example[] {
  return all.filter((example) => example.name !== reference).slice(0, Math.max(0, count));
}
