//! Dialog: one that confirms, and one that must be answered.

use gpui_kit::component::input::InputState;
use gpui_kit::{AppContext as _, Context, Div, Entity, ParentElement as _, Window};

use crate::ButtonVariant;
use crate::ControlSize;
use crate::Dialog;
use crate::TextField;
use crate::button;

use super::DesignPreview;
use super::Look;
use super::labelled;
use super::section;

/// Which dialog is open, and the name typed in the second.
pub(super) struct State {
    /// Open from the start for a script that asks for the dialog.
    pub(super) confirming: bool,
    asking: bool,
    copy_name: Entity<InputState>,
}

impl State {
    pub(super) fn new(window: &mut Window, cx: &mut Context<DesignPreview>) -> Self {
        Self {
            confirming: false,
            asking: false,
            copy_name: cx
                .new(|cx| InputState::new(window, cx).default_value("Weekly report, my copy")),
        }
    }
}

pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    let Look {
        t, dir, secondary, ..
    } = look;
    let state = &preview.dialog;
    let delete_dialog = Dialog::new("delete-dialog", "Delete the weekly report?")
        .open(state.confirming)
        .description(
            "The report and its 12 comments are removed for everyone. This cannot be undone.",
        )
        .on_close(cx.listener(|this, (): &(), _, cx| {
            this.dialog.confirming = false;
            cx.notify();
        }))
        .action(
            button("delete-cancel", "Cancel")
                .variant(ButtonVariant::Secondary)
                .control_size(ControlSize::Md)
                .on_click(cx.listener(|this, _, _, cx| {
                    this.dialog.confirming = false;
                    cx.notify();
                })),
        )
        .action(
            button("delete-confirm", "Delete")
                .variant(ButtonVariant::Danger)
                .control_size(ControlSize::Md)
                .on_click(cx.listener(|this, _, _, cx| {
                    this.dialog.confirming = false;
                    cx.notify();
                })),
        );
    let question_dialog = Dialog::new("question-dialog", "Keep the changes?")
        .open(state.asking)
        .dismissible(false)
        .description("You edited the report in another window.")
        .on_close(cx.listener(|this, (): &(), _, cx| {
            this.dialog.asking = false;
            cx.notify();
        }))
        .action(
            button("question-discard", "Discard")
                .variant(ButtonVariant::Secondary)
                .control_size(ControlSize::Md)
                .on_click(cx.listener(|this, _, _, cx| {
                    this.dialog.asking = false;
                    cx.notify();
                })),
        )
        .action(
            button("question-keep", "Keep")
                .variant(ButtonVariant::Primary)
                .control_size(ControlSize::Md)
                .on_click(cx.listener(|this, _, _, cx| {
                    this.dialog.asking = false;
                    cx.notify();
                })),
        )
        .child(TextField::new("Name of the copy", &state.copy_name));

    section("Dialog", t)
        .child(
            labelled("dialog", secondary, t, dir)
                .child(
                    button("open-delete-dialog", "Delete the report")
                        .variant(ButtonVariant::Danger)
                        .control_size(ControlSize::Md)
                        .on_click(cx.listener(|this, _, _, cx| {
                            this.dialog.confirming = true;
                            cx.notify();
                        })),
                )
                .child(
                    button("open-question-dialog", "A question that must be answered")
                        .variant(ButtonVariant::Secondary)
                        .control_size(ControlSize::Md)
                        .on_click(cx.listener(|this, _, _, cx| {
                            this.dialog.asking = true;
                            cx.notify();
                        })),
                ),
        )
        .child(delete_dialog)
        .child(question_dialog)
}
