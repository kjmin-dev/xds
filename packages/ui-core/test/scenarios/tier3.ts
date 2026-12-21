import type { AgentApprovalStatus } from "../../src/agent-approval.ts";
import type { DiffLine } from "../../src/diff-view.ts";
import type { MessageFeedback } from "../../src/message.ts";
import { builder } from "../../src/preview/model.ts";

type State = {
  approvalStatus: AgentApprovalStatus;
  atBottom: boolean;
  branchIndex: number;
  feedback: MessageFeedback | undefined;
  prompt: string;
  submitted: string;
  selectedSource: string;
  triggered: string;
};

const { ui, el, screen } = builder<State>();

const LINES: readonly DiffLine[] = [
  { type: "context", oldNumber: 1, newNumber: 1, content: "const a = 1;" },
  { type: "removed", oldNumber: 2, content: "const b = 2;" },
  { type: "added", newNumber: 2, content: "const b = 3;" },
];

export function tier3() {
  return screen(
    {
      approvalStatus: "pending",
      atBottom: false,
      branchIndex: 0,
      feedback: undefined,
      prompt: "",
      submitted: "",
      selectedSource: "",
      triggered: "",
    },
    el(
      "div",
      {},
      ui.AgentApproval({
        title: "Deploy release",
        tone: "high",
        status: (s) => s.approvalStatus,
        onApprove: () => ({ approvalStatus: "approved" }),
        onReject: () => ({ approvalStatus: "rejected" }),
        onEdit: () => ({ approvalStatus: "edited" }),
      }),
      ui.Conversation(
        {
          label: "Chat log",
          atBottom: (s) => s.atBottom,
          onJumpToLatest: () => ({ atBottom: true }),
        },
        ui.Message({
          role: "assistant",
          author: "Agent",
          content: "Hello world",
          branchIndex: (s) => s.branchIndex,
          branchCount: 2,
          feedback: (s) => s.feedback,
          onBranchChange: (_, branchIndex) => ({ branchIndex }),
          onFeedback: (_, feedback) => ({ feedback }),
        }),
      ),
      ui.DiffView({ label: "Code diff", filename: "app.ts", lines: LINES }),
      ui.PromptInput({
        label: "Ask agent",
        value: (s) => s.prompt,
        onChange: (_, prompt) => ({ prompt }),
        onSubmit: (_, submitted) => ({ submitted, prompt: "" }),
        onTrigger: (_, trigger, query) => ({ triggered: `${trigger}:${query}` }),
      }),
      ui.Reasoning({
        title: "Thinking",
        durationMs: 500,
        steps: [{ id: "s1", text: "Check constraints", status: "done" }],
      }),
      ui.Sources({
        label: "Citations",
        items: [{ id: "doc-1", title: "Spec", domain: "example.com" }],
        onSelect: (_, selectedSource) => ({ selectedSource }),
      }),
      ui.ToolCall({
        name: "search_docs",
        status: "success",
        input: '{"q":"tokens"}',
        output: "ok",
      }),
      el("output", { "aria-label": "Submitted" }, (s) => s.submitted),
      el("output", { "aria-label": "Selected source" }, (s) => s.selectedSource),
      el("output", { "aria-label": "Triggered" }, (s) => s.triggered),
    ),
  );
}
