//! Wraps an input control with attached leading and/or trailing text addons inside a shared border.

use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnyElement, App, ElementId, InteractiveElement as _, IntoElement, ParentElement,
    Refineable as _, RenderOnce, SharedString, StyleRefinement, Styled, Window, div, px,
};

use crate::DirectionalExt as _;
use crate::TypographyExt as _;
use crate::color;
use crate::direction;
use crate::palette;
use crate::theme;

#[derive(IntoElement)]
pub struct InputGroup {
    id: ElementId,
    start_addon: Option<SharedString>,
    end_addon: Option<SharedString>,
    disabled: bool,
    invalid: bool,
    children: Vec<AnyElement>,
    style: StyleRefinement,
}

impl InputGroup {
    pub fn new(id: impl Into<ElementId>) -> Self {
        Self {
            id: id.into(),
            start_addon: None,
            end_addon: None,
            disabled: false,
            invalid: false,
            children: Vec::new(),
            style: StyleRefinement::default(),
        }
    }

    pub fn start_addon(mut self, addon: impl Into<SharedString>) -> Self {
        self.start_addon = Some(addon.into());
        self
    }

    pub fn end_addon(mut self, addon: impl Into<SharedString>) -> Self {
        self.end_addon = Some(addon.into());
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub const fn invalid(mut self, invalid: bool) -> Self {
        self.invalid = invalid;
        self
    }
}

impl ParentElement for InputGroup {
    fn extend(&mut self, elements: impl IntoIterator<Item = AnyElement>) {
        self.children.extend(elements);
    }
}

impl Styled for InputGroup {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for InputGroup {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let colors = palette(cx);
        let dir = direction(cx);

        let border_color = if self.invalid {
            colors.field_border_invalid
        } else {
            colors.field_border
        };
        let bg = if self.disabled {
            colors.background_disabled
        } else {
            colors.field_background
        };
        let addon_text = if self.disabled {
            colors.text_disabled
        } else {
            colors.text_secondary
        };

        let mut root = div()
            .id(self.id)
            .flex()
            .flex_row_in(dir)
            .items_stretch()
            .rounded(px(t.radius.md))
            .border_1()
            .border_color(color(border_color))
            .bg(color(bg))
            .overflow_hidden()
            .when_some(self.start_addon, |el, addon| {
                el.child(
                    div()
                        .flex_none()
                        .flex()
                        .items_center()
                        .px(px(t.space.s3))
                        .bg(color(colors.background_surface))
                        .border_r_1()
                        .border_color(color(colors.border_default))
                        .typography(t.typography.detail)
                        .text_color(color(addon_text))
                        .child(addon),
                )
            })
            .child(
                div()
                    .flex_1()
                    .min_w_0()
                    .flex()
                    .items_center()
                    .children(self.children),
            )
            .when_some(self.end_addon, |el, addon| {
                el.child(
                    div()
                        .flex_none()
                        .flex()
                        .items_center()
                        .px(px(t.space.s3))
                        .bg(color(colors.background_surface))
                        .border_l_1()
                        .border_color(color(colors.border_default))
                        .typography(t.typography.detail)
                        .text_color(color(addon_text))
                        .child(addon),
                )
            });

        root.style().refine(&self.style);
        root
    }
}
