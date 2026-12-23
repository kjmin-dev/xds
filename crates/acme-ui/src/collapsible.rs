//! Lightweight single-region disclosure toggled by a header button.

use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::base::AccordionTrigger;
use gpui_kit::component::ThemeStyled as _;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnyElement, App, ElementId, InteractiveElement as _, IntoElement, MouseButton, ParentElement,
    Refineable as _, RenderOnce, SharedString, StatefulInteractiveElement as _, StyleRefinement,
    Styled, Window, div, px,
};

use crate::controls::focus_handle;
use crate::controls::{IconSize, icon};
use crate::direction::DirectionalExt as _;
use crate::direction::direction;
use crate::theme::{TypographyExt as _, color, palette, theme};

type OpenChangeHandler = Rc<dyn Fn(bool, &mut Window, &mut App)>;

/// A titled part whose content its header, a button, opens and closes. It does so by itself,
/// from `default_open`, unless it is given `open`.
#[derive(IntoElement)]
pub struct Collapsible {
    id: ElementId,
    title: SharedString,
    open: Option<bool>,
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
            open: None,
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
        self.open = Some(open);
        self
    }

    pub const fn default_open(mut self, default_open: bool) -> Self {
        self.default_open = default_open;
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
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let disabled = self.disabled;
        let own = window.use_keyed_state((self.id.clone(), "open"), cx, |_, _| self.default_open);
        let controlled = self.open.is_some();
        let is_open = self.open.unwrap_or_else(|| *own.read(cx));
        let on_open_change = self.on_open_change;
        let trigger_id: ElementId = (self.id.clone(), "trigger").into();
        let focus = focus_handle(&trigger_id, window, cx);
        let focused = !disabled && focus.is_focused(window);

        let trigger = AccordionTrigger::new(trigger_id)
            .open(is_open)
            .disabled(disabled)
            .aria_label(self.title.clone())
            .flex()
            .flex_row_in(dir)
            .text_start_in(dir)
            .items_center()
            .justify_between()
            .gap(px(t.space.s2))
            .px(px(t.space.s3))
            .py(px(t.space.s2))
            .min_h(px(t.pointer.control_md))
            .rounded(px(t.radius.md))
            .text_color(color(if disabled {
                c.text_secondary
            } else {
                c.text_primary
            }))
            .typography(t.typography.body_strong)
            .when(!disabled, |el| {
                el.track_focus(&focus.tab_index(0).tab_stop(true))
                    .cursor_pointer()
                    .hover(|row| row.bg(color(c.accordion_header_background_hover)))
                    .active(|row| row.bg(color(c.accordion_header_background_pressed)))
                    // As on a button, a press does not move the focus: the ring is for the keys.
                    .on_mouse_down(MouseButton::Left, |_, window, _| window.prevent_default())
                    .on_change(move |next, _, window, cx| {
                        if !controlled {
                            own.update(cx, |open, cx| {
                                *open = next;
                                cx.notify();
                            });
                        }
                        if let Some(cb) = &on_open_change {
                            cb(next, window, cx);
                        }
                    })
            })
            .when(focused, |el| el.focus_ring_style(window, cx))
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
