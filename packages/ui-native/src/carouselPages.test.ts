import assert from "node:assert/strict";
import { test } from "node:test";
import {
  type CarouselMoves,
  carouselPages,
  restingSlide,
  sameLayout,
  slideIndex,
  slideOffset,
  startDrag,
  startMomentum,
  startOwnMove,
  stopIsTurn,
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

const still = (): CarouselMoves => ({ stopped: undefined, own: [] });

test("a stop no drag led to is a person's turn, each time it is on another page", () => {
  // VoiceOver's scroll gesture: iOS tells the end of the move, and nothing before it.
  const moves = still();
  assert.equal(stopIsTurn(moves, 1), true);
  // The carousel follows to the page it is already on, which reports nothing.
  startOwnMove(moves, 1);
  assert.equal(stopIsTurn(moves, 0), true);
  startOwnMove(moves, 0);
  assert.equal(stopIsTurn(moves, 1), true);
});

test("the second report of one stop is not another turn, and a later stop there is", () => {
  // A paged swipe on Android.
  const moves = still();
  startDrag(moves);
  startMomentum(moves);
  startMomentum(moves);
  assert.equal(stopIsTurn(moves, 1), true);
  // The owner kept its index, and the carousel goes back.
  startOwnMove(moves, 0);
  assert.equal(stopIsTurn(moves, 1), false);
  startMomentum(moves);
  assert.equal(stopIsTurn(moves, 0), false);
  startMomentum(moves);
  assert.equal(stopIsTurn(moves, 1), true);
});

test("the carousel's own moves are not turns, even one told after the next began", () => {
  const moves = still();
  startOwnMove(moves, 1);
  startOwnMove(moves, 2);
  assert.equal(stopIsTurn(moves, 1), false);
  assert.equal(stopIsTurn(moves, 2), false);
  assert.equal(stopIsTurn(moves, 1), true);
});

test("an own move cut short by the next does not hide a later turn to its page", () => {
  const moves = still();
  for (const slide of [1, 2, 1]) startOwnMove(moves, slide);
  // Only the last move tells its end.
  assert.equal(stopIsTurn(moves, 1), false);
  assert.equal(stopIsTurn(moves, 2), true);
  // One that a finger cut short is over as well.
  startOwnMove(moves, 0);
  startDrag(moves);
  assert.equal(stopIsTurn(moves, 0), true);
});

test("a turn is seen after own moves whose end is never told", () => {
  // With less motion Android moves at once and says nothing, so the carousel marks nothing: the
  // last stop it knows of is from before, until the scroll view starts to move.
  const moves = still();
  startMomentum(moves);
  assert.equal(stopIsTurn(moves, 1), true);
  startMomentum(moves);
  assert.equal(stopIsTurn(moves, 1), true);
});

test("a loop's copy is a turn once, and the jump to the slide it copies is none", () => {
  const moves = still();
  assert.equal(stopIsTurn(moves, 3), true);
  startOwnMove(moves, 0);
  assert.equal(stopIsTurn(moves, 3), false);
  assert.equal(stopIsTurn(moves, 0), false);
  assert.equal(stopIsTurn(moves, -1), true);
});
