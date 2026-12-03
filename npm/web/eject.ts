// The sources `xds eject` copies into an app: each React component as the app's own code, built
// into @xds/react's `eject` directory with the rest of the package (docs/web-library.md, "Eject a
// component").
//
// A copy holds the component's own sources: its React module, the recipe module of its classes,
// and the stylesheet of its parts. Components that share one of these are ejected together, as a
// group, since a copy of the file could not serve one of them while the library serves the other.
// Everything a copy takes from the rest of the library comes from `@acme/ui/base` (published as
// `@xds/react/base`), and another component from `@acme/ui` itself, unless that one is ejected
// too: `imports` gives the CLI both forms of each such line.
//
// The part classes and keyframes a copy owns are written with `{{prefix}}`, which the CLI
// replaces with the app's own prefix, so the library's stylesheet never styles a copy and the
// copy's stylesheet never styles the library.

import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";

/** What `xds eject` reads: the version of this shape, which the CLI checks before anything else. */
export const EJECT_FORMAT = 1;

/** Stands for the app's prefix in the copies, until the CLI writes them. */
export const PREFIX = "{{prefix}}";

/** The stylesheet of what every overlay shares, in packages/ui-core/src/styles/components. */
const OVERLAY_SHEET = "overlay.css";

/** The module that the copies take the rest of the library from, and the library itself. */
export const BASE = "@acme/ui/base";
export const LIBRARY = "@acme/ui";

export type ComponentImport = {
  /** The component whose module the line imports from. */
  component: string;
  /** The line as the file holds it: the component's own copy, beside this file. */
  local: string;
  /** The line that takes it from the library instead, while the component is not ejected. */
  library: string;
};

export type PlannedFile = {
  /** The file's name in the app's directory of ejected components. */
  path: string;
  text: string;
  imports: ComponentImport[];
};

export type EjectGroup = {
  /** In the contract's order. */
  components: string[];
  files: PlannedFile[];
  /** The packages the copies import that the app must have, beside React. */
  dependencies: string[];
};

export type EjectPlan = {
  groups: EjectGroup[];
  /**
   * The files every ejected component uses: `rootPart` with the app's prefix, the base styles,
   * and what every overlay's stylesheet shares.
   */
  support: PlannedFile[];
  /** Each stylesheet among the copies, in the order the library's stylesheet has them. */
  styles: string[];
  /** Each name the copies import from BASE, with the module of the library that has it. */
  base: Map<string, string>;
  /** Each name the copies import from LIBRARY. */
  library: Set<string>;
};

type Contract = {
  components: { name: string; clients: Record<string, { source: string } | undefined> }[];
};

/** `IconButton` → `icon-button`, as `rootPart` names a component's root part. */
export function kebab(name: string): string {
  return name.replace(
    /[A-Z]/g,
    (letter, index: number) => `${index ? "-" : ""}${letter.toLowerCase()}`,
  );
}

/** The text without its comments, for finding the part classes a file uses. */
function code(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1");
}

/** The part classes of `root` (`acme-button`, `acme-button__label`, `acme-button--sm`). */
function rootPattern(root: string, flags = "") {
  return new RegExp(`(?<![\\w-])acme-${root}(?=__|--|[^\\w-]|$)`, flags);
}

type Statement = {
  /** The whole statement, as the file has it. */
  text: string;
  kind: "import" | "export";
  /** `import type { … }`: every name is a type. */
  type: boolean;
  /** The named list, or undefined for a namespace or default import. */
  names: Name[] | undefined;
  from: string;
};

type Name = { name: string; alias: string | undefined; type: boolean };

/** The top-level imports, and the exports of another module, of a TypeScript module. */
function statements(text: string): Statement[] {
  const found: Statement[] = [];
  const pattern =
    /^(import|export)\s+(type\s+)?(\{[^}]*\}|\*\s+as\s+\w+|\w+)\s+from\s+"([^"]+)";/gm;
  for (const match of text.matchAll(pattern)) {
    const [whole, kind, type, clause, from] = match;
    if (!whole || !clause || !from) continue;
    const names = clause.startsWith("{")
      ? clause
          .slice(1, -1)
          .split(",")
          .map((part) => part.trim())
          .filter(Boolean)
          .map((part) => {
            const own = part.startsWith("type ");
            const [name, alias] = (own ? part.slice(5) : part).split(/\s+as\s+/);
            return { name: name ?? part, alias, type: own };
          })
      : undefined;
    found.push({
      text: whole,
      kind: kind as "import" | "export",
      type: Boolean(type),
      names,
      from,
    });
  }
  return found;
}

