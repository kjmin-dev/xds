//! What the tier's overlays and guided flows share: a layer over the page that keeps the
//! keyboard focus, controls that keep it while they are made again, and the springs.

use std::rc::Rc;

use nsh_core::element::after_render;
use nsh_core::prelude::*;

use crate::theme::{motion_tokens, reduced_motion};

/// A layer over the whole window while `open` holds, with `content` in it. The platform keeps
/// the keyboard and the screen reader inside it, and gives the focus back as it goes. `cancel`
/// hears Escape and the back gesture: the caller owns `open`, and closes it there.
pub(super) fn layer(
    open: impl Fn() -> bool + 'static,
    cancel: Rc<dyn Fn()>,
    content: impl Fn() -> AnyElement + 'static,
) -> AnyElement {
    when(open, move || {
        let cancel = cancel.clone();
        nsh_core::element::modal()
            .animation(if reduced_motion() {
                ModalAnimation::None
            } else {
                ModalAnimation::Fade
            })
            // Its points are then the page's own, on Android too.
            .status_bar_translucent(true)
            // The app decides: it goes when `open` says so.
            .close_on_escape(false)
            .on_cancel(move || cancel())
            .child(content())
    })
    .into_element()
}

/// Which way the keyboard focus goes from a control that turned disabled.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum Beside {
    Before,
    After,
}

/// Gives the keyboard focus to the control in `slot`, or to the next one where it takes none.
pub(super) fn focus_in(slot: ElementRef) {
    slot.focus_past(None, true);
}

/// A control that `draw` makes again as what it reads changes, with the keyboard focus kept: a
/// builder takes values, so a step's button is a new one when it turns disabled or changes its
/// words. `disabled` says whether the new one takes no focus, which then goes to the control
/// `beside` it.
pub(super) fn kept(
    slot: ElementRef,
    beside: Beside,
    disabled: impl Fn() -> bool + 'static,
    draw: impl Fn() -> AnyElement + 'static,
) -> View {
    let within = signal(false);
    slot.on_focus_in(move || within.set(true));
    slot.on_focus_out(move || within.set(false));
    view().element_ref(&slot).child(dynamic(move || {
        // Read before the old control goes and takes the focus with it.
        if within.get_untracked() {
            let forward = beside == Beside::After || !disabled();
            after_render(move || slot.focus_past(None, forward));
        }
        draw()
    }))
}

/// Moves `value` to `to` on the theme's spring, or at once where motion is reduced.
pub(super) fn settle(value: AnimatedValue, to: f32) {
    if reduced_motion() {
        value.set(to);
        return;
    }
    let motion = motion_tokens();
    value.spring(
        to,
        Spring::from_stiffness(motion.spring_default_stiffness)
            .damping_ratio(motion.spring_default_damping),
    );
}
