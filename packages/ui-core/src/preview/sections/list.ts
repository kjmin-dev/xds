import { clock, fileText, type IconGlyph, mail, trash } from "@acme/tokens/icons";
import type { TableSort } from "../../table.ts";
import { bind, keep, ui } from "../kit.ts";

const LIST_ICONS = {
  mail,
  "file-text": fileText,
  clock,
  trash,
} as const satisfies Record<string, IconGlyph>;

const listIcon = (name: keyof typeof LIST_ICONS) =>
  ui.Icon({ icon: LIST_ICONS[name], size: "sm", class: "text-acme-text-secondary" });

// What the files table shows, and the values its rows are sorted by: the size in bytes and the
// day as YYYY-MM-DD, beside the text of their cells.
const FILES = [
  {
    id: "brief",
    name: "Project brief.pdf",
    owner: "Ada Lovelace",
    size: 2_400_000,
    shownSize: "2.4 MB",
    modified: "2026-03-10",
    shownModified: "Mar 10, 2026",
  },
  {
    id: "budget",
    name: "Budget 2026.xlsx",
    owner: "Grace Hopper",
    size: 860_000,
    shownSize: "860 KB",
    modified: "2026-03-12",
    shownModified: "Mar 12, 2026",
  },
  {
    id: "logo",
    name: "Logo.svg",
    owner: "Ada Lovelace",
    size: 48_000,
    shownSize: "48 KB",
    modified: "2026-02-27",
    shownModified: "Feb 27, 2026",
  },
  {
    id: "notes",
    name: "Meeting notes.md",
    owner: "Alan Turing",
    size: 12_000,
    shownSize: "12 KB",
    modified: "2026-03-14",
    shownModified: "Mar 14, 2026",
  },
] as const;

const FILE_COLUMNS = [
  { key: "name", label: "Name", sortable: true },
  { key: "owner", label: "Owner" },
  { key: "size", label: "Size", align: "end", sortable: true },
  { key: "modified", label: "Modified", sortable: true },
] as const;

/** The files in the order the sort asks for, which the app keeps: the table does not sort. */
function fileRows(sort: TableSort) {
  const key = sort.column as "name" | "size" | "modified";
  const sorted = [...FILES].sort((a, b) => (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0));
  if (sort.direction === "descending") sorted.reverse();
  return sorted.map((file) => ({
    id: file.id,
    cells: [file.name, file.owner, file.shownSize, file.shownModified],
  }));
}

const RELEASE_COLUMNS = [
  { key: "version", label: "Version" },
  { key: "date", label: "Date" },
  { key: "state", label: "State" },
  { key: "downloads", label: "Downloads", align: "end" },
] as const;

const RELEASES = Array.from({ length: 30 }, (_, index) => ({
  id: `release-${index}`,
  cells: [`1.${29 - index}.0`, `Week ${index + 1}`, "Stable", String((index + 1) * 120)],
}));

const SERVICE_TONES: Record<string, "success" | "danger" | "neutral"> = {
  Running: "success",
  Failing: "danger",
};

const SERVICES = [
  { id: "gateway", cells: ["Gateway", "Running", ""] },
  { id: "mail", cells: ["Mail", "Stopped", ""] },
  { id: "search", cells: ["Search", "Failing", ""] },
] as const;

export const list = () => [
  ui.Table({
    label: "Files",
    columns: FILE_COLUMNS,
    rows: (state) => fileRows(state.fileSort),
    sort: (state) => state.fileSort,
    onSortChange: (_, sort) => ({ fileSort: sort }),
  }),
  ui.Table({
    label: "Shared files",
    columns: FILE_COLUMNS.map(({ key, label }) => ({ key, label })),
    rows: [],
    empty: "Nothing has been shared with you yet.",
  }),
  ui.Table({
    label: "Releases",
    columns: RELEASE_COLUMNS,
    rows: RELEASES,
    stickyHeader: true,
    stickyFirstColumn: true,
  }),
  // Rows to press, whose state and action the app draws.
  ui.Table({
    label: "Services",
    columns: [
      { key: "name", label: "Service" },
      { key: "state", label: "State", custom: true },
      { key: "action", label: "Action", custom: true, minWidth: 120 },
    ],
    rows: SERVICES,
    reorderableColumns: true,
    onRowPress: keep,
    renderCell: (_, { column, value }) =>
      column === "state"
        ? ui.Badge({ tone: SERVICE_TONES[value] ?? "neutral", dot: true }, value)
        : ui.Button({ size: "sm", onPress: keep }, "Restart"),
  }),
  ui.Card(
    { flush: true },
    ui.ListRow({
      leading: ui.Avatar({ name: "Ada Lovelace" }),
      title: "Ada Lovelace",
      description: "ada@example.com",
      trailing: ui.Badge({ tone: "accent" }, "Owner"),
    }),
    ui.Divider({}),
    ui.ListRow({
      title: "Notifications",
      description: "Mentions and replies",
      trailing: ui.Switch({ "aria-label": "Notifications", ...bind("notifications", "checked") }),
    }),
    ui.Divider({}),
    ui.ListRow({
      title: "Language",
      trailing: ui.Text({ tone: "secondary", as: "span" }, "English"),
      chevron: true,
      onPress: keep,
    }),
    ui.Divider({}),
    ui.ListRow({
      title: "Storage",
      description: "Unavailable offline",
      chevron: true,
      onPress: keep,
      disabled: true,
    }),
    ui.Divider({}),
    ui.ListRow({
      leading: ui.Avatar({ name: "Grace Hopper" }),
      title: "Grace Hopper",
      description: "The selected row",
      trailing: ui.CountBadge({ count: 3, label: "3 unread messages" }),
      selected: true,
      onPress: keep,
    }),
    ui.Divider({}),
    ui.ListRow({ title: "Selected, without an action", description: "Read-only", selected: true }),
  ),
  ui.Card(
    { flush: true, class: "max-w-xs" },
    ui.ListRow({
      compact: true,
      leading: listIcon("mail"),
      title: "Inbox",
      trailing: ui.CountBadge({ count: 12, label: "12 unread" }),
      selected: true,
      onPress: keep,
    }),
    ui.ListRow({ compact: true, leading: listIcon("file-text"), title: "Drafts", onPress: keep }),
    ui.ListRow({
      compact: true,
      leading: listIcon("clock"),
      title: "Scheduled",
      description: "Compact, with a description",
      onPress: keep,
    }),
    ui.ListRow({
      compact: true,
      leading: listIcon("trash"),
      title: "Trash",
      onPress: keep,
      disabled: true,
    }),
  ),
];
