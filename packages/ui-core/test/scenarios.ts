// What each scenario of the behavior tests draws. The screens are data in the form of the
// design preview's (@acme/ui-core/preview), so every web library draws the same labels and
// options with the renderer of its design preview, and runs behavior.ts against them. They
// follow the design preview of the web apps.

import type { DateRange } from "../src/date-range-picker.ts";
import { builder, type Screen } from "../src/preview/model.ts";
import type { TableSort } from "../src/table.ts";
import { queueToast } from "../src/toast-queue.ts";

/** The screens behavior.ts checks; SCREENS, at the end, says what each one draws. */
export type Scenario =
  | "controlled"
  | "selection"
  | "indeterminate"
  | "radio-group"
  | "tabs"
  | "link"
  | "breadcrumb"
  | "pagination"
  | "table"
  | "menu"
  | "popover"
  | "select"
  | "combobox"
  | "time-picker"
  | "date-picker"
  | "date-range-picker"
  | "dialog"
  | "slider"
  | "accordion"
  | "tooltip"
  | "toast"
  | "toast-queue"
  | "defaults"
  | "labels"
  | "parts"
  | "uncontrolled"
  | "focus";

export const DELIVERY = [
  { value: "standard", label: "Standard", description: "Three to five working days. Free." },
  { value: "express", label: "Express", description: "The next working day. 9 euros." },
  { value: "pickup", label: "Pick up in a store" },
] as const;

export const SIZES = [
  { value: "s", label: "Small" },
  { value: "m", label: "Medium" },
  { value: "l", label: "Large" },
] as const;

export const SIZE_ERROR = "Choose a size to continue.";

export const PAGES = [
  { value: "overview", label: "Overview" },
  { value: "activity", label: "Activity" },
  { value: "members", label: "Members" },
  { value: "billing", label: "Billing" },
] as const;

export const PLANS = [
  { value: "free", label: "Free", description: "Up to 3 projects" },
  { value: "team", label: "Team", description: "Up to 20 people" },
  { value: "business", label: "Business", description: "Single sign-on and audit logs" },
] as const;

export const COUNTRIES = ["Canada", "France", "Germany", "Japan", "Korea"].map((label) => ({
  value: label.toLowerCase(),
  label,
}));

export const COUNTRY_PLACEHOLDER = "Choose a country";

export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday"].map((label) => ({
  value: label.slice(0, 3).toLowerCase(),
  label,
}));

// Far from any day the tests run on, so that no cell is today; a Tuesday, with a minimum five
// days earlier, in a month of 31 days.
export const DUE = { value: "2026-03-10", min: "2026-03-05", max: "2026-04-20" } as const;

export const START_PLACEHOLDER = "Choose a day";

export const START_ERROR = "Choose when the project starts.";

// A stay of four nights in DUE's month, of two nights at least and fourteen at most, between
// DUE's min and max.
export const STAY = { start: "2026-03-10", end: "2026-03-14" } as const;

export const STAY_BOUNDS = { min: DUE.min, max: DUE.max } as const;

export const STAY_LENGTH = { min: 2, max: 14 } as const;

export const LEAVE_PLACEHOLDER = "Choose the days";

export const LEAVE_ERROR = "Choose the days of your leave.";

export const CONFIRM = {
  title: "Delete the weekly report?",
  description: "The report and its 12 comments are removed for everyone.",
} as const;

export const QUESTION = {
  title: "Keep the changes?",
  description: "You edited the report in another window.",
} as const;

export const QUESTIONS = [
  { value: "cancel", title: "Can I cancel at any time?", content: "Yes, until the period ends." },
  { value: "seats", title: "How are seats counted?", content: "Each person takes a seat." },
] as const;

export const PREFERENCES = [
  { value: "notifications", title: "Notifications", content: "Choose what you hear about." },
  { value: "privacy", title: "Privacy", content: "Choose who can see your profile." },
] as const;

// Long enough that the test can rest the pointer on the toast before it is gone, short enough
// that waiting it out does not slow the suite down much.
export const TOAST = { message: "The draft was deleted.", duration: 1000 } as const;

const keep = () => undefined;

/** The value of a field whose owner keeps it, whatever is typed. */
export const KEPT = "Weekly report";

