//! The toast queue: shows an app's toasts one at a time, in their order.

use std::rc::Rc;
use std::time::Duration;

use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, ClickEvent, ElementId, IntoElement, Refineable as _, RenderOnce, SharedString,
    StyleRefinement, Styled, Task, Window,
};

use crate::controls::ClickHandler;
use crate::overlays::Toast;
use crate::overlays::ToastTone;
use crate::theme::theme;

type ToastHandler = Rc<dyn Fn(&u64, &mut Window, &mut App)>;

/// A toast in a [`ToastQueue`]: what a [`Toast`] shows, with the id the queue reports it by.
#[derive(Clone)]
pub struct QueuedToast {
    id: u64,
    message: SharedString,
    tone: ToastTone,
    action: Option<(SharedString, ClickHandler)>,
    duration: Option<Duration>,
}

impl QueuedToast {
    /// A toast named `id` to the app, in the queue's `on_close`.
    pub fn new(id: u64, message: impl Into<SharedString>) -> Self {
        Self {
            id,
            message: message.into(),
            tone: ToastTone::Neutral,
            action: None,
            duration: None,
        }
    }

    /// What it reports, as a [`Toast`]'s `tone`.
    pub const fn tone(mut self, tone: ToastTone) -> Self {
        self.tone = tone;
        self
    }

    /// The id the queue reports the toast by.
    pub const fn id(&self) -> u64 {
        self.id
    }

    /// One thing to do about the message, such as "Undo". Choosing it also closes the toast.
    pub fn action(
        mut self,
        label: impl Into<SharedString>,
        handler: impl Fn(&ClickEvent, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.action = Some((label.into(), Rc::new(handler)));
        self
    }

    /// How long it stays once it shows. `motion.duration.toast` unless set; zero keeps it until
    /// the app takes it out.
    pub const fn duration(mut self, duration: Duration) -> Self {
        self.duration = Some(duration);
        self
    }
}

/// How many toasts wait behind the one shown. A toast says what just happened, and one that has
/// waited behind three others, for several seconds each, no longer does: [`queue_toast`] lets
/// the oldest that waits make way for a new one.
pub const TOAST_QUEUE_WAITING: usize = 3;

/// Adds `toast` at the end of `toasts`. The one shown, the first, stays; one that says what the
/// last to wait says takes that one's place, so a save repeated five times leaves one "Saved"
/// waiting, not five; and no more than [`TOAST_QUEUE_WAITING`] wait, the oldest making way. The
/// same as the web's.
pub fn queue_toast(toasts: &mut Vec<QueuedToast>, toast: QueuedToast) {
    if toasts.len() > 1
        && let Some(last) = toasts.last()
        && last.message == toast.message
    {
        toasts.pop();
    }
    toasts.push(toast);
    let over = toasts.len().saturating_sub(1 + TOAST_QUEUE_WAITING);
    toasts.drain(1..=over);
}

/// What a queue does next.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Step {
    /// The toast on screen is still the first: keep it.
    Keep,
    /// The app took out the toast on screen: close it.
    Close,
    /// Nothing is on screen and a toast waits: show it after the gap.
    Wait,
    Idle,
}

/// What a queue does next, given the first toast's id and the one on screen. A queue shows the
/// first toast; when the app takes that one out it closes, and the next comes
/// `motion.duration.normal` later, not at once: the time a toast takes to leave where it slides
/// away, so the two are never on screen together or read as one, a screen reader reads the next
/// out as a message of its own, and the next one's time starts afresh.
fn step(first: Option<u64>, visible: Option<u64>) -> Step {
    match (visible, first) {
        (Some(visible), first) if first == Some(visible) => Step::Keep,
        (Some(_), _) => Step::Close,
        (None, Some(_)) => Step::Wait,
        (None, None) => Step::Idle,
    }
}

/// The queue's state, kept from frame to frame.
#[derive(Default)]
struct QueueState {
    /// The id of the toast on screen.
    visible: Option<u64>,
    /// The first toast's id as of the last frame, which the gap shows when it ends.
    first: Option<u64>,
    gap: Option<Task<()>>,
}

/// Shows the app's toasts one at a time, in their order: the first of `toasts`, which stays for
/// its own duration or until its action is chosen, and then the next, `motion.duration.normal`
/// after the one before has gone. Add a toast with [`queue_toast`], which keeps at most three
/// waiting, and take one out in `on_close`. Put it where a single [`Toast`] would go; the app's
/// style goes on the surface of the toast shown.
#[derive(IntoElement)]
pub struct ToastQueue {
    id: ElementId,
    style: StyleRefinement,
    toasts: Vec<QueuedToast>,
    on_close: Option<ToastHandler>,
}