/** A statement for `names` from `from`, in the shape oxfmt gives an import of that length. */
function statement(kind: "import" | "export", type: boolean, names: Name[], from: string) {
  const list = [...names]
    .sort((a, b) => compareNames(a.name, b.name))
    .map(
      (name) =>
        `${name.type && !type ? "type " : ""}${name.name}${name.alias ? ` as ${name.alias}` : ""}`,
    );
  const head = `${kind} ${type ? "type " : ""}`;
  const line = `${head}{ ${list.join(", ")} } from "${from}";`;
  if (line.length <= 100) return line;
  return `${head}{\n${list.map((item) => `  ${item},\n`).join("")}} from "${from}";`;
}

/**
 * The order of the names in the library's imports: letter by letter regardless of case, and an
 * upper-case letter before the same letter in lower case (`AVATAR_SIZE`, `AvatarSize`,
 * `afterAnimations`).
 */
function compareNames(a: string, b: string) {
  for (let index = 0; index < Math.min(a.length, b.length); index++) {
    const [x, y] = [a[index] ?? "", b[index] ?? ""];
    if (x === y) continue;
    if (x.toLowerCase() !== y.toLowerCase()) return x.toLowerCase() < y.toLowerCase() ? -1 : 1;
    return x === x.toUpperCase() ? -1 : 1;
  }
  return a.length - b.length;
}

/** A statement of a copy: one kept as the source has it, or one written from its names. */
type Rewritten =
  | { kind: "import" | "export"; from: string; text: string }
  | { kind: "import" | "export"; from: string; names: Name[] };

/**
 * The statements as text, the written ones from one module merged into one: a statement of
 * types only when every name is a type.
 */
function merge(rewritten: Rewritten[]): string[] {
  const written = new Map<string, Name[]>();
  const lines: (string | { key: string })[] = [];
  for (const item of rewritten) {
    if ("text" in item) {
      lines.push(item.text);
      continue;
    }
    const key = `${item.kind} ${item.from}`;
    if (!written.has(key)) lines.push({ key });
    written.set(key, [...(written.get(key) ?? []), ...item.names]);
  }
  return lines.map((line) => {
    if (typeof line === "string") return line;
    const [kind, from] = line.key.split(" ") as ["import" | "export", string];
    const names = written.get(line.key) ?? [];
    return statement(
      kind,
      names.every(({ type }) => type),
      names,
      from,
    );
  });
}

/** The package a bare specifier names: `@zag-js/react`, `react-dom/client` → `react-dom`. */
function packageName(specifier: string) {
  const parts = specifier.split("/");
  return specifier.startsWith("@") ? parts.slice(0, 2).join("/") : (parts[0] ?? specifier);
}

/** React and React DOM are the app's already: the library's peers. */
const PEERS = new Set(["react", "react-dom"]);

