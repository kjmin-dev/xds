import assert from "node:assert/strict";
import { test } from "node:test";
import { deletePinSlot, hasPinHole, pinSlots } from "./pin-input.ts";
test("code slots retain leading zeroes and holes while controlled owners echo changes", () => {
  assert.deepEqual(pinSlots("0123", 4), ["0", "1", "2", "3"]);
  assert.deepEqual(pinSlots("023", 4, ["0", "", "2", "3"]), ["0", "", "2", "3"]);
  assert.deepEqual(pinSlots("9876", 4, ["0", "", "2", "3"]), ["9", "8", "7", "6"]);
  assert.throws(() => pinSlots("", 0), RangeError);
  assert.throws(() => pinSlots("", 2.5), RangeError);
});
test("deleting a second middle cell compacts so trailing filled cells stay reachable", () => {
  assert.deepEqual(deletePinSlot(["0", "1", "2", "3"], 1), ["0", "", "2", "3"]);
  assert.deepEqual(deletePinSlot(["0", "", "2", "3"], 2), ["0", "", "3", ""]);
  assert.deepEqual(deletePinSlot(["0", "", "2", "3"], 0), ["", "2", "3", ""]);
  assert.deepEqual(deletePinSlot(["0", "", "2", "3"], 3), ["0", "", "2", ""]);
  assert.equal(hasPinHole(["0", "", "2", "3"]), true);
  assert.equal(hasPinHole(["0", "1", "", ""]), false);
});
