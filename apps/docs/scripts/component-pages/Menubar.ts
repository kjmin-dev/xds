import type { Component } from "../components.ts";

export const MenubarPage: Component = {
  name: "Menubar",
  slug: "menubar",
  summary: "Desktop application menu bar with keyboard-navigable top-level menus and shortcuts.",
  guidance: [
    "Use Menubar for desktop-style command hierarchies (such as File, Edit, and View) on pointer clients.",
    "The bar is one stop of the Tab key. Left and Right move across the names, and in an open menu they open the neighboring one; Up, Down, Home, End and typing move among its items, past disabled ones.",
    "Escape and a choice give the focus back to the menu's name. While a menu is open the pointer opens the one whose name it is over.",
    "A `shortcut` is only shown: the app handles the keys themselves.",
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
      description: "Called with the id of the item that is chosen.",
    },
  ],
  demo: "web",
  preview: "Menubar",
};
