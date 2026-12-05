//! A labelled, keyboard-adjustable rating. Half-star targets follow the writing direction.

use crate::a11y::a11y_disabled;
use crate::components::ControlSize;
use crate::controls::{IconSize, focus_handle, icon, icon_filled};
use crate::defaults::defaults;
use crate::direction::{DirectionalExt as _, along_line_key, direction};
use crate::theme::{TypographyExt as _, color, palette, theme};
use acme_tokens::Icon;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, ElementId, InteractiveElement as _, IntoElement, KeyDownEvent, MouseButton,
    ParentElement as _, Refineable as _, RenderOnce, Role, SharedString,
    StatefulInteractiveElement as _, StyleRefinement, Styled, Window, div, px,
};
use std::rc::Rc;

type Handler = Rc<dyn Fn(&f32, &mut Window, &mut App)>;
#[derive(IntoElement)]
pub struct Rating {
    id: ElementId,
    label: SharedString,
    value: Option<f32>,
    maximum: usize,
    half: bool,
    size: Option<ControlSize>,
    read_only: bool,
    disabled: bool,
    on_change: Option<Handler>,
    style: StyleRefinement,
}
impl Rating {
    pub fn new(id: impl Into<ElementId>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            value: None,
            maximum: 5,
            half: false,
            size: None,
            read_only: false,
            disabled: false,
            on_change: None,
            style: StyleRefinement::default(),
        }
    }
    pub const fn value(mut self, value: f32) -> Self {
        self.value = Some(value);
        self
    }
    pub const fn max(mut self, max: usize) -> Self {
        self.maximum = max;
        self
    }
    pub const fn allow_half(mut self, half: bool) -> Self {
        self.half = half;
        self
    }
    pub const fn control_size(mut self, size: ControlSize) -> Self {
        self.size = Some(size);
        self
    }
    pub const fn read_only(mut self, read_only: bool) -> Self {
        self.read_only = read_only;
        self
    }
    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }
    pub fn on_change(mut self, f: impl Fn(&f32, &mut Window, &mut App) + 'static) -> Self {
        self.on_change = Some(Rc::new(f));
        self
    }
}
impl Styled for Rating {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}
#[derive(Default)]
struct State {
    own: f32,
    hover: Option<f32>,
}

