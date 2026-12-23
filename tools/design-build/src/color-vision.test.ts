import assert from "node:assert/strict";
import { test } from "node:test";
import { distances } from "./color-vision.ts";
import type { Rgba } from "./model.ts";

const rgb = (hex: number): Rgba => ({
  r: hex >> 16,
  g: (hex >> 8) & 255,
  b: hex & 255,
  a: 1,
});

test("a color is no distance from itself in any vision", () => {
  for (const apart of Object.values(distances(rgb(0x1f69bd), rgb(0x1f69bd)))) {
    assert.equal(apart, 0);
  }
});

test("finds the brown and the red that protanopia sees as one", () => {
  // The fourth and fifth chart colors before they were chosen for this check.
  const { protanopia = 0, typical = 0 } = distances(rgb(0xb54708), rgb(0xd92d20));
  assert.ok(protanopia < 2, `${protanopia}`);
  assert.ok(typical > 7, `${typical}`);
});

test("black and white are as far apart as two grays can be, in every vision", () => {
  for (const apart of Object.values(distances(rgb(0x000000), rgb(0xffffff)))) {
    assert.ok(Math.abs(apart - 100) < 0.5, `${apart}`);
  }
});
