import { builder, type Screen } from "../../src/preview/model.ts";

export function menu(): Screen {
  const { ui, el, show, screen } = builder<{ chosen: string | undefined }>();
  const choose = (chosen: string) => () => ({ chosen });
  return screen({ chosen: undefined }, [
    ui.Menu({
      label: "Report actions",
      trigger: ui.Button({ iconEnd: "chevron-down" }, "Actions"),
      items: [
        { label: "Rename", onSelect: choose("Rename") },
        { label: "Duplicate", onSelect: choose("Duplicate") },
        { label: "Share", onSelect: choose("Share"), disabled: true },
        "separator",
        { label: "Delete", danger: true, onSelect: choose("Delete") },
      ],
    }),
    show(
      (state) => state.chosen !== undefined,
      el("p", {}, "Chose ", (state) => state.chosen ?? "", "."),
    ),
  ]);
}
