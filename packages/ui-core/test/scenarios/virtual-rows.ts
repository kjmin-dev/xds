import { builder, type Screen } from "../../src/preview/model.ts";

export const STOP_COUNT = 2000;

/** Where the one stop with a name of its own is, far from the rows a list first draws. */
export const ZURICH = 1500;

// Enough options for a list to draw only the rows in view (`VIRTUAL_ROWS_FROM`): rows of one
// line and, every seventh, of two, so the rows are of both heights.
export const STOPS = Array.from({ length: STOP_COUNT }, (_, index) =>
  index === ZURICH
    ? { value: "zurich", label: "Zurich", description: "The end of the line" }
    : {
        value: `stop-${index}`,
        label: `Stop ${String(index).padStart(4, "0")}`,
        ...(index % 7 === 0 ? { description: "On request" } : {}),
      },
);

export const STOP_PLACEHOLDER = "Choose a stop";

// A select and a combobox the app keeps, with what it is given beside each; a time picker of
// every minute of the day, which is as many rows; and a select in a form that keeps its own,
// for what the form is given and its reset.
export function virtualRows(): Screen {
  const { ui, el, bind, screen } = builder<{
    stop: string | undefined;
    place: string | undefined;
    departure: string | undefined;
  }>();
  return screen({ stop: undefined, place: undefined, departure: "09:30" }, [
    ui.Select({
      label: "Stop",
      placeholder: STOP_PLACEHOLDER,
      options: STOPS,
      ...bind("stop"),
    }),
    el("p", {}, "Stop: ", (state) => state.stop ?? "none"),
    ui.Combobox({ label: "Place", options: STOPS, ...bind("place") }),
    el("p", {}, "Place: ", (state) => state.place ?? "none"),
    ui.TimePicker({ label: "Departure", ...bind("departure"), step: 1, locale: "en-US" }),
    el("p", {}, "Departure: ", (state) => state.departure ?? "none"),
    el(
      "form",
      {},
      // Its default is the one stop that is not named a stop, so that the field of the select
      // above stays the only one with "Stop" in its name.
      ui.Select({ label: "Line", options: STOPS, defaultValue: "zurich", name: "line" }),
      ui.Button({ type: "reset" }, "Reset"),
    ),
  ]);
}
