import { el, ui } from "../kit.ts";

const COMMANDS = [
  { id: "new-doc", label: "New document", group: "Create", shortcut: "⌘N" },
  { id: "export-pdf", label: "Export as PDF", group: "Create", shortcut: "⌘E" },
  { id: "toggle-theme", label: "Toggle theme", group: "Preferences", shortcut: "⌘T" },
] as const;

export const commandPalette = () => [
  el(
    "div",
    { class: "flex flex-wrap items-center gap-3" },
    ui.Button({ variant: "secondary", onPress: () => ({ paletteOpen: true }) }, "Open palette"),
    ui.Text({ variant: "detail", tone: "secondary" }, (s) => s.paletteLast),
    ui.CommandPalette({
      open: (s) => s.paletteOpen,
      label: "Command palette",
      placeholder: "Type a command...",
      commands: COMMANDS,
      shortcut: false,
      onOpenChange: (_, open) => ({ paletteOpen: open }),
      onSelect: (_, id) => ({ paletteLast: `Selected: ${id}` }),
    }),
  ),
];
