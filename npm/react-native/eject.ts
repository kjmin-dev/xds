// The sources `xds eject` copies into a React Native or Expo app: each component of
// `@xds/react-native` as the app's own code, built into the `eject` directory of the package with
// the rest of it (docs/react-native-library.md, "Eject a component").
//
// A copy holds the component's own module and any helper modules owned only by its group.
// Components that share a source or helper file (Card + Divider, DatePicker + DateRangePicker)
// are ejected together as a group. Everything a copy takes from the rest of the library — theme
// hooks, defaults, labels, motion hooks, native glass surfaces, custom button variants, and
// internal sub-parts — comes from `@acme/ui-native/base` (published as `@xds/react-native/base`),
// and another component comes from `@acme/ui-native` (published as `@xds/react-native`) unless
// that component is ejected too.
//
// Local relative imports strip `.ts` and `.tsx` extensions so ejected copies type-check in both
// Expo (`allowImportingTsExtensions`) and standard bare React Native (`@react-native/typescript-config`)
// apps without changing tsconfig.

import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";

/** What `xds eject` reads: the version of this shape, which the CLI checks before anything else. */
export const EJECT_FORMAT = 1;

export const CLIENT = "mobile-react-native";
export const LIBRARY = "@acme/ui-native";
export const BASE = "@acme/ui-native/base";

/**
 * Shared library runtime modules that stay inside `@xds/react-native/base` rather than being
 * copied into an app (so theme/defaults/labels/glass contexts and native module bindings remain
 * shared between ejected and non-ejected components).
 */
const SHARED_MODULES = new Set([
  "Glass",
  "Glass.tsx",
  "Glass.web.tsx",
  "base.ts",
  "button-variants.ts",
  "clear-control.tsx",
  "defaults.ts",
  "edgeScroll.ts",
  "entry-field.tsx",
  "extent.ts",
  "foldText.ts",
  "fonts.ts",
  "glassFrames.ts",
  "glassPreview.ts",
  "glassScene.ts",
  "glassTier.ts",
  "index.ts",
  "labels-core.ts",
  "labels.ts",
  "motion-core.ts",
  "motion.ts",
  "option-list.tsx",
  "optionRows.ts",
  "scheme.ts",
  "shellSlot.ts",
  "theme.ts",
  "toast-queue.ts",
  "tone-mark.tsx",
  "windows.ts",
]);

/** Required peers of `@xds/react-native` that every consuming app already has installed. */
const PEERS = new Set([
  "react",
  "react-native",
  "react-native-gesture-handler",
  "react-native-safe-area-context",
  "react-native-svg",
]);

export type ComponentImport = {
  /** The component whose module the line imports from. */
  component: string;
  /** The line as the file holds it: the component's own copy, beside this file. */
  local: string;
  /** The line(s) that take it from the library or base instead, while not ejected. */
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
  /** Extra packages the copies import beyond the library's required peers. */
  dependencies: string[];
};

export type EjectPlan = {
  groups: EjectGroup[];
  /** Each name the copies import from the base, with the module of the library that has it. */
  base: Map<string, string>;
  /** Each name the copies import from the library's main entry. */
  library: Set<string>;
};

type Contract = {
  components: { name: string; clients: Record<string, { source: string } | undefined> }[];
};

type Name = { name: string; alias: string | undefined; type: boolean };

type Statement = {
  text: string;
  indent: string;
  kind: "import" | "export";
  type: boolean;
  names: Name[] | undefined;
  binding: string | undefined;
  from: string;
};

function statements(text: string): Statement[] {
  const found: Statement[] = [];
  const pattern =
    /^([ \t]*)((import|export)\s+(type\s+)?(\{[^}]*\}|\*\s+as\s+\w+|\w+)\s+from\s+"([^"]+)";)/gm;
  for (const match of text.matchAll(pattern)) {
    const [, indent = "", raw, kind, type, clause, from] = match;
    if (!raw || !clause || !from) continue;
    const whole = raw.replaceAll(`\n${indent}`, "\n");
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
      indent,
      kind: kind as "import" | "export",
      type: Boolean(type),
      names,
      binding: /^\w+$/.test(clause) ? clause : undefined,
      from,
    });
  }
  return found;
}

function compareNames(a: string, b: string) {
  for (let index = 0; index < Math.min(a.length, b.length); index++) {
    const [x, y] = [a[index] ?? "", b[index] ?? ""];
    if (x === y) continue;
    if (x.toLowerCase() !== y.toLowerCase()) return x.toLowerCase() < y.toLowerCase() ? -1 : 1;
    return x === x.toUpperCase() ? -1 : 1;
  }
  return a.length - b.length;
}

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

