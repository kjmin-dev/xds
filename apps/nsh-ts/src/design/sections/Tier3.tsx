import {
  AgentApproval,
  Button,
  Conversation,
  DiffView,
  Message,
  Reasoning,
  Sources,
  ToolCall,
} from "@acme/ui-nsh";
import { signal } from "nsh";
import { SectionCard } from "../SectionCard.tsx";
import { AgentSession } from "./AgentSession.tsx";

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

export function Tier3() {
  const decision = signal<"pending" | "approved" | "rejected" | "edited">("pending");
  const thinking = signal(true);
  return (
    <SectionCard
      title="Tier 3 AI / Agentic UI"
      description="Conversation, Message, Reasoning, ToolCall, Sources, DiffView, AgentApproval, and PromptInput."
    >
      <AgentSession />
      <Conversation label="Short session">
        <Message
          role="user"
          author="You"
          timestamp="10:02"
          content="Summarize the proposed token update."
        />
        <Message
          role="assistant"
          author="Acme Agent"
          timestamp="10:02"
          content="Added approval, diff, and message color tokens across light and dark modes."
          branchIndex={0}
          branchCount={2}
          feedback="up"
          actions={["copy", "regenerate", "feedback"]}
        >
          <Reasoning
            summary="Evaluated contract definitions and token pairings."
            durationMs={1420}
            defaultOpen
            steps={[
              {
                id: "s1",
                label: "Inspect repository layout",
                detail: "Checked crates/acme-ui-nsh and design/components.json",
                status: "done",
              },
              {
                id: "s2",
                label: "Generate token-backed views",
                detail: "Mapped approval, diff, and message tokens",
                status: "done",
              },
            ]}
          />
          <ToolCall
            name="search_codebase"
            status="success"
            input='{"query": "approval_high"}'
            output='{"matches": 3}'
            durationMs={185}
            defaultOpen
          />
          <Sources
            label="Cited references"
            variant="inline"
            items={[
              {
                id: "src-1",
                title: "Design Tokens Specification",
                domain: "tr.designtokens.org",
                snippet: "DTCG format for cross-platform design tokens.",
              },
              {
                id: "src-2",
                title: "WCAG 2.1 Contrast Guidelines",
                domain: "w3.org",
                snippet: "Minimum 4.5:1 contrast ratio for normal text.",
              },
            ]}
          />
        </Message>
        <Message
          role="assistant"
          author="Acme Agent"
          timestamp="10:03"
          markdown
          content={FINDINGS}
        />
      </Conversation>
      <Reasoning
        streaming={thinking()}
        steps={[{ id: "s1", label: "Compare the two themes", status: "running" }]}
      />
      <Button variant="ghost" onPress={() => thinking.set(!thinking())}>
        Start or end the reasoning
      </Button>
      <DiffView
        label="Token diff"
        filename="crates/acme-tokens/src/generated.rs"
        layout="unified"
        showLineNumbers
        lines={[
          { type: "context", content: "pub struct Colors {", oldLine: 10, newLine: 10 },
          { type: "removed", content: "    pub accent: Color,", oldLine: 11 },
          { type: "added", content: "    pub approval_low: Color,", newLine: 11 },
          { type: "added", content: "    pub approval_high: Color,", newLine: 12 },
          { type: "context", content: "}", oldLine: 12, newLine: 13 },
        ]}
      />
      <AgentApproval
        title="Run database migration"
        description="Applies schema v14 to the staging database."
        tone="high"
        status={decision()}
        onApprove={() => decision.set("approved")}
        onReject={() => decision.set("rejected")}
        onEdit={() => decision.set("edited")}
        details="psql -f migrations/0014_add_audit_log.sql"
      />
    </SectionCard>
  );
}
