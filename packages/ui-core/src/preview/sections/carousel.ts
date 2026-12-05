import { ui } from "../kit.ts";
export const carousel = () => [
  ui.Carousel({
    label: "Reports",
    loop: true,
    items: [
      { id: "design", label: "Design", content: "Design review" },
      { id: "release", label: "Release", content: "Release notes" },
    ],
  }),
];
