import {
  bell,
  check,
  clock,
  lock,
  mail,
  messageSquare,
  play,
  shoppingCart,
  sparkles,
} from "@acme/tokens/icons";
import type { BadgeTone, CustomBadgeTone } from "../../badge.ts";
import { DAY, NIGHT } from "../fixtures.ts";
import { el, row, ui } from "../kit.ts";

// `overlay` is shown apart from these, on the pictures it is for.
const BADGE_TONES: BadgeTone[] = ["neutral", "accent", "success", "warning", "danger"];

export const badges = (_open?: unknown, extraTones: readonly CustomBadgeTone[] = []) => [
  row("tone", ...BADGE_TONES.map((tone) => ui.Badge({ tone }, tone))),
  ...(extraTones.length > 0
    ? [row("custom", ...extraTones.map((tone) => ui.Badge({ tone }, tone.name)))]
    : []),
  row(
    "dot",
    ui.Badge({ tone: "success", dot: true }, "Online"),
    ui.Badge({ tone: "warning", dot: true }, "Connecting"),
    ui.Badge({ tone: "danger", dot: true }, "Offline"),
  ),
  row(
    "icon",
    ui.Badge({ tone: "success", icon: check }, "Verified"),
    ui.Badge({ tone: "warning", icon: clock }, "Pending"),
    ui.Badge({ icon: lock }, "Private"),
    ui.Badge({ tone: "accent", dot: true, icon: sparkles }, "New"),
  ),
  row(
    "overlay",
    ...[
      { name: "dark", src: NIGHT },
      { name: "light", src: DAY },
    ].map((block) =>
      el(
        "span",
        { class: "relative inline-flex overflow-hidden rounded-acme-md" },
        el("img", { src: block.src, alt: "", class: "h-24 w-48 object-cover" }),
        el(
          "span",
          { class: "absolute start-2 top-2" },
          ui.Badge({ tone: "overlay", icon: play }, "2:45"),
        ),
        el(
          "span",
          { class: "absolute end-2 bottom-2" },
          ui.Badge({ tone: "overlay" }, "On a ", block.name, " picture"),
        ),
      ),
    ),
  ),
  row(
    "count",
    ui.CountBadge({ count: 3 }),
    ui.CountBadge({ count: 120 }),
    ui.CountBadge({ count: 7, max: 5 }),
    el(
      "span",
      { class: "flex items-center gap-6 ps-3 text-acme-text-primary" },
      ui.CountBadge(
        { count: 3, label: "3 unread notifications" },
        ui.Icon({ icon: bell, size: "lg" }),
      ),
      ui.CountBadge(
        { count: 120, label: "More than 99 unread messages" },
        ui.Icon({ icon: mail, size: "lg" }),
      ),
      ui.CountBadge(
        { count: 2, label: "2 new messages from Ada Lovelace" },
        ui.Avatar({ name: "Ada Lovelace", size: "lg" }),
      ),
      ui.CountBadge(
        { count: 12, label: "12 items in the cart" },
        ui.Button({ variant: "ghost", iconStart: shoppingCart, "aria-label": "Cart" }),
      ),
      ui.CountBadge(
        { count: 0 },
        ui.Icon({ icon: messageSquare, size: "lg", label: "Messages, none unread" }),
      ),
    ),
  ),
];
