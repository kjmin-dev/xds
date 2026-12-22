//! A [`Tour`] over the app: the part of the screen a step is about stays lit, with the step's
//! card beside it.

use std::collections::HashMap;
use std::rc::Rc;

use nsh_core::LiveRegion;
use nsh_core::element::{after_render, watch_measure};
use nsh_core::prelude::*;

use super::layer::{Beside, focus_in, kept, layer};
use super::{HapticKind, Tour, trigger_haptic};
use crate::a11y::{apply_style, format_pin_digit_label};
use crate::components::buttons::{ButtonVariant, ControlSize, button};
use crate::direction;
use crate::labels::labels;
use crate::theme::{TypographyExt as _, reduced_motion, theme, token_color};

const CARD_WIDTH: f32 = 360.0;

/// The parts of the screen a tour can point at, by the names their apps gave them.
#[derive(Clone, Default)]
struct Targets(HashMap<SharedString, ElementRef>);

/// Names a part of the screen for the steps of a [`Tour`] whose `target` is `name`. What it
/// wraps is laid out inside the view it returns, which takes a style as any other.
pub fn tour_target(name: impl IntoReactive<SharedString>, child: impl IntoElement) -> View {
    let name = name.into_reactive();
    let at = element_ref();
    let targets = global::<Targets>();
    effect(move || {
        let name = name.get();
        untracked(|| {
            targets.update(|targets| {
                targets.0.insert(name.clone(), at);
            });
        });
        cleanup(move || {
            // Another part may have taken the name since.
            if targets.with_untracked(|targets| targets.0.get(&name) == Some(&at)) {
                targets.update(|targets| {
                    targets.0.remove(&name);
                });
            }
        });
    });
    view().element_ref(&at).child(child)
}

/// Where a card of `card`'s size goes for a target at `target`: below it, else above it, else
/// beside it, on the first side with the room, and inside `room` whatever happens. Without a
/// target it is in the middle.
fn place(
    target: Option<Bounds<Points>>,
    card: Size<Points>,
    room: Bounds<Points>,
    gap: f32,
    rtl: bool,
) -> Point<Points> {
    let (width, height) = (card.width.0, card.height.0);
    let (left, top) = (room.origin.x.0, room.origin.y.0);
    let right = (left + room.size.width.0 - width).max(left);
    let bottom = (top + room.size.height.0 - height).max(top);
    let Some(target) = target else {
        return point(px(left.midpoint(right)), px(top.midpoint(bottom)));
    };
    let (x, y) = (target.origin.x.0, target.origin.y.0);
    let (across, down) = (target.size.width.0, target.size.height.0);
    let centered = (x + (across - width) / 2.0, y + (down - height) / 2.0);
    let below = (centered.0, y + down + gap);
    let above = (centered.0, y - gap - height);
    let after = (x + across + gap, centered.1);
    let before = (x - gap - width, centered.1);
    let sides = if rtl {
        [before, after]
    } else {
        [after, before]
    };
    let fits = |&(at, from): &(f32, f32)| {
        // Along the target it slides to stay in; across it, it has to clear it.
        let clear_x = (left..=right).contains(&at);
        let clear_y = (top..=bottom).contains(&from);
        if from == centered.1 { clear_x } else { clear_y }
    };
    let (at, from) = [below, above, sides[0], sides[1]]
        .into_iter()
        .find(fits)
        .unwrap_or(below);
    point(px(at.clamp(left, right)), px(from.clamp(top, bottom)))
}

