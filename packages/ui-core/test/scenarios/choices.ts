import { builder, type Screen } from "../../src/preview/model.ts";

// Given out of order: the options of a group are listed together, where its first one is.
export const PLACES = [
  { value: "anywhere", label: "Anywhere" },
  { value: "seoul", label: "Seoul", group: "Asia" },
  { value: "berlin", label: "Berlin", group: "Europe" },
  { value: "osaka", label: "Osaka", group: "Asia", disabled: true },
  { value: "busan", label: "Busan", group: "Asia" },
];

const PEOPLE = ["Ada Lovelace", "Adele Goldberg", "Alan Turing", "Grace Hopper"].map((label) => ({
  value: label.split(" ")[0]?.toLowerCase() ?? "",
  label,
}));

type State = {
  place: string | undefined;
  places: readonly string[];
  day: string | undefined;
  stay: { start: string; end: string } | undefined;
  time: string | undefined;
  typed: string;
  answered: string;
  owner: string | undefined;
  asked: string;
  team: readonly string[];
  sought: string;
  found: string;
  open: boolean;
  told: readonly string[];
  heard: readonly string[];
};

/** What the app's own search answers: one person before anything is typed, then who matches. */
const people = (typed: string, answered: string) =>
  typed === ""
    ? PEOPLE.slice(2, 3)
    : typed === answered
      ? PEOPLE.filter(({ label }) => label.toLowerCase().startsWith(typed))
      : [];

export function choices(): Screen {
  const { ui, el, bind, screen } = builder<State>();
  const start: State = {
    place: "seoul",
    places: ["seoul", "busan"],
    day: "2026-03-10",
    stay: { start: "2026-03-10", end: "2026-03-12" },
    time: "09:30",
    typed: "",
    answered: "",
    owner: undefined,
    asked: "",
    team: [],
    sought: "",
    found: "",
    open: false,
    told: [],
    heard: [],
  };
  return screen(start, [
    ui.Select({
      label: "Place",
      placeholder: "Choose a place",
      options: PLACES,
      ...bind("place"),
      clearable: true,
      onClear: () => ({ place: undefined }),
    }),
    ui.Select({
      label: "Places",
      placeholder: "Choose places",
      options: PLACES,
      multiple: true,
      defaultValues: ["seoul", "berlin"],
      clearable: true,
    }),
    ui.Combobox({
      label: "Office",
      options: PLACES,
      defaultValue: "berlin",
      name: "office",
      clearable: true,
    }),
    ui.RadioGroup({ label: "Destination", options: PLACES, defaultValue: "seoul" }),
    ui.DatePicker({
      label: "Day",
      placeholder: "No day",
      ...bind("day"),
      clearable: true,
      onClear: () => ({ day: undefined }),
    }),
    ui.DateRangePicker({
      label: "Stay",
      placeholder: "No stay",
      ...bind("stay"),
      clearable: true,
      onClear: () => ({ stay: undefined }),
    }),
    ui.TimePicker({
      label: "Time",
      placeholder: "No time",
      ...bind("time"),
      clearable: true,
      onClear: () => ({ time: undefined }),
    }),
    ui.TimePicker({ label: "Locked", defaultValue: "09:30", disabled: true, clearable: true }),
    ui.Combobox({
      label: "Owner",
      options: (state) => people(state.typed, state.answered),
      ...bind("owner"),
      filter: false,
      loading: (state) => state.typed !== "" && state.typed !== state.answered,
      onQueryChange: (state, typed) => ({ typed, told: [...state.told, typed] }),
    }),
    ui.Button({ onPress: (state) => ({ answered: state.typed }) }, "Answer"),
    ui.Combobox({
      label: "Team",
      options: (state) => people(state.asked, state.asked),
      multiple: true,
      values: (state) => state.team,
      onValuesChange: (_, team) => ({ team }),
      filter: false,
      onQueryChange: (_, asked) => ({ asked }),
    }),
    el("output", { "aria-label": "Team chosen" }, (state) => state.team.join(",")),
    el("output", { "aria-label": "Typed" }, (state) => state.told.map((q) => `[${q}]`).join("")),
    ui.Button({ onPress: () => ({ open: true }) }, "Find"),
    ui.Button({ onPress: (state) => ({ found: state.sought }) }, "Tell who"),
    ui.CommandPalette({
      open: (state) => state.open,
      label: "Find a person",
      shortcut: false,
      commands: (state) =>
        people(state.sought, state.found).map(({ value, label }) => ({ id: value, label })),
      filter: false,
      loading: (state) => state.sought !== "" && state.sought !== state.found,
      onQueryChange: (state, sought) => ({ sought, heard: [...state.heard, sought] }),
      onOpenChange: (_, open) => ({ open }),
    }),
    el("output", { "aria-label": "Sought" }, (state) => state.heard.map((q) => `[${q}]`).join("")),
  ]);
}
