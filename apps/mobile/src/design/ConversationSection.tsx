import {
  BottomSheet,
  Button,
  Conversation,
  Message,
  type MessageFeedback,
  Reasoning,
  Sources,
  Text,
  ToolCall,
} from "@acme/ui-native";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Section, useLayout } from "./Section.tsx";

const ANSWER =
  "The index is built concurrently, so writes go on while it is. Each batch is checked before the next one starts, and a batch that fails is rolled back on its own. ".split(
    " ",
  );

const FINDINGS = `## What I found

The **token validator** passes. Two *previews* differ, as [the run](https://xds.dev) says:

1. \`Table\` has a new row
2. \`Badge\` is ~~two~~ one pixel taller

> Record them again if both are meant.

\`\`\`sh
pnpm test -- --update
\`\`\`

| Preview | Pixels |
| --- | --: |
| Table | 1,204 |
| Badge | 36 |`;

/** A short feed, whose messages are all drawn. It follows an answer as its words come in. */
export function ConversationSection() {
  const layout = useLayout();
  const [branchIndex, setBranchIndex] = useState(0);
  const [feedback, setFeedback] = useState<MessageFeedback | undefined>(undefined);
  const [selected, setSelected] = useState("");
  const [words, setWords] = useState<number>();
  const [long, setLong] = useState(false);
  const streaming = words !== undefined && words < ANSWER.length * 4;
  useEffect(() => {
    if (!streaming) return;
    const timer = setInterval(() => setWords((n = 0) => n + 1), 80);
    return () => clearInterval(timer);
  }, [streaming]);
  return (
    <Section title="Conversation">
      <Conversation label="Agent conversation" streaming={streaming} style={styles.feed}>
        <Message
          role="user"
          author="You"
          timestamp="10:41"
          content="Summarize the pending schema migration and apply the safe index update."
        />
        <Message
          role="assistant"
          author="Assistant"
          timestamp="10:42"
          content="I inspected the migration plan and prepared a non-blocking index update."
          branchIndex={branchIndex}
          branchCount={2}
          feedback={feedback}
          onBranchChange={setBranchIndex}
          onCopy={() => {}}
          onRegenerate={() => {}}
          onFeedback={setFeedback}
        >
          <Reasoning
            summary="Checked table locks and verified concurrent index support."
            durationMs={1420}
            defaultOpen
            steps={[
              {
                id: "1",
                label: "Inspect migration file",
                detail: "0042_add_session_idx.sql",
                status: "done",
              },
              {
                id: "2",
                label: "Verify lock behavior",
                detail: "CREATE INDEX CONCURRENTLY avoids table lock",
                status: "done",
              },
            ]}
          />
          <ToolCall
            name="db.explain_migration"
            status="success"
            durationMs={184}
            defaultOpen
            input='{"file": "0042_add_session_idx.sql"}'
            output='{"locks": "SHARE UPDATE EXCLUSIVE", "safe": true}'
          />
          <Sources
            label="Sources"
            variant="inline"
            items={[
              {
                id: "pg",
                title: "PostgreSQL Concurrent Indexes",
                domain: "postgresql.org",
                snippet: "CONCURRENTLY builds the index without blocking concurrent writes.",
                url: "https://www.postgresql.org/docs/current/sql-createindex.html",
              },
              {
                id: "runbook",
                title: "Zero-Downtime Migrations",
                domain: "internal.acme.dev",
              },
            ]}
            onSelect={setSelected}
          />
        </Message>
        {words !== undefined && (
          <Message
            role="assistant"
            author="Assistant"
            streaming={streaming}
            content={Array.from({ length: words }, (_, n) => ANSWER[n % ANSWER.length]).join(" ")}
          >
            <Reasoning
              streaming={streaming}
              steps={[
                { id: "1", label: "Plan the batches", status: "done" },
                { id: "2", label: "Write the answer", status: streaming ? "running" : "done" },
              ]}
            />
          </Message>
        )}
      </Conversation>
      <Message role="assistant" author="Assistant" timestamp="10:43" markdown content={FINDINGS} />
      <Text variant="footnote" tone="secondary">
        {selected ? `Chosen source: ${selected}` : "Hold a source to preview it"}
      </Text>
      <View style={layout.row}>
        <Button label="Stream an answer" disabled={streaming} onPress={() => setWords(0)} />
        <Button label="Open a feed of 1,000" onPress={() => setLong(true)} />
      </View>
      {/* In a window of its own: a list inside a page that scrolls the same way would draw
          every row. */}
      <BottomSheet open={long} onClose={() => setLong(false)} title="1,000 messages">
        <LongConversation />
      </BottomSheet>
    </Section>
  );
}

/** A long feed: messages of different lengths, of which only those near the view are drawn. */
function LongConversation() {
  const layout = useLayout();
  // The number of the first message, which goes down as earlier ones are put before it.
  const [first, setFirst] = useState(100);
  const [count, setCount] = useState(1000);
  return (
    <>
      <Conversation
        label="Long conversation"
        count={count}
        itemKey={(index) => String(first + index)}
        renderItem={(index) => {
          const number = first + index;
          return (
            <Message
              role={number % 2 ? "assistant" : "user"}
              content={`${number}. ${ANSWER.slice(0, 4 + ((number * 7) % 26)).join(" ")}`}
            />
          );
        }}
        style={styles.feed}
      />
      <View style={layout.row}>
        <Button label="Add a message" onPress={() => setCount((n) => n + 1)} />
        <Button
          label="Add 50 earlier"
          disabled={first < 50}
          onPress={() => {
            setFirst((n) => n - 50);
            setCount((n) => n + 50);
          }}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  feed: { height: 420 },
});
