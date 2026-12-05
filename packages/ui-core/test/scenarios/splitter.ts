import { builder, type Screen } from "../../src/preview/model.ts";

/**
 * Two panes side by side and two one over the other, each pair with the limits that a resize
 * stops at, and the sizes the screen keeps for each.
 */
export function splitter(): Screen {
  const { ui, el, screen } = builder<{ sizes: readonly number[]; stacked: readonly number[] }>();
  return screen({ sizes: [40, 60], stacked: [40, 60] }, [
    ui.Splitter({
      label: "Workspace",
      panels: [
        { id: "files", children: "Files", minSize: 20 },
        { id: "code", children: "Code", minSize: 30 },
      ],
      sizes: (s) => s.sizes,
      onSizesChange: (_, sizes) => ({ sizes }),
    }),
    // A splitter is as tall as what holds it, and a column has no height of its own.
    el(
      "div",
      { style: { height: "200px" } },
      ui.Splitter({
        label: "Editor",
        orientation: "vertical",
        panels: [
          { id: "source", children: "Source", minSize: 20 },
          { id: "output", children: "Output", minSize: 30 },
        ],
        sizes: (s) => s.stacked,
        onSizesChange: (_, stacked) => ({ stacked }),
      }),
    ),
  ]);
}
