import { StatusDot } from "@acme/ui";

export function StatusDotDemo() {
  return (
    <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
      <StatusDot tone="success" label="Online" pulse />
      <StatusDot tone="warning" label="Degraded" />
      <StatusDot tone="danger" label="Outage" />
      <StatusDot tone="neutral" label="Offline" />
    </div>
  );
}
