import { builder, type Screen } from "../../src/preview/model.ts";
export function carousel(): Screen {
  const { ui, screen } = builder<{ current: number; more: boolean }>();
  return screen({ current: 0, more: false }, [
    ui.Button({ onPress: () => ({ current: 1 }) }, "Show release"),
    ui.Button({ onPress: () => ({ more: true }) }, "Add slide"),
    ui.Carousel({ label: "Empty", items: [], loop: true }),
    ui.Carousel({
      label: "Single",
      items: [{ id: "one", label: "Only", content: "One report" }],
      loop: true,
    }),
    ui.Carousel({
      label: "Reports",
      loop: true,
      index: (s) => s.current,
      onIndexChange: (_, current) => ({ current }),
      items: [
        { id: "a", label: "First", content: "Design review" },
        { id: "b", label: "Second", content: "Release notes" },
      ],
    }),
    ui.Carousel({
      label: "Growing",
      items: (s) => [
        { id: "a", label: "Alpha", content: "First draft" },
        { id: "b", label: "Beta", content: "Second draft" },
        ...(s.more ? [{ id: "c", label: "Gamma", content: "Third draft" }] : []),
      ],
    }),
    ui.Button({}, "After"),
  ]);
}
