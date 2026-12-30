import type { MenubarMenu } from "../../menubar.ts";
import { el, ui } from "../kit.ts";

const MENUS: readonly MenubarMenu[] = [
  {
    id: "file",
    label: "File",
    items: [
      { id: "new", label: "New project", shortcut: "⌘N" },
      { id: "open", label: "Open…", shortcut: "⌘O" },
      {
        id: "recent",
        label: "Open recent",
        items: [
          { id: "weekly-report", label: "Weekly report" },
          { id: "roadmap", label: "Roadmap" },
        ],
      },
      { id: "export", label: "Export", disabled: true },
      { id: "file-rule", label: "", separator: true },
      { id: "delete", label: "Delete", danger: true },
    ],
  },
  {
    id: "edit",
    label: "Edit",
    items: [
      { id: "undo", label: "Undo", shortcut: "⌘Z" },
      { id: "redo", label: "Redo", shortcut: "⇧⌘Z" },
    ],
  },
  { id: "view", label: "View", items: [{ id: "zoom", label: "Zoom in", shortcut: "⌘+" }] },
];

export const menubar = () => [
  el(
    "div",
    { class: "flex flex-wrap items-center gap-3" },
    ui.Menubar({
      label: "Application menu",
      menus: MENUS,
      onSelect: (_, menubarChosen) => ({ menubarChosen }),
    }),
    ui.Text({ variant: "detail", tone: "secondary" }, ({ menubarChosen }) =>
      menubarChosen ? `Chose “${menubarChosen}”.` : "Nothing chosen yet.",
    ),
  ),
];
