import assert from "node:assert/strict";
import { test } from "node:test";
import { scrollOverflow } from "./scroll-area.ts";

const view = (scrollTop: number, scrollLeft: number) => ({
  scrollTop,
  scrollLeft,
  scrollWidth: 500,
  scrollHeight: 400,
  clientWidth: 200,
  clientHeight: 100,
});

test("the content reaches past each edge by what is left to scroll there", () => {
  assert.deepEqual(scrollOverflow(view(0, 0), false), { top: 0, right: 300, bottom: 300, left: 0 });
  assert.deepEqual(scrollOverflow(view(100, 50), false), {
    top: 100,
    right: 250,
    bottom: 200,
    left: 50,
  });
});

test("from right to left it starts at the right edge and scrolls to negative numbers", () => {
  assert.deepEqual(scrollOverflow(view(0, 0), true), { top: 0, right: 0, bottom: 300, left: 300 });
  assert.deepEqual(scrollOverflow(view(0, -300), true), {
    top: 0,
    right: 300,
    bottom: 300,
    left: 0,
  });
});

test("a rounding and a page that bounces past its end are none", () => {
  assert.deepEqual(scrollOverflow(view(300.6, -20), false), {
    top: 301,
    right: 320,
    bottom: 0,
    left: 0,
  });
  assert.equal(scrollOverflow(view(299.4, 0), false).bottom, 0);
});
