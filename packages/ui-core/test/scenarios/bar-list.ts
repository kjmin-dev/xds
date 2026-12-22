import { builder } from "../../src/preview/model.ts";

const { ui, el, screen } = builder<{ chosen: string }>();

export function barList() {
  return screen(
    { chosen: "" },
    el(
      "div",
      {},
      ui.BarList({
        label: "Traffic sources",
        items: [
          { id: "search", label: "Search", value: 120 },
          { id: "direct", label: "Direct", value: 300, formattedValue: "300 visits" },
        ],
        sort: true,
        onSelect: (_, id) => ({ chosen: id }),
      }),
      el("output", {}, (s) => s.chosen),
    ),
  );
}
