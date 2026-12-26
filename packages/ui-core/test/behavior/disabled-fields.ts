import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";

const submitted = () =>
  [...new Set(new FormData(document.querySelector("form") ?? undefined).keys())].sort();

/** The names the fields of the scenario are given, each its component's. */
const NAMES = [
  "Checkbox",
  "CheckboxGroup",
  "ColorPicker",
  "Combobox",
  "Combobox of several",
  "DatePicker",
  "DateRangePicker end",
  "DateRangePicker start",
  "FileUpload",
  "NumberField",
  "PinInput",
  "RadioGroup",
  "Rating",
  "Select",
  "Slider",
  "TextField",
  "TimePicker",
  "ToggleGroup",
];

export function describeDisabledFields(mount: Mount) {
  describe("Disabled fields", () => {
    // behavior: Combobox.omitsDisabledValue
    // behavior: DatePicker.omitsDisabledValue
    // behavior: DateRangePicker.omitsDisabledValue
    // behavior: TimePicker.omitsDisabledValue
    // behavior: ToggleGroup.omitsDisabledValue
    test("a form submits none of them, and all once they are enabled", async () => {
      await mount("disabled-fields");
      await expect.element(page.getByRole("textbox", { name: "TextField" })).toBeDisabled();
      expect(submitted()).toEqual([]);
      await page.getByRole("button", { name: "Enable" }).click();
      await expect.poll(submitted).toEqual(NAMES);
    });
  });
}
