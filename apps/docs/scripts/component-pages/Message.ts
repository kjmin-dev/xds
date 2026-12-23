import type { Component } from "../components.ts";

export const MessagePage: Component = {
  name: "Message",
  slug: "message",
  summary:
    "Renders a single conversation message with role-specific styling, streaming indicator, branch navigation, and copy/regenerate/feedback actions.",
  guidance: [
    "Use `role` (`user`, `assistant`, `system`) to apply semantic message surface and text tokens.",
    "Pass `children` to attach inline artifacts such as `Reasoning`, `ToolCall`, `DiffView`, or `Sources` inside an assistant turn.",
  ],
  example:
    'import { Message } from "@acme/ui";\n\n<Message\n  role="assistant"\n  author="Assistant"\n  timestamp="10:14 AM"\n  content="All contrast pairs meet WCAG AA."\n  onCopy={copy}\n  onRegenerate={regenerate}\n/>',
  exampleLanguage: "tsx",
  props: [
    {
      name: "role",
      type: '"user" | "assistant" | "system"',
      description: "Required. Message sender role.",
    },
    { name: "content", type: "string", description: "Required. Message body text." },
    {
      name: "author",
      type: "string",
      description: "Who it is from. The role's label (`user`, `assistant`, `system`) unless set.",
    },
    { name: "timestamp", type: "string", description: "Optional timestamp string." },
    {
      name: "streaming",
      type: "boolean",
      description: "Still arriving: a cursor pulses after the text.",
    },
    { name: "branchIndex", type: "number", description: "Zero-based active branch index." },
    { name: "branchCount", type: "number", description: "Total number of response branches." },
    { name: "feedback", type: '"up" | "down"', description: "Selected feedback state." },
    { name: "children", type: "ReactNode", description: "Optional nested attachments or traces." },
    {
      name: "onBranchChange",
      type: "(index: number) => void",
      description: "Branch switcher handler.",
    },
    { name: "onCopy", type: "() => void", description: "Copy action handler." },
    { name: "onRegenerate", type: "() => void", description: "Regenerate action handler." },
    {
      name: "onFeedback",
      type: '(value: "up" | "down") => void',
      description: "Helpful/not-helpful feedback handler.",
    },
  ],
  demo: "web",
  preview: "Message",
};
