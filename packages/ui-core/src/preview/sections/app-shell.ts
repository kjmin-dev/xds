import { bell, house, menu, messageSquare, settings } from "@acme/tokens/icons";
import type { SidebarSection } from "../../sidebar.ts";
import { bind, el, ui } from "../kit.ts";

const PLACES: readonly SidebarSection[] = [
  {
    items: [
      { value: "home", label: "Home", icon: house },
      { value: "messages", label: "Messages", icon: messageSquare },
      { value: "activity", label: "Activity", icon: bell },
      { value: "settings", label: "Settings", icon: settings },
    ],
  },
];

const places = (label: string, collapsed = false) =>
  ui.Sidebar({ label, sections: PLACES, collapsed, ...bind("shellPlace") });

const tab = (value: string, label: string) =>
  ui.Button(
    {
      size: "sm",
      variant: "ghost",
      selected: ({ shellPlace }) => shellPlace === value,
      onPress: () => ({ shellPlace: value }),
    },
    label,
  );

// The first follows the width of its frame: a sidebar in a wide window, a rail in a narrower
// one, a tab bar on a phone. The second is compact without a tab bar, so its sidebar is in the
// drawer, which the button in its bar opens.
export const appShell = () => [
  el(
    "div",
    { class: "h-72" },
    ui.AppShell(
      {
        title: "Acme Studio",
        topBar: ui.Badge(
          { tone: "accent" },
          ({ shellSize }) => `${shellSize.charAt(0).toUpperCase()}${shellSize.slice(1)}`,
        ),
        sidebar: places("Places"),
        navigationRail: places("Places", true),
        tabBar: el(
          "div",
          { class: "flex justify-around" },
          tab("home", "Home"),
          tab("messages", "Messages"),
          tab("activity", "Activity"),
        ),
        onSizeClassChange: (_, shellSize) => ({ shellSize }),
      },
      ui.Stack(
        { layout: "vertical", gap: "md" },
        ui.Text({ variant: "body" }, "The content keeps its state as the shell is resized."),
        ui.TextField({ label: "A note", defaultValue: "Still here at every width" }),
      ),
    ),
  ),
  el(
    "div",
    { class: "h-56 max-w-sm" },
    ui.AppShell(
      {
        title: "Compact",
        sizeClass: "compact",
        topBar: ui.IconButton({
          icon: menu,
          label: "Open the navigation",
          onPress: () => ({ shellDrawer: true }),
        }),
        sidebar: places("All places"),
        drawerOpen: ({ shellDrawer }) => shellDrawer,
        onDrawerOpenChange: (_, shellDrawer) => ({ shellDrawer }),
      },
      ui.Text({ variant: "body" }, "Without a tab bar, the sidebar is in the drawer."),
    ),
  ),
];
