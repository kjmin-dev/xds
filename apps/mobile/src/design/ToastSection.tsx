import {
  // keep-sorted start case=no ignore_prefixes=type
  Button,
  type QueuedToast,
  queueToast,
  Text,
  type ToastTone,
  // keep-sorted end
} from "@acme/ui-native";
import { type Dispatch, type SetStateAction, useState } from "react";
import { View } from "react-native";
import { Section, useLayout } from "./Section.tsx";

const TONES = ["info", "success", "warning", "danger"] as const;

// The reports the queue archives at once, one toast each.
const REPORTS = ["weekly", "monthly", "yearly"] as const;

/**
 * The toast and the queue are the screen's, drawn outside its safe area, and `?toast=1` opens
 * the toast whichever section is shown.
 */
export function ToastSection({
  onOpenToast,
  queued,
  setQueued,
}: {
  onOpenToast: (tone: ToastTone) => void;
  queued: readonly QueuedToast[];
  setQueued: Dispatch<SetStateAction<readonly QueuedToast[]>>;
}) {
  const layout = useLayout();
  const [archived, setArchived] = useState(0);
  return (
    <Section title="Toast">
      <View style={layout.row}>
        <Button label="Archive the report" onPress={() => onOpenToast("neutral")} />
        {TONES.map((tone) => (
          <Button key={tone} size="sm" label={tone} onPress={() => onOpenToast(tone)} />
        ))}
      </View>
      <View style={layout.row}>
        <Button
          variant="secondary"
          label="Archive three reports"
          onPress={() => {
            setQueued((current) =>
              REPORTS.reduce(
                (next, report, index) =>
                  queueToast(next, {
                    id: archived + index,
                    message: `The ${report} report is archived.`,
                    tone: "success",
                  }),
                current,
              ),
            );
            setArchived((count) => count + REPORTS.length);
          }}
        />
        <Text variant="detail" tone="secondary">
          {queued.length === 0 ? "Nothing to show." : `${queued.length} to show, one at a time.`}
        </Text>
      </View>
    </Section>
  );
}
