import { ProgressRing } from "@acme/ui-native";
import { View } from "react-native";
import { Section, useLayout } from "./Section.tsx";

export function ProgressRingSection() {
  const layout = useLayout();
  return (
    <Section title="Progress rings">
      <View style={layout.row}>
        <ProgressRing value={0.35} label="Sync" size="sm" showValue />
        <ProgressRing value={0.68} label="Upload" size="md" showValue />
        <ProgressRing value={1} label="Backup" size="lg" showValue />
      </View>
      <View style={layout.row}>
        <ProgressRing value={0} label="Pending" size="sm" />
        <ProgressRing value={0.5} label="Download" size="md" />
        <ProgressRing value={0.85} label="Export" size="lg" />
      </View>
    </Section>
  );
}
