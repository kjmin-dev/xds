import { Chart } from "@acme/ui";

export function ChartDemo() {
  return (
    <div style={{ display: "grid", gap: 24, maxWidth: 520 }}>
      <Chart
        label="Revenue vs Cost"
        variant="line"
        categories={["Jan", "Feb", "Mar", "Apr", "May", "Jun"]}
        series={[
          { id: "rev", label: "Revenue", data: [24, 38, 32, 48, 54, 62] },
          { id: "cost", label: "Cost", data: [18, 22, 20, 28, 30, 34] },
        ]}
        height={180}
      />
    </div>
  );
}
