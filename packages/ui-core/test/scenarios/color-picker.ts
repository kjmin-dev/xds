import { builder, type Screen } from "../../src/preview/model.ts";
export function colorPicker(): Screen {
  const { ui, el, screen } = builder<{ commit: string; gray: string }>();
  return screen({ commit: "", gray: "#808080" }, [
    el(
      "form",
      { id: "color-form" },
      ui.ColorPicker({
        label: "Accent",
        name: "accent",
        defaultValue: "#abc",
        swatches: ["#3c6", "#FFF", "#bad-input"],
        description: "Report color",
        onCommit: (_, commit) => ({ commit }),
      }),
    ),
    ui.ColorPicker({ label: "Gray", value: (s) => s.gray, onChange: (_, gray) => ({ gray }) }),
    el("output", { "aria-label": "Committed" }, (s) => s.commit),
  ]);
}
