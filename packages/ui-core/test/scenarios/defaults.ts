import { builder, type Screen } from "../../src/preview/model.ts";

// A component's defaults come from the closest Defaults around it, merged with the outer ones;
// what the screen gives the component itself wins.
export function defaults(): Screen {
  const { ui, screen } = builder<object>();
  return screen({}, [
    ui.Defaults(
      {
        value: {
          Button: { variant: "primary", size: "lg" },
          Badge: { tone: "success" },
          Spinner: { size: "lg" },
        },
      },
      ui.Button({}, "Save"),
      ui.Button({ variant: "ghost" }, "Skip"),
      ui.Badge({}, "Live"),
      ui.Spinner({ label: "Loading" }),
      ui.Defaults({ value: { Button: { size: "sm" } } }, ui.Button({}, "Nested")),
      // A component's own parts keep their look: the defaults are for the app's components.
      ui.Banner({ action: { label: "Retry", onPress: () => undefined } }, "Not saved"),
    ),
    ui.Button({}, "Outside"),
  ]);
}
