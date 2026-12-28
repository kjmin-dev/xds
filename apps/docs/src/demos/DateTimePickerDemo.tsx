import { DateTimePicker } from "@acme/ui";
import { useState } from "react";

export function DateTimePickerDemo() {
  const [value, setValue] = useState<string | undefined>("2026-03-10T09:30");
  return (
    <DateTimePicker
      label="Publish window"
      value={value}
      onValueChange={setValue}
      clearable
      onClear={() => setValue(undefined)}
      description="Scheduled in your local time zone."
    />
  );
}
