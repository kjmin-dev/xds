import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

type ApiEntry = {
  type: string;
  required?: boolean;
  names?: Record<string, string>;
};

type Difference = {
  clients?: string[];
  input?: "pointer" | "touch";
  option?: string;
  value?: string;
  kind: "only" | "system" | "adapts";
  note: string;
};

type Component = {
  name: string;
  options: Record<string, string[]>;
  clients: Record<string, { source: string; symbol: string }>;
  differences?: Difference[];
  api?: {
    props: Record<string, ApiEntry>;
    events: Record<string, ApiEntry>;
  };
};

type Contract = {
  components: Component[];
};

const ROOT = join(import.meta.dirname, "../../..");
const CLIENT = "mobile-react-native";
const PLUMBING = new Set(["style"]);
const SKIP_TYPE_REFS = new Set(["ViewProps", "PressableProps", "TextProps", "TextInputProps"]);

function stripComments(src: string): string {
  let out = "";
  let i = 0;
  while (i < src.length) {
    const ch = src.charAt(i);
    if (ch === '"' || ch === "'" || ch === "`") {
      const quote = ch;
      out += ch;
      i++;
      while (i < src.length) {
        const cur = src.charAt(i);
        if (cur === "\\" && i + 1 < src.length) {
          out += cur + src.charAt(i + 1);
          i += 2;
        } else if (cur === quote) {
          out += cur;
          i++;
          break;
        } else {
          out += cur;
          i++;
        }
      }
    } else if (ch === "/" && src.charAt(i + 1) === "/") {
      while (i < src.length && src.charAt(i) !== "\n") i++;
    } else if (ch === "/" && src.charAt(i + 1) === "*") {
      i += 2;
      while (i < src.length && !(src.charAt(i) === "*" && src.charAt(i + 1) === "/")) {
        if (src.charAt(i) === "\n") out += "\n";
        i++;
      }
      i += 2;
    } else {
      out += ch;
      i++;
    }
  }
  return out;
}

function extractBalanced(
  src: string,
  openIdx: number,
  openCh: string,
  closeCh: string,
): { text: string; end: number } {
  let depth = 0;
  let inStr: string | null = null;
  for (let i = openIdx; i < src.length; i++) {
    const ch = src.charAt(i);
    if (inStr) {
      if (ch === "\\") {
        i++;
        continue;
      }
      if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      inStr = ch;
      continue;
    }
    if (ch === openCh) depth++;
    else if (ch === closeCh) {
      depth--;
      if (depth === 0) return { text: src.slice(openIdx + 1, i), end: i };
    }
  }
  return { text: "", end: src.length };
}

function splitTopLevel(body: string, separators: readonly string[]): string[] {
  const parts: string[] = [];
  let paren = 0;
  let brace = 0;
  let bracket = 0;
  let angle = 0;
  let inStr: string | null = null;
  let start = 0;
  for (let i = 0; i < body.length; i++) {
    const ch = body.charAt(i);
    if (inStr) {
      if (ch === "\\") {
        i++;
        continue;
      }
      if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      inStr = ch;
      continue;
    }
    if (ch === "(") paren++;
    else if (ch === ")") paren--;
    else if (ch === "{") brace++;
    else if (ch === "}") brace--;
    else if (ch === "[") bracket++;
    else if (ch === "]") bracket--;
    else if (ch === "<") angle++;
    else if (ch === ">" && body.charAt(i - 1) !== "=" && body.charAt(i - 1) !== "-") {
      angle = Math.max(0, angle - 1);
    } else if (
      separators.includes(ch) &&
      paren === 0 &&
      brace === 0 &&
      bracket === 0 &&
      angle === 0
    ) {
      const segment = body.slice(start, i).trim();
      if (segment) parts.push(segment);
      start = i + 1;
    }
  }
  const tail = body.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}

function extractObjectProperties(body: string): string[] {
  const names: string[] = [];
  for (const segment of splitTopLevel(body, [";", "\n"])) {
    const match = /^(?:readonly\s+)?(?:"([^"]+)"|'([^']+)'|([a-zA-Z_$][\w$]*))\s*\??\s*:/.exec(
      segment,
    );
    const name = match?.[1] ?? match?.[2] ?? match?.[3];
    if (name) names.push(name);
  }
  return names;
}

