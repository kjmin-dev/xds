import {
  AppShell,
  AspectRatio,
  Button,
  Fab,
  FormWizard,
  Lightbox,
  Menubar,
  NativeSelect,
  PullToRefresh,
  ScrollArea,
  SortableList,
  Spoiler,
  Stack,
  SwipeableRow,
  Text,
  Toolbar,
  Tour,
  WheelPicker,
} from "@acme/ui-nsh";
import { View, signal } from "nsh";
import { colors, input, space } from "../../theme.ts";
import { SectionCard } from "../SectionCard.tsx";

export function Tier4() {
  const wizardStep = signal(0);
  const selectedTz = signal("utc");
  const lightboxOpen = signal(false);
  const tourOpen = signal(false);
  const fabOpen = signal(false);
  const wheelValue = signal("md");

  return (
    <SectionCard
      title="Tier 4 Shell, Layout & Touch/Pointer"
      description="AppShell, AspectRatio, Stack, Spoiler, SortableList, FormWizard, NativeSelect, Lightbox, Tour, plus pointer-only and touch-only controls."
    >
      <AppShell title="Acme Workspace">
        <Text variant="body" tone="secondary">
          Main content region inside AppShell
        </Text>
      </AppShell>
      <AspectRatio ratio="16:9">
        <View
          style={{
            flex: 1,
            width: "100%",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: colors().backgroundRaised,
          }}
        >
          <Text variant="detail">16:9 AspectRatio</Text>
        </View>
      </AspectRatio>
      <Stack layout="horizontal" gap="sm" align="center" wrap>
        <Text variant="body">Item A</Text>
        <Text variant="body">Item B</Text>
        <Text variant="body">Item C</Text>
      </Stack>
      <Spoiler label="Release notes" maxLines={2}>
        <Text variant="body" tone="secondary">
          Tier 4 introduces AppShell, AspectRatio, Stack, Spoiler, SortableList, FormWizard,
          NativeSelect, Lightbox, Tour, pointer-only Menubar/ScrollArea/Toolbar, and touch-only
          Fab/PullToRefresh/SwipeableRow/WheelPicker.
        </Text>
      </Spoiler>
      <SortableList
        label="Priority order"
        items={[
          { id: "1", label: "Design tokens", description: "DTCG source of truth" },
          { id: "2", label: "Component contract", description: "Shared cross-client API" },
          { id: "3", label: "Preview coverage", description: "Light, dark, and RTL" },
        ]}
      />
      <FormWizard
        label="Workspace setup"
        currentStep={wizardStep()}
        summary="Ready to provision workspace."
        steps={[
          { id: "s1", title: "Basics", description: "Choose workspace name." },
          { id: "s2", title: "Review", description: "Confirm settings." },
        ]}
        onStepChange={(event) => wizardStep.set(event.value)}
      />
      <NativeSelect
        label="Timezone"
        value={selectedTz()}
        options={[
          { value: "utc", label: "UTC" },
          { value: "pst", label: "Pacific (PST)" },
          { value: "kst", label: "Korea (KST)" },
        ]}
        onChange={(event) => selectedTz.set(event.value)}
      />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space[2] }}>
        <Button variant="secondary" size="sm" onPress={() => lightboxOpen.set(true)}>
          Open Lightbox
        </Button>
        <Button variant="secondary" size="sm" onPress={() => tourOpen.set(true)}>
          Start Tour
        </Button>
      </View>
      <Lightbox
        open={lightboxOpen()}
        items={[
          {
            id: "img-1",
            src: "preview://hero",
            alt: "Design preview",
            caption: "Token-backed media viewer",
          },
        ]}
        onOpenChange={(event) => lightboxOpen.set(event.value)}
      />
      <Tour
        open={tourOpen()}
        steps={[
          { id: "t1", title: "Welcome", description: "Explore Tier 4 components across inputs." },
          {
            id: "t2",
            title: "Theme",
            description: "Toggle light/dark, contrast, and RTL anytime.",
          },
        ]}
        onOpenChange={(event) => tourOpen.set(event.value)}
        onComplete={() => tourOpen.set(false)}
      />
      {input() === "pointer" ? (
        <View style={{ gap: space[3] }}>
          <Menubar
            label="Application menu"
            menus={[
              {
                id: "file",
                label: "File",
                items: [
                  { id: "new", label: "New", shortcut: "Cmd+N" },
                  { id: "open", label: "Open", shortcut: "Cmd+O" },
                ],
              },
              {
                id: "edit",
                label: "Edit",
                items: [{ id: "copy", label: "Copy", shortcut: "Cmd+C" }],
              },
            ]}
          />
          <Toolbar label="Formatting" orientation="horizontal">
            <Button variant="ghost" size="sm">
              Bold
            </Button>
            <Button variant="ghost" size="sm">
              Italic
            </Button>
          </Toolbar>
          <ScrollArea label="Recent events" orientation="vertical" fadeEdges maxHeight={96}>
            <Text variant="detail">Event 1 · Tokens compiled</Text>
            <Text variant="detail">Event 2 · Contrast verified</Text>
            <Text variant="detail">Event 3 · Preview rendered</Text>
          </ScrollArea>
        </View>
      ) : null}
      {input() === "touch" ? (
        <View style={{ gap: space[3] }}>
          <Fab
            icon="plus"
            label="Create"
            size="md"
            tone="accent"
            open={fabOpen()}
            actions={[
              { id: "note", label: "New note", icon: "file-text" },
              { id: "task", label: "New task", icon: "check" },
            ]}
            onOpenChange={(event) => fabOpen.set(event.value)}
          />
          <PullToRefresh refreshing={false} onRefresh={() => {}}>
            <Text variant="detail">Pull or tap refresh to sync feed.</Text>
          </PullToRefresh>
          <SwipeableRow
            label="Inbox message"
            leadingActions={[{ id: "pin", label: "Pin", tone: "accent" }]}
            trailingActions={[{ id: "delete", label: "Delete", tone: "danger" }]}
          >
            <Text variant="body">Swipeable row content</Text>
          </SwipeableRow>
          <WheelPicker
            label="Density"
            value={wheelValue()}
            options={[
              { value: "sm", label: "Compact" },
              { value: "md", label: "Comfortable" },
              { value: "lg", label: "Spacious" },
            ]}
            onChange={(event) => wheelValue.set(event.value)}
          />
        </View>
      ) : null}
    </SectionCard>
  );
}
