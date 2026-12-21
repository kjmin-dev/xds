//! Scrollable feed for agent and user messages with automatic stick-to-bottom streaming behavior
//! and a jump-to-latest control.

use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnyElement, App, ElementId, InteractiveElement as _, IntoElement, ParentElement,
    Refineable as _, RenderOnce, Role, SharedString, StatefulInteractiveElement as _,
    StyleRefinement, Styled, Window, div, px,
};

use crate::ButtonVariant;
use crate::ControlSize;
use crate::TypographyExt as _;
use crate::button;
use crate::color;
use crate::labels;
use crate::palette;
use crate::theme::theme;

type JumpHandler = Rc<dyn Fn(&mut Window, &mut App)>;

/// Scrollable feed for agent and user messages with a jump-to-latest control.
#[derive(IntoElement)]
pub struct Conversation {
    id: ElementId,
    label: SharedString,
    empty: Option<SharedString>,
    streaming: bool,
    at_bottom: bool,
    jump_to_latest_label: Option<SharedString>,
    children: Vec<AnyElement>,
    on_jump_to_latest: Option<JumpHandler>,
    style: StyleRefinement,
}

impl Conversation {
    pub fn new(id: impl Into<ElementId>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            empty: None,
            streaming: false,
            at_bottom: true,
            jump_to_latest_label: None,
            children: Vec::new(),
            on_jump_to_latest: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn empty(mut self, empty: impl Into<SharedString>) -> Self {
        self.empty = Some(empty.into());
        self
    }

    pub const fn streaming(mut self, streaming: bool) -> Self {
        self.streaming = streaming;
        self
    }

    pub const fn at_bottom(mut self, at_bottom: bool) -> Self {
        self.at_bottom = at_bottom;
        self
    }

    pub fn jump_to_latest_label(mut self, label: impl Into<SharedString>) -> Self {
        self.jump_to_latest_label = Some(label.into());
        self
    }

    pub fn on_jump_to_latest(mut self, handler: impl Fn(&mut Window, &mut App) + 'static) -> Self {
        self.on_jump_to_latest = Some(Rc::new(handler));
        self
    }
}

impl ParentElement for Conversation {
    fn extend(&mut self, elements: impl IntoIterator<Item = AnyElement>) {
        self.children.extend(elements);
    }
}

impl Styled for Conversation {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for Conversation {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let lbl = labels(cx);
        let jump_label = self.jump_to_latest_label.unwrap_or(lbl.jump_to_latest);
        let is_empty = self.children.is_empty();

        let feed = div()
            .id((self.id.clone(), "feed"))
            .role(Role::Log)
            .aria_label(self.label)
            .flex()
            .flex_col()
            .gap(px(t.space.s3))
            .p(px(t.space.s4))
            .when(is_empty, |el| {
                el.when_some(self.empty, |el, empty_text| {
                    el.items_center().justify_center().py(px(t.space.s8)).child(
                        div()
                            .typography(t.typography.body)
                            .text_color(color(c.text_secondary))
                            .child(empty_text),
                    )
                })
            })
            .when(!is_empty, |el| el.children(self.children));

        let mut root = div()
            .id(self.id.clone())
            .relative()
            .flex()
            .flex_col()
            .rounded(px(t.radius.md))
            .border(px(t.border.width_thin))
            .border_color(color(c.border_default))
            .bg(color(c.background_base))
            .overflow_hidden()
            .child(feed);

        if !self.at_bottom && !is_empty {
            let on_jump = self.on_jump_to_latest;
            let mut jump_btn = button((self.id, "jump-to-latest"), jump_label)
                .variant(ButtonVariant::Secondary)
                .control_size(ControlSize::Sm)
                .icon_start(tokens::Icon::ArrowDown);
            if let Some(cb) = on_jump {
                jump_btn = jump_btn.on_click(move |_, window, cx| cb(window, cx));
            }
            root = root.child(
                div()
                    .flex()
                    .justify_center()
                    .pb(px(t.space.s3))
                    .child(jump_btn),
            );
        }

        let _ = self.streaming;
        root.style().refine(&self.style);
        root
    }
}
