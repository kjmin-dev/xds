import { builder } from "../../src/preview/model.ts";
export function drawer() {
  const { ui, screen } = builder<{ open: boolean; locked: boolean; side: "start" | "end" }>();
  return screen({ open: false, locked: false, side: "end" }, [
    ui.Button({ onPress: () => ({ open: true, locked: false, side: "end" }) }, "Open details"),
    ui.Button({ onPress: () => ({ open: true, locked: false, side: "start" }) }, "Open from start"),
    ui.Button({ onPress: () => ({ open: true, locked: true }) }, "Open locked"),
    ui.Drawer(
      {
        title: "Project details",
        open: (state) => state.open,
        side: (state) => state.side,
        dismissible: (state) => !state.locked,
        onClose: () => ({ open: false }),
        actions: ui.Button({ onPress: () => ({ open: false }) }, "Done"),
      },
      ui.TextField({ label: "Project name", defaultValue: "A report" }),
      ui.Select({
        label: "Visibility",
        options: [
          { value: "team", label: "Team" },
          { value: "private", label: "Private" },
        ],
        defaultValue: "team",
      }),
    ),
  ]);
}
