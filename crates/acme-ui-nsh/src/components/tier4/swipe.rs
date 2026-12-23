//! The drag that uncovers the actions of a [`SwipeableRow`].

use nsh_core::{TouchEvent, TouchPhase, prelude::*};

use super::layer::settle;
use super::{HapticKind, SwipeAction, SwipeActionTone, SwipeableRow, trigger_haptic};
use crate::a11y::apply_style;
use crate::components::media::{IconSize, icon};
use crate::direction;
use crate::theme::{TypographyExt as _, sizes, theme, token_color};

/// How fast a finger leaves, in points a second, for a flick to count whatever its distance.
const FLICK: f32 = 500.0;

/// Where a row comes to rest: over its actions, or beside the ones on its left or right.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
enum Rest {
    #[default]
    Closed,
    Left,
    Right,
}

/// How wide the actions on the left and on the right are.
#[derive(Debug, Clone, Copy, Default, PartialEq)]
struct Widths {
    left: f32,
    right: f32,
}

impl Widths {
    /// How far the row is moved where it rests.
    const fn offset(self, rest: Rest) -> f32 {
        match rest {
            Rest::Closed => 0.0,
            Rest::Left => self.left,
            Rest::Right => -self.right,
        }
    }

    /// The side whose actions a row moved by `at` shows more than half of.
    fn past_half(self, at: f32) -> Rest {
        if self.left > 0.0 && at > self.left / 2.0 {
            Rest::Left
        } else if self.right > 0.0 && at < -self.right / 2.0 {
            Rest::Right
        } else {
            Rest::Closed
        }
    }

    /// Where a row moved by `at` goes when the finger leaves it at `speed`.
    fn rest(self, at: f32, speed: f32) -> Rest {
        if speed.abs() < FLICK {
            return self.past_half(at);
        }
        // A flick goes one stop its way, which from an open side is closed.
        if speed > 0.0 && at > 0.0 && self.left > 0.0 {
            Rest::Left
        } else if speed < 0.0 && at < 0.0 && self.right > 0.0 {
            Rest::Right
        } else {
            Rest::Closed
        }
    }
}

impl IntoElement for SwipeableRow {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let rtl = direction().is_rtl();
        let (left, right) = if rtl {
            (self.trailing_actions, self.leading_actions)
        } else {
            (self.leading_actions, self.trailing_actions)
        };
        let (has_left, has_right) = (!left.is_empty(), !right.is_empty());

        let x = animated_value(0.0);
        // Never 0, since the row's place is measured in them.
        let (left_width, right_width) = (animated_value(1.0), animated_value(1.0));
        let widths = stored(Widths::default());
        let rest = signal(Rest::Closed);
        let go = move |to: Rest| {
            rest.set(to);
            settle(x, widths.get().offset(to));
        };
        let close = move || go(Rest::Closed);

        let on_action = self.on_action;
        let actions = |actions: Vec<SwipeAction>, side: Rest, width: AnimatedValue| {
            let mut group = view().absolute().top_0().bottom_0().flex_row().on_layout(
                move |at: &Bounds<Points>| {
                    let across = at.size.width.0;
                    width.set(across.max(1.0));
                    widths.with(|widths| match side {
                        Rest::Left => widths.left = across,
                        _ => widths.right = across,
                    });
                },
            );
            group = if side == Rest::Left {
                group.left_0()
            } else {
                group.right_0()
            };
            for action in actions {
                let on_action = on_action.clone();
                group = group.child(draw(
                    action,
                    move || rest.get() == side,
                    move |id| {
                        trigger_haptic(HapticKind::ImpactLight);
                        close();
                        if let Some(cb) = &on_action {
                            cb(id);
                        }
                    },
                ));
            }
            group
        };