impl IntoElement for Tour {
    fn into_element(self) -> AnyElement {
        let Self {
            open,
            steps,
            current_step,
            skip_label,
            previous_label,
            next_label,
            finish_label,
            on_step_change,
            on_open_change,
            on_complete,
            style,
        } = self;
        let open = Rc::new(open);
        let steps = computed(move || steps.get());
        let own = signal(0_usize);
        let last = computed(move || steps.with(|steps| steps.len().saturating_sub(1)));
        let at = computed(move || {
            current_step
                .as_ref()
                .map_or_else(|| own.get(), |step| step.get())
                .min(last.get())
        });
        {
            // Its own step starts again with each opening.
            let open = Rc::clone(&open);
            effect(move || {
                if !open.get() {
                    untracked(|| own.set(0));
                }
            });
        }
        let go: Rc<dyn Fn(usize)> = Rc::new(move |to| {
            own.set(to);
            if let Some(cb) = &on_step_change {
                cb(to);
            }
        });
        let close: Rc<dyn Fn()> = Rc::new(move || {
            if let Some(cb) = &on_open_change {
                cb(false);
            }
        });
        let finish: Rc<dyn Fn()> = {
            let close = Rc::clone(&close);
            Rc::new(move || {
                trigger_haptic(HapticKind::NotificationSuccess);
                if let Some(cb) = &on_complete {
                    cb();
                }
                close();
            })
        };
        let skip = Rc::clone(&close);
        let style = Rc::new(style);

        layer(
            move || open.get(),
            close,
            move || {
                let t = theme();
                let lbl = labels();
                let step = computed(move || steps.with(|steps| steps.get(at.get()).cloned()));
                let lit = lit(computed(move || step.get()?.target));
                let card = signal(None::<Size<Points>>);
                let corner = computed(move || {
                    let (window, inset, margin) = (window(), safe_area(), px(t.space.s4));
                    let room = Bounds::new(
                        point(inset.left + margin, inset.top + margin),
                        Size::new(
                            window.width - inset.left - inset.right - margin * 2.0,
                            window.height - inset.top - inset.bottom - margin * 2.0,
                        ),
                    );
                    place(
                        lit.get(),
                        card.get().unwrap_or_default(),
                        room,
                        t.space.s3,
                        direction().is_rtl(),
                    )
                });

                let progress = lbl.step_progress;
                let said = computed(move || {
                    SharedString::from(format_pin_digit_label(
                        &progress,
                        at.get() + 1,
                        last.get() + 1,
                    ))
                });
                let back_text = previous_label.clone().unwrap_or(lbl.back);
                let next_text = next_label.clone().unwrap_or(lbl.next);
                let finish_text = finish_label.clone().unwrap_or(lbl.finish);
                let skip_text = skip_label.clone().unwrap_or(lbl.skip);
                let (skip, finish) = (Rc::clone(&skip), Rc::clone(&finish));
                let (back, on) = (Rc::clone(&go), Rc::clone(&go));

                let primary = element_ref();
                let title = element_ref();
                // Each step takes the focus: the keyboard's to what goes on, a screen reader's to
                // what the step is.
                let take_focus = move || {
                    focus_in(primary);
                    title.set_accessibility_focus();
                };
                effect(move || {
                    at.get();
                    after_render(take_focus);
                });

                let content = view()
                    .role(AccessibilityRole::Dialog)
                    .label(move || step.get().map_or_default(|step| step.title))
                    .accessibility_description(move || said.get())
                    .absolute()
                    .left(move || corner.get().x)
                    .top(move || corner.get().y)
                    .on_layout(move |at: &Bounds<Points>| {
                        let before = card.get_untracked();
                        if before.is_none() {
                            // Only now is there something to take it.
                            take_focus();
                        }
                        if before != Some(at.size) {
                            card.set(Some(at.size));
                        }
                    })
                    // Not drawn before it is known how much room it takes.
                    .opacity(move || if card.get().is_some() { 1.0_f32 } else { 0.0 })
                    .flex_col()
                    .w(move || px(CARD_WIDTH.min(t.space.s4.mul_add(-2.0, window().width.0))))
                    .p(px(t.space.s4))
                    .gap(px(t.space.s3))
                    .rounded(px(t.radius.lg))
                    .bg(token_color(|c| c.tour_background))
                    .border_1()
                    .border_color(token_color(|c| c.tour_border))
                    .child(
                        view()
                            .flex_row()
                            .items_center()
                            .justify_between()
                            .child(
                                text(move || said.get())
                                    .accessibility_live_region(|| LiveRegion::Polite)
                                    .typography(t.typography.detail)
                                    .text_color(token_color(|c| c.tour_text)),
                            )
                            .child(
                                button(skip_text)
                                    .variant(ButtonVariant::Ghost)
                                    .control_size(ControlSize::Sm)
                                    .on_press(move || skip()),
                            ),
                    )
                    .child(
                        text(move || step.get().map_or_default(|step| step.title))
                            .element_ref(&title)
                            .role(AccessibilityRole::Header)
                            .typography(t.typography.body_strong)
                            .text_color(token_color(|c| c.tour_text)),
                    )
                    .child(
                        text(move || step.get().map_or_default(|step| step.description))
                            .typography(t.typography.body)
                            .text_color(token_color(|c| c.tour_text)),
                    )
                    .child(
                        view()
                            .flex_row()
                            .items_center()
                            .justify_between()
                            .gap(px(t.space.s2))
                            .child(kept(
                                element_ref(),
                                Beside::After,
                                move || at.get() == 0,
                                move || {
                                    let back = Rc::clone(&back);
                                    button(back_text.clone())
                                        .variant(ButtonVariant::Secondary)
                                        .control_size(ControlSize::Sm)
                                        .disabled(at.get() == 0)
                                        .on_press(move || {
                                            back(at.get_untracked().saturating_sub(1));
                                        })
                                        .into_element()
                                },
                            ))
                            .child(kept(
                                primary,
                                Beside::After,
                                || false,
                                move || {
                                    let (on, finish) = (Rc::clone(&on), Rc::clone(&finish));
                                    let done = at.get() == last.get();
                                    button(if done {
                                        finish_text.clone()
                                    } else {
                                        next_text.clone()
                                    })
                                    .variant(ButtonVariant::Primary)
                                    .control_size(ControlSize::Sm)
                                    .on_press(move || {
                                        if done {
                                            finish();
                                        } else {
                                            on(at.get_untracked() + 1);
                                        }
                                    })
                                    .into_element()
                                },
                            )),
                    );
                view()
                    .flex_1()
                    .children(shade(lit))
                    .child(apply_style(content, (*style).clone()))
                    .into_element()
            },
        )
    }
}

