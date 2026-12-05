//! A labelled deck of slides with logical previous and next controls.

use crate::components::{ButtonVariant, ControlSize, icon_button};
use crate::controls::focus_handle;
use crate::direction::{DirectionalExt as _, along_line_key, direction};
use crate::labels::labels;
use crate::theme::{color, palette, theme};
use acme_tokens::Icon;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnyElement, App, ElementId, InteractiveElement as _, IntoElement, KeyDownEvent,
    ParentElement as _, Refineable as _, RenderOnce, Role, SharedString,
    StatefulInteractiveElement as _, StyleRefinement, Styled, Window, div, px,
};
use std::rc::Rc;

pub struct CarouselItem {
    id: SharedString,
    label: SharedString,
    content: AnyElement,
}
impl CarouselItem {
    pub fn new(
        id: impl Into<SharedString>,
        label: impl Into<SharedString>,
        content: impl IntoElement,
    ) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            content: content.into_any_element(),
        }
    }
}
type Handler = Rc<dyn Fn(&usize, &mut Window, &mut App)>;
#[derive(IntoElement)]
pub struct Carousel {
    id: ElementId,
    label: SharedString,
    items: Vec<CarouselItem>,
    index: Option<usize>,
    wrap: bool,
    show_controls: bool,
    show_indicators: bool,
    change: Option<Handler>,
    style: StyleRefinement,
}
impl Carousel {
    pub fn new(
        id: impl Into<ElementId>,
        label: impl Into<SharedString>,
        items: Vec<CarouselItem>,
    ) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            items,
            index: None,
            wrap: false,
            show_controls: true,
            show_indicators: true,
            change: None,
            style: StyleRefinement::default(),
        }
    }
    pub const fn index(mut self, index: usize) -> Self {
        self.index = Some(index);
        self
    }
    pub const fn looping(mut self, enabled: bool) -> Self {
        self.wrap = enabled;
        self
    }
    pub const fn show_controls(mut self, enabled: bool) -> Self {
        self.show_controls = enabled;
        self
    }
    pub const fn show_indicators(mut self, enabled: bool) -> Self {
        self.show_indicators = enabled;
        self
    }
    pub fn on_index_change(
        mut self,
        change: impl Fn(&usize, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.change = Some(Rc::new(change));
        self
    }
}
impl Styled for Carousel {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}
impl RenderOnce for Carousel {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let names = labels(cx);
        let own = window.use_keyed_state(self.id.clone(), cx, |_, _| 0usize);
        let count = self.items.len();
        let last = count.saturating_sub(1);
        let index = self.index.unwrap_or_else(|| *own.read(cx)).min(last);
        let prev = if index == 0 && self.wrap {
            last
        } else {
            index.saturating_sub(1)
        };
        let next = if index == last && self.wrap {
            0
        } else {
            (index + 1).min(last)
        };
        let choose = Rc::new(move |target: usize, window: &mut Window, cx: &mut App| {
            if target == index || count == 0 {
                return;
            }
            if self.index.is_none() {
                own.update(cx, |v, cx| {
                    *v = target;
                    cx.notify();
                });
            }
            if let Some(change) = &self.change {
                change(&target, window, cx);
            }
        });
        let mut root = div()
            .id(self.id.clone())
            .role(Role::Group)
            .aria_label(self.label)
            .flex()
            .flex_col()
            .gap(px(t.space.s2))
            .text_color(color(c.carousel_text))
            .bg(color(c.carousel_background));
        let mut dots = div().flex().flex_row_in(dir).justify_center();
        for (i, item) in self.items.into_iter().enumerate() {
            if i == index {
                root = root.child(
                    div()
                        .id((self.id.clone(), "slide"))
                        .role(Role::Group)
                        .aria_label(item.label.clone())
                        .child(item.content),
                );
            }
            if self.show_indicators {
                let id: ElementId = (self.id.clone(), item.id).into();
                let f = focus_handle(&id, window, cx);
                let choose = choose.clone();
                dots = dots.child(
                    div()
                        .id(id)
                        .role(Role::Button)
                        .aria_label(item.label)
                        .aria_selected(i == index)
                        .track_focus(&f.clone().tab_stop(true))
                        .flex()
                        .items_center()
                        .justify_center()
                        .size(px(t.pointer.control_sm))
                        .when(f.is_focused(window), |el| {
                            el.border(px(t.focus.width))
                                .border_color(color(c.border_focus))
                        })
                        .child(
                            div()
                                .size(px(t.space.s2))
                                .rounded_full()
                                .border(px(t.border.width_thin))
                                .border_color(color(c.carousel_inactive))
                                .when(i == index, |el| el.bg(color(c.carousel_active))),
                        )
                        .on_key_down({
                            let choose = choose.clone();
                            move |e: &KeyDownEvent, window, cx| {
                                let k = &e.keystroke;
                                if k.modifiers.alt || k.modifiers.control || k.modifiers.platform {
                                    return;
                                }
                                let to = match along_line_key(&k.key, dir) {
                                    "left" => prev,
                                    "right" => next,
                                    "home" => 0,
                                    "end" => last,
                                    "space" | "enter" => i,
                                    _ => return,
                                };
                                choose(to, window, cx);
                                cx.stop_propagation();
                            }
                        })
                        .on_click(move |_, window, cx| choose(i, window, cx)),
                );
            }
        }
        if self.show_controls {
            let mut controls = div()
                .flex()
                .flex_row_in(dir)
                .justify_center()
                .gap(px(t.space.s1));
            for (part, label, glyph, target) in [
                (
                    "previous",
                    names.previous_slide,
                    if dir.is_rtl() {
                        Icon::ChevronRight
                    } else {
                        Icon::ChevronLeft
                    },
                    prev,
                ),
                (
                    "next",
                    names.next_slide,
                    if dir.is_rtl() {
                        Icon::ChevronLeft
                    } else {
                        Icon::ChevronRight
                    },
                    next,
                ),
            ] {
                let choose = choose.clone();
                controls = controls.child(
                    icon_button((self.id.clone(), part), glyph, label)
                        .control_size(ControlSize::Sm)
                        .variant(ButtonVariant::Ghost)
                        .disabled(target == index)
                        .on_click(move |_, window, cx| choose(target, window, cx)),
                );
            }
            root = root.child(controls);
        }
        if self.show_indicators {
            root = root.child(dots);
        }
        root.style().refine(&self.style);
        root
    }
}
