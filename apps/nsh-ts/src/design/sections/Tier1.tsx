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
  Text,
  Timeline,
} from "@acme/ui-nsh";
import { signal, View } from "nsh";
import { space } from "../../theme.ts";
import { Row, SectionCard } from "../SectionCard.tsx";

/** The Saturdays and Sundays of the month it shows. */
const WEEKENDS = [1, 7, 8, 14, 15, 21, 22, 28, 29].map(
  (day) => `2026-03-${String(day).padStart(2, "0")}`,
);

export function Tier1() {
  const date = signal("2026-03-10");
  return (
    <SectionCard
      title="Tier 1 Components"
      description="ButtonGroup, Calendar, DescriptionList, InputGroup, Meter, Sparkline, SplitButton, StatCard, StatusDot, and Timeline."
    >
      <Row>
        <StatusDot tone="success" size="md" pulse label="Operational" />
        <StatusDot tone="warning" label="Degraded" />
        <StatusDot tone="danger" label="Outage" />
      </Row>
      <ButtonGroup label="Alignment" orientation="horizontal" attached>
        <Button variant="secondary">Left</Button>
        <Button variant="secondary">Center</Button>
        <Button variant="secondary">Right</Button>
      </ButtonGroup>
      <SplitButton
        label="Publish"
        variant="primary"
        items={[
          { id: "draft", label: "Save draft" },
          { id: "schedule", label: "Schedule" },
          { id: "delete", label: "Delete", danger: true },
        ]}
      />
      <InputGroup startAddon="https://" endAddon=".acme.dev">
        <View style={{ paddingHorizontal: space[3] }}>
          <Text>workspace</Text>
        </View>
      </InputGroup>
      <Meter
        value={78}
        label="Storage used"
        low={30}
        high={80}
        optimum={20}
        valueLabel="78 GB / 100 GB"
        tone="auto"
      />
      <Row>
        <Sparkline
          data={[12, 18, 15, 24, 22, 31, 29]}
          label="Requests"
          variant="line"
          tone="accent"
        />
        <Sparkline data={[8, 14, 11, 19, 25, 21]} label="Throughput" variant="bar" tone="success" />
      </Row>
      <StatCard
        label="Monthly revenue"
        value="$48,920"
        delta="+12.4%"
        deltaTone="success"
        description="Compared to previous 30 days"
        sparkline={[32, 36, 34, 41, 44, 49]}
      />
      <DescriptionList
        layout="grid"
        columns={3}
        items={[
          { term: "Plan", description: "Enterprise" },
          { term: "Region", description: "us-west-2" },
          { term: "Status", description: "Active" },
        ]}
      />
      <Timeline
        items={[
          {
            id: "t1",
            title: "Release created",
            timestamp: "10:00 AM",
            description: "Tagged v2.4.0 from main",
            tone: "success",
          },
          {
            id: "t2",
            title: "Canary rollout",
            timestamp: "10:15 AM",
            description: "10% traffic shifted",
            tone: "accent",
          },
        ]}
      />
      <Calendar
        label="Release date"
        value={date()}
        unavailableDates={WEEKENDS}
        onChange={(event) => date.set(event.value)}
      />
    </SectionCard>
  );
}
