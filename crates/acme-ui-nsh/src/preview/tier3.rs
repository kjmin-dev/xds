//! Tier 3 AI / Agentic UI primitives preview section.

use nsh_core::prelude::*;

use super::section_card;
use crate::components::tier3::{
    AgentApproval, AgentApprovalStatus, AgentApprovalTone, Conversation, DiffLine, DiffView,
    DiffViewLayout, Message, MessageFeedback, MessageRole, PromptAttachment, PromptInput,
    PromptOption, Reasoning, ReasoningStep, ReasoningStepStatus, SourceItem, Sources,
    SourcesVariant, ToolCall, ToolCallStatus,
};
use crate::theme::theme;

pub(super) fn render() -> AnyElement {
    let tok = theme();

    let reasoning = Reasoning::new([
        ReasoningStep::new("s1", "Inspect repository layout")
            .detail("Checked crates/acme-ui-nsh and design/components.json")
            .status(ReasoningStepStatus::Done),
        ReasoningStep::new("s2", "Generate token-backed views")
            .detail("Mapped approval, diff, and message tokens")
            .status(ReasoningStepStatus::Done),
    ])
    .summary("Evaluated contract definitions and token pairings.")
    .duration_ms(1420)
    .default_open(true);

    let tool_call = ToolCall::new("search_codebase", ToolCallStatus::Success)
        .input("{\"query\": \"approval_high\"}")
        .output("{\"matches\": 3}")
        .duration_ms(185)
        .default_open(true);

    let sources = Sources::new(
        "Cited references",
        [
            SourceItem::new("src-1", "Design Tokens Specification")
                .domain("tr.designtokens.org")
                .snippet("DTCG format for cross-platform design tokens."),
            SourceItem::new("src-2", "WCAG 2.1 Contrast Guidelines")
                .domain("w3.org")
                .snippet("Minimum 4.5:1 contrast ratio for normal text."),
        ],
    )
    .variant(SourcesVariant::Inline);

    let conversation = Conversation::new("Agent session")
        .at_bottom(false)
        .child(
            Message::new(MessageRole::User, "Summarize the proposed token update.")
                .author("You")
                .timestamp("10:02"),
        )
        .child(
            Message::new(
                MessageRole::Assistant,
                "Added approval, diff, and message color tokens across light and dark modes.",
            )
            .author("Acme Agent")
            .timestamp("10:02")
            .branch_index(0)
            .branch_count(2)
            .feedback(MessageFeedback::Up)
            .child(reasoning)
            .child(tool_call)
            .child(sources),
        );

    let diff_view = DiffView::new(
        "Token diff",
        [
            DiffLine::context("pub struct Colors {", 10, 10),
            DiffLine::removed("    pub accent: Color,", 11),
            DiffLine::added("    pub approval_low: Color,", 11),
            DiffLine::added("    pub approval_high: Color,", 12),
            DiffLine::context("}", 12, 13),
        ],
    )
    .filename("crates/acme-tokens/src/generated.rs")
    .layout(DiffViewLayout::Unified)
    .show_line_numbers(true);

    let approval = AgentApproval::new("Run database migration")
        .description("Applies schema v14 to the staging database.")
        .tone(AgentApprovalTone::High)
        .status(AgentApprovalStatus::Pending)
        .details("psql -f migrations/0014_add_audit_log.sql")
        .on_approve(|| {})
        .on_reject(|| {})
        .on_edit(|| {});

    let prompt_input = PromptInput::new("Message agent", "")
        .placeholder("Ask a follow-up or type @ to mention a file...")
        .models([
            PromptOption::new("fast", "Fast"),
            PromptOption::new("pro", "Pro"),
        ])
        .model("pro")
        .attachments([PromptAttachment::new("att-1", "components.json")])
        .on_attach(|| {})
        .on_remove_attachment(|_| {})
        .on_submit(|_| {});

    section_card(
        "Tier 3 AI / Agentic UI",
        "Conversation, Message, Reasoning, ToolCall, Sources, DiffView, AgentApproval, and PromptInput.",
        view()
            .flex_col()
            .gap(px(tok.space.s3))
            .child(conversation)
            .child(diff_view)
            .child(approval)
            .child(prompt_input),
    )
}
