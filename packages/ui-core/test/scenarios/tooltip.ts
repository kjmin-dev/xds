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

/** A control with a tooltip in a dialog: Escape has two to close. */
export function tooltipDialog(): Screen {
  const { ui, screen } = builder<{ open: boolean }>();
  return screen({ open: false }, [
    ui.Button({ onPress: () => ({ open: true }) }, "Edit"),
    ui.Dialog(
      { open: (state) => state.open, onClose: () => ({ open: false }), title: "Edit the note" },
      ui.Tooltip({ label: "Makes the text bold" }, ui.Button({}, "Bold")),
    ),
  ]);
}
