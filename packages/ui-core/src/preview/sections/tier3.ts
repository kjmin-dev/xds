import type { DiffLine } from "../../diff-view.ts";
import type { PromptAttachment, PromptOption } from "../../prompt-input.ts";
import type { ReasoningStep } from "../../reasoning.ts";
import type { SourceItem } from "../../sources.ts";
import { el, keep, ui } from "../kit.ts";

const DIFF_LINES: readonly DiffLine[] = [
  {
    type: "context",
    oldNumber: 12,
    newNumber: 12,
    content: "export function greet(name: string) {",
  },
  { type: "removed", oldNumber: 13, content: '  return "Hello " + name;' },
  { type: "added", newNumber: 13, content: '  return "Hello, " + name + "!";' },
  { type: "context", oldNumber: 14, newNumber: 14, content: "}" },
];

const REASONING_STEPS: readonly ReasoningStep[] = [
  { id: "r1", text: "Inspect design tokens and component contract", status: "done" },
  { id: "r2", text: "Generate accessible web primitives", status: "done" },
  { id: "r3", text: "Verify parity across frameworks", status: "running" },
];

const SOURCE_ITEMS: readonly SourceItem[] = [
  {
    id: "s1",
    title: "Design Tokens Format",
    url: "https://tr.designtokens.org/format/",
    snippet: "Community group specification for vendor-neutral design tokens.",
  },
  {
    id: "s2",
    title: "WAI-ARIA Authoring Practices",
    domain: "w3.org",
    snippet: "Patterns for disclosure, log regions, and accessible controls.",
  },
];

const MODELS: readonly PromptOption[] = [
  { value: "acme-fast", label: "Acme Fast" },
  { value: "acme-pro", label: "Acme Pro" },
];

const PROMPT_ATTACHMENTS: readonly PromptAttachment[] = [{ id: "a1", name: "tokens.json" }];

export const tier3 = () => [
  el(
    "div",
    { class: "flex max-w-2xl flex-col gap-6" },
    ui.Conversation(
      { label: "Agent conversation", atBottom: false, onJumpToLatest: keep },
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
          branchIndex: 0,
          branchCount: 2,
          feedback: "up",
          onBranchChange: keep,
          onCopy: keep,
          onRegenerate: keep,
          onFeedback: keep,
        },
        ui.Reasoning({
          summary: "3 steps",
          durationMs: 1420,
          steps: REASONING_STEPS,
          defaultOpen: true,
        }),
        ui.ToolCall({
          name: "run_tests",
          status: "success",
          durationMs: 840,
          input: '{"filter":"@acme/ui-core"}',
          output: "14 passed",
          defaultOpen: true,
        }),
        ui.Sources({ label: "Sources", items: SOURCE_ITEMS, variant: "inline", onSelect: keep }),
      ),
    ),
    ui.Sources({ label: "Referenced docs", items: SOURCE_ITEMS, variant: "list", onSelect: keep }),
    ui.DiffView({
      label: "Greeting diff (unified)",
      filename: "src/greet.ts",
      lines: DIFF_LINES,
      layout: "unified",
    }),
    ui.DiffView({
      label: "Greeting diff (split)",
      filename: "src/greet.ts",
      lines: DIFF_LINES,
      layout: "split",
    }),
    ui.AgentApproval({
      title: "Apply database migration",
      description: "Adds an index on sessions(user_id) in production.",
      tone: "high",
      status: "pending",
      details: "CREATE INDEX CONCURRENTLY idx_sessions_user ON sessions(user_id);",
      onApprove: keep,
      onReject: keep,
      onEdit: keep,
    }),
    ui.AgentApproval({
      title: "Format repository files",
      tone: "low",
      status: "approved",
    }),
    ui.PromptInput({
      label: "Prompt",
      value: ({ promptDraft }) => promptDraft,
      placeholder: "Ask anything… Type @ or / for tools",
      models: MODELS,
      model: ({ promptModel }) => promptModel,
      attachments: PROMPT_ATTACHMENTS,
      onChange: (_, promptDraft) => ({ promptDraft }),
      onModelChange: (_, promptModel) => ({ promptModel }),
      onSubmit: () => ({ promptDraft: "" }),
      onAttach: keep,
      onRemoveAttachment: keep,
    }),
  ),
];
