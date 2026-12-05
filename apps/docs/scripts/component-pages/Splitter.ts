import type { Component } from "../components.ts";
export const SplitterPage: Component = {
  name: "Splitter",
  slug: "splitter",
  summary: "Resize adjacent panes with a pointer or the keyboard.",
  guidance: ["Available on the four web frameworks and GPUI."],
  example:
    'import { Splitter } from "@acme/ui";\n\n<Splitter label="Workspace" defaultSizes={[35,65]} panels={[{id:"files",minSize:20,children:"Project files"},{id:"editor",minSize:25,children:"Editor"}]} />',
  exampleLanguage: "tsx",
  props: [
    {
      name: "label",
      type: "string",
      description: "Names the pane group.",
    },
    {
      name: "panels",
      type: "SplitterPanel[]",
      description: "Each pane has an id, content, and optional minimum and maximum percentages.",
    },
    {
      name: "orientation",
      type: '"horizontal" | "vertical"',
      description: "Horizontal places panes side by side.",
    },
    {
      name: "sizes",
      type: "number[]",
      description: "Controlled panel percentages in document order.",
    },
    {
      name: "defaultSizes",
      type: "number[]",
      description: "Initial percentages. Omit for equal shares.",
    },
    {
      name: "onSizesChange",
      type: "(sizes: number[]) => void",
      description: "Receives updated panel percentages.",
    },
  ],
  demo: "web",
  preview: "Splitter",
};
