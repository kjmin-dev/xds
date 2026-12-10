import assert from "node:assert/strict";
import { test } from "node:test";
import { TAB_SELECTOR, tabStopIndex, tabsClass } from "./tabs.ts";

test("tabsClass adds the full-width modifier only when requested", () => {
  assert.equal(tabsClass(false), "acme-tabs");
  assert.equal(tabsClass(true), "acme-tabs acme-tabs--full-width");
});

test("tabStopIndex keeps focus on the focused tab when present and falls back otherwise", () => {
  assert.equal(tabStopIndex(null, "a", 0), 0);
  assert.equal(tabStopIndex(null, "b", -1), -1);
  assert.equal(tabStopIndex("b", "b", -1), 0);
  assert.equal(tabStopIndex("b", "a", 0), -1);
  assert.equal(TAB_SELECTOR, '[role="tab"]');
});
