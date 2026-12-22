import { Button, Conversation, Message } from "@acme/ui";
import { useState } from "react";

const SENTENCES = [
  "All approval, diff, and message color pairings pass WCAG AA in light and dark modes.",
  "The gutter of the diff view is the closest to its limit.",
  "I raised its contrast by one step of the neutral ramp.",
];

/** A message of the feed by its place, from one sentence to three. */
const content = (index: number) => SENTENCES.slice(0, 1 + (index % 3)).join(" ");

export function ConversationDemo() {
  const [count, setCount] = useState(500);
  return (
    <div style={{ display: "grid", gap: 12, justifyItems: "start", maxWidth: 480 }}>
      <Conversation
        label="Agent session"
        style={{ height: 320, width: "100%" }}
        count={count}
        renderItem={(index) => (
          <Message
            role={index % 2 === 0 ? "user" : "assistant"}
            author={index % 2 === 0 ? "You" : "Assistant"}
            timestamp={`${index + 1} of ${count}`}
            content={index % 2 === 0 ? "Validate the contrast ratios again." : content(index)}
          />
        )}
      />
      <Button size="sm" onPress={() => setCount(count + 1)}>
        Add a message
      </Button>
    </div>
  );
}
