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

test("the words of a query are found in any order, and a command by its name comes first", () => {
  const commands: CommandPaletteItem[] = [
    { id: "board", label: "Open board", description: "See every issue" },
    { id: "reissue", label: "Reissue invoice" },
    { id: "new", label: "New issue" },
    { id: "issue", label: "Issue templates" },
    { id: "theme", label: "Set color theme", keywords: ["dark"] },
  ];
  const ids = (query: string) => filterCommands(commands, query).map(({ id }) => id);
  assert.deepEqual(ids("set theme"), ["theme"]);
  assert.deepEqual(ids("theme  set"), ["theme"]);
  // Words of the label and of the keywords together.
  assert.deepEqual(ids("dark color"), ["theme"]);
  assert.deepEqual(ids("set issue"), []);
  // The label starts with it, a word of the label does, the label holds it, another text does.
  assert.deepEqual(ids("issue"), ["issue", "new", "reissue", "board"]);
  assert.deepEqual(ids("iss"), ["issue", "new", "reissue", "board"]);
});

test("the group of the best answer is listed first", () => {
  const commands: CommandPaletteItem[] = [
    { id: "log", label: "Open log", description: "Of every deploy", group: "Files" },
    { id: "deploy", label: "Deploy", group: "Ops" },
    { id: "undeploy", label: "Undeploy", group: "Files" },
  ];
  const ids = (query: string) => filterCommands(commands, query).map(({ id }) => id);
  assert.deepEqual(ids("deploy"), ["deploy", "undeploy", "log"]);
  assert.deepEqual(ids(""), ["log", "undeploy", "deploy"]);
});

test("a word of Hangul is found as it is composed", () => {
  const commands: CommandPaletteItem[] = [
    { id: "settings", label: "알림 설정" },
    { id: "theme", label: "테마 바꾸기" },
  ];
  const ids = (query: string) => filterCommands(commands, query).map(({ id }) => id);
  assert.deepEqual(ids("서"), ["settings"]);
  assert.deepEqual(ids("설정 알림"), ["settings"]);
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
