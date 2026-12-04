import { Divider, Text } from "@acme/ui";
import { Column } from "./layout.tsx";

export function DividerDemo() {
  return (
    <Column>
      <Text>Above the line</Text>
      <Divider />
      <Text>Below the line</Text>
    </Column>
  );
}
