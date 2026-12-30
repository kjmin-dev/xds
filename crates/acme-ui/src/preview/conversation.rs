use std::time::Duration;

use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{Context, Div, ParentElement as _, Styled as _, Task, div, px};

use crate::Conversation;
use crate::Message;
use crate::MessageFeedback;
use crate::MessageRole;
use crate::Reasoning;
use crate::ReasoningStep;
use crate::ReasoningStepStatus;
use crate::button;

use super::{DesignPreview, Look, row};

const ANSWER: &str = "The index is built concurrently, so writes go on while it is. Each batch is \
                      checked before the next one starts, and a batch that fails is rolled back \
                      on its own. ";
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
/// How many times the answer is written over, so that it outgrows the feed.
const TIMES: usize = 4;

pub(super) struct State {
    branch: usize,
    feedback: Option<MessageFeedback>,
    /// How many words of an answer have come in, while there is one.
    words: Option<usize>,
    writing: Option<Task<()>>,
    /// The number of the long feed's first message, which goes down as earlier ones are put
    /// before it.
    first: usize,
    last: usize,
}

impl Default for State {
    fn default() -> Self {
        Self {
            branch: 0,
            feedback: Some(MessageFeedback::Up),
            words: None,
            writing: None,
            first: 100,
            last: 1099,
        }
    }
}

fn write_answer(preview: &mut DesignPreview, cx: &mut Context<DesignPreview>) {
    let words = ANSWER.split_whitespace().count() * TIMES;
    preview.conversation.words = Some(0);
    preview.conversation.writing = Some(cx.spawn(async move |preview, cx| {
        for written in 1..=words {
            cx.background_executor()
                .timer(Duration::from_millis(80))
                .await;
            let shown = preview.update(cx, |preview, cx| {
                preview.conversation.words = Some(written);
                if written == words {
                    preview.conversation.writing = None;
                }
                cx.notify();
            });
            if shown.is_err() {
                return;
            }
        }
    }));
    cx.notify();
}

pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    let t = look.t;
    let state = &preview.conversation;
    let streaming = state.writing.is_some();
    let mut short = Conversation::new("preview-tier3-conversation", "Assistant conversation")
        .streaming(streaming)
        .max_h(px(t.space.s16 * 6.0))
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
            .branch_index(state.branch)
            .branch_count(2)
            .on_branch_change(cx.processor(|this, branch, _, cx| {
                this.conversation.branch = branch;
                cx.notify();
            }))
            .when_some(state.feedback, Message::feedback)
            .on_copy(|_, _| {})
            .on_regenerate(|_, _| {})
            .on_feedback(cx.processor(|this, feedback, _, cx| {
                this.conversation.feedback = Some(feedback);
                cx.notify();
            })),
        );
    if let Some(words) = state.words {
        let answer = ANSWER
            .split_whitespace()
            .cycle()
            .take(words)
            .collect::<Vec<_>>()
            .join(" ");
        short = short.child(
            Message::new("preview-tier3-msg-answer", MessageRole::Assistant, answer)
                .streaming(streaming)
                .child(
                    Reasoning::new(
                        "preview-tier3-msg-reasoning",
                        [
                            ReasoningStep::new("plan", "Plan the batches"),
                            ReasoningStep::new("write", "Write the answer").status(if streaming {
                                ReasoningStepStatus::Running
                            } else {
                                ReasoningStepStatus::Done
                            }),
                        ],
                    )
                    .streaming(streaming),
                ),
        );
    }
    let first = state.first;
    let long = Conversation::new("preview-tier3-long-conversation", "Long conversation")
        .h(px(t.space.s16 * 6.0))
        .count(state.last + 1 - first)
        .item_key(move |index| (first + index).to_string())
        .render_item(move |index, _, _| {
            let number = first + index;
            let role = if number.is_multiple_of(2) {
                MessageRole::User
            } else {
                MessageRole::Assistant
            };
            Message::new(
                "message",
                role,
                format!("{number}. {}", ANSWER.repeat(number % 4 + 1).trim()),
            )
        });
    div()
        .flex()
        .flex_col()
        .gap(px(t.space.s4))
        .child(short)
        .child(
            row(t, look.dir).child(
                button("preview-tier3-stream", "Stream an answer")
                    .disabled(streaming)
                    .on_click(cx.listener(|this, _, _, cx| write_answer(this, cx))),
            ),
        )
        .child(
            Message::new(
                "preview-tier3-msg-markdown",
                MessageRole::Assistant,
                FINDINGS,
            )
            .author("Acme Agent")
            .timestamp("10:43 AM")
            .markdown(true),
        )
        .child(long)
        .child(
            row(t, look.dir)
                .child(
                    button("preview-tier3-earlier", "Add 10 earlier messages")
                        .disabled(first == 0)
                        .on_click(cx.listener(|this, _, _, cx| {
                            this.conversation.first -= 10;
                            cx.notify();
                        })),
                )
                .child(
                    button("preview-tier3-later", "Add a message").on_click(cx.listener(
                        |this, _, _, cx| {
                            this.conversation.last += 1;
                            cx.notify();
                        },
                    )),
                ),
        )
}
