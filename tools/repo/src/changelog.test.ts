import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import {
  checkChangelog,
  FragmentError,
  loadEntries,
  notes,
  parseFragment,
  release,
} from "./changelog.ts";

const root = join(import.meta.dirname, "../../..");

test("every fragment in changes/ is an entry, and CHANGELOG.md has none waiting", async () => {
  await loadEntries(root);
  assert.deepEqual(checkChangelog(await readFile(join(root, "CHANGELOG.md"), "utf8")), []);
});

test("a fragment holds entries that start with a bold topic, their other lines indented", () => {
  const entries = parseFragment(
    "table.md",
    "- **Table** — A new component.\n  - A nested point.\n- **Labels** — Two new keys.\n",
  );
  assert.deepEqual(entries, [
    {
      topic: "Table",
      text: "- **Table** — A new component.\n  - A nested point.",
      file: "table.md",
    },
    { topic: "Labels", text: "- **Labels** — Two new keys.", file: "table.md" },
  ]);
});

test("a fragment that is not an entry is refused, with where", () => {
  const refused = (file: string, content: string, message: RegExp) =>
    assert.throws(
      () => parseFragment(file, content),
      (error: unknown) => {
        assert.ok(error instanceof FragmentError);
        assert.match(error.message, message);
        return true;
      },
    );
  refused("Table.md", "- **Table** — New.\n", /lowercase/);
  refused("table.txt", "- **Table** — New.\n", /ending in \.md/);
  refused("table.md", "", /no entry/);
  refused("table.md", "Table: new.\n", /changes\/table\.md:1: an entry starts/);
  refused("table.md", "- **Table** — New.\n\n- **Select** — Changed.\n", /table\.md:2: .*blank/);
  refused("table.md", "- **Table** — New.\nunindented\n", /table\.md:2/);
});

test("the notes are ordered by topic, then by fragment, whatever order they were read in", () => {
  const entries = [
    ...parseFragment("toast-queue.md", "- **ToastQueue** — New.\n"),
    ...parseFragment("rtl.md", "- **GPUI library** — Right to left.\n"),
    ...parseFragment("checkbox.md", "- **checkbox** — Indeterminate.\n"),
    ...parseFragment("gpui-tooltip.md", "- **GPUI library** — Tooltips describe.\n"),
  ];
  assert.equal(
    notes(entries),
    [
      "- **checkbox** — Indeterminate.",
      "- **GPUI library** — Tooltips describe.",
      "- **GPUI library** — Right to left.",
      "- **ToastQueue** — New.",
      "",
    ].join("\n"),
  );
});

test("a release goes above the releases before it", () => {
  const entries = parseFragment("link.md", "- **Link** — New.\n");
  const changelog = "# Changelog\n\n## 1.1.0\n\n- **Labels** — New.\n";
  assert.equal(
    release(changelog, "1.2.0", entries),
    "# Changelog\n\n## 1.2.0\n\n- **Link** — New.\n\n## 1.1.0\n\n- **Labels** — New.\n",
  );
  assert.equal(
    release("# Changelog\n", "1.0.0-rc.1", entries),
    "# Changelog\n\n## 1.0.0-rc.1\n\n- **Link** — New.\n",
  );
  assert.throws(() => release(changelog, "1.1.0", entries), /already has a section for 1\.1\.0/);
  assert.throws(() => release(changelog, "v1.2.0", entries), /not a version/);
  assert.throws(() => release(changelog, "1.2.0", []), /no entry/);
});

test("an entry written into CHANGELOG.md before its release is refused", () => {
  assert.equal(checkChangelog("# Changelog\n\n## Unreleased\n\n- **Link** — New.\n").length, 1);
});