export async function planEject(root: string): Promise<EjectPlan> {
  const ui = join(root, "packages/ui/src");
  const core = join(root, "packages/ui-core/src");
  const styles = join(core, "styles/components");
  const contract = JSON.parse(
    await readFile(join(root, "design/components.json"), "utf8"),
  ) as Contract;
  const components = contract.components.flatMap((component) => {
    const source = component.clients["web-react"]?.source;
    return source
      ? [{ name: component.name, root: kebab(component.name), file: basename(source) }]
      : [];
  });
  const byFile = new Map(components.map((component) => [component.file, component]));

  // Where @acme/ui-core gets each name it exports, and what the library's entry exports.
  const coreIndex = await readFile(join(core, "index.ts"), "utf8");
  const coreModule = new Map<string, string>();
  for (const { names, from } of statements(coreIndex)) {
    for (const { name, alias } of names ?? []) coreModule.set(alias ?? name, basename(from));
  }
  const libraryExports = new Set(
    statements(await readFile(join(ui, "index.ts"), "utf8")).flatMap(({ names }) =>
      (names ?? []).map(({ name, alias }) => alias ?? name),
    ),
  );

  const modules = (await readdir(core)).filter(
    (file) => file.endsWith(".ts") && !file.endsWith(".test.ts") && file !== "index.ts",
  );
  const sheets = (await readdir(styles)).filter((file) => file.endsWith(".css"));
  const text = new Map<string, string>();
  for (const file of modules) text.set(`core:${file}`, await readFile(join(core, file), "utf8"));
  for (const file of sheets) text.set(`css:${file}`, await readFile(join(styles, file), "utf8"));
  for (const { file } of components) text.set(`ui:${file}`, await readFile(join(ui, file), "utf8"));

  // The files each component owns: its React module, the recipe module named after it, and every
  // recipe module and stylesheet whose code names its part classes.
  const owners = new Map<string, Set<string>>();
  const own = (key: string, component: string) => {
    const set = owners.get(key) ?? new Set();
    set.add(component);
    owners.set(key, set);
  };
  for (const component of components) {
    own(`ui:${component.file}`, component.name);
    if (modules.includes(`${component.root}.ts`)) own(`core:${component.root}.ts`, component.name);
  }
  for (const [key, source] of text) {
    const stripped = code(source);
    for (const component of components) {
      if (rootPattern(component.root).test(stripped)) own(key, component.name);
    }
  }

  // What every overlay's stylesheet takes from overlay.css: the level overlays are drawn on and
  // how they leave. No component owns it, so it goes with every copy as a support file, under the
  // app's prefix like the rest of a copy: an ejected Dialog then works without the library's
  // stylesheet, and a copy of an older release never changes how the library's overlays leave.
  if (owners.has(`css:${OVERLAY_SHEET}`)) {
    throw new Error(`${OVERLAY_SHEET} names a component's part, so it would join that component`);
  }
  const overlay = text.get(`css:${OVERLAY_SHEET}`);
  if (overlay === undefined) throw new Error(`packages/ui-core has no ${OVERLAY_SHEET}`);
  const shared = [
    ...[...overlay.matchAll(/@keyframes (acme-[\w-]+)/g)].map((match) => match[1] ?? ""),
    ...[...overlay.matchAll(/(--acme-[\w-]+)\s*:/g)].map((match) => match[1] ?? ""),
  ];
  const renameShared = (source: string) =>
    shared.reduce(
      (renamed, name) =>
        renamed.replace(
          new RegExp(`(?<![\\w-])${name}(?![\\w-])`, "g"),
          name.replace("acme-", `${PREFIX}-`),
        ),
      source,
    );

  // Components that own a file together are one group.
  const parent = new Map(components.map(({ name }) => [name, name]));
  const find = (name: string): string => {
    const up = parent.get(name) ?? name;
    return up === name ? name : find(up);
  };
  for (const set of owners.values()) {
    const [first, ...rest] = [...set];
    for (const other of rest) if (first) parent.set(find(other), find(first));
  }
  const groupsByRoot = new Map<string, string[]>();
  for (const { name } of components) {
    const key = find(name);
    groupsByRoot.set(key, [...(groupsByRoot.get(key) ?? []), name]);
  }

  const base = new Map<string, string>();
  const library = new Set<string>();
  const groups: EjectGroup[] = [];
  const copied: string[] = [];
  for (const members of groupsByRoot.values()) {
    const keys = [...owners]
      .filter(([, set]) => [...set].some((name) => members.includes(name)))
      .map(([key]) => key)
      .sort((a, b) => order(a) - order(b) || a.localeCompare(b));
    const ownModules = new Set(
      keys.filter((key) => key.startsWith("core:")).map((key) => key.slice(5)),
    );
    const roots = components.filter(({ name }) => members.includes(name)).map(({ root }) => root);
    const keyframes = keys
      .filter((key) => key.startsWith("css:"))
      .flatMap((key) => [...(text.get(key) ?? "").matchAll(/@keyframes acme-([\w-]+)/g)])
      .map((match) => match[1] ?? "");
    const dependencies = new Set<string>();

    const rewrite = (key: string): PlannedFile => {
      const [where, file] = key.split(":") as [string, string];
      let source = text.get(key) ?? "";
      const imports: ComponentImport[] = [];
      if (where !== "css") {
        // The imports leave their places and come back as one block where the first was, with
        // the names from one module in one statement; the build's oxfmt then sorts them.
        const found = statements(source);
        const block: Rewritten[] = [];
        let at = -1;
        for (const statement of found.filter(({ kind }) => kind === "import")) {
          const index = source.indexOf(statement.text);
          if (at < 0) at = index;
          source = `${source.slice(0, index)}${source.slice(index + statement.text.length).replace(/^\n/, "")}`;
          block.push(...rewriteStatement(statement, where, file));
        }
        if (at >= 0)
          source = `${source.slice(0, at)}${merge(block).join("\n")}\n${source.slice(at)}`;
        for (const statement of found.filter(({ kind }) => kind === "export")) {
          const replaced = merge(rewriteStatement(statement, where, file)).join("\n");
          source = source.replace(statement.text, replaced);
        }
      }
      for (const name of roots)
        source = source.replace(rootPattern(name, "g"), `${PREFIX}-${name}`);
      for (const name of keyframes) {
        source = source.replace(
          new RegExp(`(?<![\\w-])acme-${name}(?![\\w-])`, "g"),
          `${PREFIX}-${name}`,
        );
      }
      source = renameShared(source);
      return { path: file, text: source, imports };

      function rewriteStatement(found: Statement, where: string, file: string): Rewritten[] {
        const { from, kind } = found;
        const kept: Rewritten[] = [{ kind, from, text: found.text }];
        // The names of the statement, each a type where the whole statement is one.
        const names = (found.names ?? []).map((name) => ({
          ...name,
          type: name.type || found.type,
        }));
        const toBase = (module: string): Rewritten[] => {
          if (!found.names) throw new Error(`${file}: only named imports can come from the base`);
          for (const name of names) base.set(name.name, module);
          return [{ kind, from: BASE, names }];
        };
        if (from === "@acme/ui-core" && found.names) {
          // Each name from where it is: the group's own recipe module, the copy of `parts.ts`
          // beside it, or the library's base.
          const split = new Map<string, Name[]>();
          for (const name of names) {
            const module = coreModule.get(name.name);
            if (!module) throw new Error(`${file}: @acme/ui-core exports no ${name.name}`);
            const target = ownModules.has(module) || module === "parts.ts" ? `./${module}` : BASE;
            if (target === BASE) base.set(name.name, `@acme/ui-core (${module})`);
            split.set(target, [...(split.get(target) ?? []), name]);
          }
          return [...split].map(([target, list]) => ({ kind, from: target, names: list }));
        }
        if (from === "@acme/tokens") return toBase("@acme/tokens");
        if (from.startsWith("./")) {
          const target = basename(from);
          if (where === "core") {
            if (ownModules.has(target) || target === "parts.ts") return kept;
            return toBase(`@acme/ui-core (${target})`);
          }
          const component = byFile.get(target);
          // One of the library's own hooks and types, such as RootProps or useDefaults.
          if (!component) return toBase(`@acme/ui (${target})`);
          if (members.includes(component.name)) return kept;
          // Another component: its copy beside this one once it is ejected too, and until then
          // the library's, with what is not public in the library's entry from the base.
          const publicNames = names.filter(({ name }) => libraryExports.has(name));
          const internal = names.filter(({ name }) => !libraryExports.has(name));
          for (const { name } of publicNames) library.add(name);
          for (const { name } of internal) base.set(name, `@acme/ui (${target})`);
          const lines = merge([
            ...(publicNames.length > 0 ? [{ kind, from: LIBRARY, names: publicNames }] : []),
            ...(internal.length > 0 ? [{ kind, from: BASE, names: internal }] : []),
          ]);
          imports.push({ component: component.name, local: found.text, library: lines.join("\n") });
          return kept;
        }
        if (!from.startsWith(".") && !from.startsWith("@acme/")) {
          const name = packageName(from);
          if (!PEERS.has(name)) dependencies.add(name);
          return kept;
        }
        throw new Error(`${file}: an import the copy cannot take: ${from}`);
      }
    };

    const files = keys.map(rewrite);
    copied.push(...files.map(({ path }) => path));
    groups.push({
      components: components.filter(({ name }) => members.includes(name)).map(({ name }) => name),
      files,
      dependencies: [...dependencies].sort(),
    });
  }

  const duplicates = copied.filter((path, index) => copied.indexOf(path) !== index);
  if (duplicates.length > 0) throw new Error(`two groups copy ${duplicates.join(", ")}`);

  // The stylesheets in the order components.css imports them, after the base styles.
  const sheetOrder = [
    ...(await readFile(join(core, "styles/components.css"), "utf8")).matchAll(
      /^@import "\.\/components\/(.+\.css)";$/gm,
    ),
  ].map((match) => match[1] ?? "");
  const ejectedSheets = groups.flatMap(({ files }) =>
    files.filter(({ path }) => path.endsWith(".css")).map(({ path }) => path),
  );
  const unordered = ejectedSheets.filter((sheet) => !sheetOrder.includes(sheet));
  if (unordered.length > 0)
    throw new Error(`components.css does not import ${unordered.join(", ")}`);

  return {
    groups,
    support: [
      await partsModule(core),
      await baseStyles(root),
      { path: OVERLAY_SHEET, text: renameShared(overlay), imports: [] },
    ],
    styles: [
      "base.css",
      OVERLAY_SHEET,
      ...sheetOrder.filter((sheet) => ejectedSheets.includes(sheet)),
    ],
    base,
    library,
  };
}

