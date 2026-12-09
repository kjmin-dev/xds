import { el, ui } from "../kit.ts";

export const alertDialog = () => [
  el(
    "div",
    { class: "flex flex-wrap items-center gap-3" },
    ui.Button({ variant: "danger", onPress: () => ({ alertOpen: true }) }, "Delete workspace"),
    ui.AlertDialog({
      open: (s) => s.alertOpen,
      title: "Delete workspace?",
      description: "This removes all projects and cannot be undone.",
      tone: "danger",
      confirmLabel: "Delete",
      onCancel: () => ({ alertOpen: false }),
      onConfirm: () => ({ alertOpen: false }),
      onOpenChange: (_, open) => ({ alertOpen: open }),
    }),
  ),
];
