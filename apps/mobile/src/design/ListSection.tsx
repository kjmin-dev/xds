import { palette } from "@acme/tokens/icons";
import {
  // keep-sorted start case=no ignore_prefixes=type
  Avatar,
  Badge,
  Button,
  Card,
  Divider,
  Icon,
  ListRow,
  Switch,
  Table,
  type TableCellEdit,
  type TableColumn,
  type TableFilter,
  type TableRow,
  type TableSort,
  Text,
  useTheme,
  // keep-sorted end
} from "@acme/ui-native";
import { useState } from "react";
import { Section } from "./Section.tsx";

// What the files table shows, and the values its rows are sorted by: the size in bytes and the
// day as YYYY-MM-DD, beside the text of their cells. The same as the web preview's.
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

const FILE_COLUMNS: TableColumn[] = [
  { key: "name", label: "Name", sortable: true },
  { key: "owner", label: "Owner" },
  { key: "size", label: "Size", align: "end", sortable: true },
  { key: "modified", label: "Modified", sortable: true },
];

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

const SERVICE_COLUMNS: TableColumn[] = [
  { key: "name", label: "Service" },
  { key: "state", label: "State", custom: true, minWidth: 120 },
  { key: "action", label: "Action", custom: true, minWidth: 120 },
];

const SERVICES: TableRow[] = [
  { id: "gateway", cells: ["Gateway", "Running", ""] },
  { id: "mail", cells: ["Mail", "Stopped", ""] },
  { id: "search", cells: ["Search", "Failing", ""] },
];

const SERVICE_TONES: Record<string, "success" | "danger" | "neutral"> = {
  Running: "success",
  Failing: "danger",
};

const DATAGRID_COLUMNS: TableColumn[] = [
  { key: "name", label: "Name", hideable: false },
  { key: "owner", label: "Owner" },
  { key: "size", label: "Size", align: "end", filterable: false, editable: false },
];

const INITIAL_DATAGRID_ROWS: TableRow[] = [
  {
    id: "brief",
    cells: ["Project brief.pdf", "Ada Lovelace", "2.4 MB"],
    details: "Architecture notes and milestone schedule.",
  },
  {
    id: "budget",
    cells: ["Budget 2026.xlsx", "Grace Hopper", "860 KB"],
    details: "Quarterly forecast and staffing plan.",
  },
  {
    id: "logo",
    cells: ["Logo.svg", "Ada Lovelace", "48 KB"],
    details: "Vector mark in light and dark variants.",
  },
];

// More than fits either way, for a table that scrolls its rows and its columns in place.
const RELEASE_COLUMNS: TableColumn[] = [
  { key: "version", label: "Version" },
  { key: "date", label: "Date" },
  { key: "state", label: "State" },
  { key: "channel", label: "Channel" },
  { key: "downloads", label: "Downloads", align: "end" },
];

const RELEASES: TableRow[] = Array.from({ length: 30 }, (_, index) => ({
  id: `release-${index}`,
  cells: [
    `1.${29 - index}.0`,
    `Week ${index + 1}`,
    index === 0 ? "Candidate" : "Published",
    index === 0 ? "Preview" : "Production",
    `${(index + 1) * 120}`,
  ],
}));

const FOLDERS: { key: string; title: string; description?: string }[] = [
  { key: "inbox", title: "Inbox", description: "3 unread" },
  { key: "drafts", title: "Drafts" },
  { key: "archive", title: "Archive" },
];

