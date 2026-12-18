import { Calendar } from "@acme/ui";
import { useState } from "react";

export function CalendarDemo() {
  const [date, setDate] = useState("2026-03-15");
  return <Calendar label="Schedule date" value={date} onChange={setDate} />;
}
