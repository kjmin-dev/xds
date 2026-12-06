import { fileText, folder } from "@acme/tokens/icons";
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
        icon: folder,
        children: [
          { id: "tokens", label: "Tokens", icon: fileText },
          { id: "themes", label: "Themes", icon: fileText },
        ],
      },
      { id: "archive", label: "Archive", disabled: true },
    ],
  }),
];
