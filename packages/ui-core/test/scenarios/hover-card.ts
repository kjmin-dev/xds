import { builder, type Screen } from "../../src/preview/model.ts";
import { keep } from "./keep.ts";

/**
 * A hover card with two links, between two buttons, so that the order the keyboard goes
 * through them and the page in can be told; one whose openness the screen keeps and shows, with
 * the number of times it was told of a change, and a button that opens it from outside; and one
 * its owner keeps shut whatever points at it; and one that a link opens.
 */
export function hoverCard(): Screen {
  const { ui, el, screen } = builder<{ reviewing: boolean; changes: number }>();
  return screen({ reviewing: false, changes: 0 }, [
    ui.Button({}, "Previous action"),
    ui.HoverCard(
      { trigger: ui.Button({}, "Owner"), openDelay: 0, closeDelay: 0 },
      ui.Link({ href: "#profile" }, "View profile"),
      ui.Link({ href: "#activity" }, "View activity"),
      ui.Kbd({ label: "F2" }),
    ),
    ui.Button({}, "Next action"),
    ui.HoverCard(
      {
        trigger: ui.Button({}, "Reviewer"),
        openDelay: 0,
        closeDelay: 0,
        open: (state) => state.reviewing,
        onOpenChange: (state, reviewing) => ({ reviewing, changes: state.changes + 1 }),
      },
      ui.Text({}, "Reviews on Fridays."),
    ),
    ui.Button({ onPress: () => ({ reviewing: true }) }, "Show the reviewer"),
    el(
      "p",
      {},
      (state) => (state.reviewing ? "Reviewer shown" : "Reviewer hidden"),
      ", told ",
      (state) => state.changes,
      " times.",
    ),
    ui.HoverCard(
      {
        trigger: ui.Button({}, "Kept shut"),
        openDelay: 0,
        closeDelay: 0,
        open: false,
        onOpenChange: keep,
      },
      ui.Text({}, "Never shown."),
    ),
    ui.HoverCard(
      {
        trigger: ui.Link({ href: "#ada" }, "@ada"),
        openDelay: 0,
        closeDelay: 0,
      },
      ui.Link({ href: "#follow" }, "Follow Ada"),
    ),
  ]);
}
