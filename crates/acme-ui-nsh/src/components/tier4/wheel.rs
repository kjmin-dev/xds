//! The wheel of a [`WheelPicker`]: a scroll view that comes to rest on an option.

use std::rc::Rc;

use nsh_core::prelude::*;
use nsh_core::{AccessibilityActionDef, AccessibilityValue, FadingEdge};

use super::{HapticKind, WheelOption, WheelPicker, trigger_haptic};
use crate::a11y::apply_style;
use crate::theme::{TypographyExt as _, reduced_motion, sizes, theme, token_color};

/// How many options show at once: the one picked, and as many on either side.
const SIDE: usize = 2;

/// The option nearest to `from` that can be picked, the one on the side of `toward` first.
fn nearest(options: &[WheelOption], from: usize, toward: isize) -> Option<usize> {
    let enabled = |at: isize| {
        usize::try_from(at)
            .ok()
            .filter(|&at| options.get(at).is_some_and(|option| !option.disabled))
    };
    let from = from as isize;
    let way = if toward < 0 { -1 } else { 1 };
    (0..=options.len() as isize)
        .find_map(|by| enabled(from + by * way).or_else(|| enabled(from - by * way)))
}

/// The next option that can be picked from `from`, `by` one way or the other.
fn next(options: &[WheelOption], from: usize, forward: bool) -> Option<usize> {
    let open = |at: &usize| !options[*at].disabled;
    if forward {
        (from + 1..options.len()).find(open)
    } else {
        (0..from.min(options.len())).rev().find(open)
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum Step {
    Previous,
    Next,
    First,
    Last,
}

impl IntoElement for WheelPicker {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let disabled = self.disabled;
        let options: Rc<[WheelOption]> = self.options.into();
        // As tall as its words need, where the reader has them larger.
        let row = (sizes().control_md * font_scale().max(1.0)).round();
        let wheel = element_ref();
        let value = self.value;
        let on_change = self.on_change;

        let place = {
            let options = Rc::clone(&options);
            move |value: &SharedString| options.iter().position(|option| option.value == *value)
        };
        let start = untracked(|| place(&value.get())).unwrap_or(0);
        // The option under the band, while it turns too.
        let at = signal(start);
        // The one it last came to rest on.
        let settled = stored(start);
        let turn_to = move |index: usize| {
            wheel.scroll_to_offset(px(index as f32 * row), !reduced_motion());
        };
        // Comes to rest on an option because of the person, who the app then hears of.
        let pick: Rc<dyn Fn(usize)> = {
            let options = Rc::clone(&options);
            Rc::new(move |index| {
                at.set(index);
                if settled.replace(index) != index
                    && let Some(cb) = &on_change
                {
                    cb(options[index].value.clone());
                }
            })
        };
        effect(move || {
            // A value the app gives turns the wheel; the one it was told does not.
            if let Some(index) = place(&value.get())
                && settled.replace(index) != index
            {
                untracked(|| at.set(index));
                turn_to(index);
            }
        });

        let step: Rc<dyn Fn(Step)> = {
            let (options, pick) = (Rc::clone(&options), Rc::clone(&pick));
            Rc::new(move |step| {
                let from = settled.get();
                let to = match step {
                    Step::Previous => next(&options, from, false),
                    Step::Next => next(&options, from, true),
                    Step::First => nearest(&options, 0, 1),
                    Step::Last => nearest(&options, options.len().saturating_sub(1), -1),
                };
                if let Some(to) = to.filter(|to| !disabled && *to != from) {
                    trigger_haptic(HapticKind::Selection);
                    turn_to(to);
                    pick(to);
                }
            })
        };
        let focused = signal(false);
        let by_key = Rc::clone(&step);
        effect(move || {
            if !focused.get() {
                return;
            }
            for (key, by) in [
                ("up", Step::Previous),
                ("down", Step::Next),
                ("home", Step::First),
                ("end", Step::Last),
            ] {
                let step = Rc::clone(&by_key);
                on_key_with(
                    key,
                    KeyOptions {
                        repeat: true,
                        for_focus: true,
                        ..KeyOptions::default()
                    },
                    move |_| step(by),
                );
            }
        });

        // A finger is turning it, so what passes ticks and where it rests counts.
        let held = stored(false);
        let from = stored(start);
        let index_at = {
            let last = options.len().saturating_sub(1);
            move |offset: Points| ((offset.0 / row).round().max(0.0) as usize).min(last)
        };
        let resting = Rc::clone(&options);
        let settle = Rc::clone(&pick);
        let mut drum = view().flex_col().w_full().py(px(row * SIDE as f32));
        for (index, option) in options.iter().enumerate() {
            let off = disabled || option.disabled;
            let settle = Rc::clone(&pick);
            let words = text(option.label.clone())
                .truncate()
                .typography(t.typography.body)
                .text_color(move || {
                    if off {
                        token_color(|c| c.text_disabled)
                    } else if at.get() == index {
                        token_color(|c| c.text_accent)
                    } else {
                        token_color(|c| c.text_secondary)
                    }
                });
            drum = drum.child(
                view()
                    .h(px(row))
                    .w_full()
                    .px(px(t.space.s3))
                    .items_center()
                    .justify_center()
                    // A tap turns the wheel to what it touched.
                    .focusable(false)
                    .on_press(move || {
                        if !off && settled.get() != index {
                            trigger_haptic(HapticKind::Selection);
                            turn_to(index);
                            settle(index);
                        }
                    })
                    .child(words),
            );
        }

        let current = Rc::clone(&options);
        let act = Rc::clone(&step);
        let root = view()
            .accessible(true)
            .role(AccessibilityRole::Adjustable)
            .label(self.label.clone())
            .disabled(disabled)
            .accessibility_value(move || {
                Some(AccessibilityValue {
                    text: current
                        .get(at.get())
                        .map(|option| option.label.to_string().into()),
                    ..AccessibilityValue::default()
                })
            })
            .accessibility_actions(
                ["increment", "decrement"]
                    .map(|name| AccessibilityActionDef {
                        name: name.into(),
                        label: None,
                    })
                    .to_vec(),
            )
            .on_accessibility_action(move |action: &str| match action {
                "increment" => act(Step::Next),
                "decrement" => act(Step::Previous),
                _ => {}
            })
            .focusable(!disabled)
            .on_focus(move || focused.set(true))
            .on_blur(move || focused.set(false))
            .flex_col()
            .w_full()
            .gap(px(t.space.s1))
            .child(
                text(self.label)
                    .typography(t.typography.label)
                    .text_color(token_color(|c| c.text_primary)),
            )
            .child(
                view()
                    .relative()
                    .w_full()
                    .h(px(row * (2 * SIDE + 1) as f32))
                    .rounded(px(t.radius.md))
                    .overflow_hidden()
                    .bg(token_color(|c| c.background_surface))
                    .border_1()
                    .border_color(token_color(|c| c.border_default))
                    .style_when(
                        move || focused.get(),
                        |st| st.border_color(token_color(|c| c.border_focus)),
                    )
                    // The wheel says its value itself, not each of its options.
                    .accessibility_elements_hidden(true)
                    .child(
                        view()
                            .absolute()
                            .top(px(row * SIDE as f32))
                            .left(px(t.space.s1))
                            .right(px(t.space.s1))
                            .h(px(row))
                            .rounded(px(t.radius.sm))
                            .bg(token_color(|c| c.accent_subtle)),
                    )
                    .child(
                        scroll()
                            .element_ref(&wheel)
                            .w_full()
                            .h_full()
                            .focusable(false)
                            .scrollable(!disabled)
                            .scrollbar(false)
                            .content_offset(point(px(0.0), px(start as f32 * row)))
                            .snap_interval(px(row))
                            .fading_edge_length(move || FadingEdge::both(px(row)))
                            .on_scroll_drag_start(move |_: &Point<Points>| {
                                held.replace(true);
                                from.replace(at.get_untracked());
                            })
                            .on_scroll(move |event: &ScrollEvent| {
                                if !held.get() {
                                    return;
                                }
                                let index = index_at(event.offset.y);
                                if at.get_untracked() != index {
                                    at.set(index);
                                    trigger_haptic(HapticKind::Selection);
                                }
                            })
                            .on_scroll_end(move |offset: &Point<Points>| {
                                if !held.replace(false) {
                                    return;
                                }
                                let index = index_at(offset.y);
                                let toward = index as isize - from.get() as isize;
                                let Some(to) = nearest(&resting, index, toward) else {
                                    return;
                                };
                                // The platform snaps to every row; past a disabled one it is
                                // turned on from here.
                                if (offset.y.0 - to as f32 * row).abs() > 0.5 {
                                    turn_to(to);
                                }
                                settle(to);
                            })
                            .child(drum),
                    ),
            );
        apply_style(root, self.style).into_element()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn options() -> Vec<WheelOption> {
        ["a", "b", "c", "d"]
            .map(|value| WheelOption::new(value, value).disabled(matches!(value, "a" | "c")))
            .to_vec()
    }

    #[test]
    fn a_disabled_option_is_passed_over_the_way_the_wheel_went() {
        assert_eq!(nearest(&options(), 2, 1), Some(3));
        assert_eq!(nearest(&options(), 2, -1), Some(1));
        // Nothing before the first: the other way.
        assert_eq!(nearest(&options(), 0, -1), Some(1));
        assert_eq!(
            nearest(&[WheelOption::new("x", "x").disabled(true)], 0, 1),
            None
        );
    }

    #[test]
    fn a_step_goes_to_the_next_option_that_can_be_picked() {
        assert_eq!(next(&options(), 1, true), Some(3));
        assert_eq!(next(&options(), 3, false), Some(1));
        assert_eq!(next(&options(), 1, false), None);
        assert_eq!(next(&options(), 3, true), None);
    }
}
