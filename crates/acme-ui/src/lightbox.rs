//! Modal media viewer with item counter, navigation, zoom toggle, and caption.

use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, ElementId, InteractiveElement as _, IntoElement, ParentElement as _, Refineable as _,
    RenderOnce, Role, SharedString, StatefulInteractiveElement as _, StyleRefinement, Styled,
    Window, div, px,
};

use crate::ButtonVariant;
use crate::ControlSize;
use crate::DirectionalExt as _;
use crate::IconSize;
use crate::TypographyExt as _;
use crate::color;
use crate::direction;
use crate::icon;
use crate::icon_button;
use crate::labels;
use crate::palette;
use crate::theme;

/// One media item shown in a [`Lightbox`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LightboxItem {
    pub id: SharedString,
    pub src: Option<SharedString>,
    pub alt: SharedString,
    pub caption: Option<SharedString>,
}

impl LightboxItem {
    pub fn new(id: impl Into<SharedString>, alt: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            src: None,
            alt: alt.into(),
            caption: None,
        }
    }

    pub fn src(mut self, src: impl Into<SharedString>) -> Self {
        self.src = Some(src.into());
        self
    }

    pub fn caption(mut self, caption: impl Into<SharedString>) -> Self {
        self.caption = Some(caption.into());
        self
    }
}

type IndexChangeHandler = Rc<dyn Fn(usize, &mut Window, &mut App)>;
type OpenChangeHandler = Rc<dyn Fn(bool, &mut Window, &mut App)>;

/// Modal media viewer for inspecting a sequence of images or visual items.
#[derive(IntoElement)]
pub struct Lightbox {
    id: ElementId,
    open: bool,
    items: Vec<LightboxItem>,
    index: usize,
    close_label: Option<SharedString>,
    previous_label: Option<SharedString>,
    next_label: Option<SharedString>,
    on_index_change: Option<IndexChangeHandler>,
    on_open_change: Option<OpenChangeHandler>,
    style: StyleRefinement,
}

