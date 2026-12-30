import type { CustomCardVariant } from "../../card.ts";
import { BROKEN, DAY, NIGHT, PORTRAIT } from "../fixtures.ts";
import { el, keep, row, toggle, ui } from "../kit.ts";
import type { Overlay } from "../page.ts";

const PEOPLE = [
  { name: "Ada Lovelace", src: PORTRAIT },
  { name: "Grace Hopper" },
  { name: "Alan Turing" },
  { name: "Katherine Johnson" },
  { name: "Margaret Hamilton" },
  { name: "Linus Torvalds" },
  { name: "Barbara Liskov" },
];

export const card = (_open?: Overlay, extraVariants: readonly CustomCardVariant[] = []) => [
  ui.Card(
    {
      title: "Weekly report",
      description: "Updated a few minutes ago.",
      actions: ui.Badge({ tone: "success", dot: true }, "Online"),
    },
    ui.Text({ tone: "secondary" }, "A card groups related content."),
    ui.Divider({}),
    row(
      "spinner",
      ui.Spinner({ size: "sm" }),
      ui.Spinner({ size: "md" }),
      ui.Spinner({ size: "lg", label: "Loading" }),
    ),
    row(
      "avatar",
      ui.Avatar({ name: "Ada Lovelace", size: "sm" }),
      ui.Avatar({ name: "Ada Lovelace" }),
      ui.Avatar({ name: "Grace Hopper", size: "lg" }),
      ui.Avatar({ name: "Alan Turing", size: "xl" }),
    ),
    row(
      "picture",
      ui.Avatar({ name: "Ada Lovelace", src: PORTRAIT, size: "sm" }),
      ui.Avatar({ name: "Ada Lovelace", src: PORTRAIT }),
      ui.Avatar({ name: "Ada Lovelace", src: PORTRAIT, size: "lg" }),
      ui.Avatar({ name: "Ada Lovelace", src: PORTRAIT, size: "xl" }),
      ui.Avatar({ name: "Grace Hopper", src: BROKEN, size: "xl" }),
      ui.Text(
        { variant: "detail", tone: "secondary", as: "span" },
        "The last picture fails to load.",
      ),
    ),
    row(
      "stack",
      ui.AvatarStack({ people: PEOPLE.slice(0, 3) }),
      ui.AvatarStack({ people: PEOPLE }),
      ui.AvatarStack({ people: PEOPLE, max: 3, size: "sm" }),
      ui.AvatarStack({ people: PEOPLE, max: 2, size: "lg", label: "The design team, 7 people" }),
      ui.AvatarStack({ people: PEOPLE, max: 3, size: "xl" }),
    ),
    row(
      "progress",
      el("div", { class: "max-w-xs flex-1" }, ui.ProgressBar({ value: 0.6, label: "Upload" })),
      el("div", { class: "max-w-xs flex-1" }, ui.ProgressBar({ label: "Search" })),
    ),
  ),
  el(
    "div",
    { class: "grid items-start gap-4 sm:grid-cols-3" },
    ui.Card(
      {
        title: "Night hike",
        description: "Media runs edge to edge.",
        media: el("img", { src: NIGHT, alt: "", class: "h-28 object-cover" }),
      },
      ui.Text({ variant: "detail", tone: "secondary" }, "12 km, 4 hours."),
    ),
    ui.Card(
      { title: "Team plan", description: "Press anywhere on the card.", onPress: keep },
      ui.Text({ variant: "detail", tone: "secondary", as: "span" }, "Up to 20 people."),
    ),
    ui.Card(
      {
        title: "Yearly billing",
        description: (state) => (state.picked ? "Selected. Press to clear." : "Press to select."),
        selected: (state) => state.picked,
        onPress: toggle("picked"),
      },
      ui.Text({ variant: "detail", tone: "secondary", as: "span" }, "Two months free."),
    ),
    ui.Card({
      title: "Morning walk",
      description: "Selected, with media.",
      selected: true,
      media: el("img", { src: DAY, alt: "", class: "h-28 object-cover" }),
    }),
    ui.Card(
      { title: "Monthly billing", description: "Not selected.", selected: false },
      ui.Text({ variant: "detail", tone: "secondary" }, "Cancel at any time."),
    ),
    ui.Card(
      { title: "Selected", description: "A card that is not pressable.", selected: true },
      ui.Text({ variant: "detail", tone: "secondary" }, "The same size as the one beside it."),
    ),
    ...extraVariants.map((variant) =>
      ui.Card(
        {
          variant,
          title: variant.name,
          description: variant.description ?? "Project-defined card variant.",
          onPress: keep,
        },
        ui.Text({ variant: "detail", tone: "secondary", as: "span" }, "Custom card surface."),
      ),
    ),
  ),
];
