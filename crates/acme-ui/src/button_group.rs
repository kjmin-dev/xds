//! Groups related buttons in a row or column with shared spacing or joined borders.

use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnyElement, App, ElementId, InteractiveElement as _, IntoElement, ParentElement,
    Refineable as _, RenderOnce, Role, SharedString, StatefulInteractiveElement as _,
    StyleRefinement, Styled, Window, div, px,
};

use crate::DirectionalExt as _;
use crate::color;
use crate::direction;
use crate::palette;
use crate::theme;

/// Layout axis of a [`ButtonGroup`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum ButtonGroupOrientation {
    #[default]
    Horizontal,
    Vertical,
}

#[derive(IntoElement)]
pub struct ButtonGroup {
    id: ElementId,
    label: Option<SharedString>,
    orientation: ButtonGroupOrientation,
    attached: bool,
    children: Vec<AnyElement>,
    style: StyleRefinement,
}

impl ButtonGroup {
    pub fn new(id: impl Into<ElementId>) -> Self {
        Self {
            id: id.into(),
            label: None,
            orientation: ButtonGroupOrientation::Horizontal,
            attached: false,
            children: Vec::new(),
            style: StyleRefinement::default(),
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub const fn orientation(mut self, orientation: ButtonGroupOrientation) -> Self {
        self.orientation = orientation;
        self
    }

    pub const fn attached(mut self, attached: bool) -> Self {
        self.attached = attached;
        self
    }
}

impl ParentElement for ButtonGroup {
    fn extend(&mut self, elements: impl IntoIterator<Item = AnyElement>) {
        self.children.extend(elements);
    }
}

impl Styled for ButtonGroup {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for ButtonGroup {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let colors = palette(cx);
        let dir = direction(cx);

        let mut root = div()
            .id(self.id)
            .role(Role::Group)
            .when_some(self.label, |el, label| el.aria_label(label))
            .flex()
            .map(|el| match self.orientation {
                ButtonGroupOrientation::Horizontal => el.flex_row_in(dir).items_center(),
                ButtonGroupOrientation::Vertical => el.flex_col().items_stretch(),
            })
            .when(self.attached, |el| {
                el.rounded(px(t.radius.md))
                    .border_1()
                    .border_color(color(colors.border_default))
                    .overflow_hidden()
            })
            .when(!self.attached, |el| el.gap(px(t.space.s2)))
            .children(self.children);

        root.style().refine(&self.style);
        root
    }
}
