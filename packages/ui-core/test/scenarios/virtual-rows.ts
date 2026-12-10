import { fileText } from "@acme/tokens/icons";
import { builder, type Screen } from "../../src/preview/model.ts";

export const STOP_COUNT = 2000;
export const VIRTUAL_TABLE_COUNT = 600;
export const VIRTUAL_TREE_COUNT = 600;
export const VIRTUAL_SIDEBAR_COUNT = 600;

export const LONG_TABLE_ROWS = Array.from({ length: VIRTUAL_TABLE_COUNT }, (_, index) => ({
  id: `row-${index}`,
  cells: [`Row ${String(index).padStart(4, "0")}`, String(index)],
}));

export const LONG_TREE_NODES = Array.from({ length: VIRTUAL_TREE_COUNT }, (_, index) => ({
  id: `node-${index}`,
  label: `Node ${String(index).padStart(4, "0")}`,
}));

export const LONG_SIDEBAR_SECTIONS = [
  {
    title: "Items",
    items: Array.from({ length: VIRTUAL_SIDEBAR_COUNT }, (_, index) => ({
      value: `place-${index}`,
      label: `Place ${String(index).padStart(4, "0")}`,
      icon: fileText,
    })),
  },
];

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
    treeSelected: string[];
    sidebarPlace: string;
  }>();
  return screen(
    {
      stop: undefined,
      place: undefined,
      departure: "09:30",
      treeSelected: [],
      sidebarPlace: "place-0",
    },
    [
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
      el(
        "div",
        { style: { height: "240px", overflow: "auto" } },
        ui.Table({
          label: "Long table",
          columns: [
            { key: "name", label: "Name" },
            { key: "index", label: "Index", align: "end" },
          ],
          rows: LONG_TABLE_ROWS,
        }),
      ),
      el(
        "div",
        { style: { height: "240px", display: "grid" } },
        ui.TreeView({
          label: "Long tree",
          nodes: LONG_TREE_NODES,
          multiple: true,
          selected: (state) => state.treeSelected,
          onSelectedChange: (_, treeSelected) => ({ treeSelected }),
        }),
      ),
      el("p", {}, "Tree selected count: ", (state) => String(state.treeSelected.length)),
      el(
        "div",
        { style: { height: "240px" } },
        ui.Sidebar({
          label: "Long navigation",
          sections: LONG_SIDEBAR_SECTIONS,
          ...bind("sidebarPlace"),
        }),
      ),
    ],
  );
}
