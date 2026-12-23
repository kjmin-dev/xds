import { el, ui } from "../kit.ts";

const NOTES = [
  "Tokens are compiled for every client from one source.",
  "Every pair of colors is checked for its contrast.",
  "The web libraries share their classes and their behavior.",
  "The native clients follow the same contract.",
  "Each component is drawn in light and dark.",
  "The keyboard reaches everything a pointer does.",
  "Motion stops for a person who asks for less of it.",
  "Layouts read from right to left as well.",
];

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August"];

const column = () =>
  ui.Stack(
    { layout: "vertical", gap: "xs" },
    ...NOTES.map((note, index) => ui.Text({ variant: "detail" }, `${index + 1}. ${note}`)),
  );

const chips = () =>
  ui.Stack(
    { layout: "horizontal", gap: "sm" },
    ...MONTHS.map((month) => ui.Badge({ tone: "neutral" }, month)),
  );

// Each starts at its start, so only the edges with more beyond them fade.
export const scrollArea = () => [
  el(
    "div",
    { class: "grid max-w-2xl gap-4 sm:grid-cols-2" },
    ui.ScrollArea({ label: "Release notes", maxHeight: 112, fadeEdges: true }, column()),
    ui.ScrollArea({ label: "Release notes, plain", maxHeight: 112 }, column()),
    ui.ScrollArea({ label: "Months", orientation: "horizontal", fadeEdges: true }, chips()),
    ui.ScrollArea(
      { label: "Table of months", orientation: "both", maxHeight: 112, fadeEdges: true },
      ui.Stack({ layout: "vertical", gap: "sm" }, chips(), chips(), chips(), chips(), chips()),
    ),
    ui.ScrollArea(
      { label: "A short note", fadeEdges: true },
      ui.Text({ variant: "detail" }, "All of this fits, so no edge fades."),
    ),
  ),
];
