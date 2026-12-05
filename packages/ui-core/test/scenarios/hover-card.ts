import { builder, type Screen } from "../../src/preview/model.ts";

export function hoverCard(): Screen {
  const { ui, screen } = builder<Record<string, never>>();
  return screen({}, [
    ui.HoverCard(
      { trigger: ui.Button({}, "Owner"), openDelay: 0, closeDelay: 0 },
      ui.Link({ href: "#profile" }, "View profile"),
      ui.Kbd({ label: "F2" }),
    ),
    ui.Button({}, "Next action"),
  ]);
}
