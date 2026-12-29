import assert from "node:assert/strict";
import { test } from "node:test";
import { chooseMenuItem, firstMenuValue, type MenuItem } from "./menu.ts";

const item = (disabled = false) => ({ label: "Item", onSelect: () => {}, disabled });

test("the first item that can be chosen is named by its position", () => {
  assert.equal(firstMenuValue("menu", [item(), item()]), "0");
  assert.equal(firstMenuValue("menu", ["separator", item(true), item()]), "2");
  assert.equal(firstMenuValue("menu", [item(true), "separator"]), undefined);
});

test("a first item that opens a submenu is named by the id of its row", () => {
  const more: MenuItem = { label: "More", items: [item()] };
  assert.equal(firstMenuValue("menu", ["separator", more]), "menu:1:submenu:row");
  assert.equal(firstMenuValue("menu", [{ ...more, disabled: true }, item()]), "1");
});

test("choosing runs the item at the position, and nothing for one that opens a submenu", () => {
  const chosen: string[] = [];
  const act = (label: string): MenuItem => ({ label, onSelect: () => chosen.push(label) });
  const items = [act("Copy"), "separator", { label: "More", items: [act("Never")] }] as const;
  for (const value of ["0", "1", "2", "3"]) chooseMenuItem(items, value);
  assert.deepEqual(chosen, ["Copy"]);
});
