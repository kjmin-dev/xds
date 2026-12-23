// The catalog documents an agent reads, checked without a browser: that A2UI's own definition of
// a catalog accepts them, that its renderer loads them and writes them back unchanged, and that
// the generator refuses an entry of the component contract that an agent would misread.

import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { Catalog } from "@a2ui/web_core";
import { Ajv2020 } from "ajv/dist/2020.js";
import { CatalogError, checkEntry, type Component } from "./catalog.ts";

type Document = { catalogId: string; components: Record<string, unknown> };
const read = async (path: string) => JSON.parse(await readFile(path, "utf8")) as Document;
const generated = join(import.meta.dirname, "generated/v1");
const DOCUMENTS = {
  core: await read(join(generated, "catalog.json")),
  pointer: await read(join(generated, "pointer.json")),
  touch: await read(join(generated, "touch.json")),
};

/** The JSON schemas of A2UI 1.0, as the renderer's package ships them. */
async function specification() {
  const schemas = join(
    dirname(fileURLToPath(import.meta.resolve("@a2ui/web_core"))),
    "v1_0/schemas",
  );
  const schema = async (name: string) =>
    JSON.parse(await readFile(join(schemas, name), "utf8")) as { $id: string };
  return {
    definition: await schema("catalog_definition.json"),
    common: await schema("common_types.json"),
  };
}

describe("catalog documents", () => {
  test("A2UI's definition of a catalog accepts each of them", async () => {
    const { definition, common } = await specification();
    const ajv = new Ajv2020({ allErrors: true, strict: false });
    ajv.addSchema(common);
    const validate = ajv.compile(definition);
    for (const [name, document] of Object.entries(DOCUMENTS)) {
      const valid = validate(document);
      assert.ok(valid, `${name}: ${ajv.errorsText(validate.errors)}`);
    }
  });

  test("the renderer loads each of them and writes it back unchanged", () => {
    for (const [name, document] of Object.entries(DOCUMENTS)) {
      const catalog = Catalog.fromJson(document);
      assert.equal(catalog.id, document.catalogId, name);
      assert.deepEqual(
        [...catalog.components.keys()].sort(),
        Object.keys(document.components).sort(),
        name,
      );
      assert.deepEqual(JSON.parse(JSON.stringify(catalog.toJson())), document, name);
    }
  });

  test("the documentation site links only to documents that exist", async () => {
    // The site serves a2ui/generated/v1 at /a2ui/v1 (apps/docs/scripts/generate.ts), and its
    // llms.txt names the documents there. It named two that never existed, which an agent
    // following the link found out before anyone else.
    const config = await readFile(
      join(import.meta.dirname, "../apps/docs/astro.config.mjs"),
      "utf8",
    );
    const linked = [...config.matchAll(/"\/a2ui\/v1\/([\w.-]+)"/g)].map((match) => match[1] ?? "");
    assert.ok(linked.includes("catalog.json"), "llms.txt links to the catalog");
    const served = new Set(await readdir(generated));
    assert.deepEqual(
      linked.filter((file) => !served.has(file)),
      [],
    );
  });

  test("no component is in two catalogs", () => {
    const seen = new Map<string, string>();
    for (const [name, document] of Object.entries(DOCUMENTS)) {
      for (const component of Object.keys(document.components)) {
        assert.equal(
          seen.get(component),
          undefined,
          `${component} is in ${name} and ${seen.get(component)}`,
        );
        seen.set(component, name);
      }
    }
  });
});

