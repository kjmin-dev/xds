import { bind, row, ui } from "../kit.ts";

export const dialog = () => [
  row(
    "dialog",
    ui.Button({ variant: "danger", onPress: () => ({ confirming: true }) }, "Delete the report"),
    ui.Button({ onPress: () => ({ asking: true }) }, "A question that must be answered"),
  ),
  ui.Dialog({
    open: (state) => state.confirming,
    onClose: () => ({ confirming: false }),
    title: "Delete the weekly report?",
    description: "The report and its 12 comments are removed for everyone. This cannot be undone.",
    actions: [
      ui.Button({ onPress: () => ({ confirming: false }) }, "Cancel"),
      ui.Button({ variant: "danger", onPress: () => ({ confirming: false }) }, "Delete"),
    ],
  }),
  ui.Dialog(
    {
      open: (state) => state.asking,
      onClose: () => ({ asking: false }),
      dismissible: false,
      title: "Keep the changes?",
      description: "You edited the report in another window.",
      actions: [
        ui.Button({ onPress: () => ({ asking: false }) }, "Discard"),
        ui.Button({ variant: "primary", onPress: () => ({ asking: false }) }, "Keep"),
      ],
    },
    ui.TextField({ label: "Name of the copy", ...bind("copyName") }),
  ),
];
