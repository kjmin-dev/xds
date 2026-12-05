import { builder, type Screen } from "../../src/preview/model.ts";
export function rating(): Screen {
  const { ui, el, screen } = builder<Record<string, never>>();
  return screen({}, [
    el(
      "form",
      { id: "rating-form" },
      ui.Rating({ label: "Review", name: "score", allowHalf: true, defaultValue: 2.5 }),
      ui.Rating({ label: "Unnamed" }),
    ),
    ui.Rating({ label: "Average", value: 4.5, allowHalf: true, readOnly: true }),
    ui.Rating({ label: "Disabled", value: 2, disabled: true }),
    ui.Button({}, "After"),
  ]);
}
