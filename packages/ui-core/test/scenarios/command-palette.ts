import { builder } from "../../src/preview/model.ts";

type State = {
  open: boolean;
  picked: string;
  loaded: "some" | "more" | "one" | "mixed" | "described" | "many";
  summoned: boolean;
  editing: boolean;
  inserting: boolean;
  asking: boolean;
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
  // One, given first, whose help holds the name of another.
  described: [
    { id: "log", label: "Open the log", description: "What each deploy did", group: "Files" },
    ...COMMANDS,
  ],
  // More than fit the list.
  many: Array.from({ length: 40 }, (_, at) => ({ id: `go-${at}`, label: `Go to ${at}` })),
};

export function commandPalette() {
  return screen(
    {
      open: false,
      picked: "None",
      loaded: "some",
      summoned: false,
      editing: false,
      inserting: false,
      asking: false,
    },
    el(
      "div",
      {},
      ui.Button({ onPress: () => ({ open: true }) }, "Open palette"),
      ui.Button({ onPress: () => ({ loaded: "more" }) }, "Load more"),
      ui.Button({ onPress: () => ({ loaded: "one" }) }, "Keep one"),
      ui.Button({ onPress: () => ({ loaded: "mixed" }) }, "Mix groups"),
      ui.Button({ onPress: () => ({ loaded: "described" }) }, "Describe"),
      ui.Button({ onPress: () => ({ loaded: "many" }) }, "Load many"),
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
        onSelect: () => ({ asking: true }),
      }),
      // What a command often does: it asks for more.
      ui.Dialog({ open: (s) => s.asking, title: "Run it?", onClose: () => ({ asking: false }) }),
      ui.Button({ onPress: () => ({ editing: true }) }, "Edit note"),
      ui.Dialog(
        { open: (s) => s.editing, title: "Note", onClose: () => ({ editing: false }) },
        ui.Button({ onPress: () => ({ inserting: true }) }, "Insert"),
      ),
      ui.CommandPalette({
        open: (s) => s.inserting,
        label: "Insert into the note",
        shortcut: false,
        commands: COMMANDS,
        onOpenChange: (_, inserting) => ({ inserting }),
        onSelect: (_, id) => ({ picked: `Inserted: ${id}` }),
      }),
    ),
  );
}

/** A palette an app draws only while it is open, so that it is open from its first draw. */
export function openCommandPalette() {
  const { ui, screen } = builder<{ open: boolean }>();
  return screen(
    { open: true },
    ui.CommandPalette({
      open: (s) => s.open,
      label: "Open from the start",
      commands: COMMANDS,
      onOpenChange: (_, open) => ({ open }),
    }),
  );
}
