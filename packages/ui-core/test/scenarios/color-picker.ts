import { builder, type Screen } from "../../src/preview/model.ts";
/** Every `onChange` and `onCommit` of the pickers that report them, in the order they came. */
export const COLOR_CALLS: string[] = [];
const called = (call: string) => {
  COLOR_CALLS.push(call);
  return undefined;
};
export function colorPicker(): Screen {
  const { ui, el, screen } = builder<{ commit: string; gray: string; brand: string }>();
  return screen({ commit: "", gray: "#808080", brand: "#3366CC" }, [
    el(
      "form",
      { id: "color-form" },
      ui.ColorPicker({
        label: "Accent",
        name: "accent",
        defaultValue: "#abc",
        swatches: ["#3c6", "#FFF", "#bad-input"],
        description: "Report color",
        onChange: (_, value) => called(`change ${value}`),
        onCommit: (_, commit) => {
          COLOR_CALLS.push(`commit ${commit}`);
          return { commit };
        },
      }),
    ),
    ui.ColorPicker({ label: "Gray", value: (s) => s.gray, onChange: (_, gray) => ({ gray }) }),
    ui.ColorPicker({
      label: "Brand",
      value: (s) => s.brand,
      swatches: ["#FF0000"],
      onChange: (_, brand) => {
        COLOR_CALLS.push(`change ${brand}`);
        return { brand };
      },
      onCommit: (_, value) => called(`commit ${value}`),
    }),
    // Its owner takes no color.
    ui.ColorPicker({
      label: "Fixed",
      value: "#3366CC",
      onChange: (_, value) => called(`change ${value}`),
      onCommit: (_, value) => called(`commit ${value}`),
    }),
    ui.ColorPicker({
      label: "Status",
      description: "Shown in reports",
      error: "Pick a darker color",
    }),
    el("output", { "aria-label": "Committed" }, (s) => s.commit),
  ]);
}
