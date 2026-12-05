import type { Component } from "../components.ts";
export const TreeViewPage: Component = {
  name: "TreeView",
  slug: "tree-view",
  summary: "A keyboard-navigable hierarchy of selectable items.",
  guidance: ["Available on the four web frameworks and GPUI."],
  example:
    'import { TreeView } from "@acme/ui";\n\n<TreeView label="Project files" defaultExpanded={["src"]} nodes={[{id:"src",label:"Source",children:[{id:"index",label:"Index"}]}]} />',
  exampleLanguage: "tsx",
  props: [
    {
      name: "label",
      type: "string",
      description: "Names the hierarchy.",
    },
    {
      name: "nodes",
      type: "TreeNode[]",
      description:
        "Each node has a unique id and label, with optional icon, disabled state and children.",
    },
    {
      name: "expanded",
      type: "string[]",
      description: "Controlled expanded branch IDs.",
    },
    {
      name: "defaultExpanded",
      type: "string[]",
      description: "Initial expanded branches.",
    },
    {
      name: "selected",
      type: "string[]",
      description: "Controlled selected node IDs.",
    },
    {
      name: "defaultSelected",
      type: "string[]",
      description: "Initial selection.",
    },
    {
      name: "multiple",
      type: "boolean",
      description: "Allows multiple selections.",
    },
    {
      name: "onExpandedChange",
      type: "(ids: string[]) => void",
      description: "Receives changes to expanded branches.",
    },
    {
      name: "onSelectedChange",
      type: "(ids: string[]) => void",
      description: "Receives selection changes.",
    },
  ],
  demo: "web",
  preview: "TreeView",
};
