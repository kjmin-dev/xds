import type { AspectRatioValue } from "../../aspect-ratio.ts";
import { NIGHT } from "../fixtures.ts";
import { el, ui } from "../kit.ts";

const RATIOS: readonly AspectRatioValue[] = ["1:1", "4:3", "16:9", "21:9", "3:4"];

export const aspectRatio = () => [
  el(
    "div",
    { class: "grid grid-cols-2 items-start gap-4 sm:grid-cols-5" },
    ...RATIOS.map((ratio) =>
      el(
        "figure",
        { class: "flex flex-col gap-1" },
        ui.AspectRatio({ ratio }, el("img", { src: NIGHT, alt: "Mountains at night" })),
        ui.Text({ variant: "footnote", tone: "secondary", as: "figcaption" }, ratio),
      ),
    ),
  ),
];
