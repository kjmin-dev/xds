// Loads and validates design/languages.json, what CodeBlock knows of each language, and writes it
// for each platform.

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { isRecord, TokenError } from "./model.ts";

const LISTS = [
  "names",
  "lineComments",
  "blockComment",
  "strings",
  "multilineStrings",
  "keywords",
] as const;

export type CodeLanguage = {
  names: string[];
  lineComments: string[];
  /** What opens a comment over several lines and what closes it, or nothing. */
  blockComment: string[];
  /** Quotes of a string that ends with its line. */
  strings: string[];
  /** Quotes of a string that may go over several lines. */
  multilineStrings: string[];
  keywords: string[];
  ignoreCase: boolean;
  /** Whether names after `<` and `</` are its keywords. */
  tags: boolean;
};

function textsOf(entry: Record<string, unknown>, key: string, where: string): string[] {
  const list = entry[key] ?? [];
  const isTexts = (value: unknown): value is string[] =>
    Array.isArray(value) && value.every((item) => typeof item === "string" && item.length > 0);
  if (!isTexts(list)) throw new TokenError(`${where}.${key} must be a list of texts`);
  return list;
}

export function validateLanguages(raw: unknown): CodeLanguage[] {
  if (!isRecord(raw) || !isRecord(raw.languages)) {
    throw new TokenError("design/languages.json must define a `languages` object");
  }
  const seen = new Map<string, string>();
  return Object.entries(raw.languages).map(([id, entry]) => {
    const where = `design/languages.json: languages.${id}`;
    if (!isRecord(entry)) throw new TokenError(`${where} must be an object`);
    const language: CodeLanguage = {
      names: textsOf(entry, "names", where),
      lineComments: textsOf(entry, "lineComments", where),
      blockComment: textsOf(entry, "blockComment", where),
      strings: textsOf(entry, "strings", where),
      multilineStrings: textsOf(entry, "multilineStrings", where),
      keywords: textsOf(entry, "keywords", where),
      ignoreCase: entry.ignoreCase === true,
      tags: entry.tags === true,
    };
    if (language.names.length === 0) throw new TokenError(`${where} has no name`);
    if (language.blockComment.length !== 0 && language.blockComment.length !== 2) {
      throw new TokenError(`${where}.blockComment must be what opens it and what closes it`);
    }
    for (const name of language.names) {
      if (name !== name.toLowerCase()) throw new TokenError(`${where}: "${name}" is not lowercase`);
      const other = seen.get(name);
      if (other) throw new TokenError(`${where}: "${name}" is a name of ${other} already`);
      seen.set(name, id);
    }
    if (language.ignoreCase && language.keywords.some((word) => word !== word.toLowerCase())) {
      throw new TokenError(`${where}: with ignoreCase its keywords are lowercase`);
    }
    return language;
  });
}

export async function loadLanguages(root: string): Promise<CodeLanguage[]> {
  return validateLanguages(
    JSON.parse(await readFile(join(root, "design/languages.json"), "utf8")) as unknown,
  );
}

const DOC = "What CodeBlock knows of a language, generated from design/languages.json.";

type Syntax = {
  /** A field of a language, as `name: value`. */
  field: (name: string, value: string) => string;
  list: (items: string[]) => string;
  /** Whether `$` in a text starts a template. */
  dollar?: boolean;
  open: string;
  close: string;
};

function rows(languages: readonly CodeLanguage[], syntax: Syntax): string[] {
  const quote = (text: string) =>
    syntax.dollar ? JSON.stringify(text).replaceAll("$", "\\$") : JSON.stringify(text);
  return languages.flatMap((language) => [
    syntax.open,
    ...LISTS.map((name) => syntax.field(name, syntax.list(language[name].map(quote)))),
    syntax.field("ignoreCase", String(language.ignoreCase)),
    syntax.field("tags", String(language.tags)),
    syntax.close,
  ]);
}

