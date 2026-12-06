import { layoutGrid, list, settings, users } from "@acme/tokens/icons";
import {
  // keep-sorted start case=no ignore_prefixes=type
  Tabs,
  // keep-sorted end
} from "@acme/ui-native";
import { useState } from "react";
import { Section } from "./Section.tsx";

const PAGES = [
  { value: "overview", label: "Overview" },
  { value: "activity", label: "Activity" },
  { value: "members", label: "Members" },
  { value: "settings", label: "Settings" },
] as const;

const PAGES_WITH_ICONS = [
  { value: "overview", label: "Overview", icon: layoutGrid },
  { value: "activity", label: "Activity", icon: list },
  { value: "members", label: "Members", icon: users },
  { value: "settings", label: "Settings", icon: settings },
] as const;

export function TabsSection() {
  const [page, setPage] = useState<(typeof PAGES)[number]["value"]>("overview");
  return (
    <Section title="Tabs">
      <Tabs items={PAGES} value={page} onChange={setPage} label="Project pages" />
      <Tabs items={PAGES_WITH_ICONS} value={page} onChange={setPage} label="Project pages" />
      <Tabs
        items={PAGES.slice(0, 3)}
        value={page}
        onChange={setPage}
        label="Project pages"
        fullWidth
      />
    </Section>
  );
}
