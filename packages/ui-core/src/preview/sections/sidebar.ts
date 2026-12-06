import {
  bell,
  bookmark,
  heart,
  house,
  messageSquare,
  settings,
  sparkles,
  star,
  users,
} from "@acme/tokens/icons";
import type { SidebarSection } from "../../sidebar.ts";
import { PORTRAIT } from "../fixtures.ts";
import { bind, el, ui } from "../kit.ts";

// Icons made of closed shapes, since the current place's icon is filled.
const PLACES: readonly SidebarSection[] = [
  {
    items: [
      { value: "home", label: "Home", icon: house },
      { value: "messages", label: "Messages", icon: messageSquare, count: 12 },
      { value: "activity", label: "Activity", icon: bell, count: 3 },
    ],
  },
  {
    title: "Library",
    items: [
      { value: "saved", label: "Saved", icon: bookmark, count: 128 },
      { value: "starred", label: "Starred", icon: star },
      { value: "liked", label: "Liked", icon: heart },
    ],
  },
  {
    title: "Workspace",
    items: [
      { value: "members", label: "Members", icon: users },
      { value: "settings", label: "Settings", icon: settings },
    ],
  },
];

const placeLabel = (place: string) =>
  PLACES.flatMap((section) => section.items).find((item) => item.value === place)?.label ?? place;

export const sidebar = () => [
  el(
    "div",
    { class: "grid gap-4 sm:grid-cols-2" },
    ...[false, true].map((collapsed) =>
      // A fixed height, as a window would give it, so the footer sits at the bottom, and a page
      // beside the sidebar, as an app has.
      el(
        "div",
        {
          class: "flex h-[28rem] overflow-hidden rounded-acme-md border border-acme-border-default",
        },
        ui.Sidebar({
          label: collapsed ? "Workspace, collapsed" : "Workspace",
          sections: PLACES,
          ...bind("place"),
          collapsed,
          header: el(
            "div",
            {
              class: `flex h-acme-control-md items-center gap-2 ${collapsed ? "justify-center" : "px-2"}`,
            },
            el(
              "span",
              {
                class:
                  "flex size-acme-avatar-md items-center justify-center rounded-acme-md bg-acme-accent-default text-acme-text-on-accent",
              },
              ui.Icon({ icon: sparkles, size: "sm" }),
            ),
            ...(collapsed ? [] : [ui.Text({ variant: "label", as: "span" }, "Acme")]),
          ),
          footer: el(
            "div",
            { class: `flex items-center gap-2 py-1 ${collapsed ? "justify-center" : "px-2"}` },
            ui.Avatar({ name: "Ada Lovelace", src: PORTRAIT, size: "sm" }),
            ...(collapsed ? [] : [ui.Text({ variant: "detail", as: "span" }, "Ada Lovelace")]),
          ),
        }),
        el(
          "div",
          { class: "flex min-w-0 flex-1 flex-col gap-1 p-4" },
          ui.Text({ variant: "heading", as: "span" }, (state) => placeLabel(state.place)),
          ui.Text(
            { variant: "detail", tone: "secondary", as: "span" },
            collapsed
              ? "Rest the pointer on an icon, or focus it, for its name."
              : "The page of the current place.",
          ),
        ),
      ),
    ),
  ),
];
