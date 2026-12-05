import { ui, row } from "../kit.ts";
export const rating = () => [
  row(
    "sizes",
    ...(["sm", "md", "lg"] as const).map((size) =>
      ui.Rating({ label: "Review", defaultValue: 3.5, allowHalf: true, size }),
    ),
  ),
  row(
    "states",
    ui.Rating({ label: "Average", value: 4, readOnly: true }),
    ui.Rating({ label: "Unavailable", value: 2, disabled: true }),
  ),
];
