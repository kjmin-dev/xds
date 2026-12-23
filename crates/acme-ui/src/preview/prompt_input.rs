use gpui_kit::{Context, Div, ParentElement as _, SharedString, Styled as _, div};

use crate::PromptAttachment;
use crate::PromptInput;
use crate::PromptOption;
use crate::TextTone;
use crate::TextVariant;
use crate::text;

use super::DesignPreview;

pub(super) struct State {
    value: SharedString,
    model: SharedString,
    attachments: Vec<PromptAttachment>,
    streaming: bool,
    /// What the composer reported last.
    note: SharedString,
}

impl Default for State {
    fn default() -> Self {
        Self {
            value: "Verify dark mode contrast as well".into(),
            model: "pro".into(),
            attachments: vec![PromptAttachment::new("a1", "contrast.ts")],
            streaming: false,
            note: "Type @ or / for a mention or a command".into(),
        }
    }
}

pub(super) fn render(preview: &DesignPreview, cx: &mut Context<DesignPreview>) -> Div {
    let state = &preview.prompt_input;
    let stop = cx.processor(|this, (), _, cx| {
        this.prompt_input.streaming = false;
        cx.notify();
    });
    let attach = cx.processor(|this, (), _, cx| {
        let number = this.prompt_input.attachments.len() + 1;
        this.prompt_input.attachments.push(PromptAttachment::new(
            format!("a{number}"),
            format!("file-{number}.ts"),
        ));
        cx.notify();
    });
    div()
        .flex()
        .flex_col()
        .child(
            PromptInput::new(
                "preview-tier3-prompt",
                "Message Acme Agent",
                state.value.clone(),
            )
            .placeholder("Ask anything…")
            .models([
                PromptOption::new("fast", "Fast"),
                PromptOption::new("pro", "Pro"),
            ])
            .model(state.model.clone())
            .attachments(state.attachments.clone())
            .streaming(state.streaming)
            .on_change(cx.listener(|this, value: &SharedString, _, cx| {
                this.prompt_input.value = value.clone();
                cx.notify();
            }))
            .on_submit(cx.listener(|this, value: &SharedString, _, cx| {
                this.prompt_input.note = format!("Sent: {value}").into();
                this.prompt_input.value = SharedString::default();
                this.prompt_input.streaming = true;
                cx.notify();
            }))
            .on_stop(move |window, cx| stop((), window, cx))
            .on_model_change(cx.listener(|this, model: &SharedString, _, cx| {
                this.prompt_input.model = model.clone();
                cx.notify();
            }))
            .on_attach(move |window, cx| attach((), window, cx))
            .on_remove_attachment(cx.listener(|this, id: &SharedString, _, cx| {
                this.prompt_input
                    .attachments
                    .retain(|attachment| attachment.id != *id);
                cx.notify();
            }))
            .on_trigger({
                let preview = cx.weak_entity();
                move |trigger, query, _, cx| {
                    let note = format!("Looking for {trigger}{query}").into();
                    let _ = preview.update(cx, |this, cx| {
                        this.prompt_input.note = note;
                        cx.notify();
                    });
                }
            }),
        )
        .child(
            text(state.note.clone())
                .variant(TextVariant::Footnote)
                .tone(TextTone::Secondary),
        )
}
