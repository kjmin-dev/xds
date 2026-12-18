import type { Component } from "../components.ts";

export const TimelinePage: Component = {
  name: "Timeline",
  slug: "timeline",
  summary:
    "Displays a chronological vertical list of events with status markers, connecting rails, timestamps, and descriptions.",
  guidance: [
    "Use `Timeline` for activity feeds, deployment logs, and order histories.",
    "Order items consistently (newest-first for feeds, chronological for workflows).",
  ],
  example:
    'import { Timeline } from "@acme/ui";\n\n<Timeline\n  items={[\n    { id: "1", title: "Deployed v1.8.0", timestamp: "2m ago", tone: "success" },\n    { id: "2", title: "CI checks passed", timestamp: "14m ago", tone: "accent" },\n  ]}\n/>',
  exampleLanguage: "tsx",
  props: [
    {
      name: "items",
      type: "TimelineItem[]",
      description: "Chronological items (`{ id, title, description?, timestamp?, tone? }`).",
    },
  ],
  demo: "web",
  preview: "Timeline",
};
