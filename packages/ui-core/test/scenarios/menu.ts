import { chevronDown } from "@acme/tokens/icons";
import { builder, type Screen } from "../../src/preview/model.ts";

export function menu(): Screen {
  const { ui, el, show, screen } = builder<{ chosen: string | undefined }>();
  const choose = (chosen: string) => () => ({ chosen });
  return screen({ chosen: undefined }, [
    ui.Menu({
      label: "Report actions",
      trigger: ui.Button({ iconEnd: chevronDown }, "Actions"),
      items: [
        { label: "Rename", onSelect: choose("Rename") },
        { label: "Duplicate", onSelect: choose("Duplicate") },
        { label: "Share", onSelect: choose("Share"), disabled: true },
        "separator",
        { label: "Delete", danger: true, onSelect: choose("Delete") },
      ],
    }),
    ui.Menu({
      label: "File actions",
      triggerMode: "context",
      trigger: ui.Card({}, "Weekly report"),
      items: [{ label: "Copy", shortcut: "Ctrl+C", onSelect: choose("Copy") }],
    }),
    show(
      (state) => state.chosen !== undefined,
      el("p", {}, "Chose ", (state) => state.chosen ?? "", "."),
    ),
  ]);
}
