import { builder } from "../../src/preview/model.ts";
export function pinInput() {
  const { ui, el, bind, screen } = builder<{ code: string; completed: string }>();
  return screen({ code: "", completed: "" }, [
    el(
      "form",
      { id: "pin-form" },
      ui.PinInput({
        label: "Code",
        ...bind("code"),
        name: "code",
        length: 4,
        onComplete: (_, code) => ({ completed: code }),
      }),
      ui.Button({ type: "reset" }, "Reset"),
    ),
    el("output", { "aria-label": "Code value" }, (state) => state.code),
    el("output", { "aria-label": "Complete code" }, (state) => state.completed),
  ]);
}