impl ToastQueue {
    /// The toasts to show, oldest first. The queue shows the first, and the rest wait their
    /// turn.
    pub fn new(id: impl Into<ElementId>, toasts: impl IntoIterator<Item = QueuedToast>) -> Self {
        Self {
            id: id.into(),
            style: StyleRefinement::default(),
            toasts: toasts.into_iter().collect(),
            on_close: None,
        }
    }

    /// Called with a toast's id when its time is up or its action was chosen. Take it out of
    /// the toasts in it. Takes a reference, like the handlers of GPUI Component, so
    /// `cx.listener` fits.
    pub fn on_close(mut self, handler: impl Fn(&u64, &mut Window, &mut App) + 'static) -> Self {
        self.on_close = Some(Rc::new(handler));
        self
    }
}

impl Styled for ToastQueue {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for ToastQueue {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let gap = theme(cx).motion.duration_normal;
        let state =
            window.use_keyed_state((self.id.clone(), "queue"), cx, |_, _| QueueState::default());
        let first = self.toasts.first().map(QueuedToast::id);
        let open = state.update(cx, |state, cx| {
            state.first = first;
            if step(first, state.visible) == Step::Close {
                state.visible = None;
            }
            match step(first, state.visible) {
                Step::Keep => return true,
                Step::Wait if state.gap.is_none() => {
                    state.gap = Some(cx.spawn_in(window, async move |state, cx| {
                        cx.background_executor().timer(gap).await;
                        let _ = state.update(cx, |state, cx| {
                            state.gap = None;
                            state.visible = state.first;
                            cx.notify();
                        });
                    }));
                }
                Step::Wait => {}
                Step::Close | Step::Idle => state.gap = None,
            }
            false
        });

        let shown = if open {
            self.toasts.into_iter().next()
        } else {
            None
        };
        let on_close = self.on_close;
        let toast_id: ElementId = match shown.as_ref() {
            Some(toast) => (self.id, format!("toast-{}", toast.id)).into(),
            None => (self.id, "toast").into(),
        };
        let mut toast = Toast::new(
            toast_id,
            shown.as_ref().map_or_default(|toast| toast.message.clone()),
        )
        .open(open)
        .tone(shown.as_ref().map_or_default(|toast| toast.tone))
        .when_some(
            shown.as_ref().and_then(|toast| toast.duration),
            Toast::duration,
        )
        .when_some(
            shown.as_ref().and_then(|toast| toast.action.clone()),
            |toast, (label, handler)| {
                toast.action(label, move |event, window, cx| handler(event, window, cx))
            },
        )
        .when_some(
            shown.as_ref().map(QueuedToast::id).zip(on_close),
            |toast, (id, on_close)| toast.on_close(move |(), window, cx| on_close(&id, window, cx)),
        );
        toast.style().refine(&self.style);
        toast
    }
}

#[cfg(test)]
mod tests {
    use super::{QueuedToast, Step, TOAST_QUEUE_WAITING, queue_toast, step};

    fn add(messages: &[&str]) -> Vec<QueuedToast> {
        let mut toasts = Vec::new();
        for (id, message) in (0..).zip(messages) {
            queue_toast(&mut toasts, QueuedToast::new(id, *message));
        }
        toasts
    }

    fn messages(toasts: &[QueuedToast]) -> Vec<&str> {
        toasts.iter().map(|toast| toast.message.as_ref()).collect()
    }

    #[test]
    fn a_toast_joins_the_end_behind_the_one_shown() {
        assert_eq!(
            messages(&add(&["Archived", "Moved"])),
            ["Archived", "Moved"]
        );
    }

    #[test]
    fn the_same_message_as_the_last_to_wait_takes_its_place_but_not_the_one_shown() {
        let toasts = add(&["Saved", "Saved", "Saved", "Saved"]);
        assert_eq!(messages(&toasts), ["Saved", "Saved"]);
        assert_eq!(toasts[1].id(), 3);
    }

    #[test]
    fn no_more_than_a_few_wait_and_the_oldest_makes_way() {
        let toasts = add(&["One", "Two", "Three", "Four", "Five"]);
        assert_eq!(toasts.len(), 1 + TOAST_QUEUE_WAITING);
        assert_eq!(messages(&toasts), ["One", "Three", "Four", "Five"]);
    }

    #[test]
    fn a_queue_closes_the_toast_the_app_took_out_then_waits() {
        assert_eq!(step(None, None), Step::Idle);
        assert_eq!(step(Some(1), None), Step::Wait);
        assert_eq!(step(Some(1), Some(1)), Step::Keep);
        assert_eq!(step(Some(2), Some(1)), Step::Close);
        assert_eq!(step(None, Some(1)), Step::Close);
    }
}
