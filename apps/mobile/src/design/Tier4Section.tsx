import { plus } from "@acme/tokens/icons";
import {
  AppShell,
  AspectRatio,
  Badge,
  Button,
  Fab,
  FormWizard,
  Lightbox,
  NativeSelect,
  PullToRefresh,
  SortableList,
  type SortableListItem,
  Spoiler,
  Stack,
  SwipeableRow,
  Text,
  Tour,
  useColors,
  WheelPicker,
} from "@acme/ui-native";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Section } from "./Section.tsx";

const INITIAL_SORTABLE: SortableListItem[] = [
  { id: "tokens", label: "Design tokens", description: "Single source of truth" },
  { id: "components", label: "Component contract", description: "Cross-platform APIs" },
  { id: "preview", label: "Design preview", description: "Visual verification" },
];

export function Tier4Section() {
  const colors = useColors();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [region, setRegion] = useState("us-west");
  const [refreshing, setRefreshing] = useState(false);
  const [sortableItems, setSortableItems] = useState<SortableListItem[]>(INITIAL_SORTABLE);
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(0);
  const [wheelValue, setWheelValue] = useState("medium");
  const [fabOpen, setFabOpen] = useState(false);
  const [lastAction, setLastAction] = useState<string | undefined>(undefined);

  const handleReorder = (ids: string[]) => {
    setSortableItems((current) => {
      const byId = new Map(current.map((item) => [item.id, item]));
      return ids
        .map((id) => byId.get(id))
        .filter((item): item is SortableListItem => item !== undefined);
    });
  };

  return (
    <Section title="Layout, Touch & Flows">
      <Stack layout="vertical" gap="lg">
        <AppShell
          title="Acme Workspace"
          drawerOpen={drawerOpen}
          onDrawerOpenChange={setDrawerOpen}
          drawer={
            <Stack layout="vertical" gap="sm">
              <Text variant="title">Navigation</Text>
              <Text tone="secondary">Projects, releases, and design tokens.</Text>
              <Button label="Close drawer" onPress={() => setDrawerOpen(false)} />
            </Stack>
          }
        >
          <Stack layout="vertical" gap="sm">
            <Text tone="secondary">Responsive shell framing navigation and content.</Text>
            <Button label="Open drawer" onPress={() => setDrawerOpen(true)} />
          </Stack>
        </AppShell>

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

        <WheelPicker
          label="Priority"
          value={wheelValue}
          onChange={setWheelValue}
          options={[
            { value: "low", label: "Low" },
            { value: "medium", label: "Medium" },
            { value: "high", label: "High" },
            { value: "urgent", label: "Urgent" },
          ]}
        />

        <Spoiler label="Release notes" maxLines={2}>
          <Text tone="secondary">
            Tier 4 adds layout primitives, multi-step form wizards, guided tours, fullscreen
            lightbox previews, reorderable lists, and touch-native patterns like swipeable rows,
            wheel pickers, pull-to-refresh, and floating action buttons.
          </Text>
        </Spoiler>

        <FormWizard
          label="Project setup"
          currentStep={wizardStep}
          onStepChange={setWizardStep}
          onComplete={() => setLastAction("Wizard completed")}
          steps={[
            { id: "basics", title: "Basics", description: "Choose a workspace name and theme." },
            { id: "targets", title: "Targets", description: "Select web and native platforms." },
            { id: "review", title: "Review", description: "Confirm settings and scaffold." },
          ]}
          summary={wizardStep === 2 ? "Ready to generate 3 targets." : undefined}
        >
          <Text tone="secondary">Step {wizardStep + 1} content goes here.</Text>
        </FormWizard>

        <SortableList label="Build pipeline" items={sortableItems} onReorder={handleReorder} />

        <SwipeableRow
          label="Release 2.4 notification"
          leadingActions={[{ id: "pin", label: "Pin", tone: "accent" }]}
          trailingActions={[{ id: "archive", label: "Delete", tone: "danger" }]}
          onAction={(id) => setLastAction(`Swiped: ${id}`)}
        >
          <Text variant="label">SwipeableRow — swipe left or right</Text>
          <Text variant="detail" tone="secondary">
            {lastAction ?? "Reveals contextual actions with haptic feedback."}
          </Text>
        </SwipeableRow>

        <PullToRefresh
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            setTimeout(() => setRefreshing(false), 600);
          }}
          style={styles.refreshBox}
        >
          <View style={[styles.refreshInner, { backgroundColor: colors.backgroundSurface }]}>
            <Text variant="detail" tone="secondary">
              Pull down inside this area to refresh.
            </Text>
          </View>
        </PullToRefresh>

        <Stack layout="horizontal" gap="sm" wrap>
          <Button label="Open Lightbox" onPress={() => setLightboxOpen(true)} />
          <Button label="Start Tour" onPress={() => setTourOpen(true)} />
        </Stack>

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
            onAction={(id) => setLastAction(`FAB: ${id}`)}
          />
        </View>

        <Lightbox
          open={lightboxOpen}
          onOpenChange={setLightboxOpen}
          index={lightboxIndex}
          onIndexChange={setLightboxIndex}
          items={[
            { id: "1", alt: "Design system token map", caption: "1. Token pipeline overview" },
            { id: "2", alt: "Cross-platform previews", caption: "2. Light and dark parity" },
          ]}
        />

        <Tour
          open={tourOpen}
          onOpenChange={setTourOpen}
          currentStep={tourStep}
          onStepChange={setTourStep}
          onComplete={() => setTourStep(0)}
          steps={[
            {
              id: "welcome",
              title: "Welcome to Tier 4",
              description: "Explore layout, touch, and guided-flow primitives.",
            },
            {
              id: "haptics",
              title: "Semantic Haptics",
              description: "Fab, SwipeableRow, and WheelPicker trigger optional expo-haptics cues.",
            },
          ]}
        />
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
  refreshBox: {
    height: 72,
  },
  refreshInner: {
    padding: 16,
    borderRadius: 8,
    alignItems: "center",
  },
  fabRow: {
    alignItems: "flex-end",
  },
});
