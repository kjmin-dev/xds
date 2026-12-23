// Finds text that a component says or shows in English of its own. A name a component gives one of
// its parts comes from `Labels`, which an app sets once for its language, or from the platform. A
// literal in the component's source is neither, and stays English in every app.
//
// It reads the strings of the sources, not their syntax trees: what looks like words a person
// reads is reported, unless its line says it is for the developer.

export type Source = { path: string; text: string };

/** The keys of a keyboard event, which read like words. */
const KEYS = new Set(
  "Alt Backspace Control Delete End Enter Escape Home Meta Shift Space Tab".split(" "),
);

/** What only a developer reads: errors, assertions, names for debugging and for the framework. */
const FOR_DEVELOPERS =
  /\b(?:assert\w*!?|check|debug\w*!?|error|expect|fatalError|panic!|precondition\w*|require\w*|warn\w*)\(|\b(?:throw|\w*Error|\w*Exception|debugLabel|key_context|[Dd]eprecated)\b|CONTEXT|\bgenerics?=|:key=/;

/** A line that compares a pressed key, or lists some, and not one that names a part. */
const NAMES_A_PART = /label|title|placeholder/i;

/** A quoted string of any of the clients' languages. */
const QUOTED = /"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\\n]|\\.)*)`/g;

/** What a template holds: `\(name)`, `${name}`, `$name`, `{name}` and `{}`. */
const HELD = /\\\([^)]*\)|\$\{[^}]*\}|\$\w+(?:\.\w+)*|\{[\w.]*\}/g;

const withoutComments = (line: string) =>
  line.replace(/(?:^\s*\*|(^|\s)(?:\/\/|\{?\/\*|<!--|#\[)).*$/, "$1");

/** The strings of a line, and those inside them: a template in an attribute of Vue's. */
const stringsIn = (line: string): string[] =>
  [...line.matchAll(QUOTED)].flatMap(([, double, single, template]) => {
    const text = double ?? single ?? template ?? "";
    return [text, ...stringsIn(text)];
  });

/** Whether a string is words a person would read, and not a name, a class or a pattern. */
export function isEnglish(text: string, names: ReadonlySet<string>): boolean {
  if (names.has(text)) return false;
  // "Select…", "No rows", "In progress"
  if (/^[A-Z][a-z]+(?: [A-Za-z]+)*(?:…|\.{1,3}|!|\?)?$/.test(text)) return true;
  // "{name} date", "Page {number}"
  const parts = text.split(HELD);
  return (
    parts.length === 2 &&
    /^(?:[A-Z][a-z]+ )?$/.test(parts[0] ?? "") &&
    /^(?: [a-z]{2,})*$/.test(parts[1] ?? "") &&
    parts.join("") !== ""
  );
}

/** The strings of a component that are English, each as `path "text"`. */
export function englishText(source: Source, names: ReadonlySet<string>): string[] {
  // A Rust module holds its unit tests at its end.
  const [text = ""] = source.text.split(/^#\[cfg\(test\)\]\nmod /m);
  const found: string[] = [];
  let inComment = false;
  for (const raw of text.split("\n")) {
    if (/^\s*(?:\{?\/\*|<!--)/.test(raw)) inComment = true;
    const line = inComment ? "" : withoutComments(raw);
    if (/\*\/|-->/.test(raw)) inComment = false;
    if (FOR_DEVELOPERS.test(line)) continue;
    for (const said of stringsIn(line)) {
      if (KEYS.has(said) && !NAMES_A_PART.test(line)) continue;
      if (isEnglish(said, names)) found.push(`${source.path} "${said}"`);
    }
  }
  return found;
}
