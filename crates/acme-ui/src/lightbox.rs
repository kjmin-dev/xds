//! Modal media viewer with item counter, navigation, zoom toggle, and caption.

use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::base::ElementExt as _;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnimationExt as _, App, Bounds, ElementId, InteractiveElement as _, IntoElement, KeyDownEvent,
    ObjectFit, ParentElement as _, Pixels, Refineable as _, RenderOnce, Role, ScrollHandle,
    SharedString, StatefulInteractiveElement as _, StyleRefinement, Styled, StyledImage as _,
    Window, div, img, point, px,
};

use crate::ButtonVariant;
use crate::ControlSize;
use crate::DirectionalExt as _;
use crate::IconSize;
use crate::TextTone;
use crate::TextVariant;
use crate::color;
use crate::direction;
use crate::direction::{along_line, along_line_key};
use crate::icon;
use crate::icon_button;
use crate::labels;
use crate::modal::{ModalLayer, modal_focus};
use crate::overlays::{CloseHandler, entrance};
use crate::palette;
use crate::step_count::step_count;
use crate::text;
use crate::theme;

/// How much larger than the stage a zoomed image is drawn.
const ZOOM: f32 = 2.0;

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

/// Modal media viewer for inspecting a sequence of images or visual items. It covers the window
/// and keeps the focus; the arrow keys and the controls at its sides move between the items and
/// stop at the first and the last. While an image is zoomed, the arrow keys move over it instead.
/// It does not close itself: `open` decides, and
/// `on_open_change` says when Escape, the close button or a press outside asks for it.
///
/// An item's `src` is a URL, or the path of one of the app's assets.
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
        let open = self.open && !self.items.is_empty();
        let focus = modal_focus(&self.id, open, window, cx);
        if !open {
            return div().into_any_element();
        }

        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let lbl = labels(cx);

        let total = self.items.len();
        let active = self.index.min(total - 1);
        let item = &self.items[active];

        // Each item opens at its own size: its number is part of the name this is kept under.
        let zoom =
            window.use_keyed_state((self.id.clone(), format!("zoom-{active}")), cx, |_, _| {
                (false, ScrollHandle::new())
            });
        let (zoomed, scroll) = zoom.read(cx).clone();

        // The arrow keys move over a zoomed image, a line at a time.
        let (pan, line) = (scroll.clone(), px(t.space.s10));

        let go = {
            let (on_change, focus) = (self.on_index_change, focus.clone());
            move |to: usize, window: &mut Window, cx: &mut App| {
                let Some(on_change) = &on_change else {
                    return;
                };
                // The control that leads past an end is disabled there, and a disabled control
                // would lose the focus and with it the keys.
                if to == 0 || to + 1 == total {
                    focus.focus(window, cx);
                }
                on_change(to, window, cx);
            }
        };
        let on_close: Option<CloseHandler> = self.on_open_change.map(|on_open_change| {
            let handler: CloseHandler =
                Rc::new(move |(): &(), window: &mut Window, cx: &mut App| {
                    on_open_change(false, window, cx);
                });
            handler
        });

        let close = icon_button(
            (self.id.clone(), "close"),
            tokens::Icon::X,
            self.close_label.unwrap_or(lbl.close),
        )
        .variant(ButtonVariant::Ghost)
        .control_size(ControlSize::Md)
        .when_some(on_close.clone(), |close, on_close| {
            close.on_click(move |_, window, cx| on_close(&(), window, cx))
        });
        // A picture of nothing has nothing to look closer at.
        let zoom_in = item.src.is_some().then(|| {
            icon_button(
                (self.id.clone(), "zoom"),
                tokens::Icon::Maximize,
                lbl.zoom.clone(),
            )
            .variant(ButtonVariant::Ghost)
            .control_size(ControlSize::Md)
            .selected(zoomed)
            .on_click(move |_, _, cx| {
                zoom.update(cx, |(zoomed, _), cx| {
                    *zoomed = !*zoomed;
                    cx.notify();
                });
            })
        });
        let step = |part: &'static str, mark, label: SharedString, to: Option<usize>| {
            let go = go.clone();
            icon_button((self.id.clone(), part), along_line(mark, dir), label)
                .variant(ButtonVariant::Secondary)
                .control_size(ControlSize::Md)
                .disabled(to.is_none())
                .when_some(to, |button, to| {
                    button.on_click(move |_, window, cx| go(to, window, cx))
                })
        };
        let before = active.checked_sub(1);
        let after = Some(active + 1).filter(|&next| next < total);
        let previous = step(
            "prev",
            tokens::Icon::ChevronLeft,
            self.previous_label.unwrap_or(lbl.previous_slide),
            before,
        );
        let next = step(
            "next",
            tokens::Icon::ChevronRight,
            self.next_label.unwrap_or(lbl.next_slide),
            after,
        );

        let stage = div()
            .id((self.id.clone(), "stage"))
            .flex_1()
            .h_full()
            .min_w_0()
            .relative()
            .rounded(px(t.radius.md))
            .bg(color(c.background_base))
            .overflow_hidden()
            // Under the image, and what shows until it has loaded and when it fails.
            .child(
                div()
                    .absolute()
                    .inset_0()
                    .flex()
                    .flex_col()
                    .items_center()
                    .justify_center()
                    .gap(px(t.space.s2))
                    .p(px(t.space.s4))
                    .child(
                        icon(tokens::Icon::Image)
                            .icon_size(IconSize::Lg)
                            .text_color(color(c.text_secondary)),
                    )
                    .when(item.src.is_none(), |stage| {
                        stage.child(text(item.alt.clone()).tone(TextTone::Secondary))
                    }),
            )
            .children(item.src.clone().map(|src| {
                let picture = img(src)
                    .id((self.id.clone(), "image"))
                    .object_fit(ObjectFit::Contain);
                // GPUI's image is not in the accessibility tree, so its frame stands for it.
                let frame = div()
                    .id((self.id.clone(), format!("frame-{active}")))
                    .role(Role::Image)
                    .aria_label(item.alt.clone())
                    .absolute()
                    .inset_0();
                if !zoomed {
                    return frame.child(picture.size_full());
                }
                let state = window.use_keyed_state(
                    (self.id.clone(), format!("middle-{active}")),
                    cx,
                    |_, _| false,
                );
                frame
                    .overflow_scroll()
                    .track_scroll(&scroll)
                    .child(
                        div()
                            .flex_none()
                            .w(gpui_kit::relative(ZOOM))
                            .h(gpui_kit::relative(ZOOM))
                            .child(picture.size_full()),
                    )
                    // It opens on the middle of the image, as it is seen before.
                    .on_prepaint(move |_: Bounds<Pixels>, window, cx| {
                        let max = scroll.max_offset();
                        if !*state.read(cx) && max.y > px(0.0) {
                            state.update(cx, |placed, _| *placed = true);
                            scroll.set_offset(point(-max.x / 2.0, -max.y / 2.0));
                            window.request_animation_frame();
                        }
                    })
            }));

        let mut surface = div()
            .id((self.id.clone(), "surface"))
            .occlude()
            .size_full()
            .flex()
            .flex_col()
            .gap(px(t.space.s3))
            .p(px(t.space.s4))
            .rounded(px(t.radius.lg))
            .border(px(t.border.width_thin))
            .border_color(color(c.dialog_border))
            .bg(color(c.dialog_background))
            .child(
                div()
                    .flex()
                    .flex_none()
                    .flex_row_in(dir)
                    .items_center()
                    .justify_between()
                    .child(step_count((self.id.clone(), "count"), active, total, cx))
                    .child(
                        div()
                            .flex()
                            .flex_row_in(dir)
                            .items_center()
                            .gap(px(t.space.s1))
                            .children(zoom_in)
                            .child(close),
                    ),
            )
            .child(
                div()
                    .flex()
                    .flex_1()
                    .min_h_0()
                    .flex_row_in(dir)
                    .items_center()
                    .gap(px(t.space.s3))
                    .child(previous)
                    .child(stage)
                    .child(next),
            )
            .children(item.caption.clone().map(|caption| {
                div().flex_none().text_start_in(dir).child(
                    text(caption)
                        .variant(TextVariant::Detail)
                        .tone(TextTone::Secondary),
                )
            }));
        surface.style().refine(&self.style);
        let surface = surface.with_animation(
            (self.id.clone(), "surface"),
            entrance(t),
            |surface, fade| surface.opacity(fade),
        );
        let scrim = div().size_full().bg(color(c.scrim)).with_animation(
            (self.id.clone(), "scrim"),
            entrance(t),
            |scrim, fade| scrim.opacity(fade),
        );
        ModalLayer {
            id: self.id,
            label: item.alt.clone(),
            focus,
            scrim: scrim.into_any_element(),
            on_press_outside: on_close.clone(),
            on_escape: on_close,
        }
        .draw(window, |layer| {
            layer.p(px(t.space.s8)).child(surface).on_key_down(
                move |event: &KeyDownEvent, window, cx| {
                    if event.keystroke.modifiers.modified() {
                        return;
                    }
                    if zoomed {
                        let (at, max) = (pan.offset(), pan.max_offset());
                        let next = match event.keystroke.key.as_str() {
                            "left" => point(at.x + line, at.y),
                            "right" => point(at.x - line, at.y),
                            "up" => point(at.x, at.y + line),
                            "down" => point(at.x, at.y - line),
                            _ => return,
                        };
                        pan.set_offset(point(
                            next.x.clamp(-max.x.max(px(0.0)), px(0.0)),
                            next.y.clamp(-max.y.max(px(0.0)), px(0.0)),
                        ));
                        window.refresh();
                        cx.stop_propagation();
                        return;
                    }
                    let to = match along_line_key(&event.keystroke.key, dir) {
                        "left" => before,
                        "right" => after,
                        _ => return,
                    };
                    cx.stop_propagation();
                    if let Some(to) = to {
                        go(to, window, cx);
                    }
                },
            )
        })
    }
}
