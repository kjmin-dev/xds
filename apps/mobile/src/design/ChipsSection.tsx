import { fileText, flag, image, link, mapPin, music, video } from "@acme/tokens/icons";
import {
  // keep-sorted start case=no ignore_prefixes=type
  Chip,
  ChipBar,
  type IconGlyph,
  // keep-sorted end
} from "@acme/ui-native";
import { useState } from "react";
import { View } from "react-native";
import { Section, useLayout } from "./Section.tsx";

/** More kinds than fit across a phone, so the bar has something to scroll. */
const KINDS: { key: string; label: string; icon?: IconGlyph }[] = [
  { key: "all", label: "All" },
  { key: "photos", label: "Photos", icon: image },
  { key: "videos", label: "Videos", icon: video },
  { key: "documents", label: "Documents", icon: fileText },
  { key: "music", label: "Music", icon: music },
  { key: "links", label: "Links", icon: link },
  { key: "places", label: "Places", icon: mapPin },
];

export function ChipsSection() {
  const layout = useLayout();
  const [kinds, setKinds] = useState<readonly string[]>(["photos"]);
  return (
    <Section title="Chips">
      <View style={layout.row}>
        <Chip label="Unselected" />
        <Chip label="Selected" selected />
        <Chip label="With icon" iconStart={flag} />
        <Chip label="Selected" iconStart={flag} selected />
        <Chip label="Off" disabled />
        <Chip label="Off" selected disabled />
      </View>
      {/* Press them: the bar holds no state, the screen does. */}
      <ChipBar label="Kind of file">
        {KINDS.map((kind) => {
          const on = kinds.includes(kind.key);
          return (
            <Chip
              key={kind.key}
              label={kind.label}
              {...(kind.icon ? { iconStart: kind.icon } : {})}
              selected={on}
              onPress={() =>
                setKinds(on ? kinds.filter((key) => key !== kind.key) : [...kinds, kind.key])
              }
            />
          );
        })}
      </ChipBar>
    </Section>
  );
}
