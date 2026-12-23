import assert from "node:assert/strict";
import { test } from "node:test";
import { copyConfirmation, copyFace } from "./copyConfirmation.ts";

// behavior: CopyButton.confirmsCopy
test("a press shows that the value was copied, for the duration and from the last press", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const own = { label: "Copy", icon: "copy" };
  const done = { label: "Copied", icon: "check" };
  let face = copyFace(false, own, done);
  const confirmation = copyConfirmation((copied) => {
    face = copyFace(copied, own, done);
  });
  assert.deepEqual(face, own);
  confirmation.copied(500);
  assert.deepEqual(face, done);
  t.mock.timers.tick(400);
  confirmation.copied(500);
  t.mock.timers.tick(499);
  assert.deepEqual(face, done, "the second press starts the time over");
  t.mock.timers.tick(1);
  assert.deepEqual(face, own);

  confirmation.copied(500);
  confirmation.stop();
  t.mock.timers.tick(1000);
  assert.deepEqual(face, done, "a button that is gone is told nothing more");
});
