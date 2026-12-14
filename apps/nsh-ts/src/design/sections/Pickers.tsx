import {
  ColorPicker,
  Combobox,
  DatePicker,
  DateRangePicker,
  DateTimePicker,
  type DayRange,
  Select,
  TimePicker,
} from "@acme/ui-nsh";
import { signal } from "nsh";
import { SectionCard } from "../SectionCard.tsx";

const COUNTRIES = [
  { value: "us", label: "United States" },
  { value: "kr", label: "South Korea" },
  { value: "jp", label: "Japan" },
  { value: "de", label: "Germany" },
];

export function Pickers() {
  const country = signal("kr");
  const region = signal<string | null>(null);
  const launch = signal<string | null>("2026-06-15");
  const sprint = signal<DayRange | null>(null);
  const standup = signal("09:30");
  const release = signal("2026-06-15T14:00");
  const accent = signal("#4F46E5");
  return (
    <SectionCard
      title="Pickers"
      description="Select, combobox, date/time/range pickers, and color picker."
    >
      <Select
        label="Country"
        options={COUNTRIES}
        value={country()}
        onChange={(event) => country.set(event.value)}
      />
      <Combobox
        label="Region"
        placeholder="Search region..."
        options={COUNTRIES}
        value={region()}
        onChange={(event) => region.set(event.value)}
      />
      <DatePicker
        label="Launch date"
        value={launch()}
        onChange={(event) => launch.set(event.value)}
      />
      <DateRangePicker
        label="Sprint window"
        value={sprint()}
        onChange={(event) => sprint.set(event.value)}
      />
      <TimePicker
        label="Standup"
        value={standup()}
        onChange={(event) => standup.set(event.value)}
      />
      <DateTimePicker
        label="Release slot"
        value={release()}
        onValueChange={(event) => release.set(event.value)}
      />
      <ColorPicker
        label="Brand accent"
        value={accent()}
        onChange={(event) => accent.set(event.value)}
      />
    </SectionCard>
  );
}
