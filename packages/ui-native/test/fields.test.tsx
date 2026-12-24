// What a screen reader hears of each field: its label, the message under it, and what it holds.

import { describe, expect, test } from "@jest/globals";
import { screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import {
  ColorPicker,
  Combobox,
  DatePicker,
  DateRangePicker,
  DateTimePicker,
  FileUpload,
  NativeSelect,
  NumberField,
  PinInput,
  SearchField,
  Select,
  TagInput,
  TextField,
  TimePicker,
} from "../src/index.ts";
import { DEFAULT_LABELS } from "../src/labels.ts";
import { show } from "./said.tsx";

type Message = { description?: string; error?: string };

const nothing = () => {};
const fruits = [
  { value: "apple", label: "Apple" },
  { value: "banana", label: "Banana" },
];

/** Each field with a message under it, and what it says it holds. */
const FIELDS: Record<string, { field: (message: Message) => ReactElement; value?: string }> = {
  TextField: {
    field: (message) => <TextField label="Fruit" value="" onChange={nothing} {...message} />,
  },
  NumberField: {
    field: (message) => <NumberField label="Fruit" value={3} onChange={nothing} {...message} />,
  },
  PinInput: {
    field: (message) => <PinInput label="Fruit" value="" onChange={nothing} {...message} />,
  },
  TagInput: { field: (message) => <TagInput label="Fruit" {...message} /> },
  Select: {
    field: (message) => (
      <Select label="Fruit" options={fruits} value="apple" onChange={nothing} {...message} />
    ),
    value: "Apple",
  },
  Combobox: {
    field: (message) => (
      <Combobox label="Fruit" options={fruits} value="apple" onChange={nothing} {...message} />
    ),
    value: "Apple",
  },
  DatePicker: {
    field: (message) => (
      <DatePicker label="Fruit" value="2026-03-10" onChange={nothing} {...message} />
    ),
  },
  DateRangePicker: {
    field: (message) => (
      <DateRangePicker
        label="Fruit"
        value={{ start: "2026-03-10", end: "2026-03-12" }}
        onChange={nothing}
        {...message}
      />
    ),
  },
  TimePicker: {
    field: (message) => <TimePicker label="Fruit" value="09:00" onChange={nothing} {...message} />,
  },
  ColorPicker: { field: (message) => <ColorPicker label="Fruit" {...message} /> },
  FileUpload: { field: (message) => <FileUpload label="Fruit" files={[]} {...message} /> },
};

/** What is said after the name of whatever is named `name`: a tag's group has the field's name too. */
const hints = (name: string | RegExp) =>
  screen.getAllByLabelText(name).map(({ props }) => props.accessibilityHint as unknown);

describe("a field says its label and the message under it", () => {
  for (const [name, { field, value }] of Object.entries(FIELDS)) {
    test(name, async () => {
      await show(field({ description: "Fresh" }), DEFAULT_LABELS);
      expect(hints(/Fruit/)).toContain("Fresh");
      if (value !== undefined) {
        expect(screen.getByLabelText("Fruit").props.accessibilityValue).toMatchObject({
          text: value,
        });
      }
      await screen.unmount();

      // The error takes the place of the help, as it does under the field.
      await show(field({ description: "Fresh", error: "Required" }), DEFAULT_LABELS);
      expect(hints(/Fruit/)).toContain("Required");
      expect(hints(/Fruit/)).not.toContain("Fresh");
    });
  }

  test("NativeSelect", async () => {
    await show(
      <NativeSelect
        label="Fruit"
        options={fruits}
        value="apple"
        onChange={nothing}
        error="Required"
      />,
      DEFAULT_LABELS,
    );
    const { props } = screen.getByLabelText("Fruit");
    expect([props.accessibilityHint, props.accessibilityValue?.text]).toEqual([
      "Required",
      "Apple",
    ]);
  });

  test("SearchField, which does not show its label", async () => {
    await show(<SearchField label="Fruit" value="" onChange={nothing} />, DEFAULT_LABELS);
    expect(screen.getByLabelText("Fruit")).toBeTruthy();
    expect(screen.queryByText("Fruit")).toBeNull();
  });

  test("DateTimePicker, of both its fields", async () => {
    await show(
      <DateTimePicker
        label="Fruit"
        value="2026-03-10T09:00"
        description="Fresh"
        error="Required"
      />,
      DEFAULT_LABELS,
    );
    expect([...hints(/Fruit date/), ...hints(/Fruit time/)]).toEqual(["Required", "Required"]);
  });
});
