import {
  // keep-sorted start case=no ignore_prefixes=type
  Button,
  // keep-sorted end
} from "@acme/ui-native";
import { View } from "react-native";
import { Section, useLayout } from "./Section.tsx";

/** The dialog is the screen's, as `?dialog=1` opens it whichever section is shown. */
export function DialogSection({ onOpenDialog }: { onOpenDialog: () => void }) {
  const layout = useLayout();
  return (
    <Section title="Dialog">
      <View style={layout.row}>
        <Button variant="danger" label="Delete the report" onPress={() => onOpenDialog()} />
      </View>
    </Section>
  );
}