describe("what the CLI compiles in", () => {
  // `xds a2ui validate` reads A2UI's common types and basic catalog from a2ui/vendor, since the
  // CLI is built without node_modules. They are the renderer's own files, so a renderer that
  // changes either fails here until the copies are taken again.
  test("A2UI's schemas are the renderer's own, byte for byte", async () => {
    const schemas = join(
      dirname(fileURLToPath(import.meta.resolve("@a2ui/web_core"))),
      "v1_0/schemas",
    );
    const vendor = join(import.meta.dirname, "vendor/a2ui/v1_0");
    for (const [copy, source] of [
      ["common_types.json", "common_types.json"],
      ["basic_catalog.json", "catalogs/basic/catalog.json"],
    ] as const) {
      assert.equal(
        await readFile(join(vendor, copy), "utf8"),
        await readFile(join(schemas, source), "utf8"),
        `a2ui/vendor/a2ui/v1_0/${copy} is not @a2ui/web_core's ${source}: copy it again`,
      );
    }
  });

  test("the rules name components and props the catalogs have", async () => {
    const rules = JSON.parse(await readFile(join(generated, "rules.json"), "utf8")) as {
      bound: Record<string, string[]>;
      carried: Record<string, Record<string, string>>;
      views: string[];
      rules: Record<string, unknown[]>;
    };
    const definitions = Object.assign(
      {},
      ...Object.values(DOCUMENTS).map((document) => document.components),
    ) as Record<string, unknown>;
    const has = (component: string, prop: string) =>
      JSON.stringify(definitions[component]).includes(`"${prop}":`);
    for (const [component, props] of Object.entries(rules.bound)) {
      for (const prop of props) assert.ok(has(component, prop), `${component}.${prop}`);
    }
    for (const [component, actions] of Object.entries(rules.carried)) {
      for (const name of Object.entries(actions).flat())
        assert.ok(has(component, name), `${component}.${name}`);
    }
    // What a CopyButton copies is the agent's own, so there is no path to ask for.
    assert.equal(rules.carried.CopyButton, undefined);
    assert.deepEqual(rules.carried.SplitButton, { onSelect: "chosenId" });
    for (const component of [...rules.views, ...Object.keys(rules.rules)]) {
      assert.ok(component in definitions, component);
    }
    // What a person changes in a table is shown as often as it is changed, so it is no rule.
    assert.equal(rules.bound.Table, undefined);
    assert.deepEqual(rules.bound.TextField, ["value"]);
    assert.ok(rules.views.includes("Dialog"));
  });
});

