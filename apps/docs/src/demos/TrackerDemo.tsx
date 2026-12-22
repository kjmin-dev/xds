import { Tracker } from "@acme/ui";

export function TrackerDemo() {
  return (
    <div style={{ maxWidth: 420 }}>
      <Tracker
        label="API uptime"
        segments={[
          { id: "1", tone: "success", label: "Day 1: Operational" },
          { id: "2", tone: "success", label: "Day 2: Operational" },
          { id: "3", tone: "warning", label: "Day 3: Degraded" },
          { id: "4", tone: "success", label: "Day 4: Operational" },
          { id: "5", tone: "danger", label: "Day 5: Outage" },
          { id: "6", tone: "info", label: "Day 6: Maintenance" },
          { id: "7", tone: "empty", label: "Day 7: No data" },
        ]}
      />
    </div>
  );
}
