import { builder, type Screen } from "../../src/preview/model.ts";
import type { SortableListItem } from "../../src/sortable-list.ts";

const ITEMS: readonly SortableListItem[] = [
  { id: "alpha", label: "Alpha" },
  { id: "beta", label: "Beta", description: "A row of two lines" },
  { id: "fixed", label: "Fixed", disabled: true },
  { id: "gamma", label: "Gamma" },
  { id: "delta", label: "Delta" },
];

export function sortableList(): Screen {
  const { ui, el, show, screen } = builder<{
    order: readonly string[];
    reports: number;
    shown: boolean;
  }>();
  return screen({ order: ITEMS.map((item) => item.id), reports: 0, shown: true }, [
    el(
      "div",
      { id: "scroller", style: { height: "400px", "overflow-y": "auto" } },
      ui.SortableList({
        label: "Priority",
        // New objects at each draw, as an app that builds them from its data gives them.
        items: (state) =>
          state.order.flatMap((id) => {
            const item = ITEMS.find((each) => each.id === id);
            return item ? [{ ...item }] : [];
          }),
        onReorder: (state, order) => ({ order, reports: state.reports + 1 }),
      }),
    ),
    ui.SortableList({ label: "Locked", disabled: true, items: ITEMS.slice(0, 2) }),
    show(({ shown }) => shown, ui.SortableList({ label: "Leaving", items: ITEMS.slice(0, 2) })),
    ui.Button({ onPress: () => ({ shown: false }) }, "Take away"),
    el("output", { "aria-label": "Order" }, (state) => state.order.join(" ")),
    el("output", { "aria-label": "Reports" }, (state) => String(state.reports)),
  ]);
}

/** A list to put in order in a dialog, which keeps the focus inside it. */
export function sortableListDialog(): Screen {
  const { ui, screen } = builder<{ open: boolean; order: readonly string[] }>();
  return screen({ open: false, order: ["alpha", "beta", "gamma"] }, [
    ui.Button({ onPress: () => ({ open: true }) }, "Sort"),
    ui.Dialog(
      { open: (state) => state.open, onClose: () => ({ open: false }), title: "Put in order" },
      ui.SortableList({
        label: "Priority",
        items: (state) =>
          ITEMS.filter((item) => state.order.includes(item.id)).toSorted(
            (a, b) => state.order.indexOf(a.id) - state.order.indexOf(b.id),
          ),
        onReorder: (_, order) => ({ order }),
      }),
    ),
  ]);
}
