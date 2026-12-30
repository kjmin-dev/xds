import { chevronDown, share2 } from "@acme/tokens/icons";
import { builder, type Screen } from "../../src/preview/model.ts";

/** Menus with items that open submenus: one at the start edge of the page and one at its end. */
export function menuSubmenus(): Screen {
  const { ui, el, screen } = builder<{ chosen: string }>();
  const choose = (chosen: string) => () => ({ chosen });
  return screen({ chosen: "" }, [
    ui.Menu({
      label: "Report actions",
      trigger: ui.Button({ iconEnd: chevronDown }, "Actions"),
      items: [
        { label: "Rename", onSelect: choose("Rename") },
        "separator",
        {
          label: "Share",
          icon: share2,
          items: [
            { label: "Locked", disabled: true, onSelect: choose("Locked") },
            { label: "Copy the link", onSelect: choose("Copy the link") },
            "separator",
            {
              label: "Send to",
              items: [
                { label: "The team", onSelect: choose("The team") },
                { label: "Everyone", onSelect: choose("Everyone") },
              ],
            },
          ],
        },
        { label: "Export", disabled: true, items: [{ label: "PDF", onSelect: choose("PDF") }] },
        { label: "Delete", danger: true, onSelect: choose("Delete") },
      ],
    }),
    ui.Menu({
      label: "File actions",
      triggerMode: "context",
      trigger: ui.Card({}, "Weekly report"),
      items: [{ label: "Move to", items: [{ label: "Archive", onSelect: choose("Archive") }] }],
    }),
    el(
      "div",
      { style: { display: "flex", "justify-content": "flex-end" } },
      ui.Menu({
        label: "End actions",
        align: "end",
        trigger: ui.Button({}, "At the end"),
        items: [{ label: "More", items: [{ label: "Print", onSelect: choose("Print") }] }],
      }),
    ),
    el("output", { "aria-label": "Chosen" }, (state) => state.chosen),
    el("p", { style: { "margin-top": "400px" } }, "Outside"),
  ]);
}