type Rewritten =
  | { kind: "import" | "export"; from: string; text: string }
  | { kind: "import" | "export"; from: string; names: Name[] };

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

function stripExtension(specifier: string): string {
  return specifier.replace(/\.tsx?$/, "");
}

function packageName(specifier: string): string {
  const parts = specifier.split("/");
  return specifier.startsWith("@") ? parts.slice(0, 2).join("/") : (parts[0] ?? specifier);
}

export async function planEject(root: string): Promise<EjectPlan> {
  const ui = join(root, "packages/ui-native/src");
  const contract = JSON.parse(
    await readFile(join(root, "design/components.json"), "utf8"),
  ) as Contract;
  const components = contract.components.flatMap((component) => {
    const source = component.clients[CLIENT]?.source;
    return source ? [{ name: component.name, file: basename(source) }] : [];
  });
  const byFile = new Map<string, string[]>();
  for (const component of components) {
    byFile.set(component.file, [...(byFile.get(component.file) ?? []), component.name]);
  }

  const libraryExports = new Set(
    statements(await readFile(join(ui, "index.ts"), "utf8")).flatMap(({ names }) =>
      (names ?? []).map(({ name, alias }) => alias ?? name),
    ),
  );

  const allFiles = (await readdir(ui)).filter(
    (file) =>
      /\.(?:ts|tsx)$/.test(file) && !file.endsWith(".test.ts") && !file.endsWith(".test.tsx"),
  );
  const helperFiles = allFiles.filter((file) => !byFile.has(file) && !SHARED_MODULES.has(file));

  const text = new Map<string, string>();
  for (const file of [...new Set(components.map(({ file }) => file)), ...helperFiles]) {
    text.set(file, await readFile(join(ui, file), "utf8"));
  }

  // Ownership: each component owns its file, and any helper file transitively imported from it.
  const owners = new Map<string, Set<string>>();
  const own = (file: string, component: string) => {
    const set = owners.get(file) ?? new Set();
    set.add(component);
    owners.set(file, set);
  };
  for (const component of components) own(component.file, component.name);

  // Propagate helper ownership transitively (e.g. DatePicker -> Calendar.tsx -> calendarDays.ts).
  const helperSet = new Set(helperFiles);
  let changed = true;
  while (changed) {
    changed = false;
    for (const [file, fileOwners] of Array.from(owners)) {
      for (const found of statements(text.get(file) ?? "")) {
        if (!found.from.startsWith("./")) continue;
        const target = basename(found.from);
        if (!helperSet.has(target)) continue;
        for (const component of fileOwners) {
          const set = owners.get(target);
          if (!set?.has(component)) {
            own(target, component);
            changed = true;
          }
        }
      }
    }
  }

  // Union-Find components that share any owned file (source or helper).
  const parent = new Map(components.map(({ name }) => [name, name]));
  const find = (name: string): string => {
    const up = parent.get(name) ?? name;
    if (up === name) return name;
    const rootName = find(up);
    parent.set(name, rootName);
    return rootName;
  };
  for (const set of owners.values()) {
    const [first, ...rest] = [...set];
    if (!first) continue;
    for (const other of rest) parent.set(find(other), find(first));
  }

  const groupsByRoot = new Map<string, string[]>();
  for (const { name } of components) {
    const key = find(name);
    groupsByRoot.set(key, [...(groupsByRoot.get(key) ?? []), name]);
  }

  const groupOfFile = (file: string) => {
    const [first] = owners.get(file) ?? [];
    return first === undefined ? undefined : groupsByRoot.get(find(first));
  };

  const base = new Map<string, string>();
  const library = new Set<string>();
  const groups: EjectGroup[] = [];

  for (const members of groupsByRoot.values()) {
    const files = [...owners]
      .filter(([, set]) => [...set].some((name) => members.includes(name)))
      .map(([file]) => file)
      .sort((a, b) => {
        const aIsComp = byFile.has(a) ? 0 : 1;
        const bIsComp = byFile.has(b) ? 0 : 1;
        return aIsComp - bIsComp || a.localeCompare(b);
      });
    const dependencies = new Set<string>();

    const rewrite = (file: string): PlannedFile => {
      let script = text.get(file) ?? "";
      const imports: ComponentImport[] = [];
      const found = statements(script);
      const block: Rewritten[] = [];
      let at = -1;
      for (const stmt of found.filter(({ kind }) => kind === "import")) {
        const line = stmt.text;
        const index = script.indexOf(line);
        if (at < 0) at = index;
        script = `${script.slice(0, index)}${script.slice(index + line.length).replace(/^\n/, "")}`;
        block.push(...rewriteStatement(stmt, file));
      }
      if (at >= 0) {
        const lines = merge(block);
        script = `${script.slice(0, at)}${lines.join("\n")}\n${script.slice(at)}`;
      }
      for (const stmt of found.filter(({ kind }) => kind === "export")) {
        const replaced = merge(rewriteStatement(stmt, file)).join("\n");
        script = script.replace(stmt.text, replaced);
      }
      return { path: file, text: script, imports };

      function rewriteStatement(stmt: Statement, currentFile: string): Rewritten[] {
        const { from, kind } = stmt;
        const names = (stmt.names ?? []).map((name) => ({
          ...name,
          type: name.type || stmt.type,
        }));
        const named: Name[] = stmt.binding
          ? [{ name: stmt.binding, alias: undefined, type: stmt.type }]
          : names;
        const toBase = (module: string): Rewritten[] => {
          if (!stmt.names && !stmt.binding) {
            throw new Error(`${currentFile}: only named and default imports can come from base`);
          }
          for (const name of named) base.set(name.name, module);
          return [{ kind, from: BASE, names: named }];
        };

        if (from === "@acme/tokens" || from === "@acme/tokens/icons") return toBase(from);

        if (from.startsWith("./")) {
          const target = basename(from);
          if (SHARED_MODULES.has(target)) return toBase(`${LIBRARY} (${target})`);

          const owner = groupOfFile(target);
          if (!owner) {
            throw new Error(`${currentFile}: unowned local import ${from}`);
          }
          const localFrom = stripExtension(from);
          if (owner.some((name) => members.includes(name))) {
            return [{ kind, from: localFrom, names }];
          }

          // Cross-component import: stays relative when the target component is also ejected,
          // otherwise rewritten by `xds eject` to import from `@xds/react-native` and/or `/base`.
          const publicNames: Name[] = [];
          const baseNames: Name[] = [];
          for (const name of named) {
            if (libraryExports.has(name.name)) {
              library.add(name.name);
              publicNames.push(name);
            } else {
              base.set(name.name, `${LIBRARY} (${target})`);
              baseNames.push(name);
            }
          }
          const localLine = statement(
            kind,
            named.every(({ type }) => type),
            named,
            localFrom,
          );
          const libraryLines: string[] = [];
          if (publicNames.length > 0) {
            libraryLines.push(
              statement(
                kind,
                publicNames.every(({ type }) => type),
                publicNames,
                LIBRARY,
              ),
            );
          }
          if (baseNames.length > 0) {
            libraryLines.push(
              statement(
                kind,
                baseNames.every(({ type }) => type),
                baseNames,
                BASE,
              ),
            );
          }
          imports.push({
            component: owner[0] ?? basename(target, ".tsx"),
            local: localLine,
            library: libraryLines.join("\n"),
          });
          return [{ kind, from: localFrom, text: localLine }];
        }

        const pkg = packageName(from);
        if (!PEERS.has(pkg)) dependencies.add(pkg);
        return [{ kind, from, text: stmt.text }];
      }
    };

    groups.push({
      components: members,
      files: files.map(rewrite),
      dependencies: [...dependencies].sort(),
    });
  }

  return { groups, base, library };
}

/** The comment at the top of every copy: where it came from, and that it is the app's now. */
export function header(version: string, library = LIBRARY) {
  return [
    `// Ejected from \`${library}\` ${version} by \`xds eject\`. This copy is the app's own: change it`,
    "// as you need. `xds eject --list` says which ejected files differ from what was copied.",
    "",
    "",
  ].join("\n");
}

/**
 * Writes the plan into `dir` (the package's `eject` directory): each copy under `files`, and
 * `manifest.json`, which says what the CLI needs to put them in an app.
 */
export async function writeEject(
  plan: EjectPlan,
  dir: string,
  release: string,
  version: (name: string) => string = (name) => {
    throw new Error(`no version for dependency ${name}`);
  },
) {
  await mkdir(join(dir, "files"), { recursive: true });
  for (const group of plan.groups) {
    for (const file of group.files) {
      await writeFile(join(dir, "files", file.path), `${header(release)}${file.text}`);
    }
  }
  const manifest = {
    format: EJECT_FORMAT,
    library: LIBRARY,
    base: BASE,
    version: release,
    support: [],
    styles: [],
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
        if (!text.includes(`${local}\n`)) {
          throw new Error(`eject/files/${path} has no line ${local}`);
        }
      }
    }
  }
}
