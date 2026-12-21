import {
  AgentApproval,
  type AgentApprovalStatus,
  Conversation,
  DiffView,
  Message,
  type MessageFeedback,
  PromptInput,
  Reasoning,
  Sources,
  ToolCall,
} from "@acme/ui-native";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Section } from "./Section.tsx";

export function Tier3Section() {
  const [approvalStatus, setApprovalStatus] = useState<AgentApprovalStatus>("pending");
  const [branchIndex, setBranchIndex] = useState(0);
  const [feedback, setFeedback] = useState<MessageFeedback | undefined>(undefined);
  const [prompt, setPrompt] = useState("");
  const [model, setModel] = useState("pro");
  const [attachments, setAttachments] = useState([
    { id: "spec", label: "components.json" },
    { id: "tokens", label: "color.light.json" },
  ]);

  return (
    <Section title="AI & Agentic">
      <View style={styles.stack}>
        <Conversation label="Agent conversation" atBottom={false} onJumpToLatest={() => {}}>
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
                  url: "https://www.postgresql.org/docs/current/sql-createindex.html",
                },
                {
                  id: "runbook",
                  title: "Zero-Downtime Migrations",
                  domain: "internal.acme.dev",
                },
              ]}
              onSelect={() => {}}
            />
          </Message>
        </Conversation>

        <DiffView
          label="Migration diff"
          filename="migrations/0042_add_session_idx.sql"
          lines={[
            { type: "context", oldLine: 1, newLine: 1, content: "-- Add session lookup index" },
            {
              type: "removed",
              oldLine: 2,
              content: "CREATE INDEX idx_sessions_user ON sessions (user_id);",
            },
            {
              type: "added",
              newLine: 2,
              content: "CREATE INDEX CONCURRENTLY idx_sessions_user ON sessions (user_id);",
            },
          ]}
        />

        <AgentApproval
          title="Run database migration on staging"
          description="Applies 0042_add_session_idx.sql using CONCURRENTLY."
          tone="medium"
          status={approvalStatus}
          details="psql $STAGING_DB -f migrations/0042_add_session_idx.sql"
          onApprove={() => setApprovalStatus("approved")}
          onEdit={() => setApprovalStatus("edited")}
          onReject={() => setApprovalStatus("rejected")}
        />

        <Sources
          label="References"
          variant="list"
          items={[
            {
              id: "doc-1",
              title: "Index Locking Considerations",
              domain: "postgresql.org",
              url: "https://www.postgresql.org/docs/current/sql-createindex.html",
              snippet: "CONCURRENTLY builds the index without blocking concurrent writes.",
            },
          ]}
          onSelect={() => {}}
        />

        <PromptInput
          label="Message composer"
          value={prompt}
          placeholder="Ask a follow-up or type / for commands..."
          model={model}
          models={[
            { value: "fast", label: "Fast" },
            { value: "pro", label: "Pro" },
          ]}
          attachments={attachments}
          onChange={setPrompt}
          onSubmit={() => setPrompt("")}
          onModelChange={setModel}
          onAttach={() => {}}
          onRemoveAttachment={(id) =>
            setAttachments((current) => current.filter((item) => item.id !== id))
          }
          onTrigger={() => {}}
        />
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 16 },
});
