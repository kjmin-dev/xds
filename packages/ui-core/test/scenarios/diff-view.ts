import type { DiffLine } from "../../src/diff-view.ts";
import { builder, type Screen } from "../../src/preview/model.ts";

const LINES: readonly DiffLine[] = [
  { type: "context", oldLine: 41, newLine: 51, content: "const a = 1;" },
  { type: "removed", oldLine: 42, content: "const b = 2;" },
  { type: "added", newLine: 52, content: "const b = 3;" },
];

// What an agent may write: a type of its own for a line that did not change.
const UNKNOWN = [
  { type: "unchanged", oldLine: 1, newLine: 1, content: "same" },
  { type: "removed", oldLine: 2, content: "old" },
] as readonly unknown[] as readonly DiffLine[];

const LONG =
  "export const endpoint = readEnvironment('SERVICE_ENDPOINT') ?? 'https://example.com';";
const WIDE: readonly DiffLine[] = [
  { type: "context", oldLine: 1, newLine: 1, content: "short" },
  { type: "removed", oldLine: 2, content: "old" },
  { type: "added", newLine: 2, content: `${LONG} ${LONG}` },
];

const line = (type: DiffLine["type"], content: string): DiffLine => ({ type, content });
const UNEVEN = [
  line("removed", "a"),
  line("removed", "b"),
  line("added", "c"),
  line("context", "d"),
  line("added", "e"),
  line("removed", "f"),
];

export function diffView(): Screen {
  const { ui, screen } = builder<Record<string, never>>();
  return screen({}, [
    ui.DiffView({ label: "One column", filename: "app.ts", lines: LINES }),
    ui.DiffView({ label: "Side by side", lines: LINES, layout: "split" }),
    ui.DiffView({ label: "Unknown, one column", lines: UNKNOWN }),
    ui.DiffView({ label: "Unknown, side by side", lines: UNKNOWN, layout: "split" }),
    ui.DiffView({ label: "Wide, one column", lines: WIDE }),
    ui.DiffView({ label: "Wide, side by side", lines: WIDE, layout: "split" }),
    ui.DiffView({ label: "Uneven", lines: UNEVEN, layout: "split" }),
  ]);
}
