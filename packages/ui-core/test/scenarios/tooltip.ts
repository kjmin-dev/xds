import { download, search } from "@acme/tokens/icons";
import { builder, type Screen } from "../../src/preview/model.ts";

export function tooltip(): Screen {
  const { ui, screen } = builder<object>();
  return screen({}, [
    ui.Tooltip(
      { label: "Search", shortcut: "⌘K" },
      ui.IconButton({ icon: search, label: "Search" }),
    ),
    ui.Tooltip({ label: "Export as a spreadsheet" }, ui.Button({ iconStart: download }, "Export")),
    ui.Tooltip({ label: "Opens the terms of use" }, ui.Link({ href: "#terms" }, "Terms")),
  ]);
}
