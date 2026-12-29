import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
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

const WEB_CLIENTS = [
  { id: "web-react", dir: "packages/ui/src" },
  { id: "web-solid", dir: "packages/ui-solid/src" },
  { id: "web-vue", dir: "packages/ui-vue/src" },
  { id: "web-svelte", dir: "packages/ui-svelte/src" },
] as const;

// Framework/DOM plumbing that every web component or interactive control may accept without
// declaring it as a contract option.
const PLUMBING = new Set(["className", "class", "style", "id", "ref", "onFocus", "onBlur"]);
const VUE_PLUMBING_EMITS = new Set(["focus", "blur"]);
const SKIP_TYPE_REFS = new Set([
  "RootProps",
  "ViewProps",
  "PressableProps",
  "TextProps",
  "TextInputProps",
]);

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
    if (
      !(
        file.endsWith(".ts") ||
        file.endsWith(".tsx") ||
        file.endsWith(".vue") ||
        file.endsWith(".svelte")
      ) ||
      file.includes(".test.")
    ) {
      continue;
    }
    let source = readFileSync(join(directory, file), "utf8");
    if (file.endsWith(".vue") || file.endsWith(".svelte")) {
      source = [...source.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)]
        .map((match) => match[1] ?? "")
        .join("\n");
    }
    for (const [name, decl] of parseTypeDecls(source)) all.set(name, decl);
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
      if (SKIP_TYPE_REFS.has(ref) || ref.endsWith("HTMLAttributes")) continue;
      const omitted = new Set(decl.omits.get(ref) ?? []);
      for (const prop of resolveProps(ref, tables, new Set(seen))) {
        if (!omitted.has(prop)) out.add(prop);
      }
    }
  }
  return out;
}

function extractVueExtras(filePath: string): { emits: Set<string>; slots: Set<string> } {
  const source = readFileSync(filePath, "utf8");
  const emits = new Set<string>();
  const slots = new Set<string>();
  const scripts = [...source.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)]
    .map((match) => stripComments(match[1] ?? ""))
    .join("\n");
  for (const match of scripts.matchAll(/defineEmits\s*</g)) {
    const { text } = extractBalanced(scripts, match.index + match[0].length - 1, "<", ">");
    const brace = text.indexOf("{");
    if (brace !== -1) {
      for (const event of extractObjectProperties(extractBalanced(text, brace, "{", "}").text)) {
        if (!VUE_PLUMBING_EMITS.has(event)) emits.add(event);
      }
    }
  }
  // `defineModel("value")` declares both the `value` prop and the `update:value` event.
  for (const match of scripts.matchAll(/\bdefineModel(?:<[^>]*>)?\s*\(\s*["']([^"']+)["']/g)) {
    const name = match[1];
    if (name) {
      emits.add(name);
      emits.add(`update:${name}`);
    }
  }
  for (const match of source.matchAll(
    // A directive that decides whether it is drawn comes before its name.
    /<slot(?:\s+v-(?:if|else-if)="[^"]*")?(?:\s+name="([^"]+)")?/g,
  )) {
    slots.add(match[1] ?? "children");
  }
  return { emits, slots };
}

function appliesToWeb(difference: Difference, clientId: string): boolean {
  if (difference.clients) return difference.clients.includes(clientId);
  return difference.input === "pointer";
}

function expectedOnClient(component: Component, clientId: string, option: string): boolean {
  const restrictions = (component.differences ?? []).filter(
    (diff) => diff.kind === "only" && diff.option === option && diff.value === undefined,
  );
  return restrictions.length === 0 || restrictions.some((diff) => appliesToWeb(diff, clientId));
}

function lowerFirst(value: string): string {
  return value.length === 0 ? value : value.charAt(0).toLowerCase() + value.slice(1);
}

/**
 * The option/event/slot names a web client accepts for `canonical`. Vue emits both `update:open`
 * and `openChange` (and `update:values` / `valuesChange`) on some components, so returning a list
 * lets the check match the primary name while accepting its v-model companion without flagging it
 * as undocumented.
 */
function webClientNames(
  component: Component,
  clientId: string,
  canonical: string,
  entry: ApiEntry,
  kind: "prop" | "event",
): [string, ...string[]] {
  const override = entry.names?.[clientId];
  if (override) return [override];
  if (clientId !== "web-vue") return [canonical];
  if (kind === "prop") {
    if (canonical === "aria-label") return ["ariaLabel"];
    return [canonical];
  }
  if (canonical === "onChange") {
    const props = component.api?.props ?? {};
    if ("checked" in props) return ["update:checked"];
    if ("expanded" in props) return ["update:expanded"];
    return ["update:value"];
  }
  if (canonical.startsWith("on") && canonical.endsWith("Change")) {
    const stem = lowerFirst(canonical.slice(2, -6));
    return [`${stem}Change`, `update:${stem}`];
  }
  if (canonical.startsWith("on")) {
    return [lowerFirst(canonical.slice(2))];
  }
  return [canonical];
}

test("every web component's props and events match design/components.json", () => {
  const contract = JSON.parse(
    readFileSync(join(ROOT, "design/components.json"), "utf8"),
  ) as Contract;
  const coreTypes = loadTypeDir(join(ROOT, "packages/ui-core/src"));
  const problems: string[] = [];

  for (const web of WEB_CLIENTS) {
    const absDir = join(ROOT, web.dir);
    if (!existsSync(absDir)) continue;
    const libTypes = loadTypeDir(absDir);

    for (const component of contract.components) {
      const client = component.clients[web.id];
      if (!client) continue;
      if (!component.api) {
        problems.push(
          `${web.id} ${component.name}: missing \`api\` block in design/components.json`,
        );
        continue;
      }

      const actual = new Set(
        [...resolveProps(`${component.name}Props`, [libTypes, coreTypes])].filter(
          (name) => !PLUMBING.has(name),
        ),
      );
      if (web.id === "web-vue") {
        const { emits, slots } = extractVueExtras(join(ROOT, client.source));
        for (const event of emits) actual.add(event);
        for (const slot of slots) actual.add(slot);
      }

      const requiredNames = new Set<string>();
      const allowedNames = new Set<string>();
      for (const [kind, entries] of [
        ["prop", component.api.props],
        ["event", component.api.events],
      ] as const) {
        for (const [canonical, entry] of Object.entries(entries)) {
          if (!expectedOnClient(component, web.id, canonical)) continue;
          const names = webClientNames(component, web.id, canonical, entry, kind);
          const primary = names[0];
          // Vue accepts `onPress` as either a prop (when interactivity depends on its presence, as
          // in Card/ListRow/MediaCard) or as a `press` emit, and `onDismiss` as a prop.
          if (web.id === "web-vue" && kind === "event") {
            const accepted = new Set([...names, canonical]);
            if (![...accepted].some((name) => actual.has(name))) {
              requiredNames.add(primary);
            }
            for (const name of accepted) allowedNames.add(name);
          } else {
            requiredNames.add(primary);
            for (const name of names) allowedNames.add(name);
          }
        }
      }

      const missing = [...requiredNames].filter((name) => !actual.has(name)).sort();
      const extra = [...actual].filter((name) => !allowedNames.has(name)).sort();
      if (missing.length > 0 || extra.length > 0) {
        problems.push(
          `${web.id} ${component.name}: missing=${JSON.stringify(missing)}, extra=${JSON.stringify(extra)}`,
        );
      }
    }
  }

  assert.deepEqual(
    problems,
    [],
    `Web component APIs differ from design/components.json:\n  ${problems.join("\n  ")}`,
  );
});
