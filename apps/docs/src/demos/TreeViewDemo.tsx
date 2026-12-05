import { TreeView } from "@acme/ui";

export function TreeViewDemo() {
  return (
    <TreeView
      label="Project files"
      defaultExpanded={["src"]}
      nodes={[{ id: "src", label: "Source", children: [{ id: "index", label: "Index" }] }]}
    />
  );
}
