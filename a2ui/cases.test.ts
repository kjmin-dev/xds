// The recorded cases as data, and what the documents say of them, checked without a browser.

import assert from "node:assert/strict";
import { join } from "node:path";
import { describe, test } from "node:test";
import { CaseError, checkCase, drawnBy, readCases } from "./cases.ts";
import { type Facts, sentence, values, writeRegions } from "./docs.ts";

const root = join(import.meta.dirname, "..");

describe("cases", () => {
  test("every file is a case named after it, in alphabetical order", async () => {
    const cases = await readCases(root);
    assert.ok(cases.length > 0);
    const names = cases.map((entry) => entry.name);
    assert.deepEqual(
      names,
      names.toSorted((a, b) => a.localeCompare(b, "en")),
    );
    assert.equal(new Set(cases.map((entry) => entry.title)).size, cases.length, "titles differ");
  });

  test("refuses a file that is not a case", () => {
    const entry = {
      name: "form",
      title: "A form",
      description: "Shows a form.",
      messages: [{ version: "1.0", createSurface: { surfaceId: "form" } }],
      screen: [],
      steps: [],
      actions: [],
    };
    assert.equal(checkCase("form.json", entry).name, "form");
    for (const broken of [
      { ...entry, name: "other" },
      { ...entry, messages: [] },
      { ...entry, title: " " },
      { ...entry, expect: [] },
      { ...entry, steps: [{ click: { role: "button", name: "Go" }, press: "Enter" }] },
      { ...entry, steps: [{ tap: "Go" }] },
      { ...entry, xdsBasic: false },
      Object.fromEntries(Object.entries(entry).filter(([key]) => key !== "actions")),
    ]) {
      assert.throws(() => checkCase("form.json", broken), CaseError, JSON.stringify(broken));
    }
  });

  test("names the components a case draws, wherever a message carries them", () => {
    const drawn = drawnBy({
      name: "x",
      title: "X",
      description: "X.",
      messages: [
        { createSurface: { surfaceId: "x", components: [{ id: "root", component: "Column" }] } },
        { updateComponents: { components: [{ component: "Text" }, { component: "Button" }] } },
        { updateDataModel: { value: {} } },
      ],
    });
    assert.deepEqual(drawn, ["Button", "Column", "Text"]);
  });
});

describe("documents", () => {
  const facts: Facts = {
    contract: ["Button", "Drawer", "Text", "Toast"],
    omitted: ["Toast"],
    catalogs: {
      core: { components: { Text: {}, Button: {} } },
      pointer: { components: { Tooltip: {}, Drawer: {}, Kbd: {} } },
      touch: { components: { BottomSheet: {} } },
    },
    cases: [{ name: "form", title: "A form", description: "A form | with a bar.", messages: [{}] }],
  };

  test("lists names as a sentence does", () => {
    assert.equal(sentence([]), "");
    assert.equal(sentence(["A"]), "A");
    assert.equal(sentence(["A", "B"]), "A and B");
    assert.equal(sentence(["A", "B", "C"]), "A, B and C");
  });

  test("writes each marker's value, inline and as a block", () => {
    const text = [
      "The <!-- a2ui:core-count -->9<!-- /a2ui --> components, and <!-- a2ui:pointer-names -->none<!-- /a2ui -->.",
      "",
      "<!-- a2ui:cases -->",
      "old",
      "<!-- /a2ui -->",
    ].join("\n");
    const written = writeRegions(text, facts, "doc.md");
    assert.equal(
      written,
      [
        "The <!-- a2ui:core-count -->2<!-- /a2ui --> components, and <!-- a2ui:pointer-names -->Drawer, Kbd and Tooltip<!-- /a2ui -->.",
        "",
        "<!-- a2ui:cases -->",
        "| Case | What it shows |",
        "| --- | --- |",
        "| `form` | A form \\| with a bar. |",
        "<!-- /a2ui -->",
      ].join("\n"),
    );
    // Written again, it does not change: `check:generated` compares the two.
    assert.equal(writeRegions(written, facts, "doc.md"), written);
    assert.equal(values(facts)["omitted-names"], "Toast");
    assert.equal(values(facts)["contract-count"], "4");
  });

  test("refuses a marker it has no value for, one without its end, and a document with none", () => {
    assert.throws(() => writeRegions("<!-- a2ui:nothing -->x<!-- /a2ui -->", facts, "doc.md"));
    assert.throws(() =>
      writeRegions(
        "<!-- a2ui:core-count -->1 and <!-- a2ui:case-count -->2<!-- /a2ui -->",
        facts,
        "d",
      ),
    );
    assert.throws(() => writeRegions("No markers.", facts, "doc.md"));
  });
});
