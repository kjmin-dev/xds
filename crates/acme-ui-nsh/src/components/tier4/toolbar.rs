//! The bar of a [`Toolbar`], one stop of the keyboard.

use nsh_core::geometry::Axis;
use nsh_core::prelude::*;

use super::{Toolbar, ToolbarOrientation};
use crate::a11y::apply_style;
use crate::theme::{theme, token_color};

impl IntoElement for Toolbar {
    fn into_element(self) -> AnyElement {
        let t = theme();
        // The library's buttons, toggles, switches, checkboxes and the triggers of its popups
        // join NSH's toolbar by themselves wherever they are in it: it holds the one stop of
        // Tab and moves it with the arrows, and a text field keeps its keys.
        let bar = nsh_base::toolbar().accessibility_label(Some(self.label));
        let bar = match self.orientation {
            ToolbarOrientation::Horizontal => bar
                .axis(Axis::Horizontal)
                .flex_row()
                .flex_wrap()
                .items_center(),
            ToolbarOrientation::Vertical => bar.axis(Axis::Vertical).flex_col().items_stretch(),
        }
        .gap(px(t.space.s2))
        .p(px(t.space.s2))
        .rounded(px(t.radius.md))
        .bg(token_color(|c| c.background_surface))
        .border_1()
        .border_color(token_color(|c| c.border_default))
        .children(self.children);
        apply_style(bar, self.style).into_element()
    }
}
