//! What a dialog, a drawer, a lightbox and a tour have in common: a layer over the window that
//! keeps the focus and the pointer from what is behind it.

use gpui_kit::base::FocusTrapElement as _;
use gpui_kit::base::actions::Cancel;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnyElement, App, Div, ElementId, FocusHandle, InteractiveElement as _, IntoElement as _,
    MouseButton, ParentElement as _, Role, SharedString, Stateful, StatefulInteractiveElement as _,
    Styled as _, WeakFocusHandle, Window, anchored, deferred, div, point, px,
};

use crate::a11y::{NodeFlags, a11y_flags};
use crate::overlays::CloseHandler;

/// Where the focus was before a modal layer took it, kept from frame to frame. One that leaves
/// the view while open gives the focus back as one that closes does.
struct ModalFocus {
    handle: FocusHandle,
    previous: Option<WeakFocusHandle>,
    open: bool,
}

/// The focus of the layer kept under `id`, given to it as it opens. As it closes, the focus goes
/// back to where it was.
pub(crate) fn modal_focus(
    id: &ElementId,
    open: bool,
    window: &mut Window,
    cx: &mut App,
) -> FocusHandle {
    let focus = window.use_keyed_state(id.clone(), cx, |window, cx| {
        cx.on_release_in(window, |focus: &mut ModalFocus, window, cx| {
            if focus.open
                && let Some(previous) = focus.previous.take().and_then(|handle| handle.upgrade())
            {
                previous.focus(window, cx);
            }
        })
        .detach();
        ModalFocus {
            handle: cx.focus_handle(),
            previous: None,
            open: false,
        }
    });
    focus.update(cx, |focus, cx| {
        if open && !focus.open {
            focus.previous = window.focused(cx).map(|handle| handle.downgrade());
            focus.handle.focus(window, cx);
        } else if !open && focus.open {
            // Back to where it was; and off the layer in any case, which is gone.
            match focus.previous.take().and_then(|handle| handle.upgrade()) {
                Some(previous) => previous.focus(window, cx),
                None => window.blur(cx),
            }
        }
        focus.open = open;
        focus.handle.clone()
    })
}

/// A layer over the whole window, which holds what is drawn on it and nothing else: the focus
/// stays inside, and no press or scroll reaches what is behind.
pub(crate) struct ModalLayer {
    pub(crate) id: ElementId,
    pub(crate) label: SharedString,
    /// From [`modal_focus`] with the same id.
    pub(crate) focus: FocusHandle,
    /// What dims the window.
    pub(crate) scrim: AnyElement,
    pub(crate) on_press_outside: Option<CloseHandler>,
    pub(crate) on_escape: Option<CloseHandler>,
}

impl ModalLayer {
    /// `fill` puts the surface on the layer, which is as large as the window.
    pub(crate) fn draw(
        self,
        window: &Window,
        fill: impl FnOnce(Stateful<Div>) -> Stateful<Div>,
    ) -> AnyElement {
        let on_press_outside = self.on_press_outside;
        let scrim = div()
            .absolute()
            .inset_0()
            // What is behind does not scroll under the pointer.
            .occlude()
            .on_any_mouse_down(move |event, window, cx| {
                cx.stop_propagation();
                if event.button == MouseButton::Left
                    && let Some(on_press_outside) = &on_press_outside
                {
                    on_press_outside(&(), window, cx);
                }
            })
            .child(self.scrim);
        let viewport = window.viewport_size();
        let host = div()
            .id((self.id.clone(), "host"))
            .absolute()
            .top_0()
            .left_0()
            .w(viewport.width)
            .h(viewport.height)
            .role(Role::Dialog)
            .aria_label(self.label)
            .track_focus(&self.focus)
            .when_some(self.on_escape, |host, on_escape| {
                host.key_context("Dialog")
                    .on_action(move |_: &Cancel, window, cx| on_escape(&(), window, cx))
            })
            .child(scrim);
        let host = fill(host).focus_trap((self.id, "trap"), &self.focus);
        deferred(
            anchored()
                .position(point(px(0.0), px(0.0)))
                .child(a11y_flags(
                    host,
                    NodeFlags {
                        modal: true,
                        ..NodeFlags::default()
                    },
                )),
        )
        .with_priority(10)
        .into_any_element()
    }
}
