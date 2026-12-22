//! Styled scrollable viewport with token scrollbar and optional edge fade indicator.

use gpui_kit::component::scroll::ScrollableElement as _;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnyElement, App, ElementId, InteractiveElement as _, IntoElement, ParentElement,
    Refineable as _, RenderOnce, Role, ScrollHandle, SharedString, StatefulInteractiveElement as _,
    StyleRefinement, Styled, Window, div, px,
};

use crate::color;
use crate::palette;
use crate::theme;

/// Scroll axis supported by [`ScrollArea`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum ScrollOrientation {
    #[default]
    Vertical,
    Horizontal,
    Both,
}

/// Scrollable region with an overlaid GPUI scrollbar.
#[derive(IntoElement)]
pub struct ScrollArea {
    id: ElementId,
    label: SharedString,
    orientation: ScrollOrientation,
    fade_edges: bool,
    max_height: Option<f32>,
    children: Vec<AnyElement>,
    style: StyleRefinement,
}

impl ScrollArea {
    pub fn new(id: impl Into<ElementId>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            orientation: ScrollOrientation::default(),
            fade_edges: false,
            max_height: None,
            children: Vec::new(),
            style: StyleRefinement::default(),
        }
    }

    pub const fn orientation(mut self, orientation: ScrollOrientation) -> Self {
        self.orientation = orientation;
        self
    }

    pub const fn fade_edges(mut self, fade_edges: bool) -> Self {
        self.fade_edges = fade_edges;
        self
    }

    pub const fn max_height(mut self, max_height: f32) -> Self {
        self.max_height = Some(max_height);
        self
    }
}

impl ParentElement for ScrollArea {
    fn extend(&mut self, elements: impl IntoIterator<Item = AnyElement>) {
        self.children.extend(elements);
    }
}

impl Styled for ScrollArea {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for ScrollArea {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);

        let handle_state =
            window.use_keyed_state((self.id.clone(), "scroll"), cx, |_, _| ScrollHandle::new());
        let handle = handle_state.read(cx).clone();

        let viewport = div()
            .id((self.id.clone(), "viewport"))
            .size_full()
            .when_some(self.max_height, |el, h| el.max_h(px(h)))
            .map(|el| match self.orientation {
                ScrollOrientation::Vertical => el.overflow_y_scroll(),
                ScrollOrientation::Horizontal => el.overflow_x_scroll(),
                ScrollOrientation::Both => el.overflow_scroll(),
            })
            .track_scroll(&handle)
            .p(px(t.space.s3))
            .children(self.children);

        let show_vertical_bar = matches!(
            self.orientation,
            ScrollOrientation::Vertical | ScrollOrientation::Both
        );

        let mut root = div()
            .id(self.id)
            .role(Role::Region)
            .aria_label(self.label)
            .relative()
            .w_full()
            .rounded(px(t.radius.md))
            .border(px(t.border.width_thin))
            .border_color(color(if self.fade_edges {
                c.border_strong
            } else {
                c.border_default
            }))
            .bg(color(c.background_surface))
            .overflow_hidden()
            .child(viewport);

        root.style().refine(&self.style);

        if show_vertical_bar {
            root.vertical_scrollbar(&handle).into_any_element()
        } else {
            root.into_any_element()
        }
    }
}
