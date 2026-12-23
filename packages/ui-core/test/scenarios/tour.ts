import { builder, type Screen } from "../../src/preview/model.ts";
import type { TourStep } from "../../src/tour.ts";

const STEPS: readonly TourStep[] = [
  { id: "near", title: "Near", description: "At the top.", target: "near-target" },
  { id: "far", title: "Far", description: "Down the page.", target: "far-target" },
  { id: "missing", title: "Missing", description: "Not on the page.", target: "no-target" },
  { id: "last", title: "Last", description: "Without a target." },
];

export function tour(): Screen {
  const { ui, el, screen } = builder<{ open: boolean; step: number; completed: boolean }>();
  return screen({ open: false, step: 0, completed: false }, [
    ui.Button({ onPress: () => ({ open: true, step: 0 }) }, "Start the tour"),
    el(
      "div",
      { id: "near-target", style: { width: "120px", height: "40px", margin: "40px 0 0 20px" } },
      "Near target",
    ),
    el("output", { "aria-label": "Completed" }, (state) => String(state.completed)),
    el("div", { style: { height: "2000px" } }),
    el("div", { id: "far-target", style: { width: "160px", height: "60px" } }, "Far target"),
    el("div", { style: { height: "2000px" } }),
    ui.Tour({
      id: "guide",
      class: "app-guide",
      open: (state) => state.open,
      steps: STEPS,
      currentStep: (state) => state.step,
      onStepChange: (_, step) => ({ step }),
      onOpenChange: (_, open) => ({ open }),
      onComplete: () => ({ completed: true }),
    }),
  ]);
}
