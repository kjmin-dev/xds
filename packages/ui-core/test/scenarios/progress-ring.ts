import { builder, type Screen } from "../../src/preview/model.ts";

export function progressRing(): Screen {
  const { ui, el, screen } = builder<{ progress: number }>();
  return screen({ progress: 0.45 }, [
    ui.ProgressRing({
      label: "Upload progress",
      value: (state) => state.progress,
      showValue: true,
    }),
    ui.ProgressRing({ label: "Compact sync", value: 0.7, size: "sm", showValue: true }),
    ui.ProgressRing({ label: "Clamped over", value: 1.5, size: "lg", showValue: true }),
    ui.Defaults(
      { value: { ProgressRing: { size: "lg" } } },
      ui.ProgressRing({ label: "Defaulted ring", value: 0.25 }),
    ),
    el("div", {}, ui.Button({ onPress: () => ({ progress: 0.9 }) }, "Advance")),
  ]);
}
