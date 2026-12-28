import { builder, type Screen } from "../../src/preview/model.ts";

const OPTIONS = [
  { value: "a", label: "A" },
  { value: "b", label: "B" },
] as const;

/** Every field that a form submits by a name of the app's, each with a value, and all disabled. */
export function disabledFields(): Screen {
  const { ui, el, screen } = builder<{ disabled: boolean }>();
  const disabled = (state: { disabled: boolean }) => state.disabled;
  const day = "2026-03-10";
  const keep = () => undefined;
  return screen({ disabled: true }, [
    ui.Button({ onPress: () => ({ disabled: false }) }, "Enable"),
    el(
      "form",
      {},
      // keep-sorted start block=yes
      ui.Checkbox({ label: "Checkbox", name: "Checkbox", defaultChecked: true, disabled }),
      ui.CheckboxGroup({
        label: "CheckboxGroup",
        name: "CheckboxGroup",
        options: OPTIONS,
        defaultValues: ["a"],
        disabled,
      }),
      ui.ColorPicker({ label: "ColorPicker", name: "ColorPicker", value: "#336699", disabled }),
      ui.Combobox({
        label: "Combobox of several",
        name: "Combobox of several",
        options: OPTIONS,
        multiple: true,
        defaultValues: ["a", "b"],
        disabled,
      }),
      ui.Combobox({
        label: "Combobox",
        name: "Combobox",
        options: OPTIONS,
        defaultValue: "a",
        disabled,
      }),
      ui.DatePicker({
        label: "DatePicker",
        name: "DatePicker",
        value: day,
        onChange: keep,
        disabled,
      }),
      ui.DateRangePicker({
        label: "DateRangePicker",
        startName: "DateRangePicker start",
        endName: "DateRangePicker end",
        value: { start: day, end: "2026-03-14" },
        onChange: keep,
        disabled,
      }),
      ui.DateTimePicker({
        label: "DateTimePicker",
        name: "DateTimePicker",
        defaultValue: `${day}T09:30`,
        disabled,
      }),
      ui.FileUpload({ label: "FileUpload", name: "FileUpload", disabled }),
      ui.NativeSelect({
        label: "NativeSelect",
        name: "NativeSelect",
        options: OPTIONS,
        disabled,
      }),
      ui.NumberField({ label: "NumberField", name: "NumberField", defaultValue: 3, disabled }),
      ui.PinInput({ label: "PinInput", name: "PinInput", defaultValue: "123456", disabled }),
      ui.RadioGroup({
        label: "RadioGroup",
        name: "RadioGroup",
        options: OPTIONS,
        defaultValue: "a",
        disabled,
      }),
      ui.Rating({ label: "Rating", name: "Rating", defaultValue: 3, disabled }),
      ui.SearchField({
        label: "SearchField",
        name: "SearchField",
        defaultValue: "Query",
        disabled,
      }),
      ui.Select({
        label: "Select",
        name: "Select",
        options: OPTIONS,
        defaultValue: "a",
        disabled,
      }),
      ui.Slider({ label: "Slider", name: "Slider", defaultValue: 30, disabled }),
      ui.Switch({ label: "Switch", name: "Switch", defaultChecked: true, disabled }),
      ui.TagInput({
        label: "TagInput",
        name: "TagInput",
        defaultValues: ["one", "two"],
        disabled,
      }),
      ui.TextField({ label: "TextField", name: "TextField", defaultValue: "Text", disabled }),
      ui.TimePicker({ label: "TimePicker", name: "TimePicker", defaultValue: "09:00", disabled }),
      ui.ToggleGroup({
        label: "ToggleGroup",
        name: "ToggleGroup",
        options: OPTIONS,
        multiple: true,
        defaultValues: ["a", "b"],
        disabled,
      }),
      // keep-sorted end
    ),
  ]);
}
