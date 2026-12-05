import { Rating } from "@acme/ui-native";
import { Section } from "./Section.tsx";
export function RatingSection() {
  return (
    <Section title="Rating">
      <Rating label="Review" allowHalf />
      <Rating label="Average" value={3.5} allowHalf readOnly size="sm" />
      <Rating label="Unavailable" value={2} disabled size="lg" />
    </Section>
  );
}
