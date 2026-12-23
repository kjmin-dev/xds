//! The scroll views of a [`ScrollArea`], and where their content fades.

use nsh_core::FadingEdge;
use nsh_core::prelude::*;

use super::{ScrollArea, ScrollOrientation};
use crate::a11y::apply_style;
use crate::theme::{reduced_motion, theme, token_color};

/// How far an arrow key goes.
const KEY_STEP: f32 = 40.0;

/// A scroll view along one axis, which the arrows move while the area has the keyboard focus.
fn along(
    horizontal: bool,
    fade_edges: bool,
    focused: Signal<bool>,
    content: impl IntoElement,
) -> Scroll {
    let length = theme().space.s6;
    let port = element_ref();
    let seen = stored((0.0_f32, 0.0_f32));
    watch_scroll(
        move || port.node(),
        move |event: &ScrollEvent| {
            let (offset, content, viewport) = if horizontal {
                (event.offset.x, event.content_size.width, event.size.width)
            } else {
                (event.offset.y, event.content_size.height, event.size.height)
            };
            seen.replace((offset.0, (content.0 - viewport.0).max(0.0)));
        },
    );
    effect(move || {
        if !focused.get() {
            return;
        }
        let keys = if horizontal {
            [("left", -KEY_STEP), ("right", KEY_STEP)]
        } else {
            [("up", -KEY_STEP), ("down", KEY_STEP)]
        };
        for (key, by) in keys {
            on_key_with(
                key,
                KeyOptions {
                    repeat: true,
                    for_focus: true,
                    ..KeyOptions::default()
                },
                move |_| {
                    let (offset, end) = seen.get();
                    port.scroll_to_offset(px((offset + by).clamp(0.0, end)), !reduced_motion());
                },
            );
        }
    });
    let view = scroll()
        .element_ref(&port)
        .w_full()
        // An end fades as far as there is content beyond it, so one it has reached does not.
        .fading_edge_length(move || {
            if fade_edges {
                FadingEdge::both(px(length))
            } else {
                FadingEdge::default()
            }
        })
        .child(content);
    if horizontal { view.horizontal() } else { view }
}

impl IntoElement for ScrollArea {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let focused = signal(false);
        let gap = px(t.space.s2);
        let fade = self.fade_edges;
        let content = view().p(gap).gap(gap);
        let content = match self.orientation {
            ScrollOrientation::Horizontal => content.flex_row(),
            ScrollOrientation::Vertical | ScrollOrientation::Both => content.flex_col(),
        }
        .children(self.children);
        let mut port = match self.orientation {
            ScrollOrientation::Vertical => along(false, fade, focused, content),
            ScrollOrientation::Horizontal => along(true, fade, focused, content),
            ScrollOrientation::Both => {
                along(false, fade, focused, along(true, fade, focused, content))
            }
        };
        if let Some(max_h) = self.max_height {
            port = port.max_h(px(max_h));
        }
        let port = port
            .role(AccessibilityRole::Region)
            .label(self.label)
            .focusable(true)
            .on_focus(move || focused.set(true))
            .on_blur(move || focused.set(false))
            .rounded(px(t.radius.md))
            .bg(token_color(|c| c.background_surface))
            .border_1()
            .border_color(token_color(|c| c.border_default))
            .focus_visible(|st| st.border_color(token_color(|c| c.border_focus)));
        apply_style(port, self.style).into_element()
    }
}
