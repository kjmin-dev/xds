import assert from "node:assert/strict";
import { test } from "node:test";
import { stepDescribedBy, validateSteps } from "./steps.ts";

test("step completion is explicit and duplicate or missing destinations are rejected", () => {
  const props = {
    label: "Flow",
    steps: [
      { value: "a", label: "A" },
      { value: "b", label: "B" },
    ],
    value: "b",
  };
  assert.doesNotThrow(() => validateSteps(props));
  assert.doesNotThrow(() => validateSteps({ ...props, value: null }));
  assert.throws(() => validateSteps({ ...props, value: "missing" }), RangeError);
  assert.throws(
    () =>
      validateSteps({
        ...props,
        steps: [
          { value: "b", label: "B" },
          { value: "b", label: "B" },
        ],
      }),
    RangeError,
  );
  assert.equal(stepDescribedBy("s", 0, { value: "a", label: "A" }), undefined);
  assert.equal(
    stepDescribedBy("s", 1, {
      value: "b",
      label: "B",
      completed: true,
      description: "Details",
      error: "Fix this",
    }),
    "s-1-status s-1-description s-1-error",
  );
});
