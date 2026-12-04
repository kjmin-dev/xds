import { Pagination, Text } from "@acme/ui";
import { useState } from "react";

export function PaginationDemo() {
  const [page, setPage] = useState(4);
  return (
    <div className="flex flex-col gap-3">
      <Pagination count={12} value={page} onChange={setPage} />
      <Pagination count={3} defaultValue={1} label="Search results" />
      <Text variant="detail" tone="secondary">
        Showing page {page} of 12.
      </Text>
    </div>
  );
}
