import {
  // keep-sorted start case=no ignore_prefixes=type
  Accordion,
  type AccordionItem,
  Switch,
  themed,
  // keep-sorted end
} from "@acme/ui-native";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Section } from "./Section.tsx";

const QUESTIONS: AccordionItem<string>[] = [
  {
    value: "refund",
    title: "Can I get a refund?",
    content: "Yes, within 30 days of buying, for any reason. The money goes back the way it came.",
  },
  {
    value: "cancel",
    title: "How do I cancel?",
    description: "Your plan stays until the end of the month",
    content: "Open Settings, then Plan, and choose Cancel. Nothing is charged after that.",
  },
  {
    value: "devices",
    title: "On how many devices can I sign in?",
    content: "As many as you like. Five of them can play at the same time.",
  },
];

export function AccordionSection({
  notifications,
  onNotificationsChange,
}: {
  /** Shared with the Selection and List sections, which show the same setting. */
  notifications: boolean;
  onNotificationsChange: (checked: boolean) => void;
}) {
  const styles = useStyles();
  const [question, setQuestion] = useState<readonly string[]>(["refund"]);
  const [panels, setPanels] = useState<readonly string[]>(["notifications", "privacy"]);
  return (
    <Section title="Accordion">
      {/* One open at a time. */}
      <Accordion items={QUESTIONS} expanded={question} onChange={setQuestion} />
      {/* Several open at once, and a body that holds more than text. */}
      <Accordion
        multiple
        expanded={panels}
        onChange={setPanels}
        items={[
          {
            value: "notifications",
            title: "Notifications",
            description: "Mentions and replies",
            content: (
              <View style={styles.panel}>
                <Switch
                  checked={notifications}
                  onChange={onNotificationsChange}
                  label="Push notifications"
                />
                <Switch checked={false} onChange={() => {}} label="Email digest" />
              </View>
            ),
          },
          {
            value: "privacy",
            title: "Privacy",
            content: "Who can see your profile, and who can send you messages.",
          },
          {
            value: "storage",
            title: "Storage",
            content: "Downloads are kept on this device for 30 days.",
          },
        ]}
      />
    </Section>
  );
}

const useStyles = themed(({ space }) =>
  StyleSheet.create({
    panel: {
      gap: space[2],
    },
  }),
);
