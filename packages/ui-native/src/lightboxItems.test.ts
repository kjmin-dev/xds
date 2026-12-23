import assert from "node:assert/strict";
import { test } from "node:test";
import { itemStep } from "./lightboxItems.ts";

// behavior: Lightbox.navigates
test("a viewer goes from item to item and stops at both ends", () => {
  assert.equal(itemStep(0, 1, 3), 1);
  assert.equal(itemStep(2, -1, 3), 1);
  assert.equal(itemStep(0, -1, 3), undefined);
  assert.equal(itemStep(2, 1, 3), undefined);
});
