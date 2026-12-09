//! Lightweight single-region disclosure toggled by a header button.

use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnyElement, App, ElementId, InteractiveElement as _, IntoElement, MouseButton, ParentElement,
    Refineable as _, RenderOnce, Role, SharedString, StatefulInteractiveElement as _,
    StyleRefinement, Styled, Window, div, px,
};

use crate::controls::{IconSize, icon};
use crate::theme::{TypographyExt as _, color, palette, theme};

type OpenChangeHandler = Rc<dyn Fn(bool, &mut Window, &mut App)>;

#[derive(IntoElement)]
pub struct Collapsible {
    id: ElementId,
    title: SharedString,
    open: bool,
    default_open: bool,
    disabled: bool,
    children: Vec<AnyElement>,
    on_open_change: Option<OpenChangeHandler>,
    style: StyleRefinement,
}

impl Collapsible {
    pub fn new(id: impl Into<ElementId>, title: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            title: title.into(),
            open: false,
            default_open: false,
            disabled: false,
            children: Vec::new(),
            on_open_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn title(mut self, title: impl Into<SharedString>) -> Self {
        self.title = title.into();
        self
    }

    pub const fn open(mut self, open: bool) -> Self {
        self.open = open;
        self
    }

    pub const fn default_open(mut self, default_open: bool) -> Self {
        self.default_open = default_open;
        self.open = default_open;
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub fn on_open_change(
        mut self,
        handler: impl Fn(bool, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_open_change = Some(Rc::new(handler));
        self
    }
}

impl ParentElement for Collapsible {
    fn extend(&mut self, elements: impl IntoIterator<Item = AnyElement>) {
        self.children.extend(elements);
    }
}

impl Styled for Collapsible {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for Collapsible {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let is_open = self.open;
        let disabled = self.disabled;
        let on_open_change = self.on_open_change;

        let trigger = div()
            .id((self.id.clone(), "trigger"))
            .role(Role::Button)
            .aria_label(self.title.clone())
            .flex()
            .items_center()
            .justify_between()
            .gap(px(t.space.s2))
            .px(px(t.space.s3))
            .py(px(t.space.s2))
            .min_h(px(t.pointer.control_md))
            .text_color(color(c.text_primary))
            .typography(t.typography.body_strong)
            .when(!disabled, |el| {
                el.cursor_pointer()
                    .on_mouse_down(MouseButton::Left, move |_, window, cx| {
                        if let Some(cb) = &on_open_change {
                            cb(!is_open, window, cx);
                        }
                    })
            })
            .child(self.title)
            .child(
                icon(if is_open {
                    tokens::Icon::ChevronUp
                } else {
                    tokens::Icon::ChevronDown
                })
                .icon_size(IconSize::Sm)
                .text_color(color(c.accordion_icon)),
            );

        let mut root = div()
            .id(self.id)
            .flex()
            .flex_col()
            .rounded(px(t.radius.md))
            .border(px(t.border.width_thin))
            .border_color(color(c.accordion_border))
            .bg(color(c.background_surface))
            .overflow_hidden()
            .child(trigger)
            .when(is_open, |el| {
                el.child(
                    div()
                        .border_t(px(t.border.width_thin))
                        .border_color(color(c.accordion_border))
                        .p(px(t.space.s3))
                        .children(self.children),
                )
            });
        root.style().refine(&self.style);
        root
    }
}