impl Lightbox {
    pub fn new(
        id: impl Into<ElementId>,
        open: bool,
        items: impl IntoIterator<Item = LightboxItem>,
    ) -> Self {
        Self {
            id: id.into(),
            open,
            items: items.into_iter().collect(),
            index: 0,
            close_label: None,
            previous_label: None,
            next_label: None,
            on_index_change: None,
            on_open_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn index(mut self, index: usize) -> Self {
        self.index = index;
        self
    }

    pub fn close_label(mut self, label: impl Into<SharedString>) -> Self {
        self.close_label = Some(label.into());
        self
    }

    pub fn previous_label(mut self, label: impl Into<SharedString>) -> Self {
        self.previous_label = Some(label.into());
        self
    }

    pub fn next_label(mut self, label: impl Into<SharedString>) -> Self {
        self.next_label = Some(label.into());
        self
    }

    pub fn on_index_change(
        mut self,
        handler: impl Fn(usize, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_index_change = Some(Rc::new(handler));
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

impl Styled for Lightbox {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for Lightbox {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        if !self.open || self.items.is_empty() {
            return div().id(self.id);
        }

        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let lbl = labels(cx);

        let zoomed_state = window.use_keyed_state((self.id.clone(), "zoomed"), cx, |_, _| false);
        let zoomed = *zoomed_state.read(cx);

        let total = self.items.len();
        let active = self.index.min(total - 1);
        let item = &self.items[active];

        let close_text = self.close_label.unwrap_or(lbl.close);
        let prev_text = self.previous_label.unwrap_or(lbl.previous_slide);
        let next_text = self.next_label.unwrap_or(lbl.next_slide);
        let zoom_text = lbl.zoom;

        let on_prev = self.on_index_change.clone();
        let on_next = self.on_index_change;
        let on_close = self.on_open_change;

        let zoom_btn = icon_button((self.id.clone(), "zoom"), tokens::Icon::Maximize, zoom_text)
            .variant(ButtonVariant::Ghost)
            .control_size(ControlSize::Sm)
            .on_click(move |_, _, cx| {
                zoomed_state.update(cx, |value, cx| {
                    *value = !*value;
                    cx.notify();
                });
            });

        let mut close_btn = icon_button((self.id.clone(), "close"), tokens::Icon::X, close_text)
            .variant(ButtonVariant::Ghost)
            .control_size(ControlSize::Sm);
        if let Some(cb) = on_close {
            close_btn = close_btn.on_click(move |_, window, cx| {
                cb(false, window, cx);
            });
        }

        let mut prev_btn = icon_button(
            (self.id.clone(), "prev"),
            tokens::Icon::ChevronLeft,
            prev_text,
        )
        .variant(ButtonVariant::Secondary)
        .control_size(ControlSize::Sm)
        .disabled(active == 0);
        if active > 0
            && let Some(cb) = on_prev
        {
            prev_btn = prev_btn.on_click(move |_, window, cx| {
                cb(active - 1, window, cx);
            });
        }

        let mut next_btn = icon_button(
            (self.id.clone(), "next"),
            tokens::Icon::ChevronRight,
            next_text,
        )
        .variant(ButtonVariant::Secondary)
        .control_size(ControlSize::Sm)
        .disabled(active + 1 >= total);
        if active + 1 < total
            && let Some(cb) = on_next
        {
            next_btn = next_btn.on_click(move |_, window, cx| {
                cb(active + 1, window, cx);
            });
        }

        let stage_height = if zoomed { 300.0 } else { 200.0 };

        let mut root = div()
            .id(self.id)
            .role(Role::Dialog)
            .aria_label(item.alt.clone())
            .flex()
            .flex_col()
            .gap(px(t.space.s3))
            .p(px(t.space.s4))
            .rounded(px(t.radius.lg))
            .border(px(t.border.width_thin))
            .border_color(color(c.border_default))
            .bg(color(c.background_surface))
            .child(
                div()
                    .flex()
                    .flex_row_in(dir)
                    .items_center()
                    .justify_between()
                    .child(
                        div()
                            .typography(t.typography.footnote)
                            .text_color(color(c.text_secondary))
                            .child(format!("{} / {total}", active + 1)),
                    )
                    .child(
                        div()
                            .flex()
                            .flex_row_in(dir)
                            .items_center()
                            .gap(px(t.space.s1))
                            .child(zoom_btn)
                            .child(close_btn),
                    ),
            )
            .child(
                div()
                    .flex()
                    .flex_row_in(dir)
                    .items_center()
                    .gap(px(t.space.s3))
                    .child(prev_btn)
                    .child(
                        div()
                            .flex_1()
                            .min_h(px(stage_height))
                            .rounded(px(t.radius.md))
                            .bg(color(c.background_base))
                            .p(px(t.space.s4))
                            .flex()
                            .flex_col()
                            .items_center()
                            .justify_center()
                            .gap(px(t.space.s2))
                            .child(
                                icon(tokens::Icon::Image)
                                    .icon_size(IconSize::Lg)
                                    .text_color(color(c.text_secondary)),
                            )
                            .child(
                                div()
                                    .typography(t.typography.body_strong)
                                    .text_color(color(c.text_primary))
                                    .child(item.alt.clone()),
                            )
                            .when_some(item.src.clone(), |el, src| {
                                el.child(
                                    div()
                                        .typography(t.typography.footnote)
                                        .text_color(color(c.text_secondary))
                                        .child(src),
                                )
                            }),
                    )
                    .child(next_btn),
            )
            .when_some(item.caption.clone(), |el, caption| {
                el.child(
                    div()
                        .typography(t.typography.detail)
                        .text_color(color(c.text_secondary))
                        .child(caption),
                )
            });

        root.style().refine(&self.style);
        root
    }
}
