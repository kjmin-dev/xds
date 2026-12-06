import { palette } from "@acme/tokens/icons";
import {
  // keep-sorted start case=no ignore_prefixes=type
  Avatar,
  Badge,
  Card,
  Divider,
  Icon,
  ListRow,
  Switch,
  Table,
  type TableColumn,
  type TableSort,
  Text,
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
  const [folder, setFolder] = useState("inbox");
  const [fileSort, setFileSort] = useState<TableSort>({
    column: "modified",
    direction: "descending",
  });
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
