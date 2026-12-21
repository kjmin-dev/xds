import { Spoiler, Text } from "@acme/ui";

export function SpoilerDemo() {
  return (
    <div style={{ maxWidth: 420 }}>
      <Spoiler label="Release notes" maxLines={2}>
        <Text tone="secondary">
          Tier 4 introduces responsive layout shells, media lightboxes, guided form wizards,
          onboarding tours, sortable lists, and touch-native controls including floating action
          buttons, pull-to-refresh, swipeable rows, and wheel pickers across every client.
        </Text>
      </Spoiler>
    </div>
  );
}
