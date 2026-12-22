import type { Component } from "../components.ts";

export const AppShellPage: Component = {
  name: "AppShell",
  slug: "app-shell",
  summary:
    "The frame of an app: a bar over the content, and the navigation that suits the shell's width, with a modal drawer from the start edge.",
  guidance: [
    "Give the shell every navigation the app has: it shows the `sidebar` in an expanded shell (840 px and wider), the `navigationRail` in a medium one (from 600 px) and the `tabBar` in a compact one. It goes by its own width, not the window's, so it also fits a panel. Where the suiting one is missing it shows the closest there is.",
    "A compact shell without a `tabBar` and a `drawer` has its `sidebar` in the drawer. Open it with `drawerOpen` from a button in the `topBar`; Escape and a press on the scrim ask to close it through `onDrawerOpenChange`.",
    "The content keeps its state as the shell is resized. Set `sizeClass` to hold the shell at one size, and use `onSizeClassChange` for what the app itself changes with the width, such as whether the bar has a menu button.",
    "The shell is as wide and as tall as what holds it. Give that a height for the content to scroll under the bar.",
  ],
  example: `import { AppShell, Sidebar, Text } from "@acme/ui";

<AppShell
  title="Workspace"
  sidebar={<Sidebar label="Places" sections={places} value={place} onChange={setPlace} />}
  navigationRail={<Sidebar label="Places" collapsed sections={places} value={place} onChange={setPlace} />}
  tabBar={<Tabs />}
  onSizeClassChange={setSizeClass}
>
  <Text>Main workspace content</Text>
</AppShell>`,
  exampleLanguage: "tsx",
  props: [
    { name: "title", type: "string", description: "Optional title for the shell region." },
    { name: "topBar", type: "ReactNode", description: "Top navigation header slot." },
    { name: "sidebar", type: "ReactNode", description: "Beside the content of an expanded shell." },
    {
      name: "navigationRail",
      type: "ReactNode",
      description: "Beside the content of a medium shell.",
    },
    { name: "tabBar", type: "ReactNode", description: "Under the content of a compact shell." },
    { name: "drawer", type: "ReactNode", description: "What the drawer over the shell holds." },
    { name: "drawerOpen", type: "boolean", description: "Whether the drawer is open." },
    {
      name: "onDrawerOpenChange",
      type: "(open: boolean) => void",
      description: "Called with false as the drawer is dismissed. Set `drawerOpen` in it.",
    },
    {
      name: "sizeClass",
      type: '"auto" | "compact" | "medium" | "expanded"',
      description: "The size class of the shell. `auto`, the default, goes by its own width.",
    },
    {
      name: "onSizeClassChange",
      type: '(sizeClass: "compact" | "medium" | "expanded") => void',
      description: "Called with the size class the shell first has, and with each it changes to.",
    },
    { name: "children", type: "ReactNode", description: "Required. The content." },
  ],
  demo: "web",
  preview: "AppShell",
};
