import { builder, type Screen } from "../../src/preview/model.ts";
import { keep } from "./keep.ts";

/**
 * A pagination whose page the screen keeps and shows, one whose owner keeps page 2 whatever is
 * pressed, and one that keeps its own, from the last page, with its own names for the steps.
 */
export function pagination(): Screen {
  const { ui, el, bind, screen } = builder<{ results: number }>();
  return screen({ results: 1 }, [
    ui.Pagination({ count: 12, ...bind("results") }),
    el("p", {}, "Showing page ", (state) => String(state.results)),
    ui.Pagination({ label: "Kept", count: 3, value: 2, onChange: keep }),
    ui.Pagination({
      label: "Own",
      count: 8,
      defaultValue: 8,
      previousLabel: "Back",
      nextLabel: "On",
    }),
  ]);
}