/// Where the part named `target` is, brought into view first and followed from then on.
fn lit(target: Memo<Option<SharedString>>) -> Memo<Option<Bounds<Points>>> {
    let targets = global::<Targets>();
    let node = computed(move || {
        let name = target.get()?;
        targets.with(|targets| targets.0.get(&name).copied())
    });
    let found = signal(None::<(ElementRef, Bounds<Points>)>);
    effect(move || {
        if let Some(node) = node.get() {
            let mut options = RevealOptions::default().vertical(ScrollAlignment::Nearest);
            options.animated = !reduced_motion();
            node.reveal(options);
        }
    });
    effect(move || {
        // Bound again for each target: the watch says where one is as it first finds it.
        let Some(node) = node.get() else {
            return;
        };
        watch_measure(
            move || node.node(),
            move |at, _| {
                let next = Some((node, Bounds::new(at.page, at.frame.size)));
                if found.get_untracked() != next {
                    found.set(next);
                }
            },
        );
    });
    computed(move || {
        let node = node.get()?;
        found.get().filter(|(of, _)| *of == node).map(|(_, at)| at)
    })
}

/// The dimmed rest of the window: four sides around what is lit, with a line around it, or all
/// of it.
fn shade(lit: Memo<Option<Bounds<Points>>>) -> Vec<AnyElement> {
    let t = theme();
    // Room for the target's own focus ring and corners.
    let hole = computed(move || {
        let around = px(t.space.s1);
        lit.get().map_or_else(
            || Bounds::new(point(px(0.0), px(0.0)), Size::new(px(0.0), px(0.0))),
            |at| {
                Bounds::new(
                    point(at.origin.x - around, at.origin.y - around),
                    Size::new(at.size.width + around * 2.0, at.size.height + around * 2.0),
                )
            },
        )
    });
    let side = || {
        view()
            .absolute()
            .bg(token_color(|c| c.scrim))
            .accessibility_elements_hidden(true)
    };
    vec![
        side()
            .top_0()
            .left_0()
            .right_0()
            .h(move || hole.get().origin.y.max(px(0.0)))
            .into_element(),
        side()
            .top(move || hole.get().origin.y + hole.get().size.height)
            .left_0()
            .right_0()
            .bottom_0()
            .into_element(),
        side()
            .top(move || hole.get().origin.y)
            .left_0()
            .w(move || hole.get().origin.x.max(px(0.0)))
            .h(move || hole.get().size.height)
            .into_element(),
        side()
            .top(move || hole.get().origin.y)
            .left(move || hole.get().origin.x + hole.get().size.width)
            .right_0()
            .h(move || hole.get().size.height)
            .into_element(),
        when(
            move || lit.get().is_some(),
            move || {
                view()
                    .test_id("tour-target")
                    .accessibility_elements_hidden(true)
                    .absolute()
                    .left(move || hole.get().origin.x)
                    .top(move || hole.get().origin.y)
                    .w(move || hole.get().size.width)
                    .h(move || hole.get().size.height)
                    .border_2()
                    .border_color(token_color(|c| c.border_focus))
            },
        )
        .into_element(),
    ]
}

#[cfg(test)]
mod tests {
    use super::*;

    fn at(x: f32, y: f32, width: f32, height: f32) -> Bounds<Points> {
        Bounds::new(point(px(x), px(y)), Size::new(px(width), px(height)))
    }

    #[test]
    fn the_card_goes_to_the_side_with_room_and_stays_on_the_screen() {
        let room = at(16.0, 16.0, 768.0, 568.0);
        let card = Size::new(px(300.0), px(200.0));
        let place = |target| place(target, card, room, 10.0, false);
        assert_eq!(place(None), point(px(250.0), px(200.0)));
        // Below, and centered on it.
        assert_eq!(
            place(Some(at(300.0, 40.0, 200.0, 40.0))),
            point(px(250.0), px(90.0))
        );
        // Above where it is near the bottom.
        assert_eq!(
            place(Some(at(300.0, 500.0, 200.0, 40.0))),
            point(px(250.0), px(290.0))
        );
        // Against the edge rather than past it.
        assert_eq!(
            place(Some(at(20.0, 40.0, 40.0, 40.0))),
            point(px(16.0), px(90.0))
        );
        // A tall one has it beside it.
        assert_eq!(
            place(Some(at(20.0, 20.0, 100.0, 560.0))),
            point(px(130.0), px(200.0))
        );
        // One that fills the screen has it over it, and in sight.
        assert_eq!(
            place(Some(at(0.0, 0.0, 800.0, 600.0))),
            point(px(250.0), px(384.0))
        );
    }

    #[test]
    fn right_to_left_the_card_goes_to_the_left_first() {
        let room = at(16.0, 16.0, 1000.0, 568.0);
        let card = Size::new(px(300.0), px(200.0));
        let tall = Some(at(450.0, 20.0, 100.0, 560.0));
        assert_eq!(place(tall, card, room, 10.0, false).x, px(560.0));
        assert_eq!(place(tall, card, room, 10.0, true).x, px(140.0));
    }
}
