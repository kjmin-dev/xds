import { Chart, Text } from "@acme/ui-native";
import { Section } from "./Section.tsx";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];

export function ChartSection() {
  return (
    <Section title="Chart">
      <Text variant="label">Line</Text>
      <Chart
        label="Revenue trend"
        variant="line"
        categories={MONTHS}
        series={[
          { id: "rev", label: "Revenue", data: [24, 38, 32, 48, 51, 60] },
          { id: "cost", label: "Cost", data: [18, 22, 20, 28, 27, 31] },
        ]}
        height={180}
      />
      <Text variant="label">Bar, with losses and a month at zero</Text>
      <Chart
        label="Profit by month"
        variant="bar"
        categories={MONTHS}
        series={[
          { id: "web", label: "Web", data: [1200, -450, 0, 800, 1650, 900] },
          { id: "apps", label: "Apps", data: [600, 300, -900, 450, 700, 1100], colorIndex: 4 },
        ]}
        height={220}
      />
      <Text variant="label">Area, across zero</Text>
      <Chart
        label="Temperature"
        variant="area"
        categories={MONTHS}
        series={[{ id: "low", label: "Lowest", data: [-6.5, -4, 0.5, 5, 10, 14], colorIndex: 3 }]}
        height={180}
      />
      <Text variant="label">Donut</Text>
      <Chart
        label="Traffic by device"
        variant="donut"
        categories={["Phone", "Desktop", "Tablet"]}
        series={[{ id: "share", label: "Share", data: [58, 34, 8] }]}
        height={180}
      />
    </Section>
  );
}
