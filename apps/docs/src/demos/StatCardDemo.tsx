import { StatCard } from "@acme/ui";

export function StatCardDemo() {
  return (
    <StatCard
      label="Monthly active users"
      value="48,290"
      delta="+12.4%"
      deltaTone="success"
      description="Compared to previous 30 days"
      sparkline={[32, 35, 34, 39, 42, 45, 48]}
    />
  );
}
