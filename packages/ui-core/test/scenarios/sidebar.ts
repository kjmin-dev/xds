import { bookmark, house, users } from "@acme/tokens/icons";
import type { SidebarSection } from "../../src/index.ts";
import { builder, type Screen } from "../../src/preview/model.ts";

const SECTIONS: readonly SidebarSection[] = [
  { items: [{ value: "home", label: "Home", icon: house }] },
  {
    title: "Library",
    items: [
      { value: "saved", label: "Saved", icon: bookmark, count: 128 },
      { value: "people", label: "People", icon: users, count: 3 },
    ],
  },
];

/** The same places open and collapsed, and a sidebar with more of them than fit. */
export function sidebar(): Screen {
  const { ui, el, bind, screen } = builder<{ place: string }>();
  return screen({ place: "saved" }, [
    ui.Sidebar({ label: "Open", sections: SECTIONS, ...bind("place") }),
    ui.Sidebar({ label: "Collapsed", collapsed: true, sections: SECTIONS, ...bind("place") }),
    el(
      "div",
      { style: { height: "240px" } },
      ui.Sidebar({
        label: "Long",
        sections: [
          {
            items: Array.from({ length: 30 }, (_, index) => ({
              value: `${index}`,
              label: `Place ${index}`,
              icon: house,
            })),
          },
        ],
        ...bind("place"),
        header: ui.Button({}, "Header"),
        footer: ui.Button({}, "Footer"),
      }),
    ),
  ]);
}
