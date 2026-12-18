import { el, ui } from "../kit.ts";

export const timeline = () => [
  el(
    "div",
    { class: "max-w-lg" },
    ui.Timeline({
      items: [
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
          description: "All 26 cross-platform jobs green.",
          timestamp: "14m ago",
          tone: "accent",
        },
        {
          id: "opened",
          title: "Pull request opened",
          timestamp: "1h ago",
          tone: "neutral",
        },
      ],
    }),
  ),
];
