import { builder, type Screen } from "../../src/preview/model.ts";

type Option = { value: string; label: string; group?: string; disabled?: boolean };

const option = (label: string): Option => ({ value: label.toLowerCase(), label });

const LABELS: readonly Option[] = [
  { ...option("Bug"), group: "Kind" },
  { ...option("Café"), group: "Place" },
  { ...option("Bugle"), group: "Kind" },
];

type State = {
  labels: readonly Option[];
  label: string | undefined;
  topics: readonly Option[];
  chosen: readonly string[];
  people: readonly Option[];
  person: string | undefined;
  waits: boolean;
  made: readonly string[];
};

/** Comboboxes whose app makes an option of what was typed: of one, of several, and of its search. */
export function createOptions(): Screen {
  const { ui, el, bind, screen } = builder<State>();
  const start: State = {
    labels: LABELS,
    label: "bug",
    topics: [option("Rust"), option("Swift")],
    chosen: ["rust"],
    people: [option("Ada")],
    person: "ada",
    waits: false,
    made: [],
  };
  return screen(start, [
    ui.Combobox({
      label: "Label",
      options: (state) => state.labels,
      ...bind("label"),
      onCreate: (state, name) => ({
        labels: [...state.labels, option(name)],
        label: name.toLowerCase(),
        made: [...state.made, name],
      }),
    }),
    ui.Combobox({
      label: "Topics",
      options: (state) => state.topics,
      multiple: true,
      values: (state) => state.chosen,
      onValuesChange: (_, chosen) => ({ chosen }),
      onCreate: (state, name) => ({
        topics: [...state.topics, option(name)],
        chosen: [...state.chosen, name.toLowerCase()],
        made: [...state.made, name],
      }),
    }),
    ui.Combobox({
      label: "Person",
      options: (state) => state.people,
      ...bind("person"),
      filter: false,
      loading: (state) => state.waits,
      // The app keeps what it is told, and makes nothing of it.
      onCreate: (state, name) => ({ made: [...state.made, name] }),
    }),
    ui.Button({ onPress: (state) => ({ waits: !state.waits }) }, "Wait"),
    el("output", { "aria-label": "Made" }, (state) => state.made.map((m) => `[${m}]`).join("")),
    el("output", { "aria-label": "Topics chosen" }, (state) => state.chosen.join(",")),
  ]);
}
