import { builder, type Screen } from "../../src/preview/model.ts";

export const GROUPED_COUNT = 1201;
/** How many stops each line has. */
export const LINE_STOPS = 100;

const line = (index: number) => `Line ${String(index + 1).padStart(2, "0")}`;

// One that is of no line, and then the stops of twelve lines, every seventh with a help line: rows
// of the three heights.
export const LINES = [
  { value: "any", label: "Any stop" },
  ...Array.from({ length: GROUPED_COUNT - 1 }, (_, index) => ({
    value: `stop-${index}`,
    label: `Stop ${String(index).padStart(4, "0")}`,
    group: line(Math.floor(index / LINE_STOPS)),
    ...(index % 7 === 0 ? { description: "On request" } : {}),
  })),
];

/** Lists of very many options that are in groups. */
export function longGroups(): Screen {
  const { ui, screen } = builder<object>();
  return screen({}, [
    ui.Select({ label: "Halt", options: LINES, defaultValue: "any" }),
    ui.Combobox({ label: "Place", options: LINES, onCreate: () => ({}) }),
  ]);
}
