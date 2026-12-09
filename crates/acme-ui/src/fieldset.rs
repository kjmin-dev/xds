//! Semantic group of related form controls with legend, description, and error state.

use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnyElement, App, ElementId, InteractiveElement as _, IntoElement, ParentElement,
    Refineable as _, RenderOnce, Role, SharedString, StatefulInteractiveElement as _,
    StyleRefinement, Styled, Window, div, px,
};

use crate::theme::{TypographyExt as _, color, palette, theme};

#[derive(IntoElement)]
pub struct Fieldset {
    id: ElementId,
    legend: SharedString,
    description: Option<SharedString>,
    error: Option<SharedString>,
    disabled: bool,
    children: Vec<AnyElement>,
    style: StyleRefinement,
}

impl Fieldset {
    pub fn new(id: impl Into<ElementId>, legend: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            legend: legend.into(),
            description: None,
            error: None,
            disabled: false,
            children: Vec::new(),
            style: StyleRefinement::default(),
        }
    }

    pub fn legend(mut self, legend: impl Into<SharedString>) -> Self {
        self.legend = legend.into();
        self
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    pub fn error(mut self, error: impl Into<SharedString>) -> Self {
        self.error = Some(error.into());
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }
}

impl ParentElement for Fieldset {
    fn extend(&mut self, elements: impl IntoIterator<Item = AnyElement>) {
        self.children.extend(elements);
    }
}

impl Styled for Fieldset {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for Fieldset {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let border_col = if self.error.is_some() {
            c.field_border_invalid
        } else {
            c.border_default
        };

        let mut root = div()
            .id(self.id)
            .role(Role::Group)
            .aria_label(self.legend.clone())
            .flex()
            .flex_col()
            .gap(px(t.space.s3))
            .p(px(t.space.s4))
            .rounded(px(t.radius.md))
            .border(px(t.border.width_thin))
            .border_color(color(border_col))
            .when(self.disabled, |el| el.opacity(0.6))
            .child(
                div()
                    .typography(t.typography.body_strong)
                    .text_color(color(c.text_primary))
                    .child(self.legend),
            )
            .when_some(self.description, |el, desc| {
                el.child(
                    div()
                        .typography(t.typography.detail)
                        .text_color(color(c.text_secondary))
                        .child(desc),
                )
            })
            .child(
                div()
                    .flex()
                    .flex_col()
                    .gap(px(t.space.s3))
                    .children(self.children),
            )
            .when_some(self.error, |el, err| {
                el.child(
                    div()
                        .typography(t.typography.detail)
                        .text_color(color(c.status_danger))
                        .child(err),
                )
            });
        root.style().refine(&self.style);
        root
    }
}
