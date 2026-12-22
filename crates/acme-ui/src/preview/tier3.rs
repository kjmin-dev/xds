use gpui_kit::{App, Div, ParentElement as _};

use crate::AgentApproval;
use crate::AgentApprovalStatus;
use crate::AgentApprovalTone;
use crate::Conversation;
use crate::DiffLine;
use crate::DiffView;
use crate::DiffViewLayout;
use crate::Message;
use crate::MessageFeedback;
use crate::MessageRole;
use crate::PromptAttachment;
use crate::PromptInput;
use crate::PromptOption;
use crate::Reasoning;
use crate::ReasoningStep;
use crate::ReasoningStepStatus;
use crate::SourceItem;
use crate::Sources;
use crate::SourcesVariant;
use crate::ToolCall;
use crate::ToolCallStatus;

use super::{Look, section};

pub fn render(look: Look, _cx: &App) -> Div {
    section("Tier 3 AI & Agentic UI", look.t)
        .child(
            Conversation::new("preview-tier3-conversation", "Assistant conversation")
                .at_bottom(false)
                .child(
                    Message::new(
                        "preview-tier3-msg-user",
                        MessageRole::User,
                        "Refactor the token compiler to emit contrast ratios.",
                    )
                    .author("You")
                    .timestamp("10:42 AM"),
                )
                .child(
                    Message::new(
                        "preview-tier3-msg-assistant",
                        MessageRole::Assistant,
                        "I inspected the token compiler and prepared a diff with updated contrast checks.",
                    )
                    .author("Acme Agent")
                    .timestamp("10:42 AM")
                    .branch_index(0)
                    .branch_count(2)
                    .feedback(MessageFeedback::Up),
                ),
        )
        .child(
            Reasoning::new(
                "preview-tier3-reasoning",
                [
                    ReasoningStep::new("r1", "Read design/tokens/color.light.json")
                        .status(ReasoningStepStatus::Done),
                    ReasoningStep::new("r2", "Compute WCAG AA contrast pairs")
                        .detail("Verified 128 foreground/background pairs")
                        .status(ReasoningStepStatus::Done),
                    ReasoningStep::new("r3", "Generate patch")
                        .status(ReasoningStepStatus::Active),
                ],
            )
            .summary("3 steps")
            .duration_ms(1420)
            .default_open(true),
        )
        .child(
            ToolCall::new(
                "preview-tier3-tool-call",
                "run_contrast_check",
                ToolCallStatus::Success,
            )
            .duration_ms(340)
            .input(r#"{"mode": "light", "contrast": "more"}"#)
            .output(r#"{"passed": 128, "failed": 0}"#)
            .default_open(true),
        )
        .child(
            DiffView::new(
                "Token contrast diff",
                [
                    DiffLine::context("export const MIN_RATIO = 4.5;")
                        .old_line(12)
                        .new_line(12),
                    DiffLine::removed("export const HIGH_RATIO = 5.5;").old_line(13),
                    DiffLine::added("export const HIGH_RATIO = 7.0;").new_line(13),
                ],
            )
            .filename("tools/design-build/src/contrast.ts")
            .layout(DiffViewLayout::Unified)
            .show_line_numbers(true),
        )
        .child(
            AgentApproval::new("preview-tier3-approval", "Run database migration")
                .description("Applies 2 pending schema migrations to staging.")
                .tone(AgentApprovalTone::Medium)
                .status(AgentApprovalStatus::Pending)
                .details("sqlx migrate run --database-url postgres://staging/acme"),
        )
        .child(
            Sources::new(
                "preview-tier3-sources",
                "Cited documentation",
                [
                    SourceItem::new("s1", "WCAG 2.2 Contrast Guidelines")
                        .domain("w3.org")
                        .url("https://www.w3.org/TR/WCAG22/")
                        .snippet("Minimum contrast ratio of 4.5:1 for normal text."),
                    SourceItem::new("s2", "Design Tokens Community Group")
                        .domain("designtokens.org")
                        .url("https://designtokens.org"),
                ],
            )
            .variant(SourcesVariant::List),
        )
        .child(
            PromptInput::new(
                "preview-tier3-prompt",
                "Message Acme Agent",
                "Verify dark mode contrast as well",
            )
            .placeholder("Ask anything…")
            .models([
                PromptOption::new("fast", "Fast"),
                PromptOption::new("pro", "Pro"),
            ])
            .model("pro")
            .attachments([PromptAttachment::new("a1", "contrast.ts")]),
        )
}
