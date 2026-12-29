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
  Switch,
  Text,
  Toolbar,
  Tour,
  TourTarget,
  WheelPicker,
} from "@acme/ui-nsh";
import { View, signal } from "nsh";
import { colors, input, space } from "../../theme.ts";
import { SectionCard } from "../SectionCard.tsx";

export function Tier4() {
  const drawerOpen = signal(false);
  const priorities = signal([
    { id: "1", label: "Design tokens", description: "DTCG source of truth" },
    { id: "2", label: "Component contract", description: "Shared cross-client API" },
    { id: "3", label: "Preview coverage", description: "Light, dark, and RTL" },
    { id: "4", label: "Release", disabled: true },
  ]);
  const refreshing = signal(false);
  const spelling = signal(true);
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
      <AppShell
        title="Acme Workspace"
        tabBar={<Text variant="detail">Tab bar</Text>}
        navigationRail={<Text variant="detail">Navigation rail</Text>}
        sidebar={<Text variant="detail">Sidebar</Text>}
        drawer={<Text variant="detail">Drawer</Text>}
        drawerOpen={drawerOpen()}
        onDrawerOpenChange={(event) => drawerOpen.set(event.value)}
      >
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
      <TourTarget name="priorities">
        <SortableList
          label="Priority order"
          items={priorities()}
          onReorder={(event) =>
            priorities.set(
              event.value.flatMap((id) => priorities().filter((item) => item.id === id)),
            )
          }
        />
      </TourTarget>
      <FormWizard
        label="Workspace setup"
        currentStep={wizardStep()}
        summary="Ready to provision workspace."
        steps={[
          { id: "s1", title: "Basics", description: "Choose workspace name." },
          { id: "s2", title: "Members", description: "Invite your team.", optional: true },
          { id: "s3", title: "Review", description: "Confirm settings." },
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
        <TourTarget name="lightbox">
          <Button variant="secondary" size="sm" onPress={() => lightboxOpen.set(true)}>
            Open Lightbox
          </Button>
        </TourTarget>
        <Button variant="secondary" size="sm" onPress={() => tourOpen.set(true)}>
          Start Tour
        </Button>
      </View>
      <Lightbox
        open={lightboxOpen()}
        items={[
          { id: "img-1", alt: "Design preview", caption: "Token-backed media viewer" },
          { id: "img-2", alt: "Component contract" },
        ]}
        onOpenChange={(event) => lightboxOpen.set(event.value)}
      />
      <Tour
        open={tourOpen()}
        steps={[
          { id: "t1", title: "Welcome", description: "Explore Tier 4 components across inputs." },
          {
            id: "t2",
            title: "Media",
            description: "Opens the pictures over the page.",
            target: "lightbox",
          },
          {
            id: "t3",
            title: "Order",
            description: "Drag a row, or use its buttons.",
            target: "priorities",
          },
        ]}
        onOpenChange={(event) => tourOpen.set(event.value)}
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
                  {
                    id: "recent",
                    label: "Open recent",
                    items: [
                      { id: "report", label: "Weekly report" },
                      { id: "roadmap", label: "Roadmap" },
                    ],
                  },
                  { id: "line", label: "", separator: true },
                  { id: "revert", label: "Revert", disabled: true },
                  { id: "delete", label: "Delete", danger: true },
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
            <Switch
              label="Spelling"
              checked={spelling()}
              onChange={(event) => spelling.set(event.value)}
            />
          </Toolbar>
          <ScrollArea label="Recent events" orientation="vertical" fadeEdges maxHeight={96}>
            <Text variant="detail">Event 1 · Tokens compiled</Text>
            <Text variant="detail">Event 2 · Contrast verified</Text>
            <Text variant="detail">Event 3 · Preview rendered</Text>
            <Text variant="detail">Event 4 · Screens compared</Text>
            <Text variant="detail">Event 5 · Library published</Text>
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
          <PullToRefresh
            refreshing={refreshing()}
            onRefresh={() => {
              refreshing.set(true);
              setTimeout(() => refreshing.set(false), 1000);
            }}
          >
            <View style={{ paddingVertical: space[6] }}>
              <Text variant="detail">Pull down to sync the feed.</Text>
            </View>
          </PullToRefresh>
          <SwipeableRow
            label="Inbox message"
            leadingActions={[{ id: "pin", label: "Pin", icon: "pin", tone: "accent" }]}
            trailingActions={[{ id: "delete", label: "Delete", icon: "trash", tone: "danger" }]}
          >
            <Text variant="body">Swipe for the actions</Text>
          </SwipeableRow>
          <WheelPicker
            label="Density"
            value={wheelValue()}
            options={[
              { value: "sm", label: "Compact" },
              { value: "md", label: "Comfortable" },
              { value: "lg", label: "Spacious" },
              { value: "xl", label: "Billboard", disabled: true },
            ]}
            onChange={(event) => wheelValue.set(event.value)}
          />
        </View>
      ) : null}
    </SectionCard>
  );
}
