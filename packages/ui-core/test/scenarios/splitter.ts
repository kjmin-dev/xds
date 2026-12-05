import { builder, type Screen } from "../../src/preview/model.ts";
export function splitter(): Screen {
  const { ui, screen } = builder<{ sizes: readonly number[] }>();
  return screen({ sizes: [40, 60] }, [
    ui.Splitter({
      label: "Workspace",
      panels: [
        { id: "files", children: "Files", minSize: 20 },
        { id: "code", children: "Code", minSize: 30 },
      ],
      sizes: (s) => s.sizes,
      onSizesChange: (_, sizes) => ({ sizes }),
    }),
  ]);
}
