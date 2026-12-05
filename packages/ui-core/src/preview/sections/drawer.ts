import { ui } from "../kit.ts";
export const drawer = () => [
  ui.Button({ onPress: () => ({ drawerOpen: true }) }, "Open details"),
  ui.Drawer(
    {
      title: "Project details",
      description: "Review the details without leaving the page.",
      open: (state) => state.drawerOpen,
      onClose: () => ({ drawerOpen: false }),
      actions: ui.Button({ onPress: () => ({ drawerOpen: false }) }, "Done"),
    },
    ui.TextField({ label: "Project name", defaultValue: "Weekly report" }),
    ui.Select({
      label: "Visibility",
      options: [
        { value: "team", label: "Team" },
        { value: "private", label: "Private" },
      ],
      defaultValue: "team",
    }),
  ),
];
