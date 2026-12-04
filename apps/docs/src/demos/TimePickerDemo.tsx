import { type IsoTime, TimePicker } from "@acme/ui";
import { useState } from "react";

export function TimePickerDemo() {
  const [reminder, setReminder] = useState<IsoTime>("09:30");
  const [meeting, setMeeting] = useState<IsoTime>();
  return (
    // Tall enough for the open list, which would otherwise be cut off by the frame.
    <div className="grid min-h-96 content-start gap-4 sm:grid-cols-2">
      <TimePicker
        label="Reminder time"
        description="Every half hour, through the working day."
        min="08:00"
        max="20:00"
        value={reminder}
        onChange={setReminder}
      />
      <TimePicker
        label="Meeting time"
        placeholder="Choose a time"
        step={15}
        value={meeting}
        onChange={setMeeting}
        error={meeting === undefined ? "Choose when the meeting starts." : undefined}
      />
      <TimePicker label="Locked time" value="09:00" disabled />
    </div>
  );
}