export function typeScriptLanguages(languages: readonly CodeLanguage[]): string[] {
  return [
    "",
    `/** ${DOC} */`,
    "export type CodeLanguage = {",
    ...LISTS.map((name) => `  readonly ${name}: readonly string[];`),
    "  readonly ignoreCase: boolean;",
    "  readonly tags: boolean;",
    "};",
    "",
    "export const CODE_LANGUAGES: readonly CodeLanguage[] = [",
    ...rows(languages, {
      field: (name, value) => `    ${name}: ${value},`,
      list: (items) => `[${items.join(", ")}]`,
      open: "  {",
      close: "  },",
    }),
    "];",
  ];
}

export function kotlinLanguages(languages: readonly CodeLanguage[]): string[] {
  return [
    "",
    `/** ${DOC} */`,
    "@Immutable",
    "class CodeLanguage(",
    ...LISTS.map((name) => `    val ${name}: List<String>,`),
    "    val ignoreCase: Boolean,",
    "    val tags: Boolean,",
    ") {",
    "    companion object {",
    "        val all: List<CodeLanguage> by lazy {",
    "            listOf(",
    ...rows(languages, {
      field: (name, value) => `                    ${name} = ${value},`,
      list: (items) => (items.length > 0 ? `listOf(${items.join(", ")})` : "emptyList()"),
      dollar: true,
      open: "                CodeLanguage(",
      close: "                ),",
    }),
    "            )",
    "        }",
    "    }",
    "}",
  ];
}

export function rustLanguages(languages: readonly CodeLanguage[]): string[] {
  const snake = (name: string) => name.replace(/[A-Z]/g, (char) => `_${char.toLowerCase()}`);
  return [
    "",
    `/// ${DOC.replace("design/languages.json", "`design/languages.json`").replace("CodeBlock", "`CodeBlock`")}`,
    "#[derive(Debug, Clone, Copy, PartialEq, Eq)]",
    "pub struct CodeLanguage {",
    ...LISTS.map((name) => `    pub ${snake(name)}: &'static [&'static str],`),
    "    pub ignore_case: bool,",
    "    pub tags: bool,",
    "}",
    "",
    "pub const CODE_LANGUAGES: &[CodeLanguage] = &[",
    ...rows(languages, {
      field: (name, value) => `        ${snake(name)}: ${value},`,
      list: (items) => `&[${items.join(", ")}]`,
      open: "    CodeLanguage {",
      close: "    },",
    }),
    "];",
  ];
}

export function dartLanguages(languages: readonly CodeLanguage[]): string[] {
  return [
    "",
    `/// ${DOC}`,
    "final class CodeLanguage {",
    "  const CodeLanguage({",
    ...LISTS.map((name) => `    required this.${name},`),
    "    required this.ignoreCase,",
    "    required this.tags,",
    "  });",
    "",
    ...LISTS.map((name) => `  final List<String> ${name};`),
    "  final bool ignoreCase;",
    "  final bool tags;",
    "",
    "  static const List<CodeLanguage> all = [",
    ...rows(languages, {
      field: (name, value) => `      ${name}: ${value},`,
      list: (items) => `[${items.join(", ")}]`,
      dollar: true,
      open: "    CodeLanguage(",
      close: "    ),",
    }),
    "  ];",
    "}",
  ];
}

export function swiftLanguages(languages: readonly CodeLanguage[]): string[] {
  return [
    "",
    `/// ${DOC}`,
    "public struct CodeLanguage: Sendable, Equatable {",
    ...LISTS.map((name) => `    public let ${name}: [String]`),
    "    public let ignoreCase: Bool",
    "    public let tags: Bool",
    "",
    "    public static let all: [CodeLanguage] = [",
    ...rows(languages, {
      field: (name, value) => `            ${name}: ${value}${name === "tags" ? "" : ","}`,
      list: (items) => `[${items.join(", ")}]`,
      open: "        CodeLanguage(",
      close: "        ),",
    }),
    "    ]",
    "}",
  ];
}
