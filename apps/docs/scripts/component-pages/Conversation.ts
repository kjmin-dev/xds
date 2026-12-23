import type { Component } from "../components.ts";

export const ConversationPage: Component = {
  name: "Conversation",
  slug: "conversation",
  summary:
    "Scrollable feed for agent and user messages that follows the newest one while the reader is at the bottom, with a jump-to-latest control. A long feed draws only the messages near the ones in view.",
  guidance: [
    "Provide a concise `label` so assistive technology names the live log region.",
    "Give the feed a height, or a parent that has one: it scrolls inside it, and is never taller than the window. It follows new and growing messages by itself, lets go when the reader scrolls up, and then shows the jump control.",
    "Give a short feed its messages as `children`, and a long one `count`, `renderItem` and `itemKey`. With keys, earlier messages load above the one being read without moving it.",
    "Leave `atBottom` out unless the app decides whether the feed follows its end; `onAtBottomChange` tells it of the scroll either way.",
  ],
  example:
    'import { Conversation, Message } from "@acme/ui";\n\n<Conversation\n  label="Agent session"\n  style={{ height: 480 }}\n  count={messages.length}\n  itemKey={(index) => messages[index].id}\n  renderItem={(index) => <Message {...messages[index]} />}\n/>',
  exampleLanguage: "tsx",
  props: [
    { name: "label", type: "string", description: "Required. Accessible name for the log region." },
    { name: "children", type: "ReactNode", description: "The messages of a short feed." },
    { name: "count", type: "number", description: "How many messages a long feed has." },
    {
      name: "renderItem",
      type: "(index: number) => ReactNode",
      description:
        "Draws the message at a place of a long feed, counted from the oldest. A slot of this name in Vue and a snippet in Svelte.",
    },
    {
      name: "itemKey",
      type: "(index: number) => string",
      description: "What tells a message from the others, by its place.",
    },
    { name: "empty", type: "string", description: "Empty state text when no messages exist." },
    {
      name: "streaming",
      type: "boolean",
      description: "Indicates an active streaming response.",
    },
    {
      name: "atBottom",
      type: "boolean",
      description:
        "Whether the feed is at its end, which it then follows. Without it the feed goes by its scroll.",
    },
    {
      name: "jumpToLatestLabel",
      type: "string",
      description: "Overrides `Labels.jumpToLatest`.",
    },
    {
      name: "onJumpToLatest",
      type: "() => void",
      description: "Called when the jump-to-latest button is pressed.",
    },
    {
      name: "onAtBottomChange",
      type: "(atBottom: boolean) => void",
      description: "Called when the scroll reaches the feed's end and when it leaves it.",
    },
  ],
  demo: "web",
  preview: "Conversation",
};
