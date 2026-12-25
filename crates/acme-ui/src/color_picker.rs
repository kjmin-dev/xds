//! An opaque sRGB field. The editable coordinates preserve hue while the color is gray.

use std::cell::Cell;
use std::rc::Rc;

use crate::base::ext::*;
use crate::components::{ButtonVariant, ControlSize, TextField, button};
use crate::controls::focus_handle;
use crate::direction::{DirectionalExt as _, along_line_key, direction};
use crate::labels::labels;
use crate::popover::Popover;
use crate::srgb::{Hsv, normalized};
use crate::theme::{TypographyExt as _, color, mono_family, palette, theme};
use gpui_kit::base::ElementExt as _;
use gpui_kit::component::ThemeStyled as _;
use gpui_kit::component::input::{InputEvent, InputState};
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, AppContext as _, Bounds, Context, DragMoveEvent, ElementId, Empty, Entity,
    InteractiveElement as _, IntoElement, KeyDownEvent, MouseButton, MouseDownEvent, MouseUpEvent,
    ParentElement as _, Pixels, Point, Refineable as _, Render, RenderOnce, Role, SharedString,
    StatefulInteractiveElement as _, StyleRefinement, Styled, Subscription, Window, accesskit, div,
    linear_color_stop, linear_gradient, px, relative, rgb, rgba,
};

type Handler = Rc<dyn Fn(&SharedString, &mut Window, &mut App)>;
#[derive(IntoElement)]
pub struct ColorPicker {
    id: ElementId,
    label: SharedString,
    value: Option<SharedString>,
    swatches: Vec<SharedString>,
    description: Option<SharedString>,
    error: Option<SharedString>,
    initial_open: bool,
    disabled: bool,
    change: Option<Handler>,
    commit: Option<Handler>,
    style: StyleRefinement,
}
impl ColorPicker {
    pub fn new(id: impl Into<ElementId>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            value: None,
            swatches: Vec::new(),
            description: None,
            error: None,
            initial_open: false,
            disabled: false,
            change: None,
            commit: None,
            style: StyleRefinement::default(),
        }
    }
    pub(crate) const fn initially_open(mut self, open: bool) -> Self {
        self.initial_open = open;
        self
    }
    pub fn value(mut self, value: impl Into<SharedString>) -> Self {
        self.value = Some(value.into());
        self
    }
    pub fn swatches(mut self, swatches: Vec<SharedString>) -> Self {
        self.swatches = swatches;
        self
    }
    pub fn description(mut self, value: impl Into<SharedString>) -> Self {
        self.description = Some(value.into());
        self
    }
    pub fn error(mut self, value: impl Into<SharedString>) -> Self {
        self.error = Some(value.into());
        self
    }
    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }
    pub fn on_change(mut self, f: impl Fn(&SharedString, &mut Window, &mut App) + 'static) -> Self {
        self.change = Some(Rc::new(f));
        self
    }
    pub fn on_commit(mut self, f: impl Fn(&SharedString, &mut Window, &mut App) + 'static) -> Self {
        self.commit = Some(Rc::new(f));
        self
    }
}
impl Styled for ColorPicker {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}
struct State {
    hsv: Hsv,
    open: bool,
    disabled: bool,
    dragging: Option<bool>,
    input: Entity<InputState>,
    change: Option<Handler>,
    commit: Option<Handler>,
    _subscription: Subscription,
}
impl State {
    fn sync_input(&self, window: &mut Window, cx: &mut Context<Self>) {
        let hex = self.hsv.hex();
        if self.input.read(cx).value().as_ref() != hex {
            self.input
                .update(cx, |input, cx| input.set_value(hex, window, cx));
        }
    }
    fn change(&mut self, next: Hsv, finish: bool, window: &mut Window, cx: &mut Context<Self>) {
        if self.disabled {
            return;
        }
        let old = self.hsv.hex();
        self.hsv = next;
        let hex: SharedString = next.hex().into();
        self.sync_input(window, cx);
        if hex.as_ref() != old
            && let Some(f) = &self.change
        {
            f(&hex, window, cx);
        }
        if finish && let Some(f) = &self.commit {
            f(&hex, window, cx);
        }
        cx.notify();
    }
    fn finish_text(&mut self, window: &mut Window, cx: &mut Context<Self>) {
        if let Some(hex) = normalized(&self.input.read(cx).value())
            && hex != self.hsv.hex()
        {
            self.change(Hsv::from_hex(&hex), true, window, cx);
        } else {
            self.sync_input(window, cx);
        }
    }
    fn point(
        &mut self,
        hue: bool,
        p: Point<Pixels>,
        bounds: Bounds<Pixels>,
        finish: bool,
        window: &mut Window,
        cx: &mut Context<Self>,
    ) {
        if bounds.size.width <= px(0.) || bounds.size.height <= px(0.) {
            return;
        }
        let x = f64::from(((p.x - bounds.left()) / bounds.size.width).clamp(0., 1.));
        let x = if direction(cx).is_rtl() { 1. - x } else { x };
        let y = f64::from(((p.y - bounds.top()) / bounds.size.height).clamp(0., 1.));
        self.change(
            if hue {
                Hsv {
                    h: x * 360.,
                    ..self.hsv
                }
            } else {
                Hsv {
                    s: x,
                    v: 1. - y,
                    ..self.hsv
                }
            },
            finish,
            window,
            cx,
        );
    }
}
/// A press that has left its area or its hue strip, by that part's id. GPUI sends the moves of
/// a drag wherever the pointer is, and the moves of a hover only over the part.
#[derive(Clone)]
struct Reach(ElementId);
impl Render for Reach {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        Empty
    }
}

