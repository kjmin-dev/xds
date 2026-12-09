//! Unified form control wrapper with label, required marker, description, and error text.

use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnyElement, App, ElementId, InteractiveElement as _, IntoElement, ParentElement,
    Refineable as _, RenderOnce, Role, SharedString, StatefulInteractiveElement as _,
    StyleRefinement, Styled, Window, div, px,
};

use crate::theme::{TypographyExt as _, color, palette, theme};

#[derive(IntoElement)]
pub struct FormField {
    id: ElementId,
    label: SharedString,
    description: Option<SharedString>,
    error: Option<SharedString>,
    required: bool,
    disabled: bool,
    children: Vec<AnyElement>,
    style: StyleRefinement,
}

impl FormField {
    pub fn new(id: impl Into<ElementId>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            description: None,
            error: None,
            required: false,
            disabled: false,
            children: Vec::new(),
            style: StyleRefinement::default(),
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = label.into();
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

    pub const fn required(mut self, required: bool) -> Self {
        self.required = required;
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }
}

impl ParentElement for FormField {
    fn extend(&mut self, elements: impl IntoIterator<Item = AnyElement>) {
        self.children.extend(elements);
    }
}

impl Styled for FormField {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for FormField {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);

        let mut root = div()
            .id(self.id)
            .role(Role::Group)
            .aria_label(self.label.clone())
            .flex()
            .flex_col()
            .gap(px(t.space.s1))
            .when(self.disabled, |el| el.opacity(0.6))
            .child(
                div()
                    .flex()
                    .items_center()
                    .gap(px(t.space.s1))
                    .child(
                        div()
                            .typography(t.typography.label)
                            .text_color(color(c.text_primary))
                            .child(self.label),
                    )
                    .when(self.required, |el| {
                        el.child(
                            div()
                                .typography(t.typography.label)
                                .text_color(color(c.status_danger))
                                .child("*"),
                        )
                    }),
            )
            .child(div().flex().flex_col().children(self.children))
            .when_some(
                self.description.filter(|_| self.error.is_none()),
                |el, desc| {
                    el.child(
                        div()
                            .typography(t.typography.detail)
                            .text_color(color(c.text_secondary))
                            .child(desc),
                    )
                },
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