/** The value of a text area whose owner keeps it. */
export const KEPT_NOTES = "Ship the report.\nBook the room.";

// In a form with a reset button, which puts every field of the form back to its default value.
function controlled(): Screen {
  const { ui, el, bind, screen } = builder<{ email: string }>();
  return screen(
    { email: "" },
    el(
      "form",
      {},
      ui.TextField({ label: "Email", ...bind("email") }),
      ui.TextField({ label: "Project name", value: KEPT, onChange: keep }),
      ui.TextField({ label: "Notes", multiline: true, value: KEPT_NOTES, onChange: keep }),
      ui.Switch({ checked: false, onChange: keep, label: "Off" }),
      ui.Checkbox({ checked: true, onChange: keep, label: "On" }),
      ui.RadioGroup({ label: "Delivery", options: DELIVERY, value: "express", onChange: keep }),
      ui.Button({ type: "reset" }, "Reset"),
    ),
  );
}

function selection(): Screen {
  const { ui, bind, screen } = builder<{ notifications: boolean; remember: boolean }>();
  return screen({ notifications: true, remember: true }, [
    ui.Switch({ label: "Notifications", ...bind("notifications", "checked") }),
    ui.Switch({ checked: true, onChange: keep, label: "Locked", disabled: true }),
    ui.Checkbox({ label: "Remember me", ...bind("remember", "checked") }),
    ui.Checkbox({ checked: false, onChange: keep, label: "Unchecked", disabled: true }),
  ]);
}

// A checkbox for a group, mixed while some of the group are checked, and one whose app never
// clears its mixed state.
function indeterminate(): Screen {
  const { ui, bind, screen } = builder<{ email: boolean; texts: boolean }>();
  return screen({ email: true, texts: false }, [
    ui.Checkbox({
      label: "All",
      checked: (state) => state.email && state.texts,
      indeterminate: (state) => state.email !== state.texts,
      onChange: (_, checked: boolean) => ({ email: checked, texts: checked }),
    }),
    ui.Checkbox({ label: "Email", ...bind("email", "checked") }),
    ui.Checkbox({ label: "Text messages", ...bind("texts", "checked") }),
    ui.Checkbox({ label: "Kept", checked: false, indeterminate: true, onChange: keep }),
  ]);
}

function radioGroup(): Screen {
  const { ui, bind, screen } = builder<{ delivery: string; size: string | undefined }>();
  return screen({ delivery: "standard", size: undefined }, [
    ui.RadioGroup({ label: "Delivery", options: DELIVERY, ...bind("delivery") }),
    ui.RadioGroup({
      label: "Size",
      options: SIZES,
      ...bind("size"),
      error: (state) => (state.size === undefined ? SIZE_ERROR : undefined),
    }),
  ]);
}

function tabs(): Screen {
  const { ui, bind, screen } = builder<{ page: string }>();
  return screen(
    { page: "overview" },
    ui.Tabs({ items: PAGES, label: "Workspace pages", ...bind("page") }),
  );
}

export const LINKS = {
  page: "Back to the top",
  external: "Example",
  action: "Show the terms",
  disabled: "Unavailable",
} as const;

// A link of each kind, and a button after the disabled one, for where Tab goes past it.
function link(): Screen {
  const { ui, el, screen } = builder<{ presses: number }>();
  const press = (state: { presses: number }) => ({ presses: state.presses + 1 });
  return screen({ presses: 0 }, [
    ui.Link({ href: "#top" }, LINKS.page),
    ui.Link({ href: "https://example.com", external: true }, LINKS.external),
    ui.Link({ onPress: press }, LINKS.action),
    ui.Link({ onPress: press, disabled: true }, LINKS.disabled),
    ui.Button({}, "After"),
    el("p", {}, "Presses: ", (state) => String(state.presses)),
  ]);
}

// A trail of three places: one with an address, one the app moves to itself, and the current one.
function breadcrumb(): Screen {
  const { ui, el, screen } = builder<{ moved: number }>();
  return screen({ moved: 0 }, [
    ui.Breadcrumb({
      items: [
        { label: "Home", href: "#top" },
        { label: "Projects", onPress: (state: { moved: number }) => ({ moved: state.moved + 1 }) },
        { label: "Website redesign" },
      ],
    }),
    el("p", {}, "Moved: ", (state) => String(state.moved)),
  ]);
}

