import { builder, type Screen } from "../../src/preview/model.ts";

/** Lists longer than the window that still draw all of their rows, each with its last one chosen. */
export function longLists(): Screen {
  const { ui, screen } = builder<object>();
  const options = Array.from({ length: 80 }, (_, index) => ({
    value: String(index + 1),
    label: `Room ${index + 1}`,
  }));
  return screen({}, [
    ui.Select({ label: "Room", options, defaultValue: "80" }),
    ui.Combobox({ label: "Search rooms", options, defaultValue: "80" }),
    ui.TimePicker({ label: "Start", defaultValue: "23:30" }),
  ]);
}
