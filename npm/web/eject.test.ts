import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { test as nodeTest } from "node:test";
import { kebab, LIBRARIES, planEject, PREFIX } from "./eject.ts";

const root = resolve(import.meta.dirname, "../..");

/** The names a module exports, from its `export … from` statements. */
async function exported(path: string): Promise<Set<string>> {
  const text = await readFile(join(root, path), "utf8");
  const names = new Set<string>();
  for (const [, list] of text.matchAll(/^export\s+(?:type\s+)?\{([^}]*)\}\s+from/gm)) {
    for (const part of (list ?? "").split(",")) {
      const name = part
        .trim()
        .replace(/^type\s+/, "")
        .split(/\s+as\s+/)
        .pop();
      if (name) names.add(name);
    }
  }
  return names;
}

for (const [key, source] of Object.entries(LIBRARIES)) {
  const plan = await planEject(root, source);
  const { base: BASE, client, dir, library: LIBRARY } = source;
  // node:test runs the tests it is given in order and reports each; the promise it returns is
  // for a test inside another.
  const test = (name: string, check: () => void | Promise<void>) => {
    void nodeTest(`${key}: ${name}`, check);
  };

  test("every component of the library in the contract is in exactly one group", async () => {
    const contract = JSON.parse(await readFile(join(root, "design/components.json"), "utf8")) as {
      components: { name: string; clients: Record<string, unknown> }[];
    };
    const web = contract.components
      .filter(({ clients }) => clients[client])
      .map(({ name }) => name);
    const grouped = plan.groups.flatMap(({ components }) => components);
    assert.deepEqual([...grouped].sort(), [...web].sort());
  });

  // A new group changes what `xds eject` copies for a component: one more component in a copy is
  // a decision, not a side effect of a class name in a new file.
  test("only the components that share a source are ejected together", () => {
    const shared = plan.groups
      .filter(({ components }) => components.length > 1)
      .map(({ components }) => components.join(" + "));
    assert.deepEqual(shared, [
      "Button + IconButton",
      "DatePicker + DateRangePicker + Select + TimePicker",
      "SearchField + TextField",
    ]);
  });

  test("the base exports exactly what the copies take from it", async () => {
    const exports = await exported(`${dir}/src/base.ts`);
    const missing = [...plan.base.keys()].filter((name) => !exports.has(name));
    assert.deepEqual(missing, [], `${dir}/src/base.ts does not export what the copies import`);
    const unused = [...exports].filter((name) => !plan.base.has(name));
    assert.deepEqual(unused, [], `${dir}/src/base.ts exports what no copy imports`);
  });

  test("what the copies take from the library is in its entry", async () => {
    const exports = await exported(`${dir}/src/index.ts`);
    assert.deepEqual(
      [...plan.library].filter((name) => !exports.has(name)),
      [],
    );
  });

  test("a copy imports only its group's files, the support files, the library and packages", () => {
    const support = new Set(plan.support.map(({ path }) => `./${path}`));
    for (const group of plan.groups) {
      const own = new Set(group.files.map(({ path }) => `./${path}`));
      for (const file of group.files) {
        const others = new Set(file.imports.map(({ local }) => local));
        for (const match of file.text.matchAll(/^\s*((?:import|export)[^;]*?from "([^"]+)";)$/gm)) {
          const [, statement = "", from = ""] = match;
          if (from.startsWith(".")) {
            assert.ok(
              own.has(from) || support.has(from) || others.has(statement),
              `${file.path}: ${statement}`,
            );
          } else {
            assert.ok(!from.startsWith("@acme/") || from === BASE, `${file.path}: ${statement}`);
          }
        }
        for (const { library } of file.imports) {
          for (const [, from] of library.matchAll(/from "([^"]+)"/g)) {
            assert.ok(from === LIBRARY || from === BASE, `${file.path}: ${library}`);
          }
        }
      }
    }
  });

  test("a copy names its own part classes with the app's prefix, and no other", () => {
    for (const group of plan.groups) {
      const roots = group.components.map(kebab);
      for (const file of group.files) {
        for (const name of roots) {
          const left = new RegExp(`(?<![\\w-])acme-${name}(?=__|--|[^\\w-]|$)`).exec(file.text);
          assert.equal(left, null, `${file.path} keeps ${left?.[0]}`);
        }
        // What takes the prefix is a part of the group's components, a keyframe it defines, or
        // what the support files define for every copy.
        for (const [, name = ""] of file.text.matchAll(/\{\{prefix\}\}-([a-z][\w-]*)/g)) {
          const part = roots.some(
            (root) => name === root || name.startsWith(`${root}__`) || name.startsWith(`${root}--`),
          );
          const defines = (text: string) =>
            text.includes(`@keyframes ${PREFIX}-${name} `) || text.includes(`--${PREFIX}-${name}:`);
          const keyframe = group.files.some(({ text }) => defines(text));
          const support = plan.support.some(({ text }) => defines(text));
          assert.ok(part || keyframe || support, `${file.path}: ${PREFIX}-${name}`);
        }
      }
    }
  });

  test("every package a copy imports is a dependency of the library", async () => {
    const manifest = JSON.parse(await readFile(join(root, dir, "package.json"), "utf8")) as {
      dependencies: Record<string, string>;
    };
    const compiler: Record<string, string> = plan.source.compiler ?? {};
    for (const group of plan.groups) {
      for (const name of group.dependencies) {
        assert.ok(
          name in manifest.dependencies || name in compiler,
          `${group.components.join(", ")}: ${name}`,
        );
      }
    }
  });

  test("every copy a framework compiles asks for what its compiler needs", () => {
    const compiler = Object.keys(plan.source.compiler ?? {});
    for (const group of plan.groups) {
      if (!group.files.some(({ path }) => /\.(?:vue|svelte)$/.test(path))) continue;
      for (const name of compiler) assert.ok(group.dependencies.includes(name), name);
    }
  });

  test("the stylesheets come in the library's order, after the base and overlay styles", () => {
    assert.deepEqual(plan.styles.slice(0, 2), ["base.css", "overlay.css"]);
    const copied = plan.groups.flatMap(({ files }) =>
      files.filter(({ path }) => path.endsWith(".css")).map(({ path }) => path),
    );
    assert.deepEqual(plan.styles.slice(2).sort(), [...copied].sort());
  });

  // An ejected overlay has to stack and leave without the library's stylesheet, and its copy of
  // what overlays share must not change how the library's own overlays leave.
  test("the copies' overlays take the level and the exit from their own overlay.css", () => {
    const overlay = plan.support.find(({ path }) => path === "overlay.css");
    assert.ok(overlay, "overlay.css is a support file");
    assert.match(overlay.text, new RegExp(`--${PREFIX}-layer-overlay:`));
    assert.match(overlay.text, new RegExp(`@keyframes ${PREFIX}-overlay-exit`));
    assert.doesNotMatch(overlay.text, /acme-/);
    const dialog = plan.groups
      .flatMap(({ files }) => files)
      .find(({ path }) => path === "dialog.css");
    assert.ok(dialog, "the Dialog group copies dialog.css");
    assert.match(dialog.text, new RegExp(`var\\(--${PREFIX}-layer-overlay\\)`));
    assert.match(dialog.text, new RegExp(`animation: ${PREFIX}-overlay-exit `));
    assert.doesNotMatch(dialog.text, /acme-overlay-exit|--acme-layer-overlay|acme-fade-out/);
  });
}
