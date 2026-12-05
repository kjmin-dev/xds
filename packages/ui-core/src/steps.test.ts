import assert from "node:assert/strict";
import { test } from "node:test";
import { stepsMachineProps } from "./steps.ts";
test("step completion is explicit and duplicate or missing destinations are rejected", () => {
  const props = {
    label: "Flow",
    steps: [
      { value: "a", label: "A" },
      { value: "b", label: "B" },
    ],
    value: "b",
  };
  assert.deepEqual(stepsMachineProps(props, "vertical").completedValues, []);
  assert.throws(() => stepsMachineProps({ ...props, value: "missing" }, "horizontal"), RangeError);
  assert.throws(
    () =>
      stepsMachineProps(
        {
          ...props,
          steps: [
            { value: "b", label: "B" },
            { value: "b", label: "B" },
          ],
        },
        "horizontal",
      ),
    RangeError,
  );
});
