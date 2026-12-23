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
          { id: "revenue", label: "Revenue", data: [32, 44, 38, 56, 62, 74] },
          { id: "costs", label: "Costs", data: [21, 24, 26, 30, 31, 35] },
        ]}
      />
      <Chart
        label="Quarterly result"
        variant="bar"
        categories={["Q1", "Q2", "Q3", "Q4"]}
        height={180}
        series={[
          { id: "north", label: "North", data: [18, -6, 0, 24] },
          { id: "south", label: "South", data: [9, 12, -11, 15], colorIndex: 4 },
        ]}
      />
      <Chart
        label="Regional share"
        variant="donut"
        categories={["NA", "EU", "APAC", "Other"]}
        height={160}
        series={[{ id: "share", label: "Share", data: [42, 28, 19, 11] }]}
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
