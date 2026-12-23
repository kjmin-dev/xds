import { Conversation, Message, PromptInput } from "@acme/ui-nsh";
import { signal } from "nsh";

/** What the session answers, a word at a time. */
const REPLY =
  "Done. The token build passes, and every pair meets its contrast in light and in dark.".split(
    " ",
  );

/** The messages that were there before the first prompt. */
const EARLIER = 40;

/**
 * A feed long enough to scroll, and the composer that adds to it: a prompt is answered a word at
 * a time, which the feed follows until it is scrolled up.
 */
export function AgentSession() {
  const asked = signal<string[]>([]);
  // How many words of the last reply have arrived, while it streams.
  const arrived = signal<number | null>(null);
  const model = signal("pro");
  const draft = signal("");
  const attachments = signal([{ id: "att-1", label: "components.json" }]);

  const total = () => EARLIER + 2 * asked().length;
  const next = () => {
    const words = arrived();
    if (words === null) return;
    arrived.set(words + 1 < REPLY.length ? words + 1 : null);
    setTimeout(next, 120);
  };
  const reply = (index: number) => {
    const words = index === total() - 1 ? arrived() : null;
    return { streaming: words !== null, content: REPLY.slice(0, words ?? undefined).join(" ") };
  };
  const earlier = (index: number) => {
    const turn = Math.floor(index / 2) + 1;
    return index % 2 === 0
      ? `Check token group ${turn}.`
      : `Group ${turn} is in the build. `.repeat((turn % 4) + 1).trim();
  };

  return (
    <>
      <Conversation
        label="Agent session"
        style={{ height: 320 }}
        streaming={arrived() !== null}
        count={total()}
        renderItem={(index) => {
          const role = index % 2 === 0 ? "user" : "assistant";
          if (index < EARLIER) return <Message role={role} content={earlier(index)} />;
          if (role === "user") {
            return <Message role="user" content={asked()[(index - EARLIER) / 2] ?? ""} />;
          }
          return (
            <Message
              role="assistant"
              content={reply(index).content}
              streaming={reply(index).streaming}
            />
          );
        }}
      />
      <PromptInput
        label="Message agent"
        value={draft()}
        placeholder="Ask a follow-up or type @ to mention a file..."
        models={[
          { value: "fast", label: "Fast" },
          { value: "pro", label: "Pro" },
        ]}
        model={model()}
        attachments={attachments()}
        streaming={arrived() !== null}
        onChange={(event) => draft.set(event.value)}
        onModelChange={(event) => model.set(event.value)}
        onRemoveAttachment={(event) =>
          attachments.set(attachments().filter((attachment) => attachment.id !== event.value))
        }
        onStop={() => arrived.set(null)}
        onSubmit={(event) => {
          asked.set([...asked(), event.value]);
          draft.set("");
          arrived.set(1);
          setTimeout(next, 120);
        }}
      />
    </>
  );
}
