import {
  // keep-sorted start case=no ignore_prefixes=type
  Combobox,
  DatePicker,
  type DateRange,
  DateRangePicker,
  type IsoDate,
  type IsoTime,
  Select,
  Slider,
  TimePicker,
  // keep-sorted end
} from "@acme/ui-native";
import { useState } from "react";
import { Section } from "./Section.tsx";

// keep-sorted start block=yes newline_separated=yes
// The cities the combobox finds by typing; one has an accent that typing can leave out.
const CITIES = [
  { value: "berlin", label: "Berlin" },
  { value: "busan", label: "Busan" },
  { value: "lisbon", label: "Lisbon" },
  { value: "melbourne", label: "Melbourne" },
  { value: "osaka", label: "Osaka" },
  { value: "sao-paulo", label: "São Paulo" },
  { value: "seoul", label: "Seoul" },
  { value: "toronto", label: "Toronto" },
];

// More options than fit in the sheet at once, so its list has something to scroll.
const COUNTRIES = [
  { value: "au", label: "Australia" },
  { value: "br", label: "Brazil" },
  { value: "ca", label: "Canada" },
  { value: "fr", label: "France" },
  { value: "de", label: "Germany" },
  { value: "in", label: "India" },
  { value: "jp", label: "Japan" },
  { value: "kr", label: "South Korea" },
  { value: "es", label: "Spain" },
  { value: "gb", label: "United Kingdom" },
  { value: "us", label: "United States" },
] as const;

const CURRENCIES = [
  { value: "krw", label: "Korean won" },
  { value: "usd", label: "US dollar" },
] as const;

const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "ko", label: "한국어" },
  { value: "ja", label: "日本語" },
] as const;

// The rooms of a building by floor, one of them closed.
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

const TIME_ZONES = [
  { value: "seoul", label: "Seoul", description: "UTC+9" },
  { value: "berlin", label: "Berlin", description: "UTC+1" },
  { value: "london", label: "London", description: "UTC+0" },
  { value: "new-york", label: "New York", description: "UTC−5" },
] as const;

// The days the multiple select chooses reminders on.
const WEEKDAYS = [
  { value: "mon", label: "Monday" },
  { value: "tue", label: "Tuesday" },
  { value: "wed", label: "Wednesday" },
  { value: "thu", label: "Thursday" },
  { value: "fri", label: "Friday" },
];
// keep-sorted end

/** `openSelect` and the others open an overlay at first, for a script that cannot tap. */
export function ControlsSection({
  openSelect,
  openDatePicker,
  openDateRange,
}: {
  openSelect: boolean;
  openDatePicker: boolean;
  openDateRange: boolean;
}) {
  const [country, setCountry] = useState<(typeof COUNTRIES)[number]["value"]>();
  const [zone, setZone] = useState<(typeof TIME_ZONES)[number]["value"]>("seoul");
  const [language, setLanguage] = useState<(typeof LANGUAGES)[number]["value"]>();
  const [reminderDays, setReminderDays] = useState<readonly string[]>(["mon", "thu"]);
  const [city, setCity] = useState<string>("lisbon");
  const [places, setPlaces] = useState<{ value: string; label: string }[]>([...CITIES]);
  const [destinations, setDestinations] = useState<readonly string[]>(["berlin", "seoul"]);
  const [room, setRoom] = useState<string | undefined>("maple");
  // Fixed days, in months that are over: the calendars mark today, and a picture of them must
  // not change from one day to the next.
  const [due, setDue] = useState<IsoDate>("2026-03-10");
  const [starts, setStarts] = useState<IsoDate>();
  const [stay, setStay] = useState<DateRange>({ start: "2026-03-10", end: "2026-03-14" });
  const [leave, setLeave] = useState<DateRange>();
  const [reminderTime, setReminderTime] = useState<IsoTime>("09:30");
  const [meetingTime, setMeetingTime] = useState<IsoTime>();
  const [volume, setVolume] = useState(40);
  const [speed, setSpeed] = useState(1.25);
  const [priceRange, setPriceRange] = useState<[number, number]>([80, 320]);
  return (
    <Section title="Controls">
      <Select
        label="Country"
        placeholder="Choose a country"
        description="Where the invoice is sent."
        options={COUNTRIES}
        value={country}
        onChange={setCountry}
      />
      <Select
        label="Time zone"
        options={TIME_ZONES}
        value={zone}
        onChange={setZone}
        defaultOpen={openSelect}
      />
      <Select
        label="Language"
        placeholder="Choose a language"
        options={LANGUAGES}
        value={language}
        onChange={setLanguage}
        error={language === undefined ? "Choose a language to continue." : undefined}
      />
      <Select
        label="Reminder days"
        placeholder="Choose days"
        description="Choose as many as you like."
        options={WEEKDAYS}
        multiple
        values={reminderDays}
        onValuesChange={setReminderDays}
      />
      <Combobox
        label="City"
        placeholder="Search cities"
        description="Type a few letters to find it."
        options={CITIES}
        value={city}
        onChange={setCity}
      />
      <Combobox
        label="Destinations"
        placeholder="Search cities"
        description="Choose several cities, or type a new one. Tap a tag to remove it."
        options={places}
        multiple
        values={destinations}
        onValuesChange={setDestinations}
        onCreate={(name) => {
          setPlaces([...places, { value: name, label: name }]);
          setDestinations([...destinations, name]);
        }}
      />
      <Select
        label="Meeting room"
        placeholder="Choose a room"
        options={ROOMS}
        value={room}
        onChange={setRoom}
        clearable
        onClear={() => setRoom(undefined)}
      />
      <Select label="Currency" options={CURRENCIES} value="krw" onChange={() => {}} disabled />
      <DatePicker
        label="Due date"
        description="Within the current sprint."
        value={due}
        onChange={setDue}
        min="2026-03-05"
        max="2026-04-20"
        defaultOpen={openDatePicker}
      />
      <DatePicker
        label="Start date"
        placeholder="Choose a day"
        value={starts}
        onChange={setStarts}
        error={starts === undefined ? "Choose when the project starts." : undefined}
      />
      <DatePicker label="Locked" value="2026-03-10" onChange={() => {}} disabled />
      {/* A stay of two nights at least inside March and April, a leave with no bounds and no
          minimum, where the same day twice is a range of one day, and a locked range. */}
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
        defaultOpen={openDateRange}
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
      <TimePicker
        label="Reminder time"
        description="Every half hour, through the working day."
        value={reminderTime}
        onChange={setReminderTime}
        min="08:00"
        max="20:00"
      />
      <TimePicker
        label="Meeting time"
        placeholder="Choose a time"
        step={15}
        value={meetingTime}
        onChange={setMeetingTime}
        error={meetingTime === undefined ? "Choose when the meeting starts." : undefined}
      />
      <TimePicker label="Locked time" value="09:00" onChange={() => {}} disabled />
      <Slider label="Volume" value={volume} onChange={setVolume} showValue />
      <Slider
        label="Playback speed"
        value={speed}
        onChange={setSpeed}
        min={0.5}
        max={2}
        step={0.25}
        showValue
      />
      <Slider
        label="Price range"
        range
        values={priceRange}
        onValuesChange={setPriceRange}
        min={0}
        max={500}
        step={10}
        showValue
      />
      <Slider label="Brightness" value={60} onChange={() => {}} showValue disabled />
    </Section>
  );
}
