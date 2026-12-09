import { el, ui } from "../kit.ts";

export const fieldset = () => [
  el(
    "div",
    { class: "flex flex-col gap-3 max-w-md" },
    ui.Fieldset(
      {
        legend: "Notification defaults",
        description: "Choose how release updates reach your team.",
      },
      ui.Checkbox({ label: "Email digest", defaultChecked: true }),
      ui.Checkbox({ label: "Desktop alerts" }),
    ),
  ),
];
