import { builder, type Screen } from "../../src/preview/model.ts";

export const PAGES = [
  { value: "overview", label: "Overview" },
  { value: "activity", label: "Activity" },
  { value: "members", label: "Members" },
  { value: "billing", label: "Billing" },
] as const;

export function tabs(): Screen {
  const { ui, bind, screen } = builder<{ page: string }>();
  return screen(
    { page: "overview" },
    ui.Tabs({ items: PAGES, label: "Workspace pages", ...bind("page") }),
  );
}
