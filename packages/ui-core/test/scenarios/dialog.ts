import { builder, type Screen } from "../../src/preview/model.ts";

export const CONFIRM = {
  title: "Delete the weekly report?",
  description: "The report and its 12 comments are removed for everyone.",
} as const;

export const QUESTION = {
  title: "Keep the changes?",
  description: "You edited the report in another window.",
} as const;

export function dialog(): Screen {
  const { ui, screen } = builder<{ confirming: boolean; asking: boolean }>();
  return screen({ confirming: false, asking: false }, [
    ui.Button({ variant: "danger", onPress: () => ({ confirming: true }) }, "Delete the report"),
    ui.Button({ onPress: () => ({ asking: true }) }, "Ask"),
    ui.Dialog({
      open: (state) => state.confirming,
      onClose: () => ({ confirming: false }),
      ...CONFIRM,
      actions: [
        ui.Button({ onPress: () => ({ confirming: false }) }, "Cancel"),
        ui.Button({ variant: "danger", onPress: () => ({ confirming: false }) }, "Delete"),
      ],
    }),
    ui.Dialog({
      open: (state) => state.asking,
      onClose: () => ({ asking: false }),
      dismissible: false,
      ...QUESTION,
      actions: ui.Button({ variant: "primary", onPress: () => ({ asking: false }) }, "Keep"),
    }),
  ]);
}
