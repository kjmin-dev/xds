import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { BASE, CLIENT, LIBRARY, planEject, verifyEject, writeEject } from "./eject.ts";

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

const plan = await planEject(root);

test("every React Native component in the contract is in exactly one group", async () => {
  const contract = JSON.parse(await readFile(join(root, "design/components.json"), "utf8")) as {
    components: { name: string; clients: Record<string, unknown> }[];
  };
  const native = contract.components
    .filter(({ clients }) => clients[CLIENT])
    .map(({ name }) => name);
  const grouped = plan.groups.flatMap(({ components }) => components);
  assert.deepEqual([...grouped].sort(), [...native].sort());
});

test("only the components that share a source or helper are ejected together", () => {
  const shared = plan.groups
    .filter(({ components }) => components.length > 1)
    .map(({ components }) => components.join(" + "));
  assert.deepEqual(shared, ["Calendar + DatePicker + DateRangePicker", "Card + Divider"]);
});

test("packages/ui-native/src/base.ts exports exactly what the copies take from it", async () => {
  const exports = await exported("packages/ui-native/src/base.ts");
  const missing = [...plan.base.keys()].filter((name) => !exports.has(name));
  assert.deepEqual(
    missing,
    [],
    "packages/ui-native/src/base.ts does not export what copies import",
  );
  const unused = [...exports].filter((name) => !plan.base.has(name));
  assert.deepEqual(unused, [], "packages/ui-native/src/base.ts exports what no copy imports");
});

test("what the copies take from the library is in its entry", async () => {
  const exports = await exported("packages/ui-native/src/index.ts");
  assert.deepEqual(
    [...plan.library].filter((name) => !exports.has(name)),
    [],
  );
});

test("copies import only their group's extensionless files, base, other copies, and peers", () => {
  for (const group of plan.groups) {
    const own = new Set(group.files.map(({ path }) => `./${path.replace(/\.tsx?$/, "")}`));
    for (const file of group.files) {
      const others = new Set(file.imports.map(({ local }) => local));
      for (const match of file.text.matchAll(/^\s*((?:import|export)[^;]*?from "([^"]+)";)$/gm)) {
        const [, statement = "", from = ""] = match;
        if (from.startsWith(".")) {
          assert.ok(!/\.tsx?$/.test(from), `${file.path} keeps extension in ${statement}`);
          assert.ok(own.has(from) || others.has(statement), `${file.path}: ${statement}`);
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

// An AppShell and the Sidebar in it fit each other through a context. An app may eject one of the
// two and take the other from the library, so a copy with a context of its own would hear nothing.
for (const component of ["AppShell", "Sidebar"]) {
  test(`a copied ${component} takes the slot of the shell from the library`, () => {
    const group = plan.groups.find(({ components }) => components.includes(component));
    assert.deepEqual(group?.components, [component]);
    const files = group?.files ?? [];
    const users = files.filter(({ text }) => /\bShellSlotContext\b/.test(text));
    assert.ok(users.length > 0, `${component} has no slot`);
    for (const { path, text, imports } of files) {
      const own = /^(?:export )?(?:const|type|interface) ShellSlot/m.test(text);
      assert.ok(!own, `${path} has a slot of its own`);
      const beside = imports.find(({ local }) => /\bShellSlot/.test(local));
      assert.equal(beside, undefined, `${path} takes the slot from another component's file`);
    }
    for (const { path, text } of users) {
      const taken = [...text.matchAll(/^import \{([^}]*)\} from "([^"]+)";$/gm)]
        .filter(([, names]) => /\bShellSlotContext\b/.test(names ?? ""))
        .map(([, , from]) => from);
      assert.deepEqual(taken, [BASE], path);
    }
  });
}

test("every group depends only on the library's required peers", () => {
  for (const group of plan.groups) {
    assert.deepEqual(group.dependencies, [], `${group.components.join(", ")} has extra deps`);
  }
});

test("written eject manifest and files pass verifyEject", async () => {
  const dir = await mkdtemp(join(tmpdir(), "xds-rn-eject-"));
  try {
    await writeEject(plan, dir, "1.3.0");
    await verifyEject(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
