import { builder, type Screen } from "../../src/preview/model.ts";
import { keep } from "./keep.ts";
import { PLANS } from "./select.ts";

/**
 * Overlays drawn in an element of the page's own, one drawn in the element of an outer provider
 * because the inner one has none yet, and one with no provider, which goes to the body.
 */
export function overlayContainer(): Screen {
  const { ui, el, screen } = builder<{ asking: boolean }>();
  const stage = () => document.getElementById("stage");
  return screen({ asking: false }, [
    el(
      "div",
      { id: "stage" },
      ui.OverlayContainer(
        { container: stage },
        ui.Menu({
          label: "Actions",
          trigger: ui.Button({}, "Actions"),
          items: [{ label: "Copy", onSelect: keep }],
        }),
        ui.Select({ label: "Plan", options: PLANS }),
        ui.Tooltip({ label: "Saves it" }, ui.Button({}, "Save")),
        ui.Button({ onPress: () => ({ asking: true }) }, "Ask"),
        ui.OverlayContainer(
          { container: () => null },
          ui.Dialog({
            open: (state) => state.asking,
            title: "Sure?",
            onClose: () => ({ asking: false }),
          }),
        ),
      ),
    ),
    ui.Tooltip({ label: "On the page" }, ui.Button({}, "Outside")),
  ]);
}