/**
 * A pagination whose page the screen keeps and shows, one whose owner keeps page 2 whatever is
 * pressed, and one that keeps its own, from the last page, with its own names for the steps.
 */
function pagination(): Screen {
  const { ui, el, bind, screen } = builder<{ results: number }>();
  return screen({ results: 1 }, [
    ui.Pagination({ count: 12, ...bind("results") }),
    el("p", {}, "Showing page ", (state) => String(state.results)),
    ui.Pagination({ label: "Kept", count: 3, value: 2, onChange: keep }),
    ui.Pagination({
      label: "Own",
      count: 8,
      defaultValue: 8,
      previousLabel: "Back",
      nextLabel: "On",
    }),
  ]);
}

export const PLANETS = [
  { id: "mercury", name: "Mercury", moons: 0 },
  { id: "earth", name: "Earth", moons: 1 },
  { id: "jupiter", name: "Jupiter", moons: 95 },
] as const;

export const NO_PLANETS = "No planets yet.";

/**
 * A table of planets whose sort the screen keeps and applies to the rows, as an app does, and
 * an empty one.
 */
function table(): Screen {
  const { ui, el, screen } = builder<{ sort: TableSort | undefined }>();
  const rows = (sort: TableSort | undefined) => {
    const sorted = [...PLANETS];
    if (sort?.column === "moons") sorted.sort((a, b) => a.moons - b.moons);
    if (sort?.column === "name") sorted.sort((a, b) => a.name.localeCompare(b.name));
    if (sort?.direction === "descending") sorted.reverse();
    return sorted.map((planet) => ({ id: planet.id, cells: [planet.name, String(planet.moons)] }));
  };
  return screen({ sort: undefined }, [
    ui.Table({
      label: "Planets",
      columns: [
        { key: "name", label: "Planet", sortable: true },
        { key: "moons", label: "Moons", align: "end", sortable: true },
      ],
      rows: (state) => rows(state.sort),
      sort: (state) => state.sort,
      onSortChange: (_, sort) => ({ sort }),
    }),
    el("p", {}, "Sorted: ", (state) =>
      state.sort ? `${state.sort.column} ${state.sort.direction}` : "none",
    ),
    ui.Table({
      label: "Moons",
      columns: [{ key: "name", label: "Moon" }],
      rows: [],
      empty: NO_PLANETS,
    }),
  ]);
}

function menu(): Screen {
  const { ui, el, show, screen } = builder<{ chosen: string | undefined }>();
  const choose = (chosen: string) => () => ({ chosen });
  return screen({ chosen: undefined }, [
    ui.Menu({
      label: "Report actions",
      trigger: ui.Button({ iconEnd: "chevron-down" }, "Actions"),
      items: [
        { label: "Rename", onSelect: choose("Rename") },
        { label: "Duplicate", onSelect: choose("Duplicate") },
        { label: "Share", onSelect: choose("Share"), disabled: true },
        "separator",
        { label: "Delete", danger: true, onSelect: choose("Delete") },
      ],
    }),
    show(
      (state) => state.chosen !== undefined,
      el("p", {}, "Chose ", (state) => state.chosen ?? "", "."),
    ),
  ]);
}

/**
 * A popover whose openness the screen keeps and shows, with a button inside that closes it;
 * one whose owner keeps it closed whatever is pressed; and one that keeps its own, with its
 * own name for its close button.
 */
function popover(): Screen {
  const { ui, el, screen } = builder<{ sharing: boolean; copied: boolean }>();
  return screen({ sharing: false, copied: false }, [
    ui.Popover(
      {
        title: "Share the report",
        trigger: ui.Button({}, "Share"),
        open: (state) => state.sharing,
        onOpenChange: (_, sharing) => ({ sharing }),
      },
      ui.Text({}, "Everyone with the link can read it."),
      ui.Button({ onPress: () => ({ sharing: false, copied: true }) }, "Copy the link"),
    ),
    el(
      "p",
      {},
      (state) => (state.sharing ? "Sharing" : "Not sharing"),
      (state) => (state.copied ? ", copied." : "."),
    ),
    ui.Popover({
      title: "Kept",
      trigger: ui.Button({}, "Kept shut"),
      open: false,
      onOpenChange: keep,
    }),
    ui.Popover(
      {
        title: "Due dates",
        closeLabel: "Hide",
        trigger: ui.IconButton({ icon: "info", label: "About due dates" }),
      },
      ui.Text({}, "A report is due on Friday."),
    ),
  ]);
}

