import assert from "node:assert/strict";
import { test } from "node:test";
import {
  carouselPages,
  restingSlide,
  sameLayout,
  slideIndex,
  slideOffset,
} from "./carouselPages.ts";

const plain = { count: 3, loop: false, rtl: false, width: 320 };
const looped = { ...plain, loop: true };

test("carouselPages lays the slides from the left, with a loop's copies at both ends", () => {
  assert.deepEqual(carouselPages(plain), [
    { slide: 0, index: 0 },
    { slide: 1, index: 1 },
    { slide: 2, index: 2 },
  ]);
  assert.deepEqual(carouselPages(looped), [
    { slide: -1, index: 2 },
    { slide: 0, index: 0 },
    { slide: 1, index: 1 },
    { slide: 2, index: 2 },
    { slide: 3, index: 0 },
  ]);
  assert.deepEqual(carouselPages({ ...looped, rtl: true }), [
    { slide: 3, index: 0 },
    { slide: 2, index: 2 },
    { slide: 1, index: 1 },
    { slide: 0, index: 0 },
    { slide: -1, index: 2 },
  ]);
  // One slide has no other end to loop to, and no slides draw no pages.
  assert.deepEqual(carouselPages({ count: 1, loop: true, rtl: false }), [{ slide: 0, index: 0 }]);
  assert.deepEqual(carouselPages({ count: 0, loop: true, rtl: false }), []);
});

test("slideOffset is where a slide's own page starts", () => {
  assert.equal(slideOffset(0, plain), 0);
  assert.equal(slideOffset(2, plain), 640);
  assert.equal(slideOffset(0, looped), 320);
  assert.equal(slideOffset(2, looped), 960);
  assert.equal(slideOffset(0, { ...plain, rtl: true }), 640);
  assert.equal(slideOffset(0, { ...looped, rtl: true }), 960);
});

test("restingSlide is the slide of the page a scroll stopped on, however it started", () => {
  assert.equal(restingSlide(320, plain), 1);
  assert.equal(restingSlide(640, plain), 2);
  assert.equal(restingSlide(0, looped), -1);
  assert.equal(restingSlide(320, looped), 0);
  assert.equal(restingSlide(1280, looped), 3);
  assert.equal(restingSlide(0, { ...plain, rtl: true }), 2);
  assert.equal(restingSlide(1280, { ...looped, rtl: true }), -1);
  // Each slide's own page gives the slide back.
  for (const layout of [plain, looped, { ...plain, rtl: true }, { ...looped, rtl: true }])
    for (const index of [0, 1, 2])
      assert.equal(restingSlide(slideOffset(index, layout), layout), index);
});

test("restingSlide takes a page's edge within a point, and nothing between two pages", () => {
  assert.equal(restingSlide(320.4, plain), 1);
  assert.equal(restingSlide(319, plain), 1);
  assert.equal(restingSlide(318.9, plain), undefined);
  assert.equal(restingSlide(160, plain), undefined);
  assert.equal(restingSlide(500, plain), undefined);
});

test("restingSlide gives nothing outside the pages or before the carousel is measured", () => {
  assert.equal(restingSlide(-320, plain), undefined);
  assert.equal(restingSlide(960, plain), undefined);
  assert.equal(restingSlide(0, { ...plain, width: 0 }), undefined);
  assert.equal(restingSlide(0, { ...plain, count: 0 }), undefined);
});

test("sameLayout tells a change of slide from pages that moved", () => {
  assert.equal(sameLayout(plain, { ...plain }), true);
  assert.equal(sameLayout(plain, { ...plain, width: 568 }), false);
  assert.equal(sameLayout(plain, { ...plain, count: 4 }), false);
  assert.equal(sameLayout(plain, looped), false);
  assert.equal(sameLayout(plain, { ...plain, rtl: true }), false);
});

test("slideIndex wraps past either end of a loop and stops at the ends otherwise", () => {
  assert.equal(slideIndex(-1, 3, true), 2);
  assert.equal(slideIndex(3, 3, true), 0);
  assert.equal(slideIndex(1, 3, true), 1);
  assert.equal(slideIndex(-1, 3, false), 0);
  assert.equal(slideIndex(3, 3, false), 2);
  assert.equal(slideIndex(4, 0, true), 0);
});
