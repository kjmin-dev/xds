//! Grouping bar for related action controls with horizontal or vertical orientation.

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

/// Layout axis for [`Toolbar`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum ToolbarOrientation {
    #[default]
    Horizontal,
    Vertical,
}

/// Accessible toolbar container for grouping related action buttons and controls.
#[derive(IntoElement)]
pub struct Toolbar {
    id: ElementId,
    label: SharedString,
    orientation: ToolbarOrientation,
    children: Vec<AnyElement>,
    style: StyleRefinement,
}

impl Toolbar {
    pub fn new(id: impl Into<ElementId>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            orientation: ToolbarOrientation::default(),
            children: Vec::new(),
            style: StyleRefinement::default(),
        }
    }

    pub const fn orientation(mut self, orientation: ToolbarOrientation) -> Self {
        self.orientation = orientation;
        self
    }
}

impl ParentElement for Toolbar {
    fn extend(&mut self, elements: impl IntoIterator<Item = AnyElement>) {
        self.children.extend(elements);
    }
}

impl Styled for Toolbar {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for Toolbar {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);

        let mut root = div()
            .id(self.id)
            .role(Role::Toolbar)
            .aria_label(self.label)
            .flex()
            .map(|el| match self.orientation {
                ToolbarOrientation::Horizontal => el.flex_row_in(dir).items_center(),
                ToolbarOrientation::Vertical => el.flex_col().items_start(),
            })
            .gap(px(t.space.s1))
            .p(px(t.space.s1))
            .rounded(px(t.radius.md))
            .border(px(t.border.width_thin))
            .border_color(color(c.border_default))
            .bg(color(c.background_surface))
            .children(self.children);

        root.style().refine(&self.style);
        root
    }
}
