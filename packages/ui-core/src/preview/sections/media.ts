import { clock, ellipsisVertical, history, share2 } from "@acme/tokens/icons";
import type { ThumbnailRatio } from "../../thumbnail.ts";
import { BROKEN, DAY, NIGHT, PORTRAIT } from "../fixtures.ts";
import { el, ui } from "../kit.ts";

const RATIOS: { ratio: ThumbnailRatio; width: string }[] = [
  // Each about as tall as the others, so the row lines up.
  { ratio: "16:9", width: "w-48" },
  { ratio: "4:3", width: "w-36" },
  { ratio: "1:1", width: "w-28" },
  { ratio: "9:16", width: "w-16" },
];

const videoActions = (title: string) =>
  ui.Menu({
    label: `Actions for ${title}`,
    align: "end",
    trigger: ui.IconButton({ icon: ellipsisVertical, label: "More actions" }),
    items: [
      {
        label: "Save to watch later",
        icon: clock,
        onSelect: () => ({ opened: `Saved ${title}.` }),
      },
      { label: "Share", icon: share2, onSelect: () => ({ opened: `Shared ${title}.` }) },
    ],
  });

const opens = (opened: string) => () => ({ opened });

export const media = () => [
  ui.SectionHeader({
    title: "Continue watching",
    description: "Pick up where you left off.",
    action: { label: "See all", onPress: opens("See all.") },
  }),
  el(
    "div",
    { class: "flex flex-wrap items-end gap-3" },
    ...RATIOS.map(({ ratio, width }) =>
      el(
        "div",
        { class: `flex flex-col gap-1 ${width}` },
        ui.Thumbnail({ src: ratio === "1:1" ? PORTRAIT : NIGHT, alt: "", ratio }),
        ui.Text({ variant: "footnote", tone: "secondary", as: "span" }, ratio),
      ),
    ),
  ),
  el(
    "div",
    { class: "grid grid-cols-2 gap-3 sm:grid-cols-5" },
    ...[
      {
        caption: "Fails to load",
        thumbnail: ui.Thumbnail({ src: BROKEN, alt: "A picture that fails to load" }),
      },
      { caption: "No picture, badge", thumbnail: ui.Thumbnail({ alt: "", badge: "Live" }) },
      { caption: "Badge", thumbnail: ui.Thumbnail({ src: DAY, alt: "", badge: "12:04" }) },
      { caption: "Progress", thumbnail: ui.Thumbnail({ src: NIGHT, alt: "", progress: 0.35 }) },
      {
        caption: "Badge and progress",
        thumbnail: ui.Thumbnail({ src: DAY, alt: "", badge: "3:27", progress: 0.8 }),
      },
    ].map(({ caption, thumbnail }) =>
      el(
        "div",
        { class: "flex flex-col gap-1" },
        thumbnail,
        ui.Text({ variant: "footnote", tone: "secondary", as: "span" }, caption),
      ),
    ),
  ),
  el(
    "div",
    { class: "grid items-start gap-2 sm:grid-cols-3" },
    ui.MediaCard({
      src: NIGHT,
      title: "Night hike above the city: four hours, twelve kilometres and one long staircase",
      meta: ["Ada Lovelace", "12K views · 3 days ago"],
      badge: "12:04",
      progress: 0.35,
      leading: ui.Avatar({ name: "Ada Lovelace", src: PORTRAIT }),
      action: videoActions("Night hike"),
      onPress: opens("Opened Night hike."),
    }),
    ui.MediaCard({
      src: DAY,
      title: "Morning walk",
      meta: ["Grace Hopper", "840 views · 1 week ago"],
      badge: "3:27",
      leading: ui.Avatar({ name: "Grace Hopper" }),
      action: videoActions("Morning walk"),
      onPress: opens("Opened Morning walk."),
    }),
    ui.MediaCard({
      src: BROKEN,
      title: "Not pressable, and its picture fails to load",
      meta: ["Alan Turing"],
    }),
  ),
  el(
    "div",
    { class: "grid items-start gap-2 sm:grid-cols-2" },
    ui.MediaCard({
      layout: "horizontal",
      src: DAY,
      title: "Ten small changes that make a report easier to read",
      meta: ["Katherine Johnson", "5 min read"],
      badge: "5:12",
      progress: 0.6,
      action: videoActions("Ten small changes"),
      onPress: opens("Opened Ten small changes."),
    }),
    ui.MediaCard({
      layout: "horizontal",
      src: NIGHT,
      ratio: "1:1",
      title: "Square, without an action",
      meta: ["Margaret Hamilton", "2 days ago"],
      onPress: opens("Opened Square."),
    }),
  ),
  ui.Text({ variant: "detail", tone: "secondary" }, (state) => state.opened),
  ui.SectionHeader({
    icon: history,
    title: "On its own",
    description: "An icon, a description and an action, at heading level 3.",
    action: { label: "Clear history", onPress: opens("Cleared the history.") },
    level: 3,
  }),
];
