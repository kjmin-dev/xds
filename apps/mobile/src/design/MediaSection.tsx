import { ban, bookmark, ellipsisVertical, share2, sparkles } from "@acme/tokens/icons";
import {
  // keep-sorted start case=no ignore_prefixes=type
  Avatar,
  IconButton,
  MediaCard,
  Menu,
  type MenuItem,
  SectionHeader,
  themed,
  Thumbnail,
  type ThumbnailProps,
  // keep-sorted end
} from "@acme/ui-native";
import { StyleSheet, View } from "react-native";
import { BROKEN_PICTURE, PICTURE } from "./pictures.ts";
import { Section } from "./Section.tsx";

/** Every ratio, and between them a picture, one that fails, a badge and progress. */
const THUMBNAILS: ThumbnailProps[] = [
  { ratio: "16:9", src: PICTURE, alt: "A gradient from blue to violet" },
  { ratio: "1:1", src: BROKEN_PICTURE, alt: "A picture that fails to load" },
  { ratio: "4:3", src: PICTURE, alt: "A gradient, three minutes long", badge: "3:24" },
  { ratio: "9:16", src: PICTURE, alt: "A gradient, partly watched", progress: 0.6 },
];

const VIDEO_ACTIONS: MenuItem[] = [
  { label: "Save to watch later", icon: bookmark, onSelect: () => {} },
  { label: "Share", icon: share2, onSelect: () => {} },
  { type: "separator" },
  { label: "Not interested", icon: ban, onSelect: () => {} },
];

export function MediaSection() {
  const styles = useStyles();
  return (
    <Section title="Media">
      <SectionHeader title="Continue watching" action={{ label: "See all", onPress: () => {} }} />
      <View style={styles.thumbnails}>
        {THUMBNAILS.map((thumbnail) => (
          <View key={thumbnail.ratio} style={styles.thumbnail}>
            <Thumbnail {...thumbnail} />
          </View>
        ))}
      </View>
      <Thumbnail src={PICTURE} alt="A gradient, a quarter watched" badge="12:04" progress={0.25} />
      {/* Press a card, or its menu: the menu does not press the card. */}
      <MediaCard
        src={PICTURE}
        badge="12:04"
        progress={0.25}
        title="Designing tokens that work on four platforms at once, from color to motion"
        meta={["Acme Studio", "12K views · 3 days ago"]}
        leading={<Avatar name="Ada Lovelace" src={PICTURE} />}
        action={
          <Menu
            label="Video"
            items={VIDEO_ACTIONS}
            trigger={<IconButton icon={ellipsisVertical} size="sm" label="More actions" />}
          />
        }
        onPress={() => {}}
      />
      <MediaCard
        layout="horizontal"
        src={PICTURE}
        badge="8:15"
        title="A short history of the color picker"
        meta={["Grace Hopper", "2.4K views · 1 week ago"]}
        action={
          <Menu
            label="Video"
            items={VIDEO_ACTIONS}
            trigger={<IconButton icon={ellipsisVertical} size="sm" label="More actions" />}
          />
        }
        onPress={() => {}}
      />
      <MediaCard
        layout="horizontal"
        ratio="1:1"
        src={BROKEN_PICTURE}
        title="Not pressable, with a picture that fails"
        meta={["Article · 6 min read"]}
      />
      <SectionHeader
        icon={sparkles}
        title="Recommended for you"
        description="Picked from what you watched this week."
        action={{ label: "See all", onPress: () => {} }}
      />
    </Section>
  );
}

const useStyles = themed(({ space }) =>
  StyleSheet.create({
    thumbnails: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "flex-start",
      gap: space[2],
    },
    // Two to a row on a phone; a thumbnail takes its height from the width it is given.
    thumbnail: {
      width: space[16] * 2,
    },
  }),
);
