import { builder } from "../../src/preview/model.ts";

type State = { open: boolean };
const { ui, el, screen } = builder<State>();

export function collapsible() {
  return screen(
    { open: false },
    el(
      "div",
      {},
      ui.Collapsible({ title: "Details" }, ui.Text({}, "Hidden details body")),
      ui.Collapsible({ title: "Locked", disabled: true }, ui.Text({}, "Locked body")),
    ),
  );
}
