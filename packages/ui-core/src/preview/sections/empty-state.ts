import { mail, plus, search } from "@acme/tokens/icons";
import { el, ui } from "../kit.ts";

export const emptyState = () => [
  el(
    "div",
    { class: "grid gap-4 sm:grid-cols-2" },
    ui.Card(
      {},
      ui.EmptyState({
        icon: mail,
        title: "No messages yet",
        description: "When someone writes to you, the conversation shows up here.",
        action: ui.Button({ variant: "primary", iconStart: plus }, "New message"),
      }),
    ),
    ui.Card(
      {},
      ui.EmptyState({
        icon: search,
        title: "No results",
        description: "Try fewer words, or check the spelling.",
      }),
    ),
  ),
];
