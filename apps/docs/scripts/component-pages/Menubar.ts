import type { Component } from "../components.ts";

export const MenubarPage: Component = {
  name: "Menubar",
  slug: "menubar",
  summary: "Desktop application menu bar with keyboard-navigable top-level menus and shortcuts.",
  guidance: [
    "Use Menubar for desktop-style command hierarchies (such as File, Edit, and View) on pointer clients.",
    "Left and Right arrows move between top-level menus; Escape closes the active menu and returns focus to its trigger.",
  ],
  example: `import { Menubar } from "@acme/ui";

<Menubar
  label="Application menu"
  menus={[
    {
      id: "file",
      label: "File",
      items: [
        { id: "new", label: "New File", shortcut: "⌘N" },
        { id: "save", label: "Save", shortcut: "⌘S" },
      ],
    },
  ]}
  onSelect={handleCommand}
/>`,
  exampleLanguage: "tsx",
  props: [
    { name: "label", type: "string", description: "Required. Accessible name for the menubar." },
    {
      name: "menus",
      type: "MenubarMenu[]",
      description: "Required. Top-level menus and their command items.",
    },
    {
      name: "onSelect",
      type: "(id: string) => void",
      description: "Called when a menu item is selected.",
    },
  ],
  demo: "web",
  preview: "Layout & Modality",
};
