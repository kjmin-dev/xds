import {
  Accordion,
  Avatar,
  AvatarStack,
  Badge,
  Banner,
  Card,
  Carousel,
  Chip,
  ChipBar,
  Collapsible,
  CountBadge,
  IconButton,
  ListRow,
  MediaCard,
  ProgressBar,
  ProgressRing,
  Skeleton,
  Spinner,
  Text,
  Thumbnail,
} from "@acme/ui-nsh";
import { signal, View } from "nsh";
import { space } from "../../theme.ts";
import { Row, SectionCard } from "../SectionCard.tsx";

const SLIDES = ["Slide 1: one front end in TSX", "Slide 2: native views from Rust"];
const FACTS: Record<string, string> = {
  bridge: "A prop crosses to Rust as a typed value.",
  theme: "The system switches light and dark.",
};

export function Display() {
  const language = signal("TSX");
  const open = signal<string[]>([]);
  const slide = signal(0);
  return (
    <SectionCard
      title="Display & Surfaces"
      description="Avatars, badges, banners, progress, chips, list rows, accordion, collapsible, media cards, skeleton, and carousel."
    >
      <Row>
        <Badge tone="neutral">Neutral</Badge>
        <Badge tone="accent">Accent</Badge>
        <Badge tone="success">Success</Badge>
        <Badge tone="warning">Warning</Badge>
        <Badge tone="danger">Danger</Badge>
        <CountBadge count={12}>
          <IconButton icon="bell" label="Alerts" variant="ghost" />
        </CountBadge>
      </Row>
      <Row gap={space[3]}>
        <Avatar name="Ada Lovelace" size="md" />
        <AvatarStack
          people={[
            { name: "Ada Lovelace" },
            { name: "Grace Hopper" },
            { name: "Alan Turing" },
            { name: "Linus Torvalds" },
          ]}
        />
      </Row>
      <Row gap={space[4]}>
        <Spinner size="md" label="Loading" />
        <ProgressRing value={0.68} showValue />
        <ProgressBar value={0.68} label="Syncing" style={{ width: 180 }} />
        <ProgressBar label="Search" style={{ width: 180 }} />
      </Row>
      <Banner title="Status" tone="success">
        All systems operational
      </Banner>
      <ChipBar label="Languages">
        {["TSX", "Rust", "Native"].map((name) => (
          <Chip label={name} selected={language() === name} onPress={() => language.set(name)} />
        ))}
      </ChipBar>
      <Card>
        <ListRow title="Design Tokens" description="Single DTCG source of truth" chevron />
      </Card>
      <Accordion
        items={[
          { value: "bridge", title: "Typed props" },
          { value: "theme", title: "Native light and dark" },
        ]}
        expanded={open()}
        onChange={(event) => open.set(event.value)}
        renderItem={(value) => <Text>{FACTS[value] ?? ""}</Text>}
      />
      <Collapsible title="Advanced options">
        <Text>Fine-grained reactive bindings.</Text>
      </Collapsible>
      <Row gap={space[3]}>
        <Thumbnail alt="Preview" ratio="square" style={{ width: 96 }} />
        <MediaCard
          title="Release Notes"
          alt="Release notes"
          meta="NSH in TSX"
          style={{ width: 220 }}
        />
        <Skeleton shape="rect" width={140} height={48} />
      </Row>
      <View style={{ width: "100%" }}>
        <Carousel
          label="Highlights"
          items={SLIDES.map((label) => ({ label }))}
          index={slide()}
          onIndexChange={(event) => slide.set(event.value)}
          renderItem={(index) => <Text>{SLIDES[index] ?? ""}</Text>}
        />
      </View>
    </SectionCard>
  );
}
