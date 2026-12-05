import { builder, type Screen } from "../../src/preview/model.ts";
export function carousel(): Screen {
  const { ui, screen } = builder<{ current: number }>();
  return screen({ current: 0 }, [
    ui.Button({ onPress: () => ({ current: 1 }) }, "Show release"),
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
  ]);
}
