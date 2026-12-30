//! Toast: a toast with an action, and a queue that shows toasts one at a time.

use std::time::Duration;

use gpui_kit::{Context, Div, ParentElement as _, Styled as _};

use crate::ButtonVariant;
use crate::ControlSize;
use crate::QueuedToast;
use crate::TextVariant;
use crate::Toast;
use crate::ToastQueue;
use crate::ToastTone;
use crate::button;
use crate::color;
use crate::queue_toast;
use crate::text;

use super::DesignPreview;
use super::Look;
use super::PreviewOverlay;
use super::labelled;
use super::section;

/// The reports the Toast section's queue archives at once, one toast each.
const REPORTS: [&str; 3] = ["weekly", "monthly", "yearly"];

const TONES: [(&str, ToastTone); 4] = [
    ("info", ToastTone::Info),
    ("success", ToastTone::Success),
    ("warning", ToastTone::Warning),
    ("danger", ToastTone::Danger),
];

/// Whether the toast is open and what its action undid, and the queue's toasts.
pub(super) struct State {
    /// Open from the start for a script that asks for the toast.
    pub(super) open: bool,
    tone: ToastTone,
    draft_deleted: bool,
    /// The toasts the queue shows in turn, and how many reports have been archived.
    queued: Vec<QueuedToast>,
    archived: u64,
}

impl Default for State {
    fn default() -> Self {
        Self {
            open: false,
            tone: ToastTone::Neutral,
            draft_deleted: true,
            queued: Vec::new(),
            archived: 0,
        }
    }
}

pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    let Look {
        t, dir, secondary, ..
    } = look;
    let state = &preview.toast;
    let toast = Toast::new("draft-toast", "The draft was deleted.")
        .open(state.open)
        .tone(state.tone)
        .on_close(cx.listener(|this, (): &(), _, cx| {
            this.toast.open = false;
            cx.notify();
        }))
        .action(
            "Undo",
            cx.listener(|this, _, _, cx| {
                this.toast.draft_deleted = false;
                cx.notify();
            }),
        )
        // A script keeps it, so its capture does not race the timer.
        .duration(if preview.overlay == Some(PreviewOverlay::Toast) {
            Duration::ZERO
        } else {
            t.motion.duration_toast
        });

    section("Toast", t)
        .child(
            labelled("toast", secondary, t, dir)
                .child(
                    button("show-toast", "Delete a draft")
                        .variant(ButtonVariant::Secondary)
                        .control_size(ControlSize::Md)
                        .on_click(cx.listener(|this, _, _, cx| {
                            this.toast.draft_deleted = true;
                            this.toast.tone = ToastTone::Neutral;
                            this.toast.open = true;
                            cx.notify();
                        })),
                )
                .children(TONES.map(|(label, tone)| {
                    button(label, label)
                        .control_size(ControlSize::Sm)
                        .on_click(cx.listener(move |this, _, _, cx| {
                            this.toast.tone = tone;
                            this.toast.open = true;
                            cx.notify();
                        }))
                }))
                .child(
                    text(if state.draft_deleted {
                        "The draft is deleted."
                    } else {
                        "The draft is back."
                    })
                    .variant(TextVariant::Detail)
                    .text_color(color(secondary)),
                ),
        )
        .child(
            labelled("queue", secondary, t, dir)
                .child(
                    button("archive-reports", "Archive three reports")
                        .variant(ButtonVariant::Secondary)
                        .control_size(ControlSize::Md)
                        .on_click(cx.listener(|this, _, _, cx| {
                            let state = &mut this.toast;
                            for report in REPORTS {
                                let toast = QueuedToast::new(
                                    state.archived,
                                    format!("The {report} report is archived."),
                                )
                                .tone(ToastTone::Success);
                                queue_toast(&mut state.queued, toast);
                                state.archived += 1;
                            }
                            cx.notify();
                        })),
                )
                .child(
                    text(if state.queued.is_empty() {
                        "Nothing to show.".to_owned()
                    } else {
                        format!("{} to show, one at a time.", state.queued.len())
                    })
                    .variant(TextVariant::Detail)
                    .text_color(color(secondary)),
                ),
        )
        .child(toast)
        .child(
            ToastQueue::new("report-toasts", state.queued.clone()).on_close(cx.listener(
                |this, id: &u64, _, cx| {
                    this.toast.queued.retain(|toast| toast.id() != *id);
                    cx.notify();
                },
            )),
        )
}
