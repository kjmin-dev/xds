//! Tier 3 AI / Agentic UI primitives preview section.

use std::time::Duration;

use nsh_core::prelude::*;

use super::section_card;
use crate::components::buttons::{ButtonVariant, button};
use crate::components::tier3::{
    AgentApproval, AgentApprovalStatus, AgentApprovalTone, Conversation, DiffLine, DiffView,
    DiffViewLayout, Message, MessageFeedback, MessageRole, PromptAttachment, PromptInput,
    PromptOption, Reasoning, ReasoningStep, ReasoningStepStatus, SourceItem, Sources,
    SourcesVariant, ToolCall, ToolCallStatus,
};
use crate::theme::theme;

/// What the session answers, a word at a time.
const FINDINGS: &str = "## What I found

The **token validator** passes. Two *previews* differ, as [the run](https://xds.dev) says:

1. `Table` has a new row
2. `Badge` is ~~two~~ one pixel taller

> Record them again if both are meant.

```sh
pnpm test -- --update
```

| Preview | Pixels |
| --- | --: |
| Table | 1,204 |
| Badge | 36 |";

const REPLY: &str = "Done. The token build passes, and every pair meets its contrast in light \
                     and in dark.";

/// The place in the list of the message that is arriving, and how many of its words have.
type Arriving = Option<(usize, usize)>;

/// A feed long enough to scroll, and the composer that adds to it: a prompt is answered a word at
/// a time, which the feed follows until it is scrolled up.
fn session() -> AnyElement {
    let tok = theme();
    let asked = signal(Vec::<SharedString>::new());
    let arriving = signal(Arriving::None);
    let model = signal(SharedString::from("pro"));
    let draft = signal(SharedString::from(""));
    let attachments = signal(vec![PromptAttachment::new("att-1", "components.json")]);
    let words = REPLY.split(' ').count();

    effect(move || {
        if arriving.with(Option::is_some) {
            set_timeout(Duration::from_millis(120), move || {
                arriving.update(|arriving| {
                    *arriving = arriving
                        .map(|(at, shown)| (at, shown + 1))
                        .filter(|(_, shown)| *shown < words);
                });
            });
        }
    });

    // Two messages for each prompt, after those that were there.
    let earlier = 40;
    let total = move || earlier + 2 * asked.with(Vec::len);
    let conversation = Conversation::new("Agent session")
        .h(px(320.0))
        .streaming(move || arriving.with(Option::is_some))
        .count(total)
        .render_item(move |index| {
            let user = index % 2 == 0;
            if index < earlier {
                let turn = index / 2 + 1;
                return if user {
                    Message::new(MessageRole::User, format!("Check token group {turn}."))
                } else {
                    Message::new(
                        MessageRole::Assistant,
                        format!("Group {turn} is in the build. ").repeat(turn % 4 + 1),
                    )
                };
            }
            let turn = (index - earlier) / 2;
            if user {
                Message::new(
                    MessageRole::User,
                    asked.with(|asked| asked.get(turn).cloned().unwrap_or_default()),
                )
            } else {
                let shown = move || {
                    arriving
                        .get()
                        .filter(|(at, _)| *at == index)
                        .map(|(_, shown)| shown)
                };
                Message::new(MessageRole::Assistant, move || {
                    let shown = shown().unwrap_or(words);
                    let shown: Vec<&str> = REPLY.split(' ').take(shown).collect();
                    shown.join(" ")
                })
                .streaming(move || shown().is_some())
            }
        });

    let prompt_input = PromptInput::new("Message agent", draft)
        .placeholder("Ask a follow-up or type @ to mention a file...")
        .models([
            PromptOption::new("fast", "Fast"),
            PromptOption::new("pro", "Pro"),
        ])
        .model(model)
        .attachments(attachments)
        .streaming(move || arriving.with(Option::is_some))
        .on_change(move |text| draft.set(text))
        .on_model_change(move |next| model.set(next))
        .on_attach(move || {
            attachments.update(|all| {
                let next = all.len() + 1;
                all.push(PromptAttachment::new(
                    format!("att-{next}"),
                    format!("notes-{next}.md"),
                ));
            });
        })
        .on_remove_attachment(move |id| {
            attachments.update(|all| all.retain(|attachment| attachment.id != id));
        })
        .on_stop(move || arriving.set(None))
        .on_submit(move |text| {
            asked.update(|asked| asked.push(text));
            draft.set("".into());
            arriving.set(Some((total() - 1, 1)));
        });

    view()
        .flex_col()
        .gap(px(tok.space.s3))
        .child(conversation)
        .child(prompt_input)
        .into_element()
}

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

    let conversation = Conversation::new("Short session")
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
        )
        .child(
            Message::new(MessageRole::Assistant, FINDINGS)
                .author("Acme Agent")
                .timestamp("10:03")
                .markdown(true),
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

    let decision = signal(AgentApprovalStatus::Pending);
    let approval = AgentApproval::new("Run database migration")
        .description("Applies schema v14 to the staging database.")
        .tone(AgentApprovalTone::High)
        .status(decision)
        .details("psql -f migrations/0014_add_audit_log.sql")
        .on_approve(move || decision.set(AgentApprovalStatus::Approved))
        .on_reject(move || decision.set(AgentApprovalStatus::Rejected))
        .on_edit(move || decision.set(AgentApprovalStatus::Edited));

    let thinking = signal(true);
    let counting = view()
        .flex_col()
        .gap(px(tok.space.s2))
        .child(
            Reasoning::new([ReasoningStep::new("s1", "Compare the two themes")
                .status(ReasoningStepStatus::Running)])
            .streaming(thinking),
        )
        .child(
            button("Start or end the reasoning")
                .variant(ButtonVariant::Ghost)
                .on_press(move || thinking.set(!thinking.get_untracked())),
        );

    section_card(
        "Tier 3 AI / Agentic UI",
        "Conversation, Message, Reasoning, ToolCall, Sources, DiffView, AgentApproval, and PromptInput.",
        view()
            .flex_col()
            .gap(px(tok.space.s3))
            .child(session())
            .child(conversation)
            .child(counting)
            .child(diff_view)
            .child(approval),
    )
}
