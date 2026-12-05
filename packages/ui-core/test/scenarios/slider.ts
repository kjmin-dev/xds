import { builder, type Screen } from "../../src/preview/model.ts";
import { keep } from "./keep.ts";

export function slider(): Screen {
  const { ui, el, bind, screen } = builder<{
    volume: number;
    fontSize: number;
    price: [number, number];
    budget: [number, number];
    budgetChanges: number;
  }>();
  return screen({ volume: 60, fontSize: 16, price: [20, 80], budget: [20, 80], budgetChanges: 0 }, [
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
    ui.Slider({
      label: "Price range",
      range: true,
      min: 0,
      max: 100,
      step: 10,
      values: (state) => state.price,
      onValuesChange: (_, price) => ({ price }),
      showValue: true,
    }),
    el("output", { "aria-label": "Price bounds" }, (state) => state.price.join("-")),
    el(
      "form",
      { id: "slider-form" },
      ui.Slider({
        label: "Budget",
        name: "budget",
        range: true,
        min: 0,
        max: 100,
        step: 10,
        values: (state) => state.budget,
        onValuesChange: (state, budget) => ({
          budget,
          budgetChanges: state.budgetChanges + 1,
        }),
      }),
      ui.Slider({
        label: "Score range",
        name: "score",
        range: true,
        min: 0,
        max: 100,
        step: 10,
        defaultValues: [10, 90],
      }),
      ui.Button({ type: "reset" }, "Reset"),
    ),
    el("output", { "aria-label": "Budget changes" }, (state) => String(state.budgetChanges)),
  ]);
}