function select(): Screen {
  const { ui, el, bind, screen } = builder<{
    plan: string;
    country: string | undefined;
    days: readonly string[];
  }>();
  return screen({ plan: "team", country: undefined, days: ["mon", "thu"] }, [
    ui.Select({ label: "Plan", options: PLANS, ...bind("plan") }),
    ui.Select({
      label: "Country",
      placeholder: COUNTRY_PLACEHOLDER,
      options: COUNTRIES,
      ...bind("country"),
    }),
    ui.Select({
      label: "Reminder days",
      options: WEEKDAYS,
      multiple: true,
      values: (state) => state.days,
      onValuesChange: (_, days) => ({ days }),
    }),
    // What the app is given, in the order it is given.
    el("p", {}, "Days: ", (state) => state.days.join(" ")),
  ]);
}

export const CITIES = [
  "Berlin",
  "Busan",
  "Lisbon",
  "Melbourne",
  "Osaka",
  "São Paulo",
  "Seoul",
  "Toronto",
].map((label) => ({
  value: label
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(" ", "-"),
  label,
}));

// A combobox the app keeps, with what it is given beside it, and one in a form that keeps its
// own, for the form's reset.
function comboboxScreen(): Screen {
  const { ui, el, bind, screen } = builder<{ city: string | undefined }>();
  return screen({ city: "lisbon" }, [
    ui.Combobox({ label: "City", options: CITIES, ...bind("city") }),
    el("p", {}, "City: ", (state) => state.city ?? "none"),
    el(
      "form",
      {},
      ui.Combobox({ label: "Home city", options: CITIES, defaultValue: "seoul", name: "home" }),
      ui.Button({ type: "reset" }, "Reset"),
    ),
  ]);
}

// A time picker bound to the app's state, between 8 AM and 8 PM every half hour, and one in a
// form that keeps its own. The times are shown in en-US whatever the browser's language is.
function timePicker(): Screen {
  const { ui, el, bind, screen } = builder<{ reminder: string | undefined }>();
  return screen({ reminder: "09:30" }, [
    ui.TimePicker({
      label: "Reminder time",
      ...bind("reminder"),
      min: "08:00",
      max: "20:00",
      locale: "en-US",
    }),
    el("p", {}, "Time: ", (state) => state.reminder ?? "none"),
    el(
      "form",
      {},
      ui.TimePicker({
        label: "Wake-up time",
        defaultValue: "07:00",
        step: 15,
        name: "wake",
        locale: "en-US",
      }),
      ui.Button({ type: "reset" }, "Reset"),
    ),
  ]);
}

// The design preview's three date pickers, and one more with nothing chosen between DUE's min
// and max, for what today does.
function datePicker(): Screen {
  const { ui, bind, screen } = builder<{
    due: string;
    start: string | undefined;
    review: string | undefined;
  }>();
  return screen({ due: DUE.value, start: undefined, review: undefined }, [
    ui.DatePicker({ label: "Due date", ...bind("due"), min: DUE.min, max: DUE.max }),
    ui.DatePicker({
      label: "Start date",
      placeholder: START_PLACEHOLDER,
      ...bind("start"),
      error: (state) => (state.start === undefined ? START_ERROR : undefined),
    }),
    ui.DatePicker({ label: "Locked", value: DUE.value, onChange: keep, disabled: true }),
    ui.DatePicker({
      label: "Review date",
      placeholder: START_PLACEHOLDER,
      ...bind("review"),
      min: DUE.min,
      max: DUE.max,
    }),
  ]);
}

