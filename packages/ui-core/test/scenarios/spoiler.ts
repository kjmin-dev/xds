import { builder, type Screen } from "../../src/preview/model.ts";

const LONG = "A sentence that goes on for a while. ".repeat(20);

export function spoiler(): Screen {
  const { ui, el, screen } = builder<{ expanded: boolean; text: string; heard: string }>();
  return screen({ expanded: false, text: "Short.", heard: "" }, [
    ui.Spoiler({ label: "Own", maxLines: 2 }, el("p", {}, LONG)),
    ui.Spoiler({ label: "Open", maxLines: 2, defaultExpanded: true }, el("p", {}, LONG)),
    ui.Spoiler({ label: "Fits", maxLines: 2 }, el("p", {}, "Short.")),
    ui.Spoiler({ label: "Fits open", maxLines: 2, defaultExpanded: true }, el("p", {}, "Short.")),
    ui.Spoiler(
      { label: "Changing", maxLines: 2 },
      el("p", {}, (state) => state.text),
    ),
    ui.Spoiler(
      {
        label: "Kept",
        maxLines: 2,
        expanded: false,
        onExpandedChange: (_, expanded) => ({ heard: String(expanded) }),
      },
      el("p", {}, LONG),
    ),
    ui.Button({ onPress: () => ({ text: LONG }) }, "Write more"),
    el("output", { "aria-label": "Heard" }, (state) => state.heard),
  ]);
}
