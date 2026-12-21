import { ScrollArea, Stack, Text } from "@acme/ui";

const ENTRIES = [
  "10:01 — Compiled design tokens",
  "10:02 — Verified WCAG contrast pairs",
  "10:03 — Generated A2UI catalogs",
  "10:04 — Built web component packages",
  "10:05 — Ran SwiftUI contract tests",
  "10:06 — Published docs preview",
];

export function ScrollAreaDemo() {
  return (
    <div style={{ maxWidth: 420 }}>
      <ScrollArea label="Activity log" maxHeight={120} fadeEdges>
        <Stack gap="xs">
          {ENTRIES.map((entry) => (
            <Text key={entry} variant="detail" tone="secondary">
              {entry}
            </Text>
          ))}
        </Stack>
      </ScrollArea>
    </div>
  );
}
