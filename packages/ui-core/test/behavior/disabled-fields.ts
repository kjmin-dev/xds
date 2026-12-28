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
  "DateTimePicker",
  "FileUpload",
  "NativeSelect",
  "NumberField",
  "PinInput",
  "RadioGroup",
  "Rating",
  "SearchField",
  "Select",
  "Slider",
  "Switch",
  "TagInput",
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
      const form = document.querySelector("form") ?? undefined;
      // A tag each, a moment as the picker reports it, and a switch as a checkbox.
      expect(new FormData(form).getAll("TagInput")).toEqual(["one", "two"]);
      expect(new FormData(form).get("DateTimePicker")).toBe("2026-03-10T09:30");
      expect(new FormData(form).get("Switch")).toBe("on");
    });
  });
}
