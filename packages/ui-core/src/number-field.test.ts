import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_LABELS } from "./labels.ts";
import { numberFieldAria, numberFieldMachineProps } from "./number-field.ts";

test("numberFieldAria clears Zag's hardcoded English aria-roledescription", () => {
  const aria = numberFieldAria(2, { label: "Quantity", min: 0, max: 10 });
  assert.equal(aria.role, "spinbutton");
  assert.equal("aria-roledescription" in aria, true);
  assert.equal(aria["aria-roledescription"], undefined);
});

test("numberFieldMachineProps rejects non-finite value and defaultValue", () => {
  assert.throws(
    () => numberFieldMachineProps({ label: "Quantity", defaultValue: Number.NaN }, DEFAULT_LABELS),
    RangeError,
  );
  assert.throws(
    () =>
      numberFieldMachineProps(
        { label: "Quantity", value: Number.POSITIVE_INFINITY },
        DEFAULT_LABELS,
      ),
    RangeError,
  );
});