        // The finger moves `x` freely; the row stops where its actions end.
        let at_left = x
            .div(&left_width)
            .interpolate(&[0.0, 1.0], &[0.0, 1.0])
            .mul(&left_width);
        let at_right = x
            .div(&right_width)
            .interpolate(&[-1.0, 0.0], &[-1.0, 0.0])
            .mul(&right_width);
        let mut front = view()
            .w_full()
            .min_w(px(0.0))
            .px(px(t.space.s3))
            .py(px(t.space.s2))
            .bg(token_color(|c| c.background_surface))
            .children(self.children)
            .child(when(
                move || rest.get() != Rest::Closed,
                move || {
                    // A tap on an open row closes it, and does nothing else.
                    view()
                        .absolute()
                        .inset_0()
                        .focusable(false)
                        .accessibility_elements_hidden(true)
                        .on_press(close)
                },
            ));
        front = match (has_left, has_right) {
            (true, true) => front.bind_translate_x(&at_left.add(&at_right)),
            (true, false) => front.bind_translate_x(&at_left),
            (false, true) => front.bind_translate_x(&at_right),
            (false, false) => front,
        };
        if has_left || has_right {
            // Where the drag began, and the side it last passed the middle of.
            let from = stored(None::<f32>);
            let past = stored(Rest::Closed);
            let origin = stored(0.0_f32);
            front = front
                // Across the row only: along it the page scrolls.
                .pan_activation(
                    PanActivation::default()
                        .active_offset_x(PanActivation::MIN_DISTANCE)
                        .fail_offset_y(PanActivation::MIN_DISTANCE),
                )
                .pan_values(Some(&x), None)
                .on_pan_start(move |event: &PanEvent| {
                    from.replace(Some(event.value_x.unwrap_or(0.0)));
                    origin.replace(event.origin.x.0);
                    past.replace(rest.get_untracked());
                })
                .on_touch(move |event: &TouchEvent| {
                    let (TouchPhase::Move, Some(from), Some(finger)) =
                        (event.phase, from.get(), event.points.first())
                    else {
                        return;
                    };
                    let now = widths
                        .get()
                        .past_half(from + finger.page.x.0 - origin.get());
                    if past.replace(now) != now && now != Rest::Closed {
                        trigger_haptic(HapticKind::ImpactLight);
                    }
                })
                .on_pan_end(move |event: &PanEvent| {
                    from.replace(None);
                    let wide = widths.get();
                    let at = event.value_x.unwrap_or(0.0).clamp(-wide.right, wide.left);
                    x.set(at);
                    let to = if event.cancelled {
                        rest.get_untracked()
                    } else {
                        wide.rest(at, event.velocity_x)
                    };
                    // A flick opens it before the finger felt the middle.
                    if to != Rest::Closed && past.replace(to) != to {
                        trigger_haptic(HapticKind::ImpactLight);
                    }
                    go(to);
                });
        }

        let mut row = view()
            .role(AccessibilityRole::Group)
            .label(self.label)
            .relative()
            .w_full()
            .rounded(px(t.radius.md))
            .overflow_hidden()
            .bg(token_color(|c| c.background_surface))
            .border_1()
            .border_color(token_color(|c| c.border_default));
        if has_left {
            row = row.child(actions(left, Rest::Left, left_width));
        }
        if has_right {
            row = row.child(actions(right, Rest::Right, right_width));
        }
        apply_style(row.child(front), self.style).into_element()
    }
}

/// An action behind the row. A screen reader finds it there whether or not the row is open; the
/// keyboard, which would light up something covered, only while it is.
fn draw(
    action: SwipeAction,
    shown: impl Fn() -> bool + 'static,
    press: impl Fn(SharedString) + 'static,
) -> AnyElement {
    let t = theme();
    let (bg, fg) = match action.tone {
        SwipeActionTone::Accent => (
            token_color(|c| c.swipe_accent_bg),
            token_color(|c| c.swipe_accent_text),
        ),
        SwipeActionTone::Danger => (
            token_color(|c| c.swipe_danger_bg),
            token_color(|c| c.swipe_danger_text),
        ),
    };
    let id = action.id;
    let mut content = nsh_base::button()
        .focusable(shown)
        .h_full()
        .min_w(px(sizes().control_lg + t.space.s4))
        .px(px(t.space.s3))
        .flex_col()
        .items_center()
        .justify_center()
        .gap(px(t.space.s1))
        .bg(bg)
        .on_press(move |(): &()| press(id.clone()));
    if let Some(glyph) = action.icon {
        content = content.child(icon(glyph).icon_size(IconSize::Sm).color(fg));
    }
    content
        .child(
            text(action.label)
                .typography(t.typography.label)
                .text_color(fg),
        )
        .into_element()
}

#[cfg(test)]
mod tests {
    use super::*;

    const WIDTHS: Widths = Widths {
        left: 80.0,
        right: 160.0,
    };

    #[test]
    fn a_slow_release_opens_past_half_of_the_actions() {
        assert_eq!(WIDTHS.rest(39.0, 0.0), Rest::Closed);
        assert_eq!(WIDTHS.rest(41.0, 0.0), Rest::Left);
        assert_eq!(WIDTHS.rest(-79.0, 0.0), Rest::Closed);
        assert_eq!(WIDTHS.rest(-81.0, 0.0), Rest::Right);
    }

    #[test]
    fn a_flick_goes_one_stop_its_way() {
        assert_eq!(WIDTHS.rest(10.0, 900.0), Rest::Left);
        assert_eq!(WIDTHS.rest(-10.0, -900.0), Rest::Right);
        // From an open side it closes, however far the row still is.
        assert_eq!(WIDTHS.rest(-150.0, 900.0), Rest::Closed);
        assert_eq!(WIDTHS.rest(70.0, -900.0), Rest::Closed);
        // There is nothing on a side without actions.
        let one = Widths {
            left: 0.0,
            right: 160.0,
        };
        assert_eq!(one.rest(5.0, 900.0), Rest::Closed);
    }
}
