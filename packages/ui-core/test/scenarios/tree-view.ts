import { builder, type Screen } from "../../src/preview/model.ts";
export function treeView(): Screen {
  const { ui, el, screen } = builder<{
    selection: readonly string[];
    changes: number;
    asked: number;
    recent: readonly string[];
    archive: readonly string[];
  }>();
  const files = (...labels: string[]) =>
    labels.map((label) => ({ id: label.toLowerCase(), label }));
  return screen({ selection: [], changes: 0, asked: 0, recent: ["first"], archive: [] }, [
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
      onSelectedChange: (s, selection) => ({ selection, changes: s.changes + 1 }),
      multiple: true,
    }),
    el("p", {}, "Selected: ", (s) => s.selection.join(", "), "."),
    el("p", {}, "Changes: ", (s) => s.changes, "."),
    // Its owner is asked and keeps the selection it gave.
    ui.TreeView({
      label: "Pinned files",
      nodes: files("One", "Two", "Three"),
      selected: ["one"],
      onSelectedChange: (s) => ({ asked: s.asked + 1 }),
      multiple: true,
    }),
    el("p", {}, "Asked: ", (s) => s.asked, "."),
    ui.TreeView({
      label: "Recent files",
      nodes: files("First", "Second", "Third"),
      defaultSelected: ["first"],
      onSelectedChange: (_, recent) => ({ recent }),
      multiple: true,
    }),
    el("p", {}, "Recent: ", (s) => s.recent.join(", "), "."),
    ui.TreeView({
      label: "Archive",
      nodes: files("Older", "Oldest"),
      onSelectedChange: (_, archive) => ({ archive }),
    }),
    el("p", {}, "Archived: ", (s) => s.archive.join(", "), "."),
  ]);
}