/// Whether the pointer is over star `index`, from the value its target would set: only that
/// star takes the hover color, and the stars before it stay filled as they were.
fn under_pointer(hover: Option<f32>, index: usize) -> bool {
    let start = index as f32;
    hover.is_some_and(|value| value > start && value <= start + 1.)
}
impl RenderOnce for Rating {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let count = self.maximum.max(1);
        let max = count as f32;
        let step = if self.half { 0.5 } else { 1.0 };
        let state = window.use_keyed_state(self.id.clone(), cx, |_, _| State::default());
        let given = self.value.unwrap_or_else(|| state.read(cx).own);
        let current = (if given.is_finite() {
            given.clamp(0., max)
        } else {
            0.
        } / step)
            .round()
            * step;
        let active = !self.disabled && !self.read_only;
        let display = if active {
            state.read(cx).hover.unwrap_or(current)
        } else {
            current
        };
        let focus = focus_handle(&(self.id.clone(), "focus").into(), window, cx);
        let control_size = self
            .size
            .or_else(|| defaults(cx).rating.size)
            .unwrap_or(ControlSize::Md);
        let (glyph, side) = match control_size {
            ControlSize::Sm => (IconSize::Sm, t.pointer.icon_sm),
            ControlSize::Md => (IconSize::Md, t.pointer.icon_md),
            ControlSize::Lg => (IconSize::Lg, t.pointer.icon_lg),
        };
        let change = {
            let state = state.clone();
            Rc::new(move |value: f32, window: &mut Window, cx: &mut App| {
                let next = value.clamp(0., max);
                if active && (next - current).abs() > f32::EPSILON {
                    if self.value.is_none() {
                        state.update(cx, |state, cx| {
                            state.own = next;
                            cx.notify();
                        });
                    }
                    if let Some(f) = &self.on_change {
                        f(&next, window, cx);
                    }
                }
            })
        };
        let mut row = div()
            .id((self.id.clone(), "rating"))
            .role(Role::Slider)
            .aria_label(self.label.clone())
            .aria_numeric_value(f64::from(current))
            .aria_min_numeric_value(0.)
            .aria_max_numeric_value(f64::from(max))
            .aria_numeric_value_step(f64::from(step))
            .flex()
            .flex_row_in(dir)
            .self_start()
            .when(active, |el| el.track_focus(&focus.clone().tab_stop(true)))
            .when(focus.is_focused(window), |el| {
                el.border(px(t.focus.width))
                    .border_color(color(c.border_focus))
            })
            .on_hover(window.listener_for(&state, |state, over: &bool, _, cx| {
                if !over && state.hover.take().is_some() {
                    cx.notify();
                }
            }))
            .on_key_down({
                let change = change.clone();
                move |e: &KeyDownEvent, window, cx| {
                    let k = &e.keystroke;
                    if !active || k.modifiers.alt || k.modifiers.control || k.modifiers.platform {
                        return;
                    }
                    let next = match along_line_key(&k.key, dir) {
                        "right" | "up" => current + step,
                        "left" | "down" => current - step,
                        "home" => 0.,
                        "end" => max,
                        _ => return,
                    };
                    change(next, window, cx);
                    cx.stop_propagation();
                }
            });
        for i in 0..count {
            let start = i as f32;
            let filled = display >= start + 1.;
            let half = (display - start - 0.5).abs() < f32::EPSILON;
            let tint = if self.disabled {
                c.rating_disabled
            } else if active && under_pointer(state.read(cx).hover, i) {
                c.rating_hover
            } else {
                c.rating_filled
            };
            let mut star = div().relative().flex_none().size(px(side)).child(
                (if filled {
                    icon_filled(Icon::Star)
                } else {
                    icon(Icon::Star)
                })
                .icon_size(glyph)
                .text_color(color(if filled || self.disabled {
                    tint
                } else {
                    c.rating_empty
                })),
            );
            if half {
                star = star.child(
                    div().absolute().inset_0().child(
                        icon_filled(Icon::StarHalf)
                            .directional()
                            .icon_size(glyph)
                            .text_color(color(tint)),
                    ),
                );
            }
            if active {
                let mut hit = div().absolute().inset_0().flex().flex_row_in(dir);
                for part in 1_u8..=if self.half { 2 } else { 1 } {
                    let value = start + f32::from(part) * step;
                    let change = change.clone();
                    let focus = focus.clone();
                    hit = hit.child(
                        div()
                            .id((self.id.clone(), format!("{i}-{part}")))
                            .flex_1()
                            .h_full()
                            .cursor_pointer()
                            .on_hover(window.listener_for(
                                &state,
                                move |state, over: &bool, _, cx| {
                                    if *over {
                                        state.hover = Some(value);
                                        cx.notify();
                                    }
                                },
                            ))
                            .on_mouse_down(MouseButton::Left, move |_, window, cx| {
                                focus.focus(window, cx);
                            })
                            .on_click(move |_, window, cx| change(value, window, cx)),
                    );
                }
                star = star.child(hit);
            }
            row = row.child(star);
        }
        let mut root = div()
            .flex()
            .flex_col()
            .items_start()
            .gap(px(t.space.s1))
            .typography(t.typography.label)
            .child(self.label)
            .child(a11y_disabled(row, self.disabled));
        root.style().refine(&self.style);
        root
    }
}

#[cfg(test)]
mod tests {
    use super::under_pointer;

    #[test]
    fn only_the_star_under_the_pointer_is_hovered() {
        // The pointer on the fourth star would set 4, or 3.5 on its first half.
        for value in [3.5, 4.0] {
            let hovered: Vec<_> = (0..5)
                .filter(|&star| under_pointer(Some(value), star))
                .collect();
            assert_eq!(hovered, [3], "{value}");
        }
        assert!((0..5).all(|star| !under_pointer(None, star)));
    }
}