/** The React module first, then the recipe modules, then the stylesheets. */
function order(key: string) {
  return key.startsWith("ui:") ? 0 : key.startsWith("core:") ? 1 : 2;
}

/** `rootPart` and `classes`, with the app's prefix: the copies name their roots with it. */
async function partsModule(core: string): Promise<PlannedFile> {
  const source = await readFile(join(core, "parts.ts"), "utf8");
  const text = source.replaceAll("acme-", `${PREFIX}-`);
  if (!text.includes(`\`${PREFIX}-\${`)) throw new Error("parts.ts no longer builds the root part");
  return { path: "parts.ts", text, imports: [] };
}

/**
 * The library's base styles (npm/web/styles/base.css) for the copies' elements: the outermost
 * takes the page font of a scaffolded app, and a border without a color is a divider. The
 * library's stylesheet gives these to its own elements only.
 */
async function baseStyles(root: string): Promise<PlannedFile> {
  const source = await readFile(join(root, "npm/web/styles/base.css"), "utf8");
  const rules = source.replace(/^\/\*[\s\S]*?\*\/\s*/, "");
  const text = [
    "/*",
    " * The base of the ejected components: what the library's stylesheet gives its own elements,",
    ` * given to the elements whose class starts with \`${PREFIX}-\`, and what is inside one.`,
    " */",
    rules.replaceAll('="acme-"', `="${PREFIX}-"`).replaceAll('=" acme-"', `=" ${PREFIX}-"`),
  ].join("\n");
  if (/\[class[\^*]="\s?acme-/.test(text))
    throw new Error("base.css selects the library another way");
  return { path: "base.css", text, imports: [] };
}

/** The comment at the top of every copy: where it came from, and that it is the app's now. */
export function header(path: string, version: string) {
  const lines = [
    `Ejected from \`@acme/ui\` ${version} by \`xds eject\`. This copy is the app's own: change it`,
    "as you need. `xds eject --list` says which ejected files differ from what was copied.",
  ];
  return path.endsWith(".css")
    ? `/*\n${lines.map((line) => ` * ${line}`).join("\n")}\n */\n`
    : `${lines.map((line) => `// ${line}`).join("\n")}\n\n`;
}

/**
 * Writes the plan into `dir` (the package's `eject` directory): each copy under `files`, and
 * `manifest.json`, which says what the CLI needs to put them in an app.
 */
export async function writeEject(
  plan: EjectPlan,
  dir: string,
  release: string,
  /** The version the package depends on, for each package a copy imports. */
  version: (name: string) => string,
) {
  const all = [...plan.support, ...plan.groups.flatMap(({ files }) => files)];
  await mkdir(join(dir, "files"), { recursive: true });
  for (const file of all) {
    await writeFile(join(dir, "files", file.path), `${header(file.path, release)}${file.text}`);
  }
  const manifest = {
    format: EJECT_FORMAT,
    library: LIBRARY,
    version: release,
    prefix: PREFIX,
    support: plan.support.map(({ path }) => path),
    styles: plan.styles,
    groups: plan.groups.map((group) => ({
      components: group.components,
      files: group.files.map(({ path, imports }) => ({ path, imports })),
      dependencies: Object.fromEntries(group.dependencies.map((name) => [name, version(name)])),
    })),
  };
  await writeFile(join(dir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
}

/**
 * Fails unless the CLI can do what the manifest asks: each import of another component that it
 * may write in the library's form is in its file as the manifest gives it.
 */
export async function verifyEject(dir: string) {
  const manifest = JSON.parse(await readFile(join(dir, "manifest.json"), "utf8")) as {
    groups: { files: { path: string; imports: ComponentImport[] }[] }[];
  };
  for (const { files } of manifest.groups) {
    for (const { path, imports } of files) {
      const text = await readFile(join(dir, "files", path), "utf8");
      for (const { local } of imports) {
        if (!text.includes(`${local}\n`))
          throw new Error(`eject/files/${path} has no line ${local}`);
      }
    }
  }
}
