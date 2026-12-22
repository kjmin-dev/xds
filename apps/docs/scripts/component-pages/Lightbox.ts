import type { Component } from "../components.ts";

export const LightboxPage: Component = {
  name: "Lightbox",
  slug: "lightbox",
  summary: "Fullscreen media viewer modal with gallery navigation, captions, and zoom support.",
  guidance: [
    "Use Lightbox to inspect high-resolution images or diagrams without leaving the current page.",
    "Supports Escape to close, Left/Right arrow navigation between items, and localized control labels from `Labels`.",
  ],
  example: `import { Lightbox } from "@acme/ui";

<Lightbox
  open={open}
  items={[
    { id: "1", src: "/slide-1.png", alt: "Token overview", caption: "Light & dark tokens" },
  ]}
  index={index}
  onIndexChange={setIndex}
  onOpenChange={setOpen}
/>`,
  exampleLanguage: "tsx",
  props: [
    {
      name: "open",
      type: "boolean",
      description: "Required. Whether the lightbox modal is visible.",
    },
    {
      name: "items",
      type: "LightboxItem[]",
      description: "Required. Ordered media items to display.",
    },
    {
      name: "index",
      type: "number",
      description: "Zero-based index of the active item. Defaults to `0`.",
    },
    {
      name: "closeLabel",
      type: "string",
      description: "Overrides the close button accessible label.",
    },
    {
      name: "previousLabel",
      type: "string",
      description: "Overrides the previous item button label.",
    },
    { name: "nextLabel", type: "string", description: "Overrides the next item button label." },
    {
      name: "onIndexChange",
      type: "(index: number) => void",
      description: "Called when switching items.",
    },
    {
      name: "onOpenChange",
      type: "(open: boolean) => void",
      description: "Called when the lightbox closes.",
    },
  ],
  demo: "web",
  preview: "Layout & Modality",
};
