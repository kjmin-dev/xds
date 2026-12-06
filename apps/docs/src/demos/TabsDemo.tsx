import { bell, creditCard, house, users } from "@acme/tokens/icons";
import { type IconGlyph, Tabs, Text } from "@acme/ui";
import { useState } from "react";

const PAGES = [
  { value: "overview", label: "Overview", icon: house },
  { value: "activity", label: "Activity", icon: bell },
  { value: "members", label: "Members", icon: users },
  { value: "billing", label: "Billing", icon: creditCard },
] as const satisfies readonly { value: string; label: string; icon: IconGlyph }[];

const DETAILS = [
  { value: "comments", label: "Comments" },
  { value: "history", label: "Change history" },
  { value: "linked", label: "Linked issues" },
] as const;

export function TabsDemo() {
  const [page, setPage] = useState<(typeof PAGES)[number]["value"]>("overview");
  const [detail, setDetail] = useState<(typeof DETAILS)[number]["value"]>("comments");
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Tabs items={PAGES} value={page} onChange={setPage} label="Workspace pages" />
        {/* The tabs are only the row: the page shows the view that matches the value. */}
        <Text variant="detail" tone="secondary">
          The {PAGES.find((item) => item.value === page)?.label} view goes here.
        </Text>
      </div>
      <Tabs items={DETAILS} value={detail} onChange={setDetail} label="Issue details" fullWidth />
    </div>
  );
}
