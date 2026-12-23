import { house, search, settings } from "@acme/tokens/icons";
import {
  AppShell,
  Button,
  Icon,
  ListRow,
  NavigationRail,
  SegmentedControl,
  Stack,
  TabBar,
  Text,
  TextField,
} from "@acme/ui-native";
import { useState } from "react";
import { Section } from "./Section.tsx";

type Size = "auto" | "compact" | "medium" | "expanded";

const SIZES: { value: Size; label: string }[] = [
  { value: "auto", label: "Auto" },
  { value: "compact", label: "Compact" },
  { value: "medium", label: "Medium" },
  { value: "expanded", label: "Expanded" },
];

const PLACES = [
  {
    key: "home",
    label: "Home",
    icon: (color: string) => <Icon icon={house} size="lg" color={color} />,
  },
  {
    key: "search",
    label: "Search",
    icon: (color: string) => <Icon icon={search} size="lg" color={color} />,
  },
  {
    key: "settings",
    label: "Settings",
    icon: (color: string) => <Icon icon={settings} size="lg" color={color} />,
  },
];

/** A shell whose navigation changes with its size class. What is typed in it stays. */
export function AppShellSection() {
  const [size, setSize] = useState<Size>("auto");
  const [drawn, setDrawn] = useState("");
  const [place, setPlace] = useState("home");
  const [note, setNote] = useState("");
  const [open, setOpen] = useState(false);
  return (
    <Section title="AppShell">
      <SegmentedControl
        accessibilityLabel="Size class"
        options={SIZES}
        value={size}
        onChange={setSize}
      />
      <Text variant="footnote" tone="secondary">
        {`Drawn as ${drawn}`}
      </Text>
      <AppShell
        title="Acme Workspace"
        sizeClass={size}
        onSizeClassChange={setDrawn}
        tabBar={<TabBar items={PLACES} value={place} onChange={setPlace} />}
        navigationRail={
          <NavigationRail label="Places" items={PLACES} value={place} onChange={setPlace} />
        }
        sidebar={
          <Stack layout="vertical" gap="xs">
            {PLACES.map(({ key, label }) => (
              <ListRow
                key={key}
                title={label}
                selected={key === place}
                onPress={() => setPlace(key)}
              />
            ))}
          </Stack>
        }
        drawerOpen={open}
        onDrawerOpenChange={setOpen}
        drawer={
          <Stack layout="vertical" gap="sm">
            <Text variant="title">Projects</Text>
            <Text tone="secondary">Releases and design tokens.</Text>
            <Button label="Close drawer" onPress={() => setOpen(false)} />
          </Stack>
        }
      >
        <Stack layout="vertical" gap="sm">
          <TextField label="Note" value={note} onChange={setNote} />
          <Button label="Open drawer" onPress={() => setOpen(true)} />
        </Stack>
      </AppShell>
    </Section>
  );
}
