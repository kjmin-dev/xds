import assert from "node:assert/strict";
import { test } from "node:test";
import { swipeButton, swipeKeeps, swipeOffset, swipeRest } from "./swipeRow.ts";

const sides = { leading: 80, trailing: 160 };

// behavior: SwipeableRow.followsFinger
test("the row goes with the finger as far as its actions reach, and stays past half of them", () => {
  assert.equal(swipeOffset(0, 30, sides), 30);
  assert.equal(swipeOffset(0, 300, sides), 80);
  assert.equal(swipeOffset(0, -300, sides), -160);
  // From where it was left open.
  assert.equal(swipeOffset(-160, 100, sides), -60);
  // A slow release, on either side of half the actions' width.
  assert.equal(swipeRest(41, 0, sides), 80);
  assert.equal(swipeRest(39, 0, sides), 0);
  assert.equal(swipeRest(-81, 100, sides), -160);
  assert.equal(swipeRest(-79, -100, sides), 0);
});

test("a flick opens the side it goes to, and one back closes the side that is open", () => {
  assert.equal(swipeRest(5, 900, sides), 80);
  assert.equal(swipeRest(-5, -900, sides), -160);
  assert.equal(swipeRest(-150, 900, sides), 0);
  assert.equal(swipeRest(75, -900, sides), 0);
});

test("a row without actions on a side does not go there", () => {
  const only = { leading: 0, trailing: 160 };
  assert.equal(swipeOffset(0, 50, only), 0);
  assert.equal(swipeRest(0, 900, only), 0);
  assert.equal(swipeKeeps(0, only), false);
  assert.equal(swipeKeeps(-81, only), true);
});

// behavior: SwipeableRow.offersActionsWithoutSwipe
test("each action is a named button to a screen reader, whether or not the row is open", () => {
  const done: string[] = [];
  const buttons = [
    { id: "pin", label: "Pin" },
    { id: "delete", label: "Delete" },
  ].map((action) => swipeButton(action, (id) => done.push(id)));
  assert.deepEqual(
    buttons.map((button) => [button.accessible, button.role, button["aria-label"]]),
    [
      [true, "button", "Pin"],
      [true, "button", "Delete"],
    ],
  );
  for (const { onPress } of buttons) onPress();
  assert.deepEqual(done, ["pin", "delete"]);
  // VoiceOver's press, which without a handler of its own is a touch on the row over the button.
  for (const { onAccessibilityTap } of buttons) onAccessibilityTap();
  assert.deepEqual(done, ["pin", "delete", "pin", "delete"]);
});
