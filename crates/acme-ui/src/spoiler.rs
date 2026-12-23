//! Collapsible content block that clamps long text to a line budget with a Show more/less toggle.

use std::rc::Rc;

use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnyElement, App, ElementId, InteractiveElement as _, IntoElement, ParentElement,
    Refineable as _, RenderOnce, Role, SharedString, StatefulInteractiveElement as _,
    StyleRefinement, Styled, Window, div, px,
};

use crate::ButtonVariant;
use crate::ControlSize;
use crate::DirectionalExt as _;
use crate::button;
use crate::color;
use crate::direction;
use crate::labels;
use crate::palette;
use crate::theme;

type ExpandedChangeHandler = Rc<dyn Fn(bool, &mut Window, &mut App)>;

/// Truncates tall content to `max_lines` with a Show more / Show less toggle.
#[derive(IntoElement)]
pub struct Spoiler {
    id: ElementId,
    label: SharedString,
    max_lines: usize,
    expanded: Option<bool>,
    default_expanded: bool,
    expand_label: Option<SharedString>,
    collapse_label: Option<SharedString>,
    children: Vec<AnyElement>,
    on_expanded_change: Option<ExpandedChangeHandler>,
    style: StyleRefinement,
}

impl Spoiler {
    pub fn new(id: impl Into<ElementId>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            max_lines: 3,
            expanded: None,
            default_expanded: false,
            expand_label: None,
            collapse_label: None,
            children: Vec::new(),
            on_expanded_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn max_lines(mut self, max_lines: usize) -> Self {
        self.max_lines = max_lines;
        self
    }

    pub const fn expanded(mut self, expanded: bool) -> Self {
        self.expanded = Some(expanded);
        self
    }

    pub const fn default_expanded(mut self, default_expanded: bool) -> Self {
        self.default_expanded = default_expanded;
        self
    }

    pub fn expand_label(mut self, label: impl Into<SharedString>) -> Self {
        self.expand_label = Some(label.into());
        self
    }

    pub fn collapse_label(mut self, label: impl Into<SharedString>) -> Self {
        self.collapse_label = Some(label.into());
        self
    }

    pub fn on_expanded_change(
        mut self,
        handler: impl Fn(bool, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_expanded_change = Some(Rc::new(handler));
        self
    }
}

impl ParentElement for Spoiler {
    fn extend(&mut self, elements: impl IntoIterator<Item = AnyElement>) {
        self.children.extend(elements);
    }
}

impl Styled for Spoiler {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for Spoiler {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let lbl = labels(cx);

        let default_expanded = self.default_expanded;
        let own =
            window.use_keyed_state((self.id.clone(), "expanded"), cx, |_, _| default_expanded);
        let controlled = self.expanded.is_some();
        let is_expanded = self.expanded.unwrap_or_else(|| *own.read(cx));

        let toggle_label = if is_expanded {
            self.collapse_label.unwrap_or(lbl.show_less)
        } else {
            self.expand_label.unwrap_or(lbl.show_more)
        };

        let clamped_height = (self.max_lines.max(1) as f32) * t.typography.body.line_height_px();
        let on_change = self.on_expanded_change;

        let toggle = button((self.id.clone(), "toggle"), toggle_label)
            .variant(ButtonVariant::Ghost)
            .control_size(ControlSize::Sm)
            .on_click(move |_, window, cx| {
                let next = !is_expanded;
                if !controlled {
                    own.update(cx, |value, cx| {
                        *value = next;
                        cx.notify();
                    });
                }
                if let Some(cb) = &on_change {
                    cb(next, window, cx);
                }
            });

        let mut root = div()
            .id(self.id)
            .role(Role::Region)
            .aria_label(self.label)
            .flex()
            .flex_col()
            .items_start_in(direction(cx))
            .gap(px(t.space.s2))
            .child(
                div()
                    .w_full()
                    .text_color(color(c.text_primary))
                    .when(!is_expanded, |el| {
                        el.max_h(px(clamped_height)).overflow_hidden()
                    })
                    .children(self.children),
            )
            .child(toggle);

        root.style().refine(&self.style);
        root
    }
}
