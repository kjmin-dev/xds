import { bind, el, keep, ui } from "../kit.ts";

const PLANS = [
  { value: "free", label: "Free", description: "Up to 3 projects" },
  { value: "team", label: "Team", description: "Up to 20 people" },
  { value: "business", label: "Business", description: "Single sign-on and audit logs" },
  { value: "enterprise", label: "Enterprise", description: "A contract of your own" },
];

const COUNTRIES = [
  "Argentina",
  "Australia",
  "Brazil",
  "Canada",
  "France",
  "Germany",
  "Japan",
  "Korea",
  "Mexico",
  "Spain",
  "United Kingdom",
  "United States",
].map((name) => ({ value: name.toLowerCase().replace(/ /g, "-"), label: name }));

const TIME_ZONES = [
  { value: "utc", label: "Coordinated Universal Time" },
  { value: "seoul", label: "Seoul" },
  { value: "berlin", label: "Berlin" },
];

const CURRENCIES = [{ value: "eur", label: "Euro" }];

/** The cities a combobox finds by typing; one has an accent that typing can leave out. */
export const CITIES = [
  { value: "berlin", label: "Berlin" },
  { value: "busan", label: "Busan" },
  { value: "lisbon", label: "Lisbon" },
  { value: "melbourne", label: "Melbourne" },
  { value: "osaka", label: "Osaka" },
  { value: "sao-paulo", label: "São Paulo" },
  { value: "seoul", label: "Seoul" },
  { value: "toronto", label: "Toronto" },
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

/** The days a multiple select chooses reminders on. */
const WEEKDAYS = [
  { value: "mon", label: "Monday" },
  { value: "tue", label: "Tuesday" },
  { value: "wed", label: "Wednesday" },
  { value: "thu", label: "Thursday" },
  { value: "fri", label: "Friday" },
];

export const controls = () => [
  el(
    "div",
    { class: "grid gap-4 sm:grid-cols-2" },
    el(
      "div",
      {},
      ui.Select({
        label: "Plan",
        options: PLANS,
        ...bind("plan"),
        description: "Change it at any time.",
      }),
    ),
    ui.Select({
      label: "Country",
      placeholder: "Choose a country",
      options: COUNTRIES,
      ...bind("country"),
    }),
    ui.Select({
      label: "Time zone",
      placeholder: "Choose a time zone",
      options: TIME_ZONES,
      ...bind("timeZone"),
      error: (state) =>
        state.timeZone === undefined ? "Choose a time zone for the reminders." : undefined,
    }),
    ui.Select({
      label: "Reminder days",
      placeholder: "Choose days",
      options: WEEKDAYS,
      multiple: true,
      values: (state) => state.reminderDays,
      onValuesChange: (_, values) => ({ reminderDays: values }),
      description: "Choose as many as you like.",
    }),
    ui.Combobox({
      label: "City",
      placeholder: "Search cities",
      options: CITIES,
      ...bind("city"),
      description: "Type a few letters to find it.",
    }),
    ui.Combobox({
      label: "Offices",
      placeholder: "Add cities",
      options: (state) => state.offices,
      multiple: true,
      values: (state) => state.cities,
      onValuesChange: (_, values) => ({ cities: values }),
      onCreate: (state, name) => ({
        offices: [...state.offices, { value: name, label: name }],
        cities: [...state.cities, name],
      }),
      description: "Choose one or more offices, or type a new one.",
    }),
    ui.Select({
      label: "Meeting room",
      placeholder: "Choose a room",
      options: ROOMS,
      ...bind("room"),
      clearable: true,
      onClear: () => ({ room: undefined }),
    }),
    ui.Select({
      label: "Currency",
      options: CURRENCIES,
      value: "eur",
      onChange: keep,
      disabled: true,
    }),
  ),
  // Fixed days, so that a capture of the open calendar shows the same month, March 2026,
  // whatever day it is taken on, and in it no ring for today.
  el(
    "div",
    { class: "grid gap-4 sm:grid-cols-2" },
    ui.DatePicker({
      label: "Due date",
      ...bind("dueDate"),
      min: "2026-03-05",
      max: "2026-04-20",
      description: "Within the current sprint.",
    }),
    ui.DatePicker({
      label: "Start date",
      placeholder: "Choose a day",
      ...bind("startDate"),
      error: (state) =>
        state.startDate === undefined ? "Choose when the project starts." : undefined,
    }),
    ui.DatePicker({ label: "Locked", value: "2026-03-10", onChange: keep, disabled: true }),
  ),
  el(
    "div",
    { class: "grid gap-4 sm:grid-cols-2" },
    ui.TimePicker({
      label: "Reminder time",
      ...bind("reminderTime"),
      min: "08:00",
      max: "20:00",
      description: "Every half hour, through the working day.",
    }),
    ui.TimePicker({
      label: "Meeting time",
      placeholder: "Choose a time",
      step: 15,
      ...bind("meetingTime"),
      error: (state) =>
        state.meetingTime === undefined ? "Choose when the meeting starts." : undefined,
    }),
    ui.TimePicker({ label: "Locked time", value: "09:00", onChange: keep, disabled: true }),
  ),
  // The same days for the ranges. Leave has no bounds and no minimum length, so the same day
  // pressed twice is a range of one day.
  el(
    "div",
    { class: "grid gap-4 sm:grid-cols-2" },
    ui.DateRangePicker({
      label: "Stay",
      ...bind("stay"),
      min: "2026-03-05",
      max: "2026-04-20",
      minLength: 2,
      maxLength: 14,
      startLabel: "Check-in",
      endLabel: "Check-out",
      description: "Two nights at least.",
    }),
    ui.DateRangePicker({
      label: "Leave",
      placeholder: "Choose the days",
      ...bind("leave"),
      error: (state) => (state.leave === undefined ? "Choose the days of your leave." : undefined),
    }),
    ui.DateRangePicker({
      label: "Locked range",
      value: { start: "2026-03-10", end: "2026-03-14" },
      onChange: keep,
      disabled: true,
    }),
  ),
  el(
    "div",
    { class: "grid gap-x-8 gap-y-6 sm:grid-cols-2" },
    ui.Slider({ label: "Volume", ...bind("volume"), showValue: true }),
    ui.Slider({
      label: "Font size",
      min: 12,
      max: 24,
      step: 2,
      ...bind("fontSize"),
      showValue: true,
    }),
    ui.Slider({ label: "Brightness", ...bind("volume") }),
    ui.Slider({
      label: "Price range",
      range: true,
      values: (state) => state.priceRange,
      onValuesChange: (_, values) => ({ priceRange: values }),
      min: 0,
      max: 100,
      step: 5,
      showValue: true,
    }),
    ui.Slider({
      label: "Balance, locked",
      value: 30,
      onChange: keep,
      disabled: true,
      showValue: true,
    }),
  ),
];