describe("contract entries", () => {
  const component: Component = {
    name: "Example",
    purpose: "An example.",
    accessibility: "Named by its label.",
    options: { variant: ["a", "b"], flags: ["disabled"], fields: ["label"] },
    clients: {},
  };
  const refused = (entry: unknown, message: RegExp) =>
    assert.throws(
      () => checkEntry(component, entry as never),
      (error: unknown) => {
        assert.ok(error instanceof CatalogError);
        assert.match(error.message, message);
        return true;
      },
    );

  test("takes an entry that keeps the contract's names", () => {
    checkEntry(component, {
      props: { label: { type: "string", required: true }, error: { type: "string" } },
      value: "disabled",
      checks: "error",
    });
    checkEntry(component, { omit: "The app draws it." });
  });

  test("refuses one that drops a field, or retypes an option or a flag", () => {
    refused({ props: {} }, /field label has no prop/);
    refused(
      { props: { label: { type: "string" }, variant: { type: "string" } } },
      /variant is an option/,
    );
    refused(
      { props: { label: { type: "string" }, disabled: { type: "string" } } },
      /disabled is an option/,
    );
  });

  test("takes a list or an object an agent may bind whole, of values the data model can hold", () => {
    const label = { type: "string", required: true } as const;
    const row = { id: { type: "key" }, cells: { type: "strings" } } as const;
    checkEntry(component, {
      props: {
        label,
        rows: { type: "list", item: row, bind: true },
        sort: { type: "object", props: { column: { type: "key" } }, bind: true },
      },
      value: ["sort", "disabled"],
      shows: ["sort"],
    });
    refused(
      { props: { label, rows: { type: "list", item: row } }, value: "rows" },
      /value rows is not a flag or a prop A2UI binds/,
    );
    refused(
      {
        props: {
          label,
          items: { type: "list", item: { onSelect: { type: "action" } }, bind: true },
        },
      },
      /items is bound to the data model, which cannot hold its onSelect/,
    );
    refused({ props: { label: { ...label, bind: true } } }, /only a list, an object or an enum/);
    refused({ props: { label }, value: "disabled", shows: ["label"] }, /shows names label/);
  });

  test("asks for the prop that holds the value of an action's event", () => {
    const choosing: Component = {
      ...component,
      api: {
        events: { onSelect: { type: "(id: string) => void" }, onPress: { type: "() => void" } },
      },
    };
    const entry = (onSelect: object, value?: string) => ({
      props: {
        label: { type: "string" as const },
        chosenId: { type: "string" as const },
        onPress: { type: "action" as const },
        onSelect: { type: "action" as const, ...onSelect },
      },
      ...(value ? { value } : {}),
    });
    checkEntry(choosing, entry({ carries: "chosenId" }, "chosenId"));
    // The agent's own prop holds it, so the component writes nothing.
    checkEntry(choosing, entry({ carries: "label" }));
    checkEntry(choosing, entry({ carries: "disabled" }, "disabled"));
    const refusedBy = (given: ReturnType<typeof entry>, message: RegExp) =>
      assert.throws(() => checkEntry(choosing, given), message);
    refusedBy(entry({}), /the event onSelect has a value/);
    refusedBy(entry({ carries: "nothing" }), /carries nothing, which is not a prop or a flag/);
    refused(
      { props: { label: { type: "string", carries: "label" } } },
      /only an action carries a value, and label is not one/,
    );
  });

  test("takes a rule that names what the contract and the entry have", () => {
    const props = {
      label: { type: "string" },
      options: { type: "list", item: { value: { type: "key" } } },
      trigger: { type: "child" },
    } as const;
    checkEntry(component, {
      props,
      view: true,
      rules: [
        { once: { variant: "a" }, message: "One a view." },
        { count: "options", min: 2, max: 5, message: "Two to five." },
        { slot: "trigger", without: "onPress", message: "It opens the menu." },
      ],
    });
    const rule = (rule: unknown) => ({ props, rules: [rule] });
    refused(rule({ once: { variant: "a" } }), /says what to do instead/);
    refused(
      rule({ once: { variant: "c" }, message: "x" }),
      /variant "c", which the contract lacks/,
    );
    refused(rule({ once: { flags: "disabled" }, message: "x" }), /which the contract lacks/);
    refused(rule({ once: {}, message: "x" }), /names an option and its value/);
    refused(rule({ count: "label", max: 2, message: "x" }), /label, which is not a list/);
    refused(rule({ count: "options", message: "x" }), /a min, a max or both/);
    refused(
      rule({ slot: "label", without: "onPress", message: "x" }),
      /label, which is not a child/,
    );
    refused(rule({ slot: "trigger", message: "x" }), /which prop the child is given without/);
    refused(
      rule({ once: { variant: "a" }, count: "options", max: 1, message: "x" }),
      /one of "once", "count" and "slot"/,
    );
    refused({ props, view: false }, /view is true, or left out/);
  });

  test("refuses a value A2UI cannot bind, and checks with nothing to show them", () => {
    refused(
      { props: { label: { type: "string" }, onPress: { type: "action" } }, value: "onPress" },
      /not a flag or a prop/,
    );
    refused({ props: { label: { type: "string" } }, checks: "error" }, /needs an error prop/);
    refused({ props: { label: { type: "string" } }, checks: "warn" }, /"error" or "disable"/);
  });

  test("refuses a prop of no type, an enum of no values, and an omission with no reason", () => {
    refused({ props: { label: { type: "text" } } }, /no type A2UI knows/);
    refused(
      { props: { label: { type: "string" }, size: { type: "enum" } } },
      /enum without values/,
    );
    refused({ omit: " " }, /reason/);
  });
});
