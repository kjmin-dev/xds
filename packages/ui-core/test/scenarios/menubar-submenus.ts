import type { MenubarMenu } from "../../src/menubar.ts";
import { builder, type Screen } from "../../src/preview/model.ts";

const MENUS: readonly MenubarMenu[] = [
  {
    id: "file",
    label: "File",
    items: [
      {
        id: "recent",
        label: "Open recent",
        items: [
          { id: "report", label: "Weekly report" },
          { id: "rule", label: "", separator: true },
          {
            id: "older",
            label: "Older",
            items: [{ id: "plan", label: "Plan" }],
          },
        ],
      },
      { id: "export", label: "Export", disabled: true, items: [{ id: "pdf", label: "PDF" }] },
      { id: "save", label: "Save", shortcut: "⌘S" },
    ],
  },
  { id: "edit", label: "Edit", items: [{ id: "copy", label: "Copy" }] },
];

export function menubarSubmenus(): Screen {
  const { ui, el, screen } = builder<{ chosen: string }>();
  return screen({ chosen: "" }, [
    ui.Menubar({ label: "Application", menus: MENUS, onSelect: (_, chosen) => ({ chosen }) }),
    el("output", { "aria-label": "Chosen" }, (state) => state.chosen),
    el("p", { style: { "margin-top": "400px" } }, "Outside"),
  ]);
}
