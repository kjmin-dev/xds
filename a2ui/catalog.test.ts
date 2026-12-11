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
