// Reads the fields of the item types components take (`ReasoningStep`, `ChartSeries`) out of each
// client's sources, to hold them to `api.types` in the contract. The API contract tests stop at a
// prop's name, so `label` on one client could be `text` on another.

export type Field = { type: string; required?: boolean };
export type TypedComponent = {
  name: string;
  clients: Record<string, unknown>;
  api?: { types?: Record<string, Record<string, Field>> };
};

export type Client = { id: string; roots: string[]; files: RegExp; read: Reader };
type Reader = (source: string, type: string) => string[] | undefined;

/** What stands between the bracket at `open` and the one that closes it. */
function inside(source: string, open: number, pair: "{}" | "()"): string {
  let depth = 0;
  for (let i = open; i < source.length; i += 1) {
    if (source[i] === pair[0]) depth += 1;
    else if (source[i] === pair[1]) {
      depth -= 1;
      if (depth === 0) return source.slice(open + 1, i);
    }
  }
  return "";
}

const reader =
  (head: (type: string) => RegExp, pair: "{}" | "()", field: RegExp): Reader =>
  (source, type) => {
    const match = head(type).exec(source);
    if (!match) return undefined;
    const body = inside(source, match.index + match[0].length - 1, pair);
    return [...body.matchAll(field)].map((m) => m[1] ?? "");
  };

const camel = (name: string) => name.replaceAll(/_([a-z])/g, (_, ch: string) => ch.toUpperCase());

const typescript = reader(
  (type) => new RegExp(`type ${type}(?:<[^\\n]*>)? = \\{`),
  "{}",
  /^ {2}(?:readonly )?(\w+)\??:/gm,
);
const kotlin = reader(
  (type) => new RegExp(`class ${type}(?:<[^(]*>)?\\(`),
  "()",
  /\bval (\w+)\s*:/g,
);
const dart = reader(
  (type) => new RegExp(`class ${type}\\b[^{]*\\{`),
  "{}",
  /^ {2}final [^;=]+? (\w+);/gm,
);
const swift = reader(
  (type) => new RegExp(`struct (?:Acme)?${type}\\b[^{]*\\{`),
  "{}",
  // A computed property (`var id: String { value }`) is no field: it has no storage.
  /^ {4}public (?:let|var) (\w+)\s*:[^{\n]*$/gm,
);
const struct = reader(
  (type) => new RegExp(`struct ${type}(?:<[^{]*>)? \\{`),
  "{}",
  /^ {4}(?:pub(?:\(crate\))? )?(\w+):/gm,
);
/** `type` is a keyword in Rust, so a builder's field is `kind`. */
const rust: Reader = (source, type) =>
  struct(source, type)?.map((name) => (name === "kind" ? "type" : camel(name)));

export const CLIENTS: Client[] = [
  { id: "web", roots: ["packages/ui-core/src"], files: /^[\w-]+\.ts$/, read: typescript },
  {
    id: "mobile-react-native",
    roots: ["packages/ui-native/src"],
    files: /^[\w-]+\.tsx?$/,
    read: typescript,
  },
  {
    id: "kotlin-compose",
    roots: ["kotlin/ui/src/commonMain/kotlin/acme/ui"],
    files: /\.kt$/,
    read: kotlin,
  },
  { id: "dart-flutter", roots: ["flutter/ui/lib/src"], files: /^\w+\.dart$/, read: dart },
  {
    id: "ios-swiftui",
    roots: ["swift/ui/Sources/AcmeUI/Components"],
    files: /\.swift$/,
    read: swift,
  },
  { id: "desktop-gpui", roots: ["crates/acme-ui/src"], files: /^\w+\.rs$/, read: rust },
  { id: "rust-nsh", roots: ["crates/acme-ui-nsh/src/components"], files: /\.rs$/, read: rust },
];

/**
 * Where a client's type is not the contract's, by `<client> <type>`: a field it lacks or has
 * besides, or a name of its own, `as`.
 */
export type Gaps = Readonly<
  Record<
    string,
    { as?: string; missing?: readonly string[]; more?: readonly string[]; why: string }
  >
>;

export function typeProblems(
  components: readonly TypedComponent[],
  sources: Readonly<Record<string, string>>,
  gaps: Gaps = {},
): string[] {
  const problems: string[] = [];
  for (const component of components) {
    for (const [type, fields] of Object.entries(component.api?.types ?? {})) {
      for (const { id, read } of CLIENTS) {
        const has = id === "web" ? "web-react" in component.clients : id in component.clients;
        if (!has) continue;
        const { as = type, missing = [], more = [] } = gaps[`${id} ${type}`] ?? {};
        const expected = [
          ...Object.keys(fields).filter((field) => !missing.includes(field)),
          ...more,
        ].toSorted();
        const actual = read(sources[id] ?? "", as)?.toSorted();
        if (!actual) problems.push(`${id} has no type ${as} (${component.name})`);
        else if (actual.join() !== expected.join()) {
          problems.push(
            `${id} ${type} has ${actual.join(", ")}; the contract ${expected.join(", ")}`,
          );
        }
      }
    }
  }
  return problems.toSorted();
}
