import type { Component } from "../components.ts";

export const CommandPalettePage: Component = {
  name: "CommandPalette",
  slug: "command-palette",
  summary: "A keyboard-first searchable command dialog with grouped actions and shortcuts.",
  guidance: [
    "Available on React, Solid, Vue, Svelte, and GPUI (pointer-only).",
    "When shortcut is enabled, Cmd+K (macOS) or Ctrl+K toggles the palette.",
    "Arrow keys, Home, and End navigate enabled commands; Enter selects and closes; Escape closes.",
  ],
  example:
    'import { CommandPalette } from "@acme/ui";\n\n<CommandPalette\n  open={open}\n  onOpenChange={setOpen}\n  label="Command palette"\n  commands={[\n    { id: "doctor", label: "Run doctor", group: "CLI", shortcut: "⌘D" },\n    { id: "theme", label: "Switch theme", group: "Appearance" },\n  ]}\n  onSelect={(cmd) => run(cmd.id)}\n/>',
  exampleLanguage: "tsx",
  props: [
    { name: "open", type: "boolean", description: "Controlled visibility." },
    { name: "label", type: "string", description: "Accessible dialog and search label." },
    {
      name: "commands",
      type: "CommandItem[]",
      description:
        "List of commands with id, label, optional description, group, shortcut, and disabled.",
    },
    { name: "placeholder", type: "string", description: "Search input placeholder." },
    { name: "empty", type: "string", description: "Message shown when no commands match." },
    { name: "shortcut", type: "boolean", description: "Binds global Cmd/Ctrl+K toggle." },
    {
      name: "onSelect",
      type: "(command: CommandItem) => void",
      description: "Called when a command is chosen.",
    },
    {
      name: "onOpenChange",
      type: "(open: boolean) => void",
      description: "Called when visibility changes.",
    },
  ],
  demo: "web",
  preview: "CommandPalette",
};
