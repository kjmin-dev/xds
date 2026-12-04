import { type DateRange, DateRangePicker } from "@acme/ui";
import { useState } from "react";

export function DateRangePickerDemo() {
  const [stay, setStay] = useState<DateRange>({ start: "2026-03-10", end: "2026-03-14" });
  const [leave, setLeave] = useState<DateRange>();
  return (
    // Tall enough for the open calendar, which would otherwise be cut off by the frame.
    <div className="grid min-h-128 content-start gap-4 sm:grid-cols-2">
      <DateRangePicker
        label="Stay"
        value={stay}
        onChange={setStay}
        min="2026-03-05"
        max="2026-04-20"
        minLength={2}
        maxLength={14}
        startLabel="Check-in"
        endLabel="Check-out"
        description="Two nights at least."
      />
      <DateRangePicker
        label="Leave"
        placeholder="Choose the days"
        value={leave}
        onChange={setLeave}
        error={leave === undefined ? "Choose the days of your leave." : undefined}
      />
      <DateRangePicker
        label="Locked range"
        value={{ start: "2026-03-10", end: "2026-03-14" }}
        onChange={() => {}}
        disabled
      />
    </div>
  );
}
