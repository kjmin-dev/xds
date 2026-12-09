import { builder } from "../../src/preview/model.ts";

type State = { open: boolean; picked: string };
const { ui, el, screen } = builder<State>();

export function commandPalette() {
  return screen(
    { open: false, picked: "None" },
    el(
      "div",
      {},
      ui.Button({ onPress: () => ({ open: true }) }, "Open palette"),
      ui.Text({}, (s) => s.picked),
      ui.CommandPalette({
        open: (s) => s.open,
        label: "Command palette",
        placeholder: "Search commands...",
        shortcut: false,
        commands: [
          { id: "create", label: "Create file", group: "Files" },
          { id: "disabled", label: "Disabled action", disabled: true, group: "Files" },
          { id: "deploy", label: "Deploy app", group: "Ops" },
        ],
        onOpenChange: (_, open) => ({ open }),
        onSelect: (_, id) => ({ picked: `Picked: ${id}` }),
      }),
    ),
  );
}
