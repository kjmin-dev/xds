import { bind, el, keep, row, ui } from "../kit.ts";

// The places link back to this section, so following one keeps the page where it is.
const TRAIL = [
  { label: "Home", href: "#navigation" },
  { label: "Projects", href: "#navigation" },
  { label: "Website redesign" },
];

export const navigation = () => [
  row("breadcrumb", ui.Breadcrumb({ items: TRAIL })),
  // Narrower than the trail, so it wraps between places.
  row(
    "wrapping",
    el(
      "div",
      { class: "max-w-56" },
      ui.Breadcrumb({
        items: [
          { label: "Home", href: "#navigation" },
          { label: "Settings", href: "#navigation" },
          { label: "Notifications", href: "#navigation" },
          { label: "Email and messages" },
        ],
      }),
    ),
  ),
  row("pagination", ui.Pagination({ count: 12, ...bind("results") })),
  row("near the end", ui.Pagination({ count: 12, value: 11, onChange: keep })),
  row("few pages", ui.Pagination({ count: 3, value: 1, onChange: keep })),
];
