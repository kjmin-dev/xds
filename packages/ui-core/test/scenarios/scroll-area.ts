import { builder, type Screen } from "../../src/preview/model.ts";

export function scrollArea(): Screen {
  const { ui, el, screen, show } = builder<{ more: boolean }>();
  const wide = () => el("div", { style: { width: "900px", height: "20px" } }, "Wide");
  const tall = (id: string) => el("div", { id, style: { height: "600px" } }, "Tall");
  return screen({ more: false }, [
    ui.ScrollArea({ label: "Down", maxHeight: 100, fadeEdges: true }, tall("down")),
    ui.ScrollArea({ label: "Across", orientation: "horizontal", fadeEdges: true }, wide()),
    ui.ScrollArea(
      { label: "Both", orientation: "both", maxHeight: 100, fadeEdges: true },
      el("div", { style: { width: "900px", height: "600px" } }, "Large"),
    ),
    ui.ScrollArea(
      { label: "Growing", maxHeight: 100, fadeEdges: true },
      "Short",
      show((state) => state.more, tall("grown")),
    ),
    ui.ScrollArea({ label: "Plain", maxHeight: 100 }, tall("plain")),
    ui.Button({ onPress: () => ({ more: true }) }, "Grow"),
  ]);
}
