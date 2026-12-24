import { builder } from "../../src/preview/model.ts";

type State = {
  open: boolean;
  picked: string;
  loaded: "some" | "more" | "one" | "mixed";
  summoned: boolean;
};
const { ui, el, screen } = builder<State>();

const COMMANDS = [
  { id: "create", label: "Create file", group: "Files" },
  { id: "disabled", label: "Disabled action", disabled: true, group: "Files" },
  { id: "deploy", label: "Deploy app", group: "Ops" },
];

/** The commands an app has at first, and those that come or go while the palette is open. */
const LOADED = {
  some: COMMANDS,
  more: [...COMMANDS, { id: "release", label: "Release app", group: "Ops" }],
  one: COMMANDS.slice(0, 1),
  // One given after another group's, which is listed with its own.
  mixed: [...COMMANDS, { id: "import", label: "Import folder", group: "Files" }],
} as const;

export function commandPalette() {
  return screen(
    { open: false, picked: "None", loaded: "some", summoned: false },
    el(
      "div",
      {},
      ui.Button({ onPress: () => ({ open: true }) }, "Open palette"),
      ui.Button({ onPress: () => ({ loaded: "more" }) }, "Load more"),
      ui.Button({ onPress: () => ({ loaded: "one" }) }, "Keep one"),
      ui.Button({ onPress: () => ({ loaded: "mixed" }) }, "Mix groups"),
      ui.Text({}, (s) => s.picked),
      ui.CommandPalette({
        open: (s) => s.open,
        label: "Command palette",
        placeholder: "Search commands...",
        shortcut: false,
        commands: (s) => LOADED[s.loaded],
        onOpenChange: (_, open) => ({ open }),
        onSelect: (_, id) => ({ picked: `Picked: ${id}` }),
      }),
      ui.CommandPalette({
        open: (s) => s.summoned,
        label: "Summoned",
        commands: COMMANDS,
        onOpenChange: (_, summoned) => ({ summoned }),
      }),
    ),
  );
}
