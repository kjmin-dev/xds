import assert from "node:assert/strict";
import { test } from "node:test";
import { edgeScroll, scrollStep } from "./edgeScroll.ts";
import { dropIndex, movedIds, movedOrder, nextPlace, rowTops } from "./sortableDrag.ts";

// Rows of different heights, 8 apart.
const heights = [60, 40, 80, 60];
const places = heights.map((height, index) => ({
  top: heights.slice(0, index).reduce((sum, each) => sum + each + 8, 0),
  height,
}));
const ids = ["a", "b", "c", "d"];

const free = [false, false, false, false];

// behavior: SortableList.dragsToReorder
test("a row dragged past the middle of others takes their place, and they make room for it", () => {
  // The first row's lower edge passes the middle of the second, then of the third.
  assert.equal(dropIndex(places, 0, 27), 0);
  assert.equal(dropIndex(places, 0, 29), 1);
  assert.equal(dropIndex(places, 0, 100), 2);
  assert.equal(dropIndex(places, 0, 9000), 3);
  assert.equal(dropIndex(places, 3, -9000), 0);
  assert.deepEqual(movedIds(ids, movedOrder(free, 0, 2)), ["b", "c", "a", "d"]);
  assert.deepEqual(movedIds(ids, movedOrder(free, 3, 1)), ["a", "d", "b", "c"]);
  // Drawn as they lie once the app has put them in the new order.
  assert.deepEqual(rowTops(places, movedOrder(free, 0, 2)), [136, 0, 48, 204]);
  // Let go where it was.
  assert.equal(movedIds(ids, movedOrder(free, 2, 2)), undefined);
});

test("a disabled row keeps its place, and the others change places around it", () => {
  const fixed = [false, false, true, false];
  const around = places.map((place, index) => ({ ...place, fixed: fixed[index] === true }));
  // Over the disabled row there is no place to take: the one before it, then the one after.
  assert.equal(dropIndex(around, 0, 100), 1);
  assert.equal(dropIndex(around, 0, 9000), 3);
  assert.equal(dropIndex(around, 3, -9000), 0);
  for (const from of [0, 1, 3]) {
    for (const to of [0, 1, 3]) {
      const order = movedOrder(fixed, from, to);
      assert.equal(order[2], 2);
      assert.equal(order[to], from);
      assert.deepEqual(
        order.toSorted((a, b) => a - b),
        [0, 1, 2, 3],
      );
    }
  }
  assert.deepEqual(movedIds(ids, movedOrder(fixed, 0, 3)), ["b", "d", "c", "a"]);
  // Not itself, and not to its place.
  assert.equal(movedIds(ids, movedOrder(fixed, 2, 0)), undefined);
  assert.equal(movedIds(ids, movedOrder(fixed, 0, 2)), undefined);
});

// behavior: SortableList.movesWithButtons
test("a button moves a row by one place, past a disabled row and not past either end", () => {
  assert.equal(nextPlace(free, 1, -1), 0);
  assert.equal(nextPlace(free, 1, 1), 2);
  assert.equal(nextPlace(free, 0, -1), undefined);
  assert.equal(nextPlace(free, 3, 1), undefined);
  assert.equal(nextPlace([false, true, true, false], 0, 1), 3);
  assert.equal(nextPlace([true, false, false, true], 1, -1), undefined);
  assert.equal(nextPlace([true, false, false, true], 2, 1), undefined);
  assert.deepEqual(movedIds(ids, movedOrder(free, 1, 0)), ["b", "a", "c", "d"]);
});

test("the page scrolls with the finger near an edge, faster the nearer it is", () => {
  assert.equal(edgeScroll(400, 100, 700), 0);
  const [near, nearer] = [edgeScroll(690, 100, 700), edgeScroll(699, 100, 700)];
  assert.ok(near > 0 && nearer > near);
  assert.ok(edgeScroll(110, 100, 700) < 0);
  // Past the edge it goes no faster than at it.
  assert.equal(edgeScroll(900, 100, 700), edgeScroll(700, 100, 700));
  assert.equal(edgeScroll(50, 100, 100), 0);
});

test("a page scrolls as far as it goes, and one resting outside of that is left there", () => {
  assert.equal(scrollStep(100, 10, 105), 105);
  assert.equal(scrollStep(5, -10, 105), 0);
  // Under a bar the page has an inset for, or past its end.
  for (const top of [-54, 130]) assert.equal(scrollStep(top, 0, 105), top);
  assert.equal(scrollStep(-54, -10, 105), -54);
  assert.equal(scrollStep(130, 10, 105), 130);
});
