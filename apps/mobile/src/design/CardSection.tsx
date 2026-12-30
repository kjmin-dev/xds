import { clock } from "@acme/tokens/icons";
import {
  // keep-sorted start case=no ignore_prefixes=type
  Avatar,
  AvatarStack,
  Badge,
  Card,
  Divider,
  ProgressBar,
  Spinner,
  Text,
  themed,
  // keep-sorted end
} from "@acme/ui-native";
import { useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { BROKEN_PICTURE, PICTURE } from "./pictures.ts";
import { Section, useLayout } from "./Section.tsx";

const PEOPLE = [
  { name: "Ada Lovelace", src: PICTURE },
  { name: "Grace Hopper" },
  { name: "Alan Turing" },
  { name: "Katherine Johnson" },
  { name: "Margaret Hamilton" },
  { name: "Hedy Lamarr" },
];

export function CardSection() {
  const layout = useLayout();
  const styles = useStyles();
  const [picked, setPicked] = useState(false);
  return (
    <Section title="Card">
      <Card
        title="Weekly report"
        description="Updated a few minutes ago."
        actions={<Badge tone="success" label="Online" dot />}
      >
        <Text tone="secondary">A card groups related content.</Text>
        <Divider />
        <View style={layout.row}>
          <Spinner size="sm" />
          <Spinner label="Loading" />
          <Spinner size="lg" />
          <Avatar name="Ada Lovelace" size="sm" />
          <Avatar name="Ada Lovelace" />
          <Avatar name="Grace Hopper" size="lg" />
          <Avatar name="Alan Turing" size="xl" />
        </View>
        {/* A picture, and a picture that fails: the second falls back to the initials. */}
        <View style={layout.row}>
          <Avatar name="Ada Lovelace" src={PICTURE} />
          <Avatar name="Ada Lovelace" size="xl" src={PICTURE} />
          <Avatar name="Grace Hopper" size="xl" src={BROKEN_PICTURE} />
        </View>
        <View style={layout.row}>
          <AvatarStack people={PEOPLE.slice(0, 3)} />
          <AvatarStack people={PEOPLE} />
          <AvatarStack people={PEOPLE} max={2} size="lg" label="Six people are editing" />
        </View>
        <ProgressBar value={0.6} label="Upload" />
        <ProgressBar label="Search" />
      </Card>
      <Card
        title="With a picture"
        description="The picture runs to the card's edges."
        media={
          <View>
            <Image source={{ uri: PICTURE }} resizeMode="cover" style={styles.picture} />
            <View style={styles.onPicture}>
              <Badge tone="overlay" icon={clock} label="3:24" />
            </View>
          </View>
        }
      >
        <Text tone="secondary">The badge on it uses the overlay tone.</Text>
      </Card>
      <Card
        title="Pressable"
        description={picked ? "Selected. Press to clear." : "The whole card is one button."}
        selected={picked}
        onPress={() => setPicked(!picked)}
      />
      <Card title="Selected" description="A heavier outline, at the same size." selected />
    </Section>
  );
}

const useStyles = themed(({ space }) =>
  StyleSheet.create({
    picture: {
      width: "100%",
      aspectRatio: 16 / 9,
    },
    onPicture: {
      position: "absolute",
      bottom: space[2],
      end: space[2],
    },
  }),
);
