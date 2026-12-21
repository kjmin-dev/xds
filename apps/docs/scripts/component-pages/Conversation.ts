import type { Component } from "../components.ts";

export const ConversationPage: Component = {
  name: "Conversation",
  slug: "conversation",
  summary:
    "Scrollable feed for agent and user messages with automatic stick-to-bottom streaming behavior and a jump-to-latest control.",
  guidance: [
    "Provide a concise `label` so assistive technology names the live log region.",
    "Set `atBottom={false}` and pass `onJumpToLatest` to surface the jump-to-latest control when scrolled up.",
  ],
  example:
    'import { Conversation, Message } from "@acme/ui";\n\n<Conversation label="Agent session">\n  <Message role="user" content="Summarize the diff." />\n  <Message role="assistant" content="Updated contrast pairs for Tier 3 tokens." />\n</Conversation>',
  exampleLanguage: "tsx",
  props: [
    { name: "label", type: "string", description: "Required. Accessible name for the log region." },
    { name: "empty", type: "string", description: "Empty state text when no messages exist." },
    {
      name: "streaming",
      type: "boolean",
      description: "Indicates an active streaming response.",
    },
    {
      name: "atBottom",
      type: "boolean",
      description: "Controls visibility of the jump-to-latest button. Defaults to `true`.",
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
    { name: "children", type: "ReactNode", description: "Message and trace items." },
  ],
  demo: "web",
  preview: "AI & Agentic",
};