type TypeDecl = {
  props: string[];
  picks: string[];
  omits: Map<string, string[]>;
  refs: string[];
};

function parseTypeDecls(source: string): Map<string, TypeDecl> {
  const clean = stripComments(source);
  const decls = new Map<string, TypeDecl>();
  const re = /\b(?:export\s+)?(type|interface)\s+([A-Z]\w*)(?:<[^>]*>)?\s*(=|extends\s+[^{]+|\{)/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(clean))) {
    const kind = match[1];
    const name = match[2];
    if (!kind || !name) continue;
    const props = new Set<string>();
    const picks = new Set<string>();
    const refs = new Set<string>();
    const omits = new Map<string, string[]>();
    if (kind === "interface") {
      const brace = clean.indexOf("{", match.index + match[0].length - 1);
      if (brace !== -1) {
        for (const prop of extractObjectProperties(extractBalanced(clean, brace, "{", "}").text)) {
          props.add(prop);
        }
        const header = clean.slice(match.index, brace);
        const extended = /extends\s+([\s\S]+)$/.exec(header)?.[1];
        if (extended) {
          for (const ref of extended.matchAll(/\b([A-Z]\w*Props)\b/g)) {
            if (ref[1]) refs.add(ref[1]);
          }
        }
      }
    } else {
      const eq = clean.indexOf("=", match.index + match[0].length - 1);
      let paren = 0;
      let brace = 0;
      let bracket = 0;
      let angle = 0;
      let end = clean.length;
      for (let i = eq + 1; i < clean.length; i++) {
        const ch = clean.charAt(i);
        if (ch === "(") paren++;
        else if (ch === ")") paren--;
        else if (ch === "{") brace++;
        else if (ch === "}") brace--;
        else if (ch === "[") bracket++;
        else if (ch === "]") bracket--;
        else if (ch === "<") angle++;
        else if (ch === ">" && clean.charAt(i - 1) !== "=") angle = Math.max(0, angle - 1);
        else if (ch === ";" && paren === 0 && brace === 0 && bracket === 0 && angle === 0) {
          end = i;
          break;
        }
      }
      const rhs = clean.slice(eq + 1, end);
      for (const pick of rhs.matchAll(/\bPick\s*</g)) {
        const { text } = extractBalanced(rhs, pick.index + pick[0].length - 1, "<", ">");
        const parts = splitTopLevel(text, [","]);
        if (parts[1]) {
          for (const key of parts[1].matchAll(/["']([^"']+)["']/g)) {
            if (key[1]) picks.add(key[1]);
          }
        }
      }
      for (const omit of rhs.matchAll(/\bOmit\s*</g)) {
        const { text } = extractBalanced(rhs, omit.index + omit[0].length - 1, "<", ">");
        const parts = splitTopLevel(text, [","]);
        if (parts[0] && parts[1]) {
          const target = /^([A-Z]\w*Props)\b/.exec(parts[0].trim())?.[1];
          if (target) {
            const keys = [...parts[1].matchAll(/["']([^"']+)["']/g)]
              .map((entry) => entry[1])
              .filter((key): key is string => Boolean(key));
            omits.set(target, [...(omits.get(target) ?? []), ...keys]);
          }
        }
      }
      let i = 0;
      let bracket2 = 0;
      let angle2 = 0;
      while (i < rhs.length) {
        const ch = rhs.charAt(i);
        if (ch === "[") bracket2++;
        else if (ch === "]") bracket2--;
        else if (ch === "<") angle2++;
        else if (ch === ">" && rhs.charAt(i - 1) !== "=") angle2 = Math.max(0, angle2 - 1);
        else if (ch === "{" && bracket2 === 0 && angle2 === 0) {
          const { text, end: blockEnd } = extractBalanced(rhs, i, "{", "}");
          for (const prop of extractObjectProperties(text)) props.add(prop);
          i = blockEnd;
        }
        i++;
      }
      for (const ref of rhs.matchAll(/\b([A-Z]\w*Props)\b/g)) {
        if (ref[1] && ref[1] !== name) refs.add(ref[1]);
      }
    }
    decls.set(name, { props: [...props], picks: [...picks], omits, refs: [...refs] });
  }
  return decls;
}

