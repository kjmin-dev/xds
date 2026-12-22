import type { DiffLine } from "../../diff-view.ts";
import { el, ui } from "../kit.ts";

const LINES: readonly DiffLine[] = [
  { type: "context", oldLine: 12, newLine: 12, content: "export function greet(name: string) {" },
  { type: "removed", oldLine: 13, content: '  return "Hello " + name;' },
  { type: "added", newLine: 13, content: '  return "Hello, " + name + "!";' },
  { type: "context", oldLine: 14, newLine: 14, content: "}" },
];

export const diffView = () => [
  el(
    "div",
    { class: "flex max-w-2xl flex-col gap-6" },
    ui.DiffView({
      label: "Greeting diff (unified)",
      filename: "src/greet.ts",
      lines: LINES,
      layout: "unified",
    }),
    ui.DiffView({
      label: "Greeting diff (split)",
      filename: "src/greet.ts",
      lines: LINES,
      layout: "split",
    }),
  ),
];
