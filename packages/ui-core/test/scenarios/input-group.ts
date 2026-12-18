import { builder } from "../../src/preview/model.ts";

type State = { host: string };
const { ui, el, screen } = builder<State>();

export function inputGroup() {
  return screen(
    { host: "docs" },
    el(
      "div",
      {},
      ui.InputGroup(
        { startAddon: "https://", endAddon: ".acme.dev" },
        ui.TextField({
          label: "Subdomain",
          value: (s) => s.host,
          onChange: (_, host) => ({ host }),
        }),
      ),
    ),
  );
}
