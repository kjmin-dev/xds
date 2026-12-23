import type { MenubarMenu } from "../../src/menubar.ts";
import { builder, type Screen } from "../../src/preview/model.ts";

const MENUS: readonly MenubarMenu[] = [
  {
    id: "file",
    label: "File",
    items: [
      { id: "locked", label: "Locked", disabled: true },
      { id: "new", label: "New", shortcut: "⌘N" },
      { id: "rule", label: "", separator: true },
      { id: "save", label: "Save", shortcut: "⌘S" },
      { id: "archive", label: "Archive", disabled: true },
      { id: "delete", label: "Delete", danger: true },
    ],
  },
  {
    id: "edit",
    label: "Edit",
    items: [
      { id: "copy", label: "Copy" },
      { id: "paste", label: "Paste" },
    ],
  },
  { id: "view", label: "View", items: [{ id: "zoom", label: "Zoom" }] },
];

export function menubar(): Screen {
  const { ui, el, screen } = builder<{ chosen: string }>();
  return screen({ chosen: "" }, [
    ui.Button({}, "Before"),
    ui.Menubar({ label: "Application", menus: MENUS, onSelect: (_, chosen) => ({ chosen }) }),
    ui.Button({}, "After"),
    el("output", { "aria-label": "Chosen" }, (state) => state.chosen),
    el("p", { style: { "margin-top": "400px" } }, "Outside"),
  ]);
}
