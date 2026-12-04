import { bind, el, keep, row, ui } from "../kit.ts";

const VIEWS = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
];

const DELIVERY = [
  { value: "standard", label: "Standard", description: "Three to five working days. Free." },
  { value: "express", label: "Express", description: "The next working day. 9 euros." },
  { value: "pickup", label: "Pick up in a store" },
];

const SIZES_OF_SHIRT = [
  { value: "s", label: "Small" },
  { value: "m", label: "Medium" },
  { value: "l", label: "Large" },
];

export const selection = () => [
  row(
    "switch",
    ui.Switch({ label: "Notifications", ...bind("notifications", "checked") }),
    ui.Switch({ checked: false, onChange: keep, label: "Off" }),
    ui.Switch({ checked: true, onChange: keep, label: "Locked", disabled: true }),
  ),
  row(
    "checkbox",
    ui.Checkbox({ label: "Remember me", ...bind("agreed", "checked") }),
    ui.Checkbox({ checked: false, onChange: keep, label: "Unchecked" }),
    ui.Checkbox({ checked: false, indeterminate: true, onChange: keep, label: "Some selected" }),
    ui.Checkbox({ checked: true, onChange: keep, label: "Locked", disabled: true }),
  ),
  row(
    "segmented",
    ui.SegmentedControl({ options: VIEWS, "aria-label": "Calendar view", ...bind("view") }),
  ),
  el(
    "div",
    { class: "grid gap-6 sm:grid-cols-3" },
    ui.RadioGroup({ label: "Delivery", options: DELIVERY, ...bind("delivery") }),
    ui.RadioGroup({
      label: "Size",
      options: SIZES_OF_SHIRT,
      ...bind("shirt"),
      error: (state) => (state.shirt === undefined ? "Choose a size to continue." : undefined),
    }),
    ui.RadioGroup({
      label: "Region, locked",
      options: DELIVERY,
      value: "express",
      onChange: keep,
      disabled: true,
    }),
  ),
];
