import { plus } from "@acme/tokens/icons";
import {
  AspectRatio,
  Badge,
  Fab,
  NativeSelect,
  Spoiler,
  Stack,
  Text,
  useColors,
} from "@acme/ui-native";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Section } from "./Section.tsx";

export function Tier4Section() {
  const colors = useColors();
  const [region, setRegion] = useState("us-west");
  const [fabOpen, setFabOpen] = useState(false);
  const [lastAction, setLastAction] = useState("Nothing chosen yet");

  return (
    <Section title="Layout">
      <Stack layout="vertical" gap="lg">
        <AspectRatio ratio="16:9">
          <View style={[styles.ratioBox, { backgroundColor: colors.backgroundSurface }]}>
            <Text variant="label">16:9 AspectRatio</Text>
          </View>
        </AspectRatio>

        <Stack layout="horizontal" gap="sm" align="center" wrap>
          <Badge label="Stack" tone="accent" />
          <Badge label="Horizontal" tone="neutral" />
          <Badge label="Wrap" tone="success" />
        </Stack>

        <NativeSelect
          label="Deployment region"
          value={region}
          onChange={setRegion}
          options={[
            { value: "us-west", label: "US West (Oregon)" },
            { value: "eu-central", label: "EU Central (Frankfurt)" },
            { value: "ap-northeast", label: "Asia Pacific (Tokyo)" },
          ]}
        />

        <Spoiler label="Release notes" maxLines={2}>
          <Text tone="secondary">
            Tier 4 adds layout primitives, multi-step form wizards, guided tours, fullscreen
            lightbox previews, reorderable lists, and touch-native patterns like swipeable rows,
            wheel pickers, pull-to-refresh, and floating action buttons.
          </Text>
        </Spoiler>

        <View style={styles.fabRow}>
          <Fab
            icon={plus}
            label="Quick actions"
            open={fabOpen}
            onOpenChange={setFabOpen}
            actions={[
              { id: "new-doc", label: "New document" },
              { id: "upload", label: "Upload file" },
            ]}
            onAction={(id) => setLastAction(`Chosen: ${id}`)}
          />
        </View>
        <Text variant="footnote" tone="secondary">
          {lastAction}
        </Text>
      </Stack>
    </Section>
  );
}

const styles = StyleSheet.create({
  ratioBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  fabRow: {
    alignItems: "flex-end",
  },
});
