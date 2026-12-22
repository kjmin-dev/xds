import assert from "node:assert/strict";
import { test } from "node:test";
import { clampLightboxIndex } from "./lightbox.ts";

test("an index outside the items is the first or the last", () => {
  assert.deepEqual(
    [undefined, -2, 1, 7].map((index) => clampLightboxIndex(index, 3)),
    [0, 0, 1, 2],
  );
  assert.equal(clampLightboxIndex(1, 0), 0);
});
