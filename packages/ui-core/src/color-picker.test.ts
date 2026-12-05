import assert from "node:assert/strict";
import test from "node:test";
import { hexHsv, hsvHex, normalizeHex } from "@acme/tokens";
test("opaque sRGB hex and HSV agree at channel boundaries and on gray", () => {
  for (const hex of ["#000000", "#FFFFFF", "#FF0000", "#00FF00", "#0000FF", "#808080", "#12ABEF"]) {
    assert.equal(hsvHex(hexHsv(hex)), hex);
  }
  assert.equal(normalizeHex(" #aB0 "), "#AABB00");
  assert.equal(normalizeHex("#1234"), undefined);
  assert.equal(normalizeHex("#GG8800"), undefined);
  assert.equal(hsvHex({ h: Infinity, s: NaN, v: 2 }), "#FFFFFF");
  assert.equal(hsvHex({ h: -120, s: 1, v: 1 }), "#0000FF");
});