// The design preview's three date range pickers, and a DatePicker that stands for the page
// behind the calendar.
function dateRangePicker(): Screen {
  const { ui, bind, screen } = builder<{
    stay: DateRange;
    leave: DateRange | undefined;
    other: string;
  }>();
  return screen({ stay: STAY, leave: undefined, other: DUE.value }, [
    ui.DateRangePicker({
      label: "Stay",
      ...bind("stay"),
      ...STAY_BOUNDS,
      minLength: STAY_LENGTH.min,
      maxLength: STAY_LENGTH.max,
      startLabel: "Check-in",
      endLabel: "Check-out",
    }),
    ui.DateRangePicker({
      label: "Leave",
      placeholder: LEAVE_PLACEHOLDER,
      ...bind("leave"),
      error: (state) => (state.leave === undefined ? LEAVE_ERROR : undefined),
    }),
    ui.DateRangePicker({ label: "Locked range", value: STAY, onChange: keep, disabled: true }),
    ui.DatePicker({ label: "Other field", ...bind("other") }),
  ]);
}

function dialog(): Screen {
  const { ui, screen } = builder<{ confirming: boolean; asking: boolean }>();
  return screen({ confirming: false, asking: false }, [
    ui.Button({ variant: "danger", onPress: () => ({ confirming: true }) }, "Delete the report"),
    ui.Button({ onPress: () => ({ asking: true }) }, "Ask"),
    ui.Dialog({
      open: (state) => state.confirming,
      onClose: () => ({ confirming: false }),
      ...CONFIRM,
      actions: [
        ui.Button({ onPress: () => ({ confirming: false }) }, "Cancel"),
        ui.Button({ variant: "danger", onPress: () => ({ confirming: false }) }, "Delete"),
      ],
    }),
    ui.Dialog({
      open: (state) => state.asking,
      onClose: () => ({ asking: false }),
      dismissible: false,
      ...QUESTION,
      actions: ui.Button({ variant: "primary", onPress: () => ({ asking: false }) }, "Keep"),
    }),
  ]);
}

function slider(): Screen {
  const { ui, bind, screen } = builder<{ volume: number; fontSize: number }>();
  return screen({ volume: 60, fontSize: 16 }, [
    ui.Slider({ label: "Volume", ...bind("volume"), showValue: true }),
    ui.Slider({
      label: "Font size",
      min: 12,
      max: 24,
      step: 2,
      ...bind("fontSize"),
      showValue: true,
    }),
    ui.Slider({ label: "Balance", value: 30, onChange: keep, disabled: true }),
  ]);
}

function accordion(): Screen {
  const { ui, bind, screen } = builder<{ question: string[]; preferences: string[] }>();
  return screen({ question: ["seats"], preferences: ["notifications"] }, [
    ui.Accordion({ items: QUESTIONS, ...bind("question", "expanded") }),
    ui.Accordion({ items: PREFERENCES, ...bind("preferences", "expanded"), multiple: true }),
  ]);
}

function tooltip(): Screen {
  const { ui, screen } = builder<object>();
  return screen({}, [
    ui.Tooltip(
      { label: "Search", shortcut: "⌘K" },
      ui.IconButton({ icon: "search", label: "Search" }),
    ),
    ui.Tooltip(
      { label: "Export as a spreadsheet" },
      ui.Button({ iconStart: "download" }, "Export"),
    ),
  ]);
}

function toast(): Screen {
  const { ui, el, screen } = builder<{ open: boolean; deleted: boolean }>();
  return screen({ open: false, deleted: false }, [
    ui.Button({ onPress: () => ({ deleted: true, open: true }) }, "Delete a draft"),
    el("p", {}, (state) => (state.deleted ? "The draft is deleted." : "The draft is there.")),
    ui.Toast({
      open: (state) => state.open,
      onClose: () => ({ open: false }),
      message: TOAST.message,
      duration: TOAST.duration,
      action: { label: "Undo", onPress: () => ({ deleted: false }) },
    }),
  ]);
}

/** The messages the toast queue's screen raises at once, in order, and one raised again. */
export const QUEUED = [
  "The weekly report is archived.",
  "The monthly report is archived.",
] as const;

/**
 * A button that raises two toasts at once and one that raises the first again, through the
 * queue's own rule, `queueToast`; and how many are left to show.
 */
