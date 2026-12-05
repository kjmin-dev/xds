import { ui } from "../kit.ts";

export const treeView = () => [
  ui.TreeView({
    label: "Project files",
    multiple: true,
    defaultExpanded: ["design"],
    nodes: [
      {
        id: "design",
        label: "Design",
        icon: "folder",
        children: [
          { id: "tokens", label: "Tokens", icon: "file-text" },
          { id: "themes", label: "Themes", icon: "file-text" },
        ],
      },
      { id: "archive", label: "Archive", disabled: true },
    ],
  }),
];