function loadTypeDir(directory: string): Map<string, TypeDecl> {
  const all = new Map<string, TypeDecl>();
  for (const file of readdirSync(directory)) {
    if (!(file.endsWith(".ts") || file.endsWith(".tsx")) || file.includes(".test.")) continue;
    for (const [name, decl] of parseTypeDecls(readFileSync(join(directory, file), "utf8"))) {
      all.set(name, decl);
    }
  }
  return all;
}

function resolveProps(
  name: string,
  tables: readonly Map<string, TypeDecl>[],
  seen = new Set<string>(),
): Set<string> {
  if (seen.has(name)) return new Set();
  seen.add(name);
  const out = new Set<string>();
  for (const table of tables) {
    const decl = table.get(name);
    if (!decl) continue;
    for (const prop of decl.props) out.add(prop);
    for (const prop of decl.picks) out.add(prop);
    for (const ref of decl.refs) {
      if (SKIP_TYPE_REFS.has(ref)) continue;
      const omitted = new Set(decl.omits.get(ref) ?? []);
      for (const prop of resolveProps(ref, tables, new Set(seen))) {
        if (!omitted.has(prop)) out.add(prop);
      }
    }
  }
  return out;
}

/** Reads inline parameter props on `export function <Symbol>({ ... }: { ... })`. */
function extractInlineProps(filePath: string, symbol: string): Set<string> {
  const clean = stripComments(readFileSync(filePath, "utf8"));
  const re = new RegExp(`\\bexport\\s+function\\s+${symbol}\\s*(?:<[^>]*>)?\\s*\\(`);
  const match = re.exec(clean);
  if (!match) return new Set();
  const { text: params } = extractBalanced(clean, match.index + match[0].length - 1, "(", ")");
  const colon = params.indexOf("}:");
  if (colon === -1) return new Set();
  const brace = params.indexOf("{", colon);
  if (brace === -1) return new Set();
  return new Set(extractObjectProperties(extractBalanced(params, brace, "{", "}").text));
}

function appliesToRn(difference: Difference): boolean {
  if (difference.clients) return difference.clients.includes(CLIENT);
  return difference.input === "touch";
}

function expectedOnRn(component: Component, option: string): boolean {
  const restrictions = (component.differences ?? []).filter(
    (diff) => diff.kind === "only" && diff.option === option && diff.value === undefined,
  );
  return restrictions.length === 0 || restrictions.some(appliesToRn);
}

test("every React Native component's props and events match design/components.json", () => {
  const contract = JSON.parse(
    readFileSync(join(ROOT, "design/components.json"), "utf8"),
  ) as Contract;
  const nativeTypes = loadTypeDir(join(ROOT, "packages/ui-native/src"));
  const problems: string[] = [];

  for (const component of contract.components) {
    const client = component.clients[CLIENT];
    if (!client) continue;
    if (!component.api) {
      problems.push(`${component.name}: missing \`api\` block in design/components.json`);
      continue;
    }

    const fromType = resolveProps(`${component.name}Props`, [nativeTypes]);
    const raw =
      fromType.size > 0 ? fromType : extractInlineProps(join(ROOT, client.source), client.symbol);
    const actual = new Set([...raw].filter((name) => !PLUMBING.has(name)));

    const expected = new Set<string>();
    for (const entries of [component.api.props, component.api.events]) {
      for (const [canonical, entry] of Object.entries(entries)) {
        if (!expectedOnRn(component, canonical)) continue;
        expected.add(entry.names?.[CLIENT] ?? canonical);
      }
    }

    const missing = [...expected].filter((name) => !actual.has(name)).sort();
    const extra = [...actual].filter((name) => !expected.has(name)).sort();
    if (missing.length > 0 || extra.length > 0) {
      problems.push(
        `${component.name}: missing=${JSON.stringify(missing)}, extra=${JSON.stringify(extra)}`,
      );
    }
  }

  assert.deepEqual(
    problems,
    [],
    `React Native component APIs differ from design/components.json:\n  ${problems.join("\n  ")}`,
  );
});