function toastQueue(): Screen {
  type Queued = { id: number; message: string; duration: number };
  const { ui, el, screen } = builder<{ queued: readonly Queued[]; raised: number }>();
  const raise = (state: { queued: readonly Queued[]; raised: number }, messages: string[]) => ({
    queued: messages.reduce(
      (queued, message, index) =>
        queueToast(queued, { id: state.raised + index, message, duration: TOAST.duration }),
      state.queued,
    ),
    raised: state.raised + messages.length,
  });
  return screen({ queued: [], raised: 0 }, [
    ui.Button({ onPress: (state) => raise(state, [...QUEUED]) }, "Archive two"),
    ui.Button({ onPress: (state) => raise(state, [QUEUED[1]]) }, "Archive the monthly again"),
    el("p", {}, "Left: ", (state) => String(state.queued.length)),
    ui.ToastQueue({
      toasts: (state) => state.queued,
      onClose: (state, id) => ({ queued: state.queued.filter((toast) => toast.id !== id) }),
    }),
  ]);
}

// A component's defaults come from the closest Defaults around it, merged with the outer ones;
// what the screen gives the component itself wins.
function defaults(): Screen {
  const { ui, screen } = builder<object>();
  return screen({}, [
    ui.Defaults(
      {
        value: {
          Button: { variant: "primary", size: "lg" },
          Badge: { tone: "success" },
          Spinner: { size: "lg" },
        },
      },
      ui.Button({}, "Save"),
      ui.Button({ variant: "ghost" }, "Skip"),
      ui.Badge({}, "Live"),
      ui.Spinner({ label: "Loading" }),
      ui.Defaults({ value: { Button: { size: "sm" } } }, ui.Button({}, "Nested")),
      // A component's own parts keep their look: the defaults are for the app's components.
      ui.Banner({ action: { label: "Retry", onPress: () => undefined } }, "Not saved"),
    ),
    ui.Button({}, "Outside"),
  ]);
}

// A component names its own parts with the labels of the closest Labels around it, merged with
// the outer ones; a label the screen gives the component itself wins.
function labels(): Screen {
  const { ui, bind, screen } = builder<{ query: string }>();
  return screen({ query: "shoes" }, [
    ui.Labels(
      {
        value: { dismiss: "닫기", clear: "지우기", previousMonth: "이전 달", nextMonth: "다음 달" },
      },
      ui.Banner({ onDismiss: keep }, "Saved"),
      ui.SearchField({ label: "Search", ...bind("query") }),
      ui.DatePicker({ label: "Day", value: DUE.value, onChange: keep }),
      ui.Labels(
        { value: { dismiss: "숨기기" } },
        ui.Banner({ onDismiss: keep }, "Nested"),
        ui.Banner({ onDismiss: keep, dismissLabel: "Own" }, "Own"),
      ),
    ),
    ui.Banner({ onDismiss: keep }, "Outside"),
  ]);
}

/**
 * Every component, each given the class `app-<name>` (React's `className`), the id `app-<name>`
 * and `data-testid="app-<name>"`, which its root element takes beside its root part,
 * `acme-<name>`. The Toast is open; the check opens the
 * Menu, the Popover, the Tooltip and the Dialog, which is modal, last.
 */
export const PART_NAMES = [
  "accordion",
  "avatar",
  "avatar-stack",
  "badge",
  "banner",
  "breadcrumb",
  "button",
  "card",
  "checkbox",
  "chip",
  "chip-bar",
  "combobox",
  "count-badge",
  "date-picker",
  "date-range-picker",
  "dialog",
  "divider",
  "empty-state",
  "icon",
  "icon-button",
  "link",
  "list-row",
  "media-card",
  "menu",
  "pagination",
  "popover",
  "progress-bar",
  "radio-group",
  "search-field",
  "section-header",
  "segmented-control",
  "select",
  "sidebar",
  "skeleton",
  "slider",
  "spinner",
  "switch",
  "table",
  "tabs",
  "text",
  "text-field",
  "thumbnail",
  "time-picker",
  "toast",
  "tooltip",
] as const;

