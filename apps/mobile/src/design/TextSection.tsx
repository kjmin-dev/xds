import {
  // keep-sorted start case=no ignore_prefixes=type
  Link,
  Text,
  type TextVariant,
  // keep-sorted end
} from "@acme/ui-native";
import { View } from "react-native";
import { Section, useLayout } from "./Section.tsx";

const TEXT_VARIANTS: TextVariant[] = [
  "display",
  "title",
  "heading",
  "body",
  "body-strong",
  "label",
  "detail",
  "footnote",
];

export function TextSection() {
  const layout = useLayout();
  return (
    <Section title="Typography">
      {TEXT_VARIANTS.map((variant) => (
        <Text key={variant} variant={variant}>
          {variant} · 다람쥐 헌 쳇바퀴 Quick fox 123
        </Text>
      ))}
      <View style={layout.row}>
        <Link label="Release notes" onPress={() => {}} />
        <Link label="example.com" href="https://example.com" external />
        <Link label="Archived page" disabled />
      </View>
      <Text variant="body">
        Read the <Link label="privacy policy" onPress={() => {}} /> before you share your location.
      </Text>
    </Section>
  );
}
