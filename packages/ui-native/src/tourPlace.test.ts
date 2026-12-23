import assert from "node:assert/strict";
import { test } from "node:test";
import {
  focusesCard,
  litBox,
  placeCard,
  sameBox,
  scrimPath,
  scrollToShow,
  TargetNames,
} from "./tourPlace.ts";

const within = { x: 16, y: 60, width: 360, height: 700 };
const card = { width: 300, height: 200 };
const inside = ({ x, y }: { x: number; y: number }) =>
  x >= within.x &&
  y >= within.y &&
  x + card.width <= within.x + within.width &&
  y + card.height <= within.y + within.height;

// behavior: Tour.pointsAtTarget
test("the card is beside the target, on the side with room, and always on the screen", () => {
  const near = (y: number) => ({ x: 100, y, width: 80, height: 40 });
  assert.deepEqual(placeCard(card, within, near(100), 8), { x: 16, y: 148, side: "below" });
  assert.deepEqual(placeCard(card, within, near(600), 8), { x: 16, y: 392, side: "above" });
  // Near an edge it stays inside it.
  for (const x of [-20, 0, 340]) {
    for (const y of [20, 300, 730]) {
      assert.ok(inside(placeCard(card, within, { x, y, width: 60, height: 40 }, 8)));
    }
  }
  // Without room on either side it covers as little as it can of a target as tall as the screen.
  const tall = placeCard(card, within, { x: 0, y: 100, width: 390, height: 560 }, 8);
  assert.equal(tall.side, "below");
  assert.ok(inside(tall));
  // No target, or one that is not on the screen.
  assert.deepEqual(placeCard(card, within, undefined, 8), { x: 46, y: 310, side: "middle" });
});

test("a target out of sight is scrolled to the middle, and one in sight stays", () => {
  assert.equal(scrollToShow(100, 40, 600), 0);
  assert.equal(scrollToShow(900, 40, 600), 620);
  assert.equal(scrollToShow(-300, 40, 600), -580);
  // One at the edge is not all in sight. One longer than the view shows its start.
  assert.equal(scrollToShow(580, 40, 600), 300);
  assert.equal(scrollToShow(900, 800, 600), 900);
});

// behavior: Tour.movesFocus
test("the focus goes to the card once for each step, when the card is in its place", () => {
  assert.equal(focusesCard(undefined, "one", false), false);
  assert.equal(focusesCard(undefined, "one", true), true);
  assert.equal(focusesCard("one", "one", true), false);
  assert.equal(focusesCard("one", "two", false), false);
  assert.equal(focusesCard("one", "two", true), true);
});

test("a name is that of the last part given it, for as long as it is drawn", () => {
  const names = new TargetNames<string>();
  assert.equal(names.find("save"), undefined);
  const removeFirst = names.add("save", "page");
  const removeSecond = names.add("save", "sheet");
  assert.equal(names.find("save"), "sheet");
  removeFirst();
  assert.equal(names.find("save"), "sheet");
  removeSecond();
  assert.equal(names.find("save"), undefined);
  assert.equal(names.find(undefined), undefined);
});

test("the scrim has a hole where the target is, with corners no rounder than it is", () => {
  const screen = { width: 400, height: 800 };
  assert.equal(scrimPath(screen, undefined, 10), "M0 0H400V800H0Z");
  const lit = litBox({ x: 50, y: 60, width: 100, height: 12 }, 4);
  assert.deepEqual(lit, { x: 46, y: 56, width: 108, height: 20 });
  assert.match(scrimPath(screen, lit, 10), /^M0 0H400V800H0ZM56 56h88a10 10 .*Z$/);
  assert.match(scrimPath(screen, { ...lit, height: 8 }, 10), /M50 56h100a4 4 /);
});

test("a target that has not moved is not drawn again", () => {
  const box = { x: 1, y: 2, width: 3, height: 4 };
  assert.equal(sameBox(box, { ...box, x: 1.3 }), true);
  assert.equal(sameBox(box, { ...box, y: 3 }), false);
  assert.equal(sameBox(undefined, undefined), true);
  assert.equal(sameBox(box, undefined), false);
});
