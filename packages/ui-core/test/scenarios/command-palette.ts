import { builder } from "../../src/preview/model.ts";

type State = {
  open: boolean;
  picked: string;
  loaded: "some" | "more" | "one" | "mixed" | "described" | "many" | "thousands";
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

export const COMMAND_COUNT = 1200;
/** The place of the command whose texts do not fit on their lines. */
export const WIDE = 700;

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
  // Enough for the list to draw only the rows in view (`VIRTUAL_ROWS_FROM`): of one line, of two
  // and with a shortcut, under names, and one whose texts are wider than the palette.
  thousands: Array.from({ length: COMMAND_COUNT }, (_, at) => ({
    id: `page-${at}`,
    label: at === WIDE ? `Wide page ${"of many words ".repeat(20)}` : `Page ${at}`,
    group: `Chapter ${Math.floor(at / 300) + 1}`,
    ...(at % 7 === 0 ? { description: at === WIDE ? "With help ".repeat(40) : "Help" } : {}),
    ...(at % 5 === 0 ? { shortcut: `G ${at}` } : {}),
  })),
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
      ui.Button({ onPress: () => ({ loaded: "thousands" }) }, "Load thousands"),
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
