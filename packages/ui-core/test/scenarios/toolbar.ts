import { builder, type Screen } from "../../src/preview/model.ts";

export function toolbar(): Screen {
  type State = { locked: boolean; more: boolean; formats: readonly string[]; find: string };
  const { ui, screen, show, bind } = builder<State>();
  return screen({ locked: false, more: false, formats: ["italic"], find: "abc" }, [
    ui.Button({}, "Before"),
    ui.Toolbar(
      { label: "Editor", orientation: "horizontal" },
      ui.Button({ disabled: (state) => state.locked }, "Cut"),
      ui.Button({ disabled: true }, "Copy"),
      ui.Button({}, "Paste"),
      ui.ToggleGroup({
        label: "Format",
        multiple: true,
        options: [
          { value: "bold", label: "Bold" },
          { value: "italic", label: "Italic" },
        ],
        values: (state) => state.formats,
        onValuesChange: (_, formats) => ({ formats }),
      }),
      ui.TextField({ label: "Find", ...bind("find") }),
      show((state) => state.more, ui.Button({}, "Extra")),
    ),
    ui.Button({}, "After"),
    ui.Toolbar(
      { label: "Canvas", orientation: "vertical" },
      ui.Button({}, "Move"),
      ui.Button({}, "Draw"),
    ),
    ui.Button({ onPress: () => ({ locked: true }) }, "Lock Cut"),
    ui.Button({ onPress: () => ({ more: true }) }, "Add a control"),
  ]);
}