fn tint(hsv: Hsv) -> gpui_kit::Rgba {
    rgb(u32::from_str_radix(&hsv.hex()[1..], 16).unwrap_or_default())
}

fn area(
    id: ElementId,
    label: SharedString,
    hue: bool,
    state: &Entity<State>,
    window: &mut Window,
    cx: &mut App,
) -> impl IntoElement {
    let t = theme(cx);
    let colors = palette(cx);
    let hsv = state.read(cx).hsv;
    let dir = direction(cx);
    let focus = focus_handle(&(id.clone(), "focus").into(), window, cx);
    let bounds = window
        .use_keyed_state((id.clone(), "bounds"), cx, |_, _| {
            Rc::new(Cell::new(Bounds::default()))
        })
        .read(cx)
        .clone();
    let channel = if hue { hsv.h / 360. } else { hsv.s };
    let mut pad = div()
        .id(id.clone())
        .relative()
        .overflow_hidden()
        .w_full()
        .h(px(if hue {
            t.pointer.control_sm
        } else {
            t.space.s12 * 3.
        }))
        .flex_none()
        .role(Role::Slider)
        .aria_label(label)
        .aria_value(hsv.hex())
        .aria_numeric_value(if hue { hsv.h } else { hsv.s * 100. })
        .aria_min_numeric_value(0.)
        .aria_max_numeric_value(if hue { 360. } else { 100. })
        .track_focus(&focus.clone().tab_stop(true))
        .border(px(if focus.is_focused(window) {
            t.focus.width
        } else {
            t.border.width_thin
        }))
        .border_color(color(if focus.is_focused(window) {
            colors.color_picker_focus
        } else {
            colors.color_picker_border
        }))
        .on_prepaint({
            let bounds = bounds.clone();
            move |rect, _, _| bounds.set(rect)
        })
        .on_mouse_down(
            MouseButton::Left,
            window.listener_for(state, {
                let bounds = bounds.clone();
                move |state, event: &MouseDownEvent, window, cx| {
                    focus.focus(window, cx);
                    state.dragging = Some(hue);
                    state.point(hue, event.position, bounds.get(), false, window, cx);
                }
            }),
        )
        .on_drag(Reach(id.clone()), |reach, _, _, cx| {
            cx.new(|_| reach.clone())
        })
        .on_drag_move(window.listener_for(
            state,
            move |state, event: &DragMoveEvent<Reach>, window, cx| {
                if event.drag(cx).0 == id && state.dragging == Some(hue) {
                    state.point(hue, event.event.position, event.bounds, false, window, cx);
                }
            },
        ))
        .on_key_down(
            window.listener_for(state, move |state, event: &KeyDownEvent, window, cx| {
                let key = &event.keystroke;
                if key.modifiers.control || key.modifiers.alt || key.modifiers.platform {
                    return;
                }
                let step = if key.modifiers.shift { 10. } else { 1. };
                let (x, y) = match along_line_key(&key.key, dir) {
                    "right" => (step, 0.),
                    "left" => (-step, 0.),
                    "up" => (0., step),
                    "down" => (0., -step),
                    _ => return,
                };
                let h = state.hsv;
                state.change(
                    if hue {
                        Hsv {
                            h: (h.h + x + y).clamp(0., 360.),
                            ..h
                        }
                    } else {
                        Hsv {
                            s: (h.s + x / 100.).clamp(0., 1.),
                            v: (h.v + y / 100.).clamp(0., 1.),
                            ..h
                        }
                    },
                    true,
                    window,
                    cx,
                );
                cx.stop_propagation();
            }),
        );
    let finish = move |state: &mut State,
                       event: &MouseUpEvent,
                       window: &mut Window,
                       cx: &mut Context<State>| {
        if state.dragging == Some(hue) {
            state.dragging = None;
            state.point(hue, event.position, bounds.get(), true, window, cx);
        }
    };
    pad = pad
        .on_mouse_up(
            MouseButton::Left,
            window.listener_for(state, finish.clone()),
        )
        .on_mouse_up_out(MouseButton::Left, window.listener_for(state, finish));
    let angle = if dir.is_rtl() { 270. } else { 90. };
    if hue {
        let mut strip = div().absolute().inset_0().flex().flex_row_in(dir);
        for i in 0..6 {
            strip = strip.child(div().flex_1().h_full().bg(linear_gradient(
                angle,
                linear_color_stop(
                    tint(Hsv {
                        h: f64::from(i) * 60.,
                        s: 1.,
                        v: 1.,
                    }),
                    0.,
                ),
                linear_color_stop(
                    tint(Hsv {
                        h: f64::from(i + 1) * 60.,
                        s: 1.,
                        v: 1.,
                    }),
                    1.,
                ),
            )));
        }
        pad = pad.child(strip);
    } else {
        pad = pad
            .bg(linear_gradient(
                angle,
                linear_color_stop(gpui_kit::white(), 0.),
                linear_color_stop(
                    tint(Hsv {
                        h: hsv.h,
                        s: 1.,
                        v: 1.,
                    }),
                    1.,
                ),
            ))
            .child(div().absolute().inset_0().bg(linear_gradient(
                180.,
                linear_color_stop(rgba(0), 0.),
                linear_color_stop(gpui_kit::black(), 1.),
            )));
    }
    // A dark line around a light one, so the thumb shows on a color as light or as dark as
    // either of them.
    let line = t.border.width_thin;
    pad.child(
        div()
            .absolute()
            .left(relative(if dir.is_rtl() {
                1. - channel as f32
            } else {
                channel as f32
            }))
            .top(relative(if hue { 0.5 } else { 1. - hsv.v as f32 }))
            .ml(px(-t.space.s2 - line))
            .mt(px(-t.space.s2 - line))
            .size(px(t.space.s4 + line * 2.))
            .rounded_full()
            .border(px(line))
            .border_color(color(colors.color_picker_thumb_dark))
            .child(
                div()
                    .size_full()
                    .rounded_full()
                    .border(px(line))
                    .border_color(color(colors.color_picker_thumb_light))
                    .bg(tint(if hue {
                        Hsv {
                            h: hsv.h,
                            s: 1.,
                            v: 1.,
                        }
                    } else {
                        hsv
                    })),
            ),
    )
}
impl RenderOnce for ColorPicker {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let labels = labels(cx);
        let dir = direction(cx);
        let start = Hsv::from_hex(self.value.as_deref().unwrap_or_default());
        let state = window.use_keyed_state(self.id.clone(), cx, |window, cx| {
            let input = cx.new(|cx| InputState::new(window, cx).default_value(start.hex()));
            let subscription = cx.subscribe_in(
                &input,
                window,
                |s: &mut State, _, event: &InputEvent, window, cx| {
                    if matches!(event, InputEvent::Blur | InputEvent::PressEnter { .. }) {
                        s.finish_text(window, cx);
                    }
                },
            );
            State {
                hsv: start,
                open: self.initial_open,
                disabled: false,
                dragging: None,
                input,
                change: None,
                commit: None,
                _subscription: subscription,
            }
        });
        let (hsv, open, input) = state.update(cx, |s, cx| {
            s.disabled = self.disabled;
            s.change = self.change;
            s.commit = self.commit;
            if self.value.is_some() && s.hsv.hex() != start.hex() {
                s.hsv = start;
                s.sync_input(window, cx);
            }
            if self.disabled {
                s.open = false;
            }
            (s.hsv, s.open, s.input.clone())
        });
        let sample = |hsv| {
            div()
                .size(px(t.pointer.icon_lg))
                .rounded(px(t.radius.sm))
                .border(px(t.border.width_thin))
                .border_color(color(c.color_picker_border))
                .bg(tint(hsv))
        };
        let mut swatches = div()
            .flex()
            .flex_row_in(dir)
            .gap(px(t.space.s2))
            .flex_wrap();
        for (i, hex) in self
            .swatches
            .iter()
            .filter_map(|v| normalized(v))
            .enumerate()
        {
            let h = Hsv::from_hex(&hex);
            let id: ElementId = (self.id.clone(), format!("swatch-{i}")).into();
            let focus = focus_handle(&id, window, cx);
            let focused = focus.is_focused(window);
            swatches = swatches.child(
                sample(h)
                    .id(id)
                    .role(Role::Button)
                    .aria_label(hex.clone())
                    .aria_toggled(if hex == hsv.hex() {
                        accesskit::Toggled::True
                    } else {
                        accesskit::Toggled::False
                    })
                    .track_focus(&focus.tab_stop(true))
                    // A click does not move the focus here, as on a button, so the ring shows
                    // only when the keyboard got there.
                    .on_mouse_down(MouseButton::Left, |_, window, _| window.prevent_default())
                    .when(focused, |swatch| swatch.focus_ring_style(window, cx))
                    .on_click(window.listener_for(&state, move |s, _, window, cx| {
                        s.change(h, true, window, cx);
                    }))
                    .on_key_down(window.listener_for(
                        &state,
                        move |s, e: &KeyDownEvent, window, cx| {
                            if matches!(e.keystroke.key.as_str(), "space" | "enter") {
                                s.change(h, true, window, cx);
                                cx.stop_propagation();
                            }
                        },
                    )),
            );
        }
        let trigger = div()
            .flex()
            .flex_row_in(dir)
            .gap(px(t.space.s2))
            .items_center()
            .child(sample(hsv))
            .child(
                button((self.id.clone(), "open"), hsv.hex())
                    .named(self.label.clone())
                    .variant(ButtonVariant::Secondary)
                    .control_size(ControlSize::Md)
                    .disabled(self.disabled),
            );
        let popup = Popover::new((self.id.clone(), "popover"), self.label.clone())
            .open(open)
            .on_open_change({
                let state = state.clone();
                move |open, window, cx| {
                    state.update(cx, |s, cx| {
                        if s.disabled {
                            return;
                        }
                        s.open = *open;
                        if !open {
                            s.dragging = None;
                            s.finish_text(window, cx);
                        }
                        cx.notify();
                    });
                }
            })
            .trigger(trigger)
            .child(area(
                (self.id.clone(), "area").into(),
                labels.color_area,
                false,
                &state,
                window,
                cx,
            ))
            .child(area(
                (self.id, "hue").into(),
                labels.hue,
                true,
                &state,
                window,
                cx,
            ))
            .child(swatches)
            .child(TextField::new(labels.hex_color, &input).font_family(mono_family(cx)));
        let mut root = div()
            .flex()
            .flex_col()
            .items_start()
            .gap(px(t.space.s1))
            .typography(t.typography.body)
            .child(self.label)
            .child(popup);
        if let Some(note) = self.error {
            root = root.child(div().text_color(color(c.color_picker_error)).child(note));
        } else if let Some(note) = self.description {
            root = root.child(note);
        }
        root.style().refine(&self.style);
        root
    }
}
