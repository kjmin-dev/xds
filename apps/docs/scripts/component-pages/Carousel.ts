import type { Component } from "../components.ts";
export const CarouselPage: Component = {
  name: "Carousel",
  slug: "carousel",
  summary: "A paged sequence of slides with labelled controls.",
  guidance: ["Use a stable label for each slide so screen readers can identify the destination."],
  example:
    'import { Carousel } from "@acme/ui";\n\n<Carousel label="Reports" loop items={[{id:"review",label:"Review",content:"Design review"},{id:"release",label:"Release",content:"Release notes"}]} />',
  exampleLanguage: "tsx",
  props: [
    {
      name: "label",
      type: "string",
      description: "Accessible carousel name.",
    },
    {
      name: "items",
      type: "CarouselItem[]",
      description: "Slides with a stable id, accessible label and content.",
    },
    {
      name: "index",
      type: "number",
      description: "Controlled zero-based page.",
    },
    {
      name: "defaultIndex",
      type: "number",
      description: "Initial page on the web.",
    },
    {
      name: "loop",
      type: "boolean",
      description: "Wrap navigation at either end.",
    },
    {
      name: "showControls",
      type: "boolean",
      description: "Show previous and next buttons. Defaults to true.",
    },
    {
      name: "showIndicators",
      type: "boolean",
      description: "Show labelled page indicators. Defaults to true.",
    },
    {
      name: "onIndexChange",
      type: "(index: number) => void",
      description: "Receives the destination page.",
    },
  ],
  demo: "web",
  preview: "Carousel",
};
