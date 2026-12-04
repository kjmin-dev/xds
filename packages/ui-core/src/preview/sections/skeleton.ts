import { el, row, ui } from "../kit.ts";

export const skeleton = () => [
  row(
    "shape",
    el(
      "div",
      { class: "flex w-48 flex-col gap-2" },
      ui.Skeleton({}),
      ui.Skeleton({ width: "60%" }),
    ),
    ui.Skeleton({ shape: "rect", width: 96, height: 64 }),
    ui.Skeleton({ shape: "circle", width: 40 }),
  ),
  // The screen says that it is loading, once, since the placeholders say nothing.
  ui.Card(
    { class: "max-w-sm", flush: true },
    el(
      "div",
      { role: "status", "aria-label": "Loading the report", class: "flex flex-col" },
      ui.Skeleton({ shape: "rect", height: 128 }),
      el(
        "div",
        { class: "flex items-center gap-3 p-4" },
        ui.Skeleton({ shape: "circle", width: 40 }),
        el(
          "div",
          { class: "flex flex-1 flex-col gap-2" },
          ui.Skeleton({ width: "70%" }),
          ui.Skeleton({ width: "40%" }),
        ),
      ),
    ),
  ),
];
