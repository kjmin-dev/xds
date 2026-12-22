import type { Component } from "../components.ts";

export const AppShellPage: Component = {
  name: "AppShell",
  slug: "app-shell",
  summary:
    "Responsive application layout shell organizing top bar, sidebar, navigation rail, tab bar, optional drawer, and primary content.",
  guidance: [
    "Use AppShell at the root of an application view to compose TopBar, Sidebar, NavigationRail, TabBar, and Drawer consistently across desktop and mobile.",
    "Control responsive mobile drawers with `drawerOpen` and `onDrawerOpenChange` so scrim clicks and Escape close the drawer cleanly.",
  ],
  example: `import { AppShell, Text } from "@acme/ui";

<AppShell title="Workspace">
  <Text>Main workspace content</Text>
</AppShell>`,
  exampleLanguage: "tsx",
  props: [
    { name: "title", type: "string", description: "Optional title for the shell region." },
    { name: "topBar", type: "ReactNode", description: "Top navigation header slot." },
    { name: "sidebar", type: "ReactNode", description: "Persistent leading sidebar slot." },
    {
      name: "navigationRail",
      type: "ReactNode",
      description: "Compact vertical navigation rail slot.",
    },
    { name: "tabBar", type: "ReactNode", description: "Bottom tab bar slot for mobile layouts." },
    { name: "drawer", type: "ReactNode", description: "Slide-over navigation drawer slot." },
    { name: "drawerOpen", type: "boolean", description: "Whether the navigation drawer is open." },
    {
      name: "onDrawerOpenChange",
      type: "(open: boolean) => void",
      description: "Called when the drawer opens or closes.",
    },
    { name: "children", type: "ReactNode", description: "Primary application content." },
  ],
  demo: "web",
  preview: "Layout & Modality",
};
