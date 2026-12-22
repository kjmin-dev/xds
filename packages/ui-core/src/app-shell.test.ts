import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { appShellDrawer, appShellNavigation, appShellSizeClass } from "./app-shell.ts";

const none = { sidebar: false, navigationRail: false, tabBar: false, drawer: false };
const all = { sidebar: true, navigationRail: true, tabBar: true, drawer: true };

test("the widths of a size class are those the stylesheet draws it at", () => {
  const css = readFileSync(join(import.meta.dirname, "styles/components/app-shell.css"), "utf8");
  const widths = [...css.matchAll(/@container acme-app-shell \(([^)]+)\)/g)].map((it) => it[1]);
  assert.deepEqual(widths, ["width < 600px", "600px <= width < 840px", "width >= 840px"]);
  assert.deepEqual([320, 599.9, 600, 839.9, 840].map(appShellSizeClass), [
    "compact",
    "compact",
    "medium",
    "medium",
    "expanded",
  ]);
});

test("each size class shows one navigation, the one that suits it or the closest there is", () => {
  assert.deepEqual(appShellNavigation(all), {
    sidebar: "expanded",
    navigationRail: "medium",
    tabBar: "compact",
  });
  assert.equal(appShellNavigation({ ...none, sidebar: true }).sidebar, "medium expanded");
  assert.equal(
    appShellNavigation({ ...none, navigationRail: true }).navigationRail,
    "medium expanded",
  );
  assert.equal(appShellNavigation({ ...none, tabBar: true }).tabBar, "compact medium expanded");
});

test("the drawer holds the app's own, or the sidebar a compact shell has no other place for", () => {
  assert.equal(appShellDrawer("expanded", all), "drawer");
  assert.equal(appShellDrawer("compact", { ...none, sidebar: true }), "sidebar");
  assert.equal(appShellDrawer("medium", { ...none, sidebar: true }), undefined);
  assert.equal(appShellDrawer("compact", { ...none, sidebar: true, tabBar: true }), undefined);
  assert.equal(appShellDrawer(undefined, { ...none, sidebar: true }), undefined);
});
