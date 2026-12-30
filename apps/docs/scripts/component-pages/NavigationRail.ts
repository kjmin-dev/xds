import type { Component } from "../components.ts";

export const NavigationRailPage: Component = {
  name: "NavigationRail",
  slug: "navigation-rail",
  summary: "Vertical top-level navigation for touch tablets and unfolded foldables.",
  guidance: [
    "Use NavigationRail on wide touch screens (tablets and unfolded foldables) where a bottom TabBar stretches too far across the screen. Where the content has more room beside it, and on pointer clients, use Sidebar instead.",
    "Keep three to seven top-level destinations with concise labels and clear icons. Place an optional primary action in header and secondary utility actions in footer.",
    'Use surface="glass" when content scrolls beneath the rail; the rail falls back to its opaque surface when reduced transparency or high contrast is enabled.',
  ],
  example: `import { Icon, NavigationRail } from "@acme/ui-native";
import { house, search, user } from "@acme/ui-native/icons";

<NavigationRail
  label="Main navigation"
  items={[
    { key: "home", label: "Home", icon: (c) => <Icon icon={house} size="lg" color={c} /> },
    { key: "search", label: "Search", icon: (c) => <Icon icon={search} size="lg" color={c} /> },
    { key: "profile", label: "Profile", icon: (c) => <Icon icon={user} size="lg" color={c} /> },
  ]}
  value={place}
  onChange={setPlace}
/>`,
  exampleLanguage: "tsx",
  props: [
    {
      name: "items",
      type: "readonly NavigationRailItem[]",
      description: "Top-level destinations shown vertically.",
    },
    { name: "value", type: "string", description: "Key of the currently active destination." },
    {
      name: "onChange",
      type: "(value: string) => void",
      description: "Called when a destination is selected.",
    },
    {
      name: "label",
      type: "string",
      description: "Accessible landmark name for the navigation rail.",
    },
    {
      name: "header",
      type: "ReactNode",
      description: "Optional leading slot at the top of the rail.",
    },
    {
      name: "footer",
      type: "ReactNode",
      description: "Optional trailing slot at the bottom of the rail.",
    },
    { name: "surface", type: '"solid" | "glass"', description: "Defaults to `solid`." },
  ],
  demo: "native",
};