function parts(): Screen {
  const { ui, screen } = builder<{ dialog: boolean }>();
  // The class, the id and a `data-*` attribute an app gives the root, all by the same name.
  const app = (name: (typeof PART_NAMES)[number]) => ({
    class: `app-${name}`,
    id: `app-${name}`,
    "data-testid": `app-${name}`,
  });
  const change = () => undefined;
  return screen({ dialog: false }, [
    ui.Accordion({ ...app("accordion"), items: QUESTIONS, expanded: [], onChange: change }),
    ui.Avatar({ ...app("avatar"), name: "Ada Lovelace" }),
    ui.AvatarStack({
      ...app("avatar-stack"),
      people: [{ name: "Ada Lovelace" }, { name: "Alan Turing" }],
    }),
    ui.Badge({ ...app("badge") }, "New"),
    ui.Banner({ ...app("banner") }, "Saved"),
    ui.Breadcrumb({
      ...app("breadcrumb"),
      items: [{ label: "Home", href: "#top" }, { label: "Here" }],
    }),
    ui.Button({ ...app("button") }, "Save"),
    ui.Card({ ...app("card"), title: "Card" }),
    ui.Checkbox({ ...app("checkbox"), label: "Agree", checked: false, onChange: change }),
    ui.Chip({ ...app("chip"), label: "Chip" }),
    ui.ChipBar({ ...app("chip-bar"), label: "Filters" }, ui.Chip({ label: "One" })),
    ui.CountBadge({ ...app("count-badge"), count: 3 }),
    ui.DatePicker({ ...app("date-picker"), label: "Due", value: DUE.value, onChange: change }),
    ui.DateRangePicker({
      ...app("date-range-picker"),
      label: "Stay",
      value: STAY,
      onChange: change,
    }),
    ui.Divider({ ...app("divider") }),
    ui.EmptyState({ ...app("empty-state"), icon: "search", title: "Nothing here" }),
    ui.Icon({ ...app("icon"), name: "search" }),
    ui.IconButton({ ...app("icon-button"), icon: "search", label: "Search" }),
    ui.Link({ ...app("link"), href: "#top" }, "Link"),
    ui.ListRow({ ...app("list-row"), title: "Row" }),
    ui.MediaCard({ ...app("media-card"), title: "Media", src: "" }),
    ui.Menu({
      ...app("menu"),
      label: "Options",
      // The overlay's own id for its trigger wins over the app's, since its parts refer to it.
      trigger: ui.Button({ id: "app-trigger", "data-testid": "app-trigger" }, "Options"),
      items: [{ label: "Rename", onSelect: change }],
    }),
    ui.Pagination({ ...app("pagination"), count: 3, value: 1, onChange: change }),
    ui.Table({
      ...app("table"),
      label: "Table",
      columns: [{ key: "name", label: "Name" }],
      rows: [{ id: "one", cells: ["One"] }],
    }),
    ui.Popover({ ...app("popover"), title: "Popover", trigger: ui.Button({}, "Details") }),
    ui.ProgressBar({ ...app("progress-bar"), label: "Upload", value: 40 }),
    ui.RadioGroup({
      ...app("radio-group"),
      label: "Size",
      options: SIZES,
      value: "m",
      onChange: change,
    }),
    ui.SearchField({ ...app("search-field"), label: "Search", value: "", onChange: change }),
    ui.SectionHeader({ ...app("section-header"), title: "Section" }),
    ui.SegmentedControl({
      ...app("segmented-control"),
      "aria-label": "View",
      options: SIZES,
      value: "m",
      onChange: change,
    }),
    ui.TimePicker({
      ...app("time-picker"),
      label: "Start time",
      value: "09:00",
      onChange: change,
    }),
    ui.Combobox({
      ...app("combobox"),
      label: "City",
      options: CITIES,
      value: "busan",
      onChange: change,
    }),
    ui.Select({
      ...app("select"),
      label: "Country",
      options: COUNTRIES,
      value: "korea",
      onChange: change,
    }),
    ui.Sidebar({
      ...app("sidebar"),
      label: "Sections",
      sections: [{ items: [{ value: "home", label: "Home", icon: "house" }] }],
      value: "home",
      onChange: change,
    }),
    ui.Skeleton({ ...app("skeleton") }),
    ui.Slider({ ...app("slider"), label: "Volume", value: 50, onChange: change }),
    ui.Spinner({ ...app("spinner"), label: "Loading" }),
    ui.Switch({ ...app("switch"), label: "Wi-Fi", checked: true, onChange: change }),
    ui.Tabs({
      ...app("tabs"),
      label: "Pages",
      items: PAGES,
      value: "overview",
      onChange: change,
    }),
    ui.Text({ ...app("text") }, "Words"),
    ui.TextField({ ...app("text-field"), label: "Name", value: "", onChange: change }),
    ui.Thumbnail({ ...app("thumbnail"), src: "", alt: "" }),
    ui.Tooltip({ ...app("tooltip"), label: "Export" }, ui.Button({}, "Export")),
    ui.Button({ onPress: () => ({ dialog: true }) }, "Open the dialog"),
    ui.Dialog({
      ...app("dialog"),
      open: (state) => state.dialog,
      onClose: () => ({ dialog: false }),
      title: "Dialog",
    }),
    ui.Toast({ ...app("toast"), open: true, onClose: change, message: "Saved" }),
  ]);
}

