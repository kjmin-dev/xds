import { Table, type TableCellEdit, type TableFilter, type TableSort } from "@acme/ui";
import { useState } from "react";

type DemoFile = {
  id: string;
  name: string;
  category: string;
  bytes: number;
  size: string;
  details: string;
};

const INITIAL_FILES: DemoFile[] = [
  {
    id: "brief",
    name: "Project brief.pdf",
    category: "Docs",
    bytes: 2_400_000,
    size: "2.4 MB",
    details: "Updated 2 hours ago by Design Systems team.",
  },
  {
    id: "budget",
    name: "Budget 2026.xlsx",
    category: "Docs",
    bytes: 860_000,
    size: "860 KB",
    details: "Q1–Q4 forecast spreadsheet with regional breakdown.",
  },
  {
    id: "logo",
    name: "Logo.svg",
    category: "Assets",
    bytes: 48_000,
    size: "48 KB",
    details: "Vector brand mark in light and dark variants.",
  },
];

export function TableDemo() {
  const [files, setFiles] = useState<DemoFile[]>(INITIAL_FILES);
  const [sort, setSort] = useState<TableSort>({ column: "size", direction: "descending" });
  const [expandedRows, setExpandedRows] = useState<string[]>(["brief"]);
  const [filters, setFilters] = useState<TableFilter[]>([]);
  const [hiddenColumns, setHiddenColumns] = useState<string[]>([]);

  // The app sorts the rows, on the values behind their text.
  const sorted = [...files].sort((a, b) => {
    if (sort.column === "size") return a.bytes - b.bytes;
    if (sort.column === "category") return a.category.localeCompare(b.category);
    return a.name.localeCompare(b.name);
  });
  if (sort.direction === "descending") sorted.reverse();

  const handleCellEdit = (edit: TableCellEdit) => {
    setFiles((prev) =>
      prev.map((file) =>
        file.id === edit.rowId && edit.column === "name" ? { ...file, name: edit.value } : file,
      ),
    );
  };

  return (
    <div className="grid gap-4">
      <Table
        label="Files"
        columns={[
          { key: "name", label: "Name", sortable: true, filterable: true, editable: true },
          { key: "category", label: "Category", sortable: true, hideable: true },
          { key: "size", label: "Size", align: "end", sortable: true, hideable: true },
        ]}
        rows={sorted.map((file) => ({
          id: file.id,
          cells: [file.name, file.category, file.size],
          details: file.details,
        }))}
        sort={sort}
        onSortChange={setSort}
        expandable
        expandedRows={expandedRows}
        onExpandedRowsChange={setExpandedRows}
        filterable
        filters={filters}
        onFiltersChange={setFilters}
        columnToggle
        hiddenColumns={hiddenColumns}
        onHiddenColumnsChange={setHiddenColumns}
        groupBy="category"
        editable
        onCellEdit={handleCellEdit}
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
