import { Table, type TableSort } from "@acme/ui";
import { useState } from "react";

const DEMO_FILES = [
  { id: "brief", name: "Project brief.pdf", bytes: 2_400_000, size: "2.4 MB" },
  { id: "budget", name: "Budget 2026.xlsx", bytes: 860_000, size: "860 KB" },
  { id: "logo", name: "Logo.svg", bytes: 48_000, size: "48 KB" },
];

export function TableDemo() {
  const [sort, setSort] = useState<TableSort>({ column: "size", direction: "descending" });
  // The app sorts the rows, on the values behind their text.
  const files = [...DEMO_FILES].sort((a, b) =>
    sort.column === "size" ? a.bytes - b.bytes : a.name.localeCompare(b.name),
  );
  if (sort.direction === "descending") files.reverse();
  return (
    <div className="grid gap-4">
      <Table
        label="Files"
        columns={[
          { key: "name", label: "Name", sortable: true },
          { key: "size", label: "Size", align: "end", sortable: true },
        ]}
        rows={files.map((file) => ({ id: file.id, cells: [file.name, file.size] }))}
        sort={sort}
        onSortChange={setSort}
      />
      <Table
        label="Shared files"
        columns={[
          { key: "name", label: "Name" },
          { key: "size", label: "Size", align: "end" },
        ]}
        rows={[]}
        empty="Nothing has been shared with you yet."
      />
    </div>
  );
}
