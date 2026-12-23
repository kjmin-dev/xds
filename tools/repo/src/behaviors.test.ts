import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import {
  type BehaviorComponent,
  behaviorProblems,
  droppedOptions,
  provenIn,
  TEST_SOURCES,
} from "./behaviors.ts";

const root = join(import.meta.dirname, "../../..");

async function read(roots: readonly string[], files: RegExp): Promise<Map<string, string>> {
  const found = new Map<string, string>();
  for (const dir of roots) {
    for (const path of await readdir(join(root, dir), { recursive: true })) {
      if (files.test(path))
        found.set(join(dir, path), await readFile(join(root, dir, path), "utf8"));
    }
  }
  return found;
}

test("every client proves the behaviors the contract lists", async () => {
  const { components } = JSON.parse(
    await readFile(join(root, "design/components.json"), "utf8"),
  ) as { components: BehaviorComponent[] };
  const proven: Record<string, Set<string>> = {};
  for (const [client, { roots, files }] of Object.entries(TEST_SOURCES)) {
    proven[client] = provenIn([...(await read(roots, files)).values()]);
  }
  assert.deepEqual(behaviorProblems(components, proven), []);
});

test("no Rust component takes an option and drops it", async () => {
  const sources = await read(["crates/acme-ui/src", "crates/acme-ui-nsh/src"], /\.rs$/);
  const dropped = [...sources].flatMap(([path, source]) =>
    droppedOptions(source).map(({ line, text }) => `${path}:${line} ${text}`),
  );
  assert.deepEqual(dropped, []);
});

const feed: BehaviorComponent = {
  name: "Feed",
  clients: { "web-react": {}, "web-vue": {}, "desktop-gpui": {}, "ts-nsh": {} },
  behaviors: { sticks: { note: "" }, pointer: { note: "", clients: ["web"] } },
};

test("a behavior without a mark is a problem of its client, the web libraries as one", () => {
  assert.deepEqual(behaviorProblems([feed], { web: new Set(["Feed.sticks", "Feed.pointer"]) }), [
    'desktop-gpui has no test marked "behavior: Feed.sticks"',
  ]);
});

test("a difference that names the behavior excuses its clients, and only a known behavior", () => {
  const proven = { web: new Set(["Feed.sticks", "Feed.pointer"]) };
  const excused = { clients: ["desktop-gpui"], behavior: "sticks", kind: "system" };
  assert.deepEqual(behaviorProblems([{ ...feed, differences: [excused] }], proven), []);
  // The contract names the web libraries one by one in its differences.
  const web = { ...excused, clients: ["web-react", "web-vue"] };
  assert.deepEqual(
    behaviorProblems([{ ...feed, differences: [web] }], {
      web: new Set(["Feed.pointer"]),
      "desktop-gpui": new Set(["Feed.sticks"]),
    }),
    [],
  );
  assert.deepEqual(
    behaviorProblems(
      [{ ...feed, differences: [excused, { ...excused, behavior: "gone" }] }],
      proven,
    ),
    ["a difference of Feed names the unknown behavior gone"],
  );
});

test("a mark of a behavior the contract does not list is a problem", () => {
  const proven = {
    web: new Set(["Feed.sticks", "Feed.pointer", "Feed.old"]),
    "desktop-gpui": new Set(["Feed.sticks"]),
  };
  assert.deepEqual(behaviorProblems([feed], proven), [
    "web proves Feed.old, which the contract does not list",
  ]);
});

test("marks are read from comments of any language", () => {
  assert.deepEqual(
    [...provenIn(["// behavior: Feed.sticks", "/// behavior: Feed.pointer\n#[test]"])],
    ["Feed.sticks", "Feed.pointer"],
  );
});

test("dropped options are found in the forms that hide them from Clippy", () => {
  const source = [
    "let _label = self.label;",
    "let _ = (&self.on_change, &self.on_trigger);",
    "let label = self.label;",
    "let _guard = lock();",
    "let _ = self.streaming;",
  ].join("\n");
  assert.deepEqual(
    droppedOptions(source).map(({ line }) => line),
    [1, 2, 5],
  );
});
