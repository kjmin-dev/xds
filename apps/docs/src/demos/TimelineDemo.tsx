import { Timeline } from "@acme/ui";

export function TimelineDemo() {
  return (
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
          description: "All cross-platform jobs green.",
          timestamp: "14m ago",
          tone: "accent",
        },
      ]}
    />
  );
}
