import type { IconGlyph } from "@acme/tokens";
import { bell, creditCard, house, settings, users } from "@acme/tokens/icons";
import { bind, el, ui } from "../kit.ts";

const PAGES: readonly { value: string; label: string; icon: IconGlyph }[] = [
  { value: "overview", label: "Overview", icon: house },
  { value: "activity", label: "Activity", icon: bell },
  { value: "members", label: "Members", icon: users },
  { value: "billing", label: "Billing", icon: creditCard },
  { value: "settings", label: "Settings", icon: settings },
];

export const tabs = () => [
  ui.Tabs({ items: PAGES, label: "Workspace pages", ...bind("page") }),
  ui.Tabs({
    items: PAGES.map(({ value, label }) => ({ value, label })),
    label: "Workspace pages, without icons",
    ...bind("page"),
  }),
  ui.Tabs({
    items: PAGES.slice(0, 3),
    label: "Workspace pages, full width",
    ...bind("page"),
    value: (state) =>
      state.page === "billing" || state.page === "settings" ? "overview" : state.page,
    fullWidth: true,
  }),
  // Narrower than its tabs, so the row has to scroll.
  el(
    "div",
    { class: "max-w-xs" },
    ui.Tabs({ items: PAGES, label: "Workspace pages, scrolling", ...bind("page") }),
  ),
];
