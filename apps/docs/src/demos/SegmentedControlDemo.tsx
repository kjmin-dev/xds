import { SegmentedControl } from "@acme/ui";
import { useState } from "react";

const VIEWS = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
] as const;

export function SegmentedControlDemo() {
  const [view, setView] = useState<(typeof VIEWS)[number]["value"]>("week");
  return <SegmentedControl aria-label="Period" options={VIEWS} value={view} onChange={setView} />;
}
