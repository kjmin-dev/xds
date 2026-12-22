import type { Component } from "../components.ts";

export const LightboxPage: Component = {
  name: "Lightbox",
  slug: "lightbox",
  summary: "Fullscreen media viewer modal with gallery navigation, captions, and zoom support.",
  guidance: [
    "Use Lightbox to inspect high-resolution images or diagrams without leaving the current page.",
    "It is a modal dialog named by the item's `alt`. Escape and a press beside the viewer close it, and the focus goes back to the control that opened it.",
    "The Left and Right keys go through the items and stop at both ends; from right to left they are mirrored. A zoomed picture scrolls inside the viewer.",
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
      description: "Required. The items in order: `id`, `alt`, and optionally `src` and `caption`.",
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
      description: "Called with false as the lightbox is dismissed. Set `open` in it.",
    },
  ],
  demo: "web",
  preview: "Lightbox",
};