/**
 * The controls given no value: each keeps its own, from its default, and still reports each
 * change, which the screen shows. A form's reset puts the native ones back to their defaults.
 */
function uncontrolled(): Screen {
  const { ui, el, screen } = builder<{ changed: string }>();
  const report = (name: string) => (_: unknown, value: unknown) => ({
    changed: `${name}: ${String(value)}`,
  });
  return screen({ changed: "" }, [
    el(
      "form",
      {},
      ui.TextField({ label: "Title", defaultValue: KEPT, onChange: report("Title") }),
      ui.SearchField({ label: "Find", defaultValue: "maps" }),
      ui.Checkbox({ label: "Subscribe", defaultChecked: true, onChange: report("Subscribe") }),
      ui.Switch({ label: "Dark mode" }),
      ui.RadioGroup({
        label: "Delivery",
        options: DELIVERY,
        defaultValue: "express",
        onChange: report("Delivery"),
      }),
      ui.SegmentedControl({ "aria-label": "Size", options: SIZES, defaultValue: "m" }),
      ui.Tabs({ label: "Workspace pages", items: PAGES, defaultValue: "activity" }),
      ui.Select({ label: "Plan", options: PLANS, defaultValue: "team", onChange: report("Plan") }),
      ui.Slider({ label: "Volume", defaultValue: 30, showValue: true }),
      // Given, even as `undefined`: controlled, and nothing chosen however it is pressed.
      ui.RadioGroup({ label: "Fit", options: SIZES, value: undefined, onChange: keep }),
      ui.Button({ type: "reset" }, "Reset"),
    ),
    el("p", {}, (state) => state.changed),
  ]);
}

/** A field, a button and a checkbox that say when they take and lose the focus. */
function focus(): Screen {
  const { ui, el, screen } = builder<{ events: string }>();
  const log = (event: string) => (state: { events: string }) => ({
    events: state.events ? `${state.events}, ${event}` : event,
  });
  return screen({ events: "" }, [
    ui.TextField({
      label: "Name",
      defaultValue: "",
      onFocus: log("name focus"),
      onBlur: log("name blur"),
    }),
    ui.TextField({ label: "Reference", value: "XDS-7", readOnly: true, onChange: keep }),
    ui.Button({ onFocus: log("button focus"), onBlur: log("button blur") }, "Continue"),
    ui.Checkbox({ label: "Agree", onFocus: log("checkbox focus") }),
    el("p", {}, (state) => state.events),
  ]);
}

/** Each scenario's screen, which a library draws with the renderer of its design preview. */
export const SCREENS: Record<Scenario, Screen> = {
  controlled: controlled(),
  selection: selection(),
  indeterminate: indeterminate(),
  "radio-group": radioGroup(),
  tabs: tabs(),
  link: link(),
  breadcrumb: breadcrumb(),
  pagination: pagination(),
  table: table(),
  menu: menu(),
  popover: popover(),
  select: select(),
  combobox: comboboxScreen(),
  "time-picker": timePicker(),
  "date-picker": datePicker(),
  "date-range-picker": dateRangePicker(),
  dialog: dialog(),
  slider: slider(),
  accordion: accordion(),
  tooltip: tooltip(),
  toast: toast(),
  "toast-queue": toastQueue(),
  defaults: defaults(),
  labels: labels(),
  parts: parts(),
  uncontrolled: uncontrolled(),
  focus: focus(),
};
