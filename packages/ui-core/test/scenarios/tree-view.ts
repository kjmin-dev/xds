import { builder, type Screen } from "../../src/preview/model.ts";
export function treeView(): Screen {
  const { ui, el, screen } = builder<{ selection: readonly string[] }>();
  return screen({ selection: [] }, [
    ui.TreeView({
      label: "Project files",
      nodes: [
        {
          id: "src",
          label: "Source",
          children: [
            { id: "app", label: "Application" },
            { id: "notes", label: "Notes" },
          ],
        },
        { id: "lock", label: "Lockfile", disabled: true },
        { id: "readme", label: "Readme" },
        {
          id: "docs",
          label: "Documents",
          children: [
            { id: "draft", label: "Draft", disabled: true },
            { id: "guide", label: "Guide" },
          ],
        },
      ],
      selected: (s) => s.selection,
      onSelectedChange: (_, selection) => ({ selection }),
      multiple: true,
    }),
    el("p", {}, "Selected: ", (s) => s.selection.join(", "), "."),
  ]);
}
