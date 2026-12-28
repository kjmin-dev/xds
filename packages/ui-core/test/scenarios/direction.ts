import { bookmark } from "@acme/tokens/icons";
import { builder, type Screen } from "../../src/preview/model.ts";
import { keep } from "./keep.ts";
import { PLANS } from "./select.ts";

/** A part of the page written from right to left, in a page written from left to right. */
export function direction(): Screen {
  const { ui, el, bind, screen } = builder<{ volume: number; day: string; collapsed: boolean }>();
  return screen({ volume: 25, day: "2026-03-10", collapsed: true }, [
    el(
      "div",
      { id: "part", dir: "rtl", style: { width: "400px" } },
      ui.Slider({ label: "Volume", ...bind("volume") }),
      ui.NumberField({ label: "Seats", defaultValue: 4 }),
      ui.Calendar({ label: "Day", ...bind("day") }),
      ui.Select({ label: "Plan", options: PLANS }),
      ui.Splitter({
        label: "Panes",
        defaultSizes: [25, 75],
        panels: [
          { id: "list", children: "List" },
          { id: "detail", children: "Detail" },
        ],
      }),
      ui.TreeView({
        label: "Files",
        nodes: [{ id: "src", label: "src", children: [{ id: "a", label: "a.ts" }] }],
      }),
      ui.Sidebar({
        label: "Places",
        collapsed: true,
        value: "home",
        sections: [{ items: [{ value: "home", label: "Home", icon: bookmark }] }],
        onChange: keep,
      }),
    ),
  ]);
}
