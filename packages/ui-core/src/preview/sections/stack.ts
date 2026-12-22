import type { StackAlign, StackGap, StackJustify } from "../../stack.ts";
import { el, row, ui } from "../kit.ts";

const GAPS: readonly StackGap[] = ["none", "xs", "sm", "md", "lg", "xl"];
const ALIGNS: readonly StackAlign[] = ["start", "center", "end", "stretch"];
const JUSTIFIES: readonly StackJustify[] = ["start", "center", "end", "between"];

const box = (tall = false) =>
  el("div", { class: `min-w-6 rounded-acme-sm bg-acme-accent-default ${tall ? "h-10" : "h-6"}` });
const FRAME = "w-32 rounded-acme-md border border-acme-border-default p-1";

export const stack = () => [
  ...GAPS.map((gap) =>
    row(`Gap ${gap}`, ui.Stack({ layout: "horizontal", gap }, box(), box(), box())),
  ),
  row(
    "Align",
    ...ALIGNS.map((align) =>
      ui.Stack(
        { layout: "horizontal", gap: "xs", align, class: FRAME },
        box(true),
        el("div", { class: "min-h-4 min-w-6 rounded-acme-sm bg-acme-border-strong" }),
      ),
    ),
  ),
  row(
    "Justify",
    ...JUSTIFIES.map((justify) =>
      ui.Stack({ layout: "horizontal", gap: "xs", justify, class: FRAME }, box(), box()),
    ),
  ),
  row(
    "Wrap",
    ui.Stack(
      { layout: "horizontal", gap: "xs", wrap: true, class: FRAME },
      ...Array.from({ length: 6 }, () => box()),
    ),
  ),
  row("Vertical", ui.Stack({ layout: "vertical", gap: "xs", class: FRAME }, box(), box())),
];
