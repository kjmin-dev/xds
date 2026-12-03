import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultTheme } from "@acme/tokens";
import { themeWithFonts } from "./fonts.ts";

test("one family draws every type role, at the role's own weight", () => {
  const theme = themeWithFonts(defaultTheme, "Georgia");
  assert.equal(theme.typography.title.fontFamily, "Georgia");
  assert.equal(theme.typography.title.fontWeight, 700);
  assert.equal(theme.typography.body.fontFamily, "Georgia");
});

test("a family per weight draws each role in its weight's face, at the face's own weight", () => {
  const theme = themeWithFonts(defaultTheme, { regular: "Inter-Regular", bold: "Inter-Bold" });
  assert.equal(theme.typography.title.fontFamily, "Inter-Bold");
  assert.equal(theme.typography.title.fontWeight, 400);
  // A weight left out takes `regular`.
  assert.equal(theme.typography.heading.fontFamily, "Inter-Regular");
  assert.equal(theme.typography.body.fontFamily, "Inter-Regular");
});

test("the same theme and fonts give the same theme, so its styles are built once", () => {
  assert.equal(themeWithFonts(defaultTheme, "Georgia"), themeWithFonts(defaultTheme, "Georgia"));
  assert.notEqual(themeWithFonts(defaultTheme, "Georgia"), defaultTheme);
});
