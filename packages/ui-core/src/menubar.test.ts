import assert from "node:assert/strict";
import { test } from "node:test";
import {
  clickMenubarName,
  highlightedSubmenuRow,
  menubarTabStop,
  openMenubarMenu,
  pressMenubarName,
} from "./menubar.ts";

const menus = [
  { id: "file", label: "File", items: [] },
  { id: "edit", label: "Edit", items: [] },
];

test("the Tab key stops at the name focused last, while the bar still has it", () => {
  assert.equal(menubarTabStop(menus, undefined), "file");
  assert.equal(menubarTabStop(menus, "edit"), "edit");
  assert.equal(menubarTabStop(menus, "gone"), "file");
  assert.equal(menubarTabStop([], "edit"), undefined);
});

test("the open menu is the one whose name opened the list", () => {
  assert.equal(openMenubarMenu(menus, "edit")?.label, "Edit");
  assert.equal(openMenubarMenu(menus, null), undefined);
});

test("a highlighted row that opens a submenu is found by its id, and another by the machine", () => {
  const recent = { id: "recent", label: "Recent", items: [{ id: "report", label: "Report" }] };
  const file = { id: "file", label: "File", items: [{ id: "new", label: "New" }, recent] };
  const row = "bar:file:recent:submenu:row";
  assert.equal(highlightedSubmenuRow("bar", file, row), row);
  assert.equal(highlightedSubmenuRow("bar", file, "new"), undefined);
  assert.equal(highlightedSubmenuRow("bar", file, null), undefined);
  assert.equal(highlightedSubmenuRow("bar", undefined, row), undefined);
});

/** The api of a machine with the menu `triggerValue` open, or none, and what is asked of it. */
function machine(triggerValue: string | null) {
  const asked: string[] = [];
  const api = {
    open: triggerValue !== null,
    triggerValue,
    highlightedValue: null,
    setOpen: (open: boolean) => asked.push(open ? "open" : "close"),
    setTriggerValue: (value: string | null) => asked.push(`menu ${value}`),
    setHighlightedValue: () => undefined,
  };
  return { api, asked };
}
// Node has no elements, which a press is asked for.
Object.assign(globalThis, { Element: Object });
const file = { id: "file", label: "File", items: [] };
const pointer = (pointerType: string) => ({
  pointerType,
  button: 0,
  ctrlKey: false,
  currentTarget: null,
});
/** A click, and whether it was handled, so that the machine leaves it. */
function click(detail: number) {
  const event = {
    detail,
    handled: false,
    preventDefault() {
      event.handled = true;
    },
  };
  return event;
}

test("a mouse opens a menu on the press, whose click then does nothing", () => {
  const { api, asked } = machine(null);
  assert.equal(pressMenubarName(pointer("mouse"), api, file), true);
  assert.deepEqual(asked, ["menu file", "open"]);
  const after = machine("file");
  const event = click(1);
  clickMenubarName(event, after.api, file, true);
  assert.equal(event.handled, true);
  assert.deepEqual(after.asked, []);
});

test("a touch opens nothing on the press, and its click is left to the machine", () => {
  const { api, asked } = machine(null);
  assert.equal(pressMenubarName(pointer("touch"), api, file), false);
  const event = click(1);
  clickMenubarName(event, api, file, false);
  assert.equal(event.handled, false);
  assert.deepEqual(asked, []);
});

test("a click on the name of the open menu closes it, with a pointer or without", () => {
  for (const [type, detail] of [
    ["mouse", 1],
    ["touch", 1],
    ["mouse", 0],
  ] as const) {
    const { api, asked } = machine("file");
    const opened = pressMenubarName(pointer(type), api, file);
    clickMenubarName(click(detail), api, file, opened);
    assert.deepEqual(asked, ["close"]);
  }
});
