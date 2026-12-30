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

/** The rooms of a building by floor, one of them closed. */
const ROOMS = [
  { value: "maple", label: "Maple", group: "First floor" },
  {
    value: "cedar",
    label: "Cedar",
    description: "Closed for repairs",
    disabled: true,
    group: "First floor",
  },
  { value: "birch", label: "Birch", group: "Second floor" },
  { value: "elm", label: "Elm", group: "Second floor" },
];

export function Pickers() {
  const country = signal("kr");
  const room = signal<string | null>("maple");
  const region = signal<string | null>(null);
  const offices = signal([
    { value: "berlin", label: "Berlin" },
    { value: "lisbon", label: "Lisbon" },
    { value: "seoul", label: "Seoul" },
  ]);
  const cities = signal(["seoul"]);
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
      <Select
        label="Meeting room"
        placeholder="Choose a room"
        options={ROOMS}
        value={room()}
        clearable
        onChange={(event) => room.set(event.value)}
        onClear={() => room.set(null)}
      />
      <Combobox
        label="Region"
        placeholder="Search region..."
        options={COUNTRIES}
        value={region()}
        onChange={(event) => region.set(event.value)}
      />
      <Combobox
        label="Offices"
        placeholder="Add cities"
        description="Choose one or more offices, or type a new one."
        options={offices()}
        multiple
        values={cities()}
        creatable
        onValuesChange={(event) => cities.set(event.value)}
        onCreate={(event) => {
          offices.set([...offices(), { value: event.value, label: event.value }]);
          cities.set([...cities(), event.value]);
        }}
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
        clearable
        onClear={() => release.set("")}
      />
      <ColorPicker
        label="Brand accent"
        value={accent()}
        onChange={(event) => accent.set(event.value)}
      />
    </SectionCard>
  );
}
