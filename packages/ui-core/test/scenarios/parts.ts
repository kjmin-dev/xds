import { house, search } from "@acme/tokens/icons";
import { builder, type Screen } from "../../src/preview/model.ts";
import { QUESTIONS } from "./accordion.ts";
import { CITIES } from "./combobox.ts";
import { DUE } from "./date-picker.ts";
import { STAY } from "./date-range-picker.ts";
import { SIZES } from "./radio-group.ts";
import { COUNTRIES } from "./select.ts";
import { PAGES } from "./tabs.ts";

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
  "file-upload",
  "icon",
  "icon-button",
  "link",
  "list-row",
  "media-card",
  "menu",
  "pagination",
  "popover",
  "progress-bar",
  "progress-ring",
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
  "toggle-group",
  "tooltip",
] as const;

export function parts(): Screen {
  const { ui, el, screen } = builder<{ dialog: boolean }>();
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
    ui.EmptyState({ ...app("empty-state"), icon: search, title: "Nothing here" }),
    ui.FileUpload({ ...app("file-upload"), label: "Documents", files: [], onFilesChange: change }),
    ui.Icon({ ...app("icon"), icon: search }),
    ui.IconButton({ ...app("icon-button"), icon: search, label: "Search" }),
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
    ui.ProgressRing({ ...app("progress-ring"), label: "Sync", value: 0.4 }),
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
      sections: [{ items: [{ value: "home", label: "Home", icon: house }] }],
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
    ui.ToggleGroup({
      ...app("toggle-group"),
      label: "Format",
      options: [{ value: "b", label: "Bold" }],
      values: ["b"],
      onValuesChange: change,
    }),
    ui.Tooltip({ ...app("tooltip"), label: "Export" }, ui.Button({}, "Export")),
    ui.Button({ onPress: () => ({ dialog: true }) }, "Open the dialog"),
    ui.Dialog({
      ...app("dialog"),
      open: (state) => state.dialog,
      onClose: () => ({ dialog: false }),
      title: "Dialog",
    }),
    ui.Toast({ ...app("toast"), open: true, onClose: change, message: "Saved" }),
    // Keep the last interactive button scrollable above the fixed bottom toast during clicks.
    el("div", { class: "h-24" }),
  ]);
}
