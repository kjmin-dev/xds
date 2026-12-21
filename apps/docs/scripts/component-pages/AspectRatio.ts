import type { Component } from "../components.ts";

export const AspectRatioPage: Component = {
  name: "AspectRatio",
  slug: "aspect-ratio",
  summary: "Constrains child media or layout content to a semantic aspect ratio.",
  guidance: [
    "Use AspectRatio around images, video embeds, maps, or preview cards to prevent layout shift while media loads.",
    "Choose from the semantic `1:1`, `4:3`, `16:9`, `21:9`, and `3:4` ratios rather than arbitrary pixel heights.",
  ],
  example: `import { AspectRatio } from "@acme/ui";

<AspectRatio ratio="16:9">
  <img src="/cover.jpg" alt="Project preview" />
</AspectRatio>`,
  exampleLanguage: "tsx",
  props: [
    {
      name: "ratio",
      type: '"1:1" | "4:3" | "16:9" | "21:9" | "3:4"',
      description: 'Semantic aspect ratio. Defaults to `"16:9"`.',
    },
    {
      name: "children",
      type: "ReactNode",
      description: "Media or layout content constrained to the ratio.",
    },
  ],
  demo: "web",
  preview: "Layout & Modality",
};
