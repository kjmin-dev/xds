import { builder } from "../../src/preview/model.ts";

type State = { last: string };
const { ui, el, screen } = builder<State>();

export function splitButton() {
  return screen(
    { last: "none" },
    el(
      "div",
      {},
      ui.SplitButton({
        label: "Publish",
        variant: "primary",
        items: [
          { id: "draft", label: "Save as draft" },
          { id: "schedule", label: "Schedule publish" },
        ],
        onPress: () => ({ last: "pressed:publish" }),
        onSelect: (_, id) => ({ last: `selected:${id}` }),
      }),
      ui.Text({}, (s) => `Last: ${s.last}`),
    ),
  );
}
