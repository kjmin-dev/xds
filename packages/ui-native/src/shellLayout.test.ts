import assert from "node:assert/strict";
import { test } from "node:test";
import { drawerClosers, shellInsets, shellParts, sizeClassOf } from "./shellLayout.ts";

const all = { sidebar: true, navigationRail: true, tabBar: true, drawer: true };

// behavior: AppShell.adaptsToWidth
test("a shell's width gives its size class, and that the navigation it draws", () => {
  assert.deepEqual([320, 599, 600, 839, 840, 1200].map(sizeClassOf), [
    "compact",
    "compact",
    "medium",
    "medium",
    "expanded",
    "expanded",
  ]);
  assert.deepEqual(shellParts("compact", all), {
    beside: undefined,
    tabBar: true,
    drawer: "drawer",
  });
  assert.equal(shellParts("medium", all).beside, "navigationRail");
  assert.equal(shellParts("expanded", all).beside, "sidebar");
  assert.equal(shellParts("expanded", all).tabBar, false);
});

test("a shell given one kind of navigation has it at every size", () => {
  const none = { sidebar: false, navigationRail: false, tabBar: false, drawer: false };
  assert.equal(shellParts("medium", { ...none, sidebar: true }).beside, "sidebar");
  assert.equal(shellParts("expanded", { ...none, navigationRail: true }).beside, "navigationRail");
  assert.equal(shellParts("expanded", { ...none, tabBar: true }).tabBar, true);
  // A compact one has no room for the sidebar beside its content, and offers it in the drawer.
  assert.equal(shellParts("compact", { ...none, sidebar: true }).drawer, "sidebar");
  assert.equal(shellParts("compact", { ...none, sidebar: true, tabBar: true }).drawer, undefined);
  assert.equal(shellParts("medium", { ...none, sidebar: true }).drawer, undefined);
});

// behavior: AppShell.drawerIsModal
test("a press beside the drawer, the back button and a screen reader's gesture each close it", () => {
  const asked: boolean[] = [];
  const { scrim, window, panel } = drawerClosers((open) => asked.push(open));
  scrim.onPress();
  window.onRequestClose();
  panel.onAccessibilityEscape();
  assert.deepEqual(asked, [false, false, false]);
  assert.doesNotThrow(() => drawerClosers(undefined).scrim.onPress());
});

test("a shell keeps clear of what covers its edges, and of no more", () => {
  const insets = { top: 59, right: 0, bottom: 34, left: 0 };
  const window = { width: 390, height: 844 };
  const full = { x: 0, y: 0, width: 390, height: 844 };
  assert.deepEqual(shellInsets(insets, full, window), insets);
  // Inside an app's own safe area, or lower on a page.
  const none = { top: 0, right: 0, bottom: 0, left: 0 };
  assert.deepEqual(shellInsets(insets, { ...full, y: 59, height: 751 }, window), none);
  assert.deepEqual(shellInsets(insets, { ...full, y: 300, height: 200 }, window), none);
  // Partly under the status bar, and scrolled past the top of the window.
  assert.equal(shellInsets(insets, { ...full, y: 20 }, window).top, 39);
  assert.equal(shellInsets(insets, { ...full, y: -400 }, window).top, 59);
});
