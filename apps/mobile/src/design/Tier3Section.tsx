import {
  AgentApproval,
  type AgentApprovalStatus,
  DiffView,
  PromptInput,
  Sources,
  Text,
} from "@acme/ui-native";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Section } from "./Section.tsx";

export function Tier3Section() {
  const [approvalStatus, setApprovalStatus] = useState<AgentApprovalStatus>("pending");
  const [prompt, setPrompt] = useState("");
  const [trigger, setTrigger] = useState("");
  const [model, setModel] = useState("pro");
  const [attachments, setAttachments] = useState([
    { id: "spec", label: "components.json" },
    { id: "tokens", label: "color.light.json" },
  ]);

  return (
    <Section title="AI & Agentic">
      <View style={styles.stack}>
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
          placeholder="Ask a follow-up, or type / or @ at the start of a word"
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
          onTrigger={(kind, query) => setTrigger(`${kind}${query}`)}
        />
        <Text variant="footnote" tone="secondary">
          {trigger ? `Trigger: ${trigger}` : "No trigger typed yet"}
        </Text>
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 16 },
});
