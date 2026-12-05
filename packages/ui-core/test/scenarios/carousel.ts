import { builder, type Screen } from "../../src/preview/model.ts";
export function carousel(): Screen {
  const { ui, screen } = builder<{ current: number }>();
  return screen({ current: 0 }, [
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
