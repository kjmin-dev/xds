import type { IconGlyph } from "@acme/tokens";
import { ban, checkCheck, eye, flag, history, messageSquare, tag, user } from "@acme/tokens/icons";
import type { CustomChipVariant } from "../../chip.ts";
import { el, row, ui } from "../kit.ts";
import type { Overlay } from "../page.ts";

const FILTERS: readonly { value: string; label: string; icon: IconGlyph }[] = [
  { value: "open", label: "Open", icon: flag },
  { value: "mine", label: "Assigned to me", icon: user },
  { value: "mentions", label: "Mentions", icon: messageSquare },
  { value: "review", label: "Needs review", icon: eye },
  { value: "blocked", label: "Blocked", icon: ban },
  { value: "done", label: "Done this week", icon: checkCheck },
  { value: "archived", label: "Archived", icon: history },
];

export const chips = (_open?: Overlay, extraVariants: readonly CustomChipVariant[] = []) => [
  row(
    "state",
    ui.Chip({ label: "Unselected" }),
    ui.Chip({ label: "Selected", selected: true }),
    ui.Chip({ label: "Icon", iconStart: tag }),
    ui.Chip({ label: "Icon, selected", iconStart: tag, selected: true }),
    ui.Chip({ label: "Disabled", disabled: true }),
    ui.Chip({ label: "Disabled, selected", selected: true, disabled: true }),
  ),
  ...extraVariants.map((variant) =>
    row(
      variant.name,
      ui.Chip({ variant, label: "Unselected" }),
      ui.Chip({ variant, label: "Selected", selected: true }),
      ui.Chip({ variant, label: "Disabled", disabled: true }),
    ),
  ),
  row(
    "bar",
    // Narrower than its chips, so the row has to scroll.
    el(
      "div",
      { class: "max-w-md min-w-0 flex-1" },
      ui.ChipBar(
        { label: "Filter the tasks" },
        ...FILTERS.map((filter) =>
          ui.Chip({
            label: filter.label,
            iconStart: filter.icon,
            selected: (state) => state.filters.includes(filter.value),
            onPress: (state) => ({
              filters: state.filters.includes(filter.value)
                ? state.filters.filter((other) => other !== filter.value)
                : [...state.filters, filter.value],
            }),
          }),
        ),
      ),
    ),
  ),
];
