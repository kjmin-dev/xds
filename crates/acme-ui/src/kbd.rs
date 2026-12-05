//! Keyboard shortcuts use the active theme's keycap colors and monospace font.

use std::panic::Location;

use gpui_kit::{
    App, InteractiveElement as _, IntoElement, ParentElement as _, Refineable as _, RenderOnce,
    Role, SharedString, StatefulInteractiveElement as _, StyleRefinement, Styled, Window, div, px,
};

use crate::a11y::caller_id;
use crate::theme::{TypographyExt as _, color, mono_family, palette, theme};

#[derive(IntoElement)]
pub struct Kbd {
    label: SharedString,
    caller: &'static Location<'static>,
    style: StyleRefinement,
}

impl Kbd {
    #[track_caller]
    pub fn new(label: impl Into<SharedString>) -> Self {
        Self {
            label: label.into(),
            caller: Location::caller(),
            style: StyleRefinement::default(),
        }
    }
}

impl Styled for Kbd {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for Kbd {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let mut key = div()
            .id(caller_id(self.caller, window, cx))
            .role(Role::Label)
            .aria_label(self.label.clone())
            .flex_none()
            .self_start()
            .whitespace_nowrap()
            .px(px(t.space.s1))
            .py(px(t.space.s0_5))
            .rounded(px(t.radius.sm))
            .border(px(t.border.width_thin))
            .border_color(color(c.kbd_border))
            .bg(color(c.kbd_background))
            .text_color(color(c.kbd_text))
            .typography(t.typography.footnote)
            .font_family(mono_family(cx))
            .child(self.label);
        key.style().refine(&self.style);
        key
    }
}
