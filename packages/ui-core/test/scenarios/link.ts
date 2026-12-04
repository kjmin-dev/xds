import { builder, type Screen } from "../../src/preview/model.ts";

export const LINKS = {
  page: "Back to the top",
  external: "Example",
  action: "Show the terms",
  disabled: "Unavailable",
} as const;

// A link of each kind, and a button after the disabled one, for where Tab goes past it.
export function link(): Screen {
  const { ui, el, screen } = builder<{ presses: number }>();
  const press = (state: { presses: number }) => ({ presses: state.presses + 1 });
  return screen({ presses: 0 }, [
    ui.Link({ href: "#top" }, LINKS.page),
    ui.Link({ href: "https://example.com", external: true }, LINKS.external),
    ui.Link({ onPress: press }, LINKS.action),
    ui.Link({ onPress: press, disabled: true }, LINKS.disabled),
    ui.Button({}, "After"),
    el("p", {}, "Presses: ", (state) => String(state.presses)),
  ]);
}
