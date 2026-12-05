import { el, ui } from "../kit.ts";

export const splitter = () => [
  el(
    "div",
    { class: "h-32" },
    ui.Splitter({
      label: "Workspace",
      panels: [
        { id: "navigation", minSize: 20, children: "Project files" },
        { id: "content", minSize: 25, children: "File contents" },
      ],
      defaultSizes: [35, 65],
    }),
  ),
];
