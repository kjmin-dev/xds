import { Badge, Stack } from "@acme/ui";

export function StackDemo() {
  return (
    <Stack gap="md">
      <Stack layout="horizontal" gap="sm" align="center" wrap>
        <Badge tone="accent">Vertical</Badge>
        <Badge tone="neutral">Horizontal</Badge>
        <Badge tone="success">Tokenized gap</Badge>
      </Stack>
    </Stack>
  );
}
