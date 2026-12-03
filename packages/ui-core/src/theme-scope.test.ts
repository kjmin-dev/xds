import assert from "node:assert/strict";
import { test } from "node:test";
import { readCssMs, readCssPx, underlayLayerStyle } from "./theme-scope.ts";

test("underlayLayerStyle extracts --layer-index from object and string styles", () => {
  assert.deepEqual(underlayLayerStyle({ "--layer-index": "2", position: "fixed" }), {
    "--layer-index": "2",
  });
  assert.deepEqual(underlayLayerStyle("position:fixed;--layer-index: 3;top:0"), {
    "--layer-index": "3",
  });
  assert.equal(underlayLayerStyle({ position: "fixed" }), undefined);
  assert.equal(underlayLayerStyle(undefined), undefined);
});

test("readCssPx and readCssMs fall back outside the browser", () => {
  assert.equal(readCssPx(null, "--acme-space-1", 4), 4);
  assert.equal(readCssMs(null, "--acme-motion-duration-toast", 4000), 4000);
});
