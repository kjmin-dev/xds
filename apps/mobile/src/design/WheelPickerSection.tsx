import { Button, Text, WheelPicker } from "@acme/ui-native";
import { useState } from "react";
import { View } from "react-native";
import { Section, useLayout } from "./Section.tsx";

const HOURS = Array.from({ length: 24 }, (_, hour) => ({
  value: String(hour),
  label: `${String(hour).padStart(2, "0")}:00`,
  // Closed over lunch: the wheel goes past them.
  disabled: hour === 12 || hour === 13,
}));

export function WheelPickerSection() {
  const layout = useLayout();
  const [hour, setHour] = useState("9");
  const [times, setTimes] = useState(0);
  return (
    <Section title="WheelPicker">
      <WheelPicker
        label="Opening hour"
        value={hour}
        onChange={(value) => {
          setHour(value);
          setTimes((n) => n + 1);
        }}
        options={HOURS}
      />
      <Text variant="footnote" tone="secondary">
        {`Hour ${hour}, chosen ${times} times`}
      </Text>
      <View style={layout.row}>
        <Button label="Set to 18:00" onPress={() => setHour("18")} />
      </View>
    </Section>
  );
}
