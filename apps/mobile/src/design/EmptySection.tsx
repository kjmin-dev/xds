import { bellOff, search } from "@acme/tokens/icons";
import {
  // keep-sorted start case=no ignore_prefixes=type
  Button,
  Card,
  EmptyState,
  // keep-sorted end
} from "@acme/ui-native";
import { Section } from "./Section.tsx";

export function EmptySection() {
  return (
    <Section title="Empty state">
      <Card>
        <EmptyState
          icon={search}
          title="No results"
          description="Nothing matches “quarterly report”. Try another word, or check the spelling."
          action={<Button label="Clear the search" />}
        />
      </Card>
      <Card>
        <EmptyState icon={bellOff} title="No notifications" />
      </Card>
    </Section>
  );
}
