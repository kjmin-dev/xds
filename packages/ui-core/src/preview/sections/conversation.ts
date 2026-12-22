import type { SourceItem } from "../../sources.ts";
import { el, keep, ui } from "../kit.ts";

const SOURCES: readonly SourceItem[] = [
  {
    id: "tokens",
    title: "Design Tokens Format",
    url: "https://tr.designtokens.org/format/",
    snippet: "Community group specification for vendor-neutral design tokens.",
  },
];

/** How many messages the long feed opens with, and how many more a press puts before them. */
const MESSAGES = 1000;
const EARLIER = 20;

const SENTENCES = [
  "The index is built concurrently, so writes go on while it is.",
  "Each batch is checked before the next one starts.",
  "A batch that fails is rolled back on its own.",
  "The slowest query of the day reads the sessions of one user.",
] as const;

/** A message of the long feed by its number: from one sentence to seven. */
const text = (number: number) =>
  Array.from(
    { length: 1 + (Math.abs(number * 7) % 7) },
    (_, sentence) => SENTENCES[Math.abs(number + sentence) % SENTENCES.length],
  ).join(" ");

export const conversation = () => [
  el(
    "div",
    { class: "flex max-w-2xl flex-col gap-3" },
    ui.Conversation(
      { label: "Agent conversation", class: "h-96" },
      ui.Message({
        role: "user",
        author: "You",
        timestamp: "10:12",
        content: "Summarize the diff and check whether tests pass.",
      }),
      ui.Message(
        {
          role: "assistant",
          author: "Acme Agent",
          timestamp: "10:12",
          content: "I inspected the change and ran the token validator.",
          onCopy: keep,
          onRegenerate: keep,
        },
        ui.Reasoning({
          summary: "2 steps",
          durationMs: 1420,
          steps: [
            { id: "read", label: "Read the diff" },
            { id: "test", label: "Run the tests" },
          ],
        }),
        ui.ToolCall({
          name: "run_tests",
          status: "success",
          durationMs: 840,
          input: '{"filter":"@acme/ui-core"}',
          output: "14 passed",
          defaultOpen: true,
        }),
        ui.Sources({ label: "Sources", items: SOURCES, onSelect: keep }),
      ),
      ui.Message({ role: "user", author: "You", timestamp: "10:14", content: "Ship it." }),
    ),
    ui.Text({ variant: "label" }, "1,000 messages"),
    ui.Conversation({
      label: "Long conversation",
      class: "h-96",
      count: (state) => MESSAGES + state.feedEarlier + state.feedAnswers,
      itemKey: (state, index) => String(index - state.feedEarlier),
      renderItem: (state, index) => {
        const number = index - state.feedEarlier;
        return ui.Message({
          role: number % 2 === 0 ? "user" : "assistant",
          author: number % 2 === 0 ? "You" : "Acme Agent",
          timestamp: `No. ${number + 1}`,
          content: text(number),
        });
      },
    }),
    el(
      "div",
      { class: "flex flex-wrap gap-2" },
      ui.Button(
        { size: "sm", onPress: ({ feedAnswers }) => ({ feedAnswers: feedAnswers + 1 }) },
        "Add a message",
      ),
      ui.Button(
        { size: "sm", onPress: ({ feedEarlier }) => ({ feedEarlier: feedEarlier + EARLIER }) },
        "Load earlier messages",
      ),
    ),
    ui.Conversation({ label: "New conversation", empty: "Ask a question to begin." }),
  ),
];
