import type { Component } from "../components.ts";

export const TrackerPage: Component = {
  name: "Tracker",
  slug: "tracker",
  summary:
    "Compact horizontal strip of status blocks showing uptime, health, or discrete interval states.",
  guidance: [
    "Use `Tracker` for service uptime history, build pipelines, or daily status strips.",
    "Provide a concise `label` on each segment: the pointer and assistive technology read it, and a segment without one is only a color.",
  ],
  example:
    'import { Tracker } from "@acme/ui";\n\n<Tracker label="API uptime" segments={[{ id: "1", tone: "success", label: "Operational" }]} />',
  exampleLanguage: "tsx",
  props: [
    { name: "label", type: "string", description: "Accessible name describing the tracker." },
    { name: "segments", type: "TrackerSegment[]", description: "Ordered status blocks." },
    { name: "size", type: '"sm" | "md" | "lg"', description: 'Block height. Defaults to `"md"`.' },
  ],
  demo: "web",
  preview: "Tracker",
};