export function ListSection({
  notifications,
  onNotificationsChange,
}: {
  /** Shared with the Selection and Accordion sections, which show the same setting. */
  notifications: boolean;
  onNotificationsChange: (checked: boolean) => void;
}) {
  const { space } = useTheme();
  const [folder, setFolder] = useState("inbox");
  const [fileSort, setFileSort] = useState<TableSort>({
    column: "modified",
    direction: "descending",
  });
  const [gridRows, setGridRows] = useState<TableRow[]>(INITIAL_DATAGRID_ROWS);
  const [expandedRows, setExpandedRows] = useState<string[]>(["brief"]);
  const [filters, setFilters] = useState<TableFilter[]>([]);
  const [hiddenColumns, setHiddenColumns] = useState<string[]>([]);
  const [releases, setReleases] = useState<string[]>(["release-1"]);

  const handleCellEdit = ({ rowId, column, value }: TableCellEdit) => {
    const colIndex = DATAGRID_COLUMNS.findIndex((c) => c.key === column);
    if (colIndex === -1) return;
    setGridRows((prev) =>
      prev.map((row) =>
        row.id === rowId
          ? { ...row, cells: row.cells.map((cell, idx) => (idx === colIndex ? value : cell)) }
          : row,
      ),
    );
  };

  return (
    <Section title="List">
      <Table
        label="Files"
        columns={FILE_COLUMNS}
        rows={fileRows(fileSort)}
        sort={fileSort}
        onSortChange={setFileSort}
      />
      <Table
        label="Editable files"
        columns={DATAGRID_COLUMNS}
        rows={gridRows}
        expandable
        expandedRows={expandedRows}
        onExpandedRowsChange={setExpandedRows}
        filterable
        filters={filters}
        onFiltersChange={setFilters}
        columnToggle
        hiddenColumns={hiddenColumns}
        onHiddenColumnsChange={setHiddenColumns}
        groupBy="owner"
        editable
        onCellEdit={handleCellEdit}
        empty="No matching files."
      />
      {/* Rows to press, whose state and action the app draws. */}
      <Table
        label="Services"
        columns={SERVICE_COLUMNS}
        rows={SERVICES}
        reorderableColumns
        onRowPress={() => {}}
        renderCell={({ column, value }) =>
          column === "state" ? (
            <Badge tone={SERVICE_TONES[value] ?? "neutral"} dot label={value} />
          ) : (
            <Button size="sm" label="Restart" onPress={() => {}} />
          )
        }
      />
      {/* Its rows scroll under the header, and its columns past the first. */}
      <Table
        label="Releases"
        columns={RELEASE_COLUMNS}
        rows={RELEASES}
        stickyHeader
        stickyFirstColumn
        selectable
        selectedRows={releases}
        onSelectedRowsChange={setReleases}
        style={{ maxHeight: space[16] * 4 }}
      />
      <Table
        label="Shared files"
        columns={FILE_COLUMNS.map(({ key, label }) => ({ key, label }))}
        rows={[]}
        empty="Nothing has been shared with you yet."
      />
      <Card flush>
        <ListRow
          leading={<Avatar name="Ada Lovelace" />}
          title="Ada Lovelace"
          description="ada@example.com"
          trailing={<Badge tone="accent" label="Owner" />}
        />
        <Divider />
        <ListRow
          title="Notifications"
          description="Mentions and replies"
          trailing={
            <Switch
              checked={notifications}
              onChange={onNotificationsChange}
              accessibilityLabel="Notifications"
            />
          }
        />
        <Divider />
        <ListRow
          title="Language"
          trailing={<Text tone="secondary">English</Text>}
          chevron
          onPress={() => {}}
        />
        <Divider />
        <ListRow
          title="Storage"
          description="Unavailable offline"
          chevron
          onPress={() => {}}
          disabled
        />
        <Divider />
        <ListRow
          leading={<Icon icon={palette} />}
          title="Appearance"
          description="The row you are on"
          selected
          onPress={() => {}}
        />
      </Card>
      {/* Compact rows, as in a menu: press one to select it. */}
      <Card flush>
        {FOLDERS.map((item) => (
          <ListRow
            key={item.key}
            compact
            title={item.title}
            description={item.description}
            selected={folder === item.key}
            onPress={() => setFolder(item.key)}
          />
        ))}
      </Card>
    </Section>
  );
}
