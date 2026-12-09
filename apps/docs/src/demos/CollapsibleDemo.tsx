import { Collapsible, Text } from "@acme/ui";

export function CollapsibleDemo() {
  return (
    <Collapsible title="Release notes" defaultOpen>
      <Text>Includes density tokens, reduced motion, and new components.</Text>
    </Collapsible>
  );
}
