import { Splitter } from "@acme/ui";

export function SplitterDemo() {
  return (
    <div className="h-40">
      <Splitter
        label="Workspace"
        defaultSizes={[35, 65]}
        panels={[
          { id: "files", minSize: 20, children: "Project files" },
          { id: "editor", minSize: 25, children: "Editor" },
        ]}
      />
    </div>
  );
}
