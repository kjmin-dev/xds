import assert from "node:assert/strict";
import { test } from "node:test";
import { type CommandPaletteItem, filterCommands } from "./command-palette.ts";

test("a query matches a command's texts, whatever their case and accents", () => {
  const commands: CommandPaletteItem[] = [
    { id: "cafe", label: "Open Caf\u00e9", group: "Places" },
    { id: "deploy", label: "Deploy", description: "To production", keywords: ["ship"] },
  ];
  const found = (query: string) => filterCommands(commands, query).map(({ id }) => id);
  assert.deepEqual(found("CAFE"), ["cafe"]);
  assert.deepEqual(found("places"), ["cafe"]);
  assert.deepEqual(found("production"), ["deploy"]);
  assert.deepEqual(found("ship"), ["deploy"]);
  assert.deepEqual(found("  "), ["cafe", "deploy"]);
  assert.deepEqual(found("nothing"), []);
});

test("commands are in the order they are listed, group by group, as the arrow keys go", () => {
  const commands: CommandPaletteItem[] = [
    { id: "new", label: "New", group: "Files" },
    { id: "deploy", label: "Deploy", group: "Ops" },
    { id: "open", label: "Open", group: "Files" },
  ];
  const ids = (query: string) => filterCommands(commands, query).map(({ id }) => id);
  assert.deepEqual(ids(""), ["new", "open", "deploy"]);
  assert.deepEqual(ids("e"), ["new", "open", "deploy"]);
});

test("a command edited in place is found by what it says now", () => {
  const keywords = ["ship"];
  const command: CommandPaletteItem = { id: "a", label: "Deploy", keywords };
  const finds = (query: string) => filterCommands([command], query).length === 1;
  assert.ok(finds("deploy"));
  command.label = "Release";
  assert.ok(finds("release"));
  assert.ok(!finds("deploy"));
  command.description = "To production";
  assert.ok(finds("production"));
  keywords.push("publish");
  assert.ok(finds("publish"));
  keywords[0] = "send";
  assert.ok(!finds("ship"));
});
