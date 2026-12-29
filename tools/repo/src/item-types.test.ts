import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { CLIENTS, type Gaps, type TypedComponent, typeProblems } from "./item-types.ts";

const root = join(import.meta.dirname, "../../..");

// A client that gets the field, or loses one, fails the test until its entry here goes too.
const GAPS: Gaps = {
  "dart-flutter RadioOption": {
    as: "ChoiceOption",
    more: ["icon"],
    why: "Flutter's choices share one type, whose icon a SegmentedControl draws.",
  },
  "kotlin-compose RadioOption": {
    missing: ["disabled"],
    more: ["enabled"],
    why: "Compose says what can be used as `enabled` everywhere.",
  },
  "kotlin-compose SelectOption": {
    missing: ["disabled"],
    more: ["enabled"],
    why: "Compose says what can be used as `enabled` everywhere.",
  },
  "rust-nsh CommandPaletteItem": {
    missing: ["description", "keywords"],
    more: ["icon"],
    why: "NSH searches the commands by their labels alone and draws an icon before each.",
  },
  "rust-nsh SidebarItem": {
    missing: ["count"],
    more: ["badge"],
    why: "NSH takes what stands at the end of a place as text.",
  },
  "rust-nsh ToggleGroupOption": {
    missing: ["iconOnly"],
    why: "NSH always writes the label beside the icon.",
  },
  "rust-nsh TreeNode": {
    missing: ["disabled"],
    why: "NSH's tree has no row that cannot be chosen.",
  },
};

test("the item types of every client have the contract's fields", async () => {
  const { components } = JSON.parse(
    await readFile(join(root, "design/components.json"), "utf8"),
  ) as { components: TypedComponent[] };
  const sources: Record<string, string> = {};
  for (const { id, roots, files } of CLIENTS) {
    const parts: string[] = [];
    for (const dir of roots) {
      for (const path of await readdir(join(root, dir))) {
        if (files.test(path) && !path.includes(".test."))
          parts.push(await readFile(join(root, dir, path), "utf8"));
      }
    }
    sources[id] = parts.join("\n");
  }
  assert.deepEqual(typeProblems(components, sources, GAPS), []);
});

test("each client's reader finds the fields of a type in its own syntax", () => {
  const component: TypedComponent = {
    name: "Diff",
    clients: Object.fromEntries(
      ["web-react", ...CLIENTS.map(({ id }) => id).filter((id) => id !== "web")].map((id) => [
        id,
        {},
      ]),
    ),
    api: { types: { DiffLine: { type: { type: "enum" }, oldLine: { type: "number" } } } },
  };
  const ts =
    "export type DiffLine = {\n  type: DiffLineType;\n  /** Old: */\n  oldLine?: number;\n};";
  const rs =
    "pub struct DiffLine {\n    pub kind: DiffLineType,\n    pub old_line: Option<u32>,\n}";
  const sources = {
    web: ts,
    "mobile-react-native": ts,
    "kotlin-compose":
      "data class DiffLine(\n    val type: DiffLineType,\n    val oldLine: Int? = null,\n)",
    "dart-flutter":
      "final class DiffLine {\n  const DiffLine(this.type);\n  final DiffLineType type;\n  final int? oldLine;\n}",
    "ios-swiftui":
      "public struct AcmeDiffLine: Sendable {\n    public let type: Kind\n    public var oldLine: Int?\n    public var id: Int { 0 }\n}",
    "desktop-gpui": rs,
    "rust-nsh": rs,
  };
  assert.deepEqual(typeProblems([component], sources), []);
  assert.deepEqual(
    typeProblems([component], { ...sources, web: ts.replace("oldLine", "oldNumber") }),
    ["web DiffLine has oldNumber, type; the contract oldLine, type"],
  );
  // A gap that is known is none, and one that has been closed is a problem.
  const older = { ...sources, web: ts.replace("  /** Old: */\n  oldLine?: number;\n", "") };
  const gaps = { "web DiffLine": { missing: ["oldLine"], why: "" } };
  assert.deepEqual(typeProblems([component], older, gaps), []);
  assert.equal(typeProblems([component], sources, gaps).length, 1);
  const named = { ...sources, web: ts.replace("type DiffLine", "type CodeLine") };
  assert.deepEqual(
    typeProblems([component], named, { "web DiffLine": { as: "CodeLine", why: "" } }),
    [],
  );
  assert.deepEqual(typeProblems([component], { ...sources, "rust-nsh": "" }), [
    "rust-nsh has no type DiffLine (Diff)",
  ]);
});
