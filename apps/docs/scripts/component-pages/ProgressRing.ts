import type { Component } from "../components.ts";

export const ProgressRingPage: Component = {
  name: "ProgressRing",
  slug: "progress-ring",
  summary: "A determinate circular progress indicator, from 0 to 1, for uploads and timers.",
  guidance: [
    "Use ProgressRing when progress is known (0 to 1) and compact circular space fits better than a full-width ProgressBar. Use Spinner when duration is unknown.",
    "Always pass a clear label describing what is progressing so assistive technology reads it together with the percentage.",
    "Set showValue to display the whole percentage: centered inside `md` and `lg` rings, and beside `sm` rings so text never clips.",
  ],
  example: `import { ProgressRing } from "@acme/ui";

<ProgressRing label="Uploading report" value={0.65} size="md" showValue />`,
  exampleLanguage: "tsx",
  props: [
    {
      name: "value",
      type: "number",
      description: "Progress fraction from 0 to 1; clamped outside that range.",
    },
    {
      name: "label",
      type: "string",
      description: "Required accessible name announcing what is progressing.",
    },
    {
      name: "size",
      type: '"sm" | "md" | "lg"',
      description: "Ring diameter token (`24px`, `48px`, `64px`). Defaults to `md` or `Defaults`.",
    },
    {
      name: "showValue",
      type: "boolean",
      description: "Displays the rounded percentage visually without duplicating announcements.",
    },
  ],
  demo: "web",
  preview: "ProgressRing",
};
