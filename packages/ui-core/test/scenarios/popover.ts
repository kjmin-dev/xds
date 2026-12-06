import { info } from "@acme/tokens/icons";
import { builder, type Screen } from "../../src/preview/model.ts";
import { keep } from "./keep.ts";

/**
 * A popover whose openness the screen keeps and shows, with a button inside that closes it;
 * one whose owner keeps it closed whatever is pressed; and one that keeps its own, with its
 * own name for its close button.
 */
export function popover(): Screen {
  const { ui, el, screen } = builder<{ sharing: boolean; copied: boolean }>();
  return screen({ sharing: false, copied: false }, [
    ui.Popover(
      {
        title: "Share the report",
        trigger: ui.Button({}, "Share"),
        open: (state) => state.sharing,
        onOpenChange: (_, sharing) => ({ sharing }),
      },
      ui.Text({}, "Everyone with the link can read it."),
      ui.Button({ onPress: () => ({ sharing: false, copied: true }) }, "Copy the link"),
    ),
    el(
      "p",
      {},
      (state) => (state.sharing ? "Sharing" : "Not sharing"),
      (state) => (state.copied ? ", copied." : "."),
    ),
    ui.Popover({
      title: "Kept",
      trigger: ui.Button({}, "Kept shut"),
      open: false,
      onOpenChange: keep,
    }),
    ui.Popover(
      {
        title: "Due dates",
        closeLabel: "Hide",
        trigger: ui.IconButton({ icon: info, label: "About due dates" }),
      },
      ui.Text({}, "A report is due on Friday."),
    ),
  ]);
}
