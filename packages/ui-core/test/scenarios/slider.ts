import { builder, type Screen } from "../../src/preview/model.ts";
import { keep } from "./keep.ts";

export function slider(): Screen {
  const { ui, bind, screen } = builder<{ volume: number; fontSize: number }>();
  return screen({ volume: 60, fontSize: 16 }, [
    ui.Slider({ label: "Volume", ...bind("volume"), showValue: true }),
    ui.Slider({
      label: "Font size",
      min: 12,
      max: 24,
      step: 2,
      ...bind("fontSize"),
      showValue: true,
    }),
    ui.Slider({ label: "Balance", value: 30, onChange: keep, disabled: true }),
  ]);
}
