import { SearchField, Text } from "@acme/ui";
import { useState } from "react";
import { Column } from "./layout.tsx";

export function SearchFieldDemo() {
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");
  return (
    <Column>
      <SearchField
        label="Search projects"
        placeholder="Search projects"
        value={query}
        onChange={setQuery}
        onSubmit={setSubmitted}
      />
      <SearchField label="Search people" value="Ada Lovelace" onChange={() => {}} />
      <SearchField
        label="Search files"
        placeholder="Unavailable offline"
        value=""
        onChange={() => {}}
        disabled
      />
      <Text variant="detail" tone="secondary">
        {submitted ? `Searched for “${submitted}”.` : "Enter searches, Escape clears."}
      </Text>
    </Column>
  );
}
