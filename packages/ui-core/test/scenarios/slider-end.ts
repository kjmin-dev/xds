import { builder, type Screen } from "../../src/preview/model.ts";

/** Sliders whose app hears of each change and of the end of one, in the order it is told. */
export function sliderEnd(): Screen {
  const { ui, el, screen } = builder<{
    volume: number;
    price: [number, number];
    heard: readonly string[];
  }>();
  return screen({ volume: 60, price: [20, 80], heard: [] }, [
    ui.Slider({
      label: "Volume",
      value: (state) => state.volume,
      onChange: (state, volume) => ({ volume, heard: [...state.heard, `to ${volume}`] }),
      onChangeEnd: (state, volume) => ({ heard: [...state.heard, `end ${volume}`] }),
    }),
    ui.Slider({
      label: "Own",
      defaultValue: 50,
      onChange: (state, value) => ({ heard: [...state.heard, `to ${value}`] }),
      onChangeEnd: (state, value) => ({ heard: [...state.heard, `end ${value}`] }),
    }),
    ui.Slider({
      label: "Price",
      range: true,
      step: 10,
      values: (state) => state.price,
      onValuesChange: (state, price) => ({
        price,
        heard: [...state.heard, `to ${price.join("-")}`],
      }),
      onValuesChangeEnd: (state, price) => ({
        heard: [...state.heard, `end ${price.join("-")}`],
      }),
    }),
    el("output", { "aria-label": "Heard" }, (state) => state.heard.join(", ")),
    ui.Button({ onPress: () => ({ heard: [] }) }, "Forget"),
  ]);
}
