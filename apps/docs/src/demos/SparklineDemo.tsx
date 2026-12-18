import { Sparkline } from "@acme/ui";

export function SparklineDemo() {
  return (
    <div style={{ display: "flex", gap: 24, alignItems: "center" }}>
      <Sparkline data={[12, 18, 15, 24, 22, 31, 36]} label="Weekly signups" variant="line" />
      <Sparkline
        data={[12, 18, 15, 24, 22, 31, 36]}
        label="Weekly revenue"
        variant="bar"
        tone="success"
      />
    </div>
  );
}
