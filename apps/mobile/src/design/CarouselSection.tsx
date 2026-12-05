import { Carousel, Text } from "@acme/ui-native";
import { Section } from "./Section.tsx";
export function CarouselSection() {
  return (
    <Section title="Carousel">
      <Carousel
        label="Reports"
        loop
        items={[
          { id: "design", label: "Design", content: <Text>Design review</Text> },
          { id: "release", label: "Release", content: <Text>Release notes</Text> },
        ]}
      />
    </Section>
  );
}
