import { BarList, Chart, Tracker } from "@acme/ui-nsh";
import { SectionCard } from "../SectionCard.tsx";

export function Tier2() {
  return (
    <SectionCard
      title="Tier 2 Data Visualization"
      description="BarList, Chart (line, area, bar, pie, donut), and Tracker."
    >
      <BarList
        label="Top traffic sources"
        tone="accent"
        size="md"
        items={[
          { id: "direct", label: "Direct", value: 420, formattedValue: "420 visits" },
          { id: "search", label: "Search", value: 310, formattedValue: "310 visits" },
          { id: "referral", label: "Referral", value: 185, formattedValue: "185 visits" },
        ]}
      />
      <Chart
        label="Monthly revenue"
        variant="area"
        categories={["Jan", "Feb", "Mar", "Apr", "May", "Jun"]}
        height={180}
        series={[
          { name: "Revenue", data: [32, 44, 38, 56, 62, 74] },
          { name: "Costs", data: [21, 24, 26, 30, 31, 35] },
        ]}
      />
      <Chart
        label="Regional share"
        variant="donut"
        categories={["NA", "EU", "APAC", "Other"]}
        height={160}
        series={[{ name: "Share", data: [42, 28, 19, 11] }]}
      />
      <Tracker
        label="API uptime"
        size="md"
        segments={[
          { id: "d1", tone: "success", label: "Day 1: Operational" },
          { id: "d2", tone: "success", label: "Day 2: Operational" },
          { id: "d3", tone: "warning", label: "Day 3: Degraded" },
          { id: "d4", tone: "success", label: "Day 4: Operational" },
          { id: "d5", tone: "danger", label: "Day 5: Outage" },
          { id: "d6", tone: "info", label: "Day 6: Maintenance" },
          { id: "d7", tone: "empty", label: "Day 7: No data" },
        ]}
      />
    </SectionCard>
  );
}
