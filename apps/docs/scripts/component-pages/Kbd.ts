import type { Component } from "../components.ts";

export const KbdPage: Component = {
  name: "Kbd",
  slug: "kbd",
  summary: "A keycap displaying a key or shortcut.",
  guidance: [
    "Use the shortcut spelling appropriate to the platform. The application handles the keyboard command.",
  ],
  example: 'import { Kbd } from "@acme/ui";\n\n<Kbd label="Ctrl + K" />',
  exampleLanguage: "tsx",
  props: [
    {
      name: "label",
      type: "string",
      description: "Required. The key names to display.",
    },
  ],
  demo: "web",
  preview: "Kbd",
};
