import type { DiffLine } from "../../src/diff-view.ts";
import { builder, type Screen } from "../../src/preview/model.ts";

const LINES: readonly DiffLine[] = [
  { type: "context", oldLine: 41, newLine: 51, content: "const a = 1;" },
  { type: "removed", oldLine: 42, content: "const b = 2;" },
  { type: "added", newLine: 52, content: "const b = 3;" },
];

export function diffView(): Screen {
  const { ui, screen } = builder<Record<string, never>>();
  return screen({}, [
    ui.DiffView({ label: "One column", filename: "app.ts", lines: LINES }),
    ui.DiffView({ label: "Side by side", lines: LINES, layout: "split" }),
  ]);
}
