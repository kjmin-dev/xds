import {
  Button,
  ButtonGroup,
  Calendar,
  DescriptionList,
  InputGroup,
  Meter,
  Sparkline,
  SplitButton,
  StatCard,
  StatusDot,
  TextField,
  Timeline,
} from "@acme/ui-native";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Section } from "./Section.tsx";

const styles = StyleSheet.create({
  stack: { gap: 16 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 16, alignItems: "center" },
});

/** Saturday or Sunday. */
const isWeekend = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay() % 6 === 0;

export function Tier1Section() {
  const [date, setDate] = useState("2026-03-10");
  const [host, setHost] = useState("design");

  return (
    <Section title="Tier 1 components">
      <View style={styles.stack}>
        <ButtonGroup label="View range" attached>
          <Button label="Day" onPress={() => {}} />
          <Button label="Week" onPress={() => {}} />
          <Button label="Month" onPress={() => {}} />
        </ButtonGroup>

        <SplitButton
          label="Publish"
          variant="primary"
          items={[
            { id: "draft", label: "Save as draft" },
            { id: "schedule", label: "Schedule publish" },
          ]}
          onPress={() => {}}
          onSelect={() => {}}
        />

        <InputGroup startAddon="https://" endAddon=".acme.dev">
          <TextField label="Subdomain" value={host} onChange={setHost} />
        </InputGroup>

        <Calendar
          label="Schedule date"
          value={date}
          isDateUnavailable={isWeekend}
          onChange={setDate}
        />

        <StatCard
          label="Monthly active users"
          value="48,290"
          delta="+12.4%"
          deltaTone="success"
          description="Compared to previous 30 days"
          sparkline={[32, 35, 34, 39, 42, 45, 48]}
        />

        <View style={styles.row}>
          <Sparkline data={[12, 18, 15, 24, 31, 36]} label="Weekly signups" variant="line" />
          <Sparkline
            data={[12, 18, 15, 24, 31, 36]}
            label="Weekly revenue"
            variant="bar"
            tone="success"
          />
        </View>

        <Meter
          label="Storage used"
          value={72}
          min={0}
          max={100}
          low={30}
          high={80}
          optimum={20}
          valueLabel="72%"
        />

        <View style={styles.row}>
          <StatusDot tone="success" label="Online" pulse />
          <StatusDot tone="warning" label="Degraded" />
          <StatusDot tone="danger" label="Outage" />
        </View>

        <DescriptionList
          layout="horizontal"
          items={[
            { id: "owner", term: "Owner", description: "Grace Hopper" },
            { id: "region", term: "Region", description: "us-west-2" },
          ]}
        />

        <Timeline
          items={[
            {
              id: "deploy",
              title: "Production deploy succeeded",
              description: "Release v1.8.0 rolled out across 3 regions.",
              timestamp: "2m ago",
              tone: "success",
            },
            {
              id: "checks",
              title: "CI checks passed",
              timestamp: "14m ago",
              tone: "accent",
            },
          ]}
        />
      </View>
    </Section>
  );
}
