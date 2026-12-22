//! The viewer a [`Lightbox`] opens over the page.

use std::rc::Rc;

use acme_tokens as tokens;
use nsh_core::LiveRegion;
use nsh_core::element::ImageSrc;
use nsh_core::prelude::*;

use super::layer::{Beside, kept, layer, settle};
use super::{Lightbox, LightboxItem};
use crate::a11y::{apply_style, format_pin_digit_label};
use crate::components::buttons::{ButtonVariant, ControlSize, button};
use crate::components::media::{IconSize, icon};
use crate::direction;
use crate::labels::labels;
use crate::theme::{TypographyExt as _, theme, token_color};

const WIDTH: f32 = 520.0;
/// The media's height, and its height zoomed.
const FRAME: f32 = 240.0;
const ZOOMED: f32 = 360.0;
/// How far or how fast (in points, and points a second) a finger goes to turn to the next item.
const TURN: f32 = 60.0;
const FLICK: f32 = 500.0;

impl IntoElement for Lightbox {
    fn into_element(self) -> AnyElement {
        let Self {
            open,
            items,
            index,
            close_label,
            previous_label,
            next_label,
            on_index_change,
            on_open_change,
            style,
        } = self;
        let items = Rc::new(items);
        let own = signal(0_usize);
        let last = {
            let items = Rc::clone(&items);
            computed(move || items.get().len().saturating_sub(1))
        };
        let at = computed(move || {
            index
                .as_ref()
                .map_or_else(|| own.get(), |index| index.get())
                .min(last.get())
        });
        // Moves by one, and stops at the ends.
        let turn: Rc<dyn Fn(bool)> = Rc::new(move |forward| {
            let from = at.get_untracked();
            let to = if forward {
                (from + 1).min(last.get_untracked())
            } else {
                from.saturating_sub(1)
            };
            if to != from {
                own.set(to);
                if let Some(cb) = &on_index_change {
                    cb(to);
                }
            }
        });
        let close: Rc<dyn Fn()> = Rc::new(move || {
            if let Some(cb) = &on_open_change {
                cb(false);
            }
        });
        let cancel = Rc::clone(&close);
        let style = Rc::new(style);

        layer(
            move || open.get(),
            cancel,
            move || {
                let t = theme();
                let lbl = labels();
                let close = Rc::clone(&close);
                let close_text = close_label.clone().unwrap_or(lbl.close);
                let previous_text = previous_label.clone().unwrap_or(lbl.previous_slide);
                let next_text = next_label.clone().unwrap_or(lbl.next_slide);
                let zoom_text = lbl.zoom;
                let progress = lbl.step_progress;
                let zoomed = signal(false);
                effect(move || {
                    at.get();
                    untracked(|| zoomed.set(false));
                });
                keys(&turn);

                let items = Rc::clone(&items);
                let item = computed(move || items.get().get(at.get()).cloned());
                let header = view()
                    .flex_row()
                    .items_center()
                    .justify_between()
                    .w_full()
                    .child(
                        text(move || format!("{} / {}", at.get() + 1, last.get() + 1))
                            .label(move || {
                                SharedString::from(format_pin_digit_label(
                                    &progress,
                                    at.get() + 1,
                                    last.get() + 1,
                                ))
                            })
                            .accessibility_live_region(|| LiveRegion::Polite)
                            .typography(t.typography.detail)
                            .text_color(token_color(|c| c.text_secondary)),
                    )
                    .child(
                        view()
                            .flex_row()
                            .items_center()
                            .gap(px(t.space.s2))
                            .child(kept(
                                element_ref(),
                                Beside::After,
                                || false,
                                move || {
                                    button(zoom_text.clone())
                                        .variant(ButtonVariant::Secondary)
                                        .control_size(ControlSize::Sm)
                                        .selected(zoomed.get())
                                        .on_press(move || zoomed.set(!zoomed.get_untracked()))
                                        .into_element()
                                },
                            ))
                            .child(
                                button(close_text)
                                    .variant(ButtonVariant::Secondary)
                                    .control_size(ControlSize::Sm)
                                    .on_press(move || close()),
                            ),
                    );

                let (back, on) = (Rc::clone(&turn), Rc::clone(&turn));
                let footer = view()
                    .flex_row()
                    .items_center()
                    .justify_between()
                    .child(kept(
                        element_ref(),
                        Beside::After,
                        move || at.get() == 0,
                        turner(previous_text, move || at.get() == 0, move || back(false)),
                    ))
                    .child(kept(
                        element_ref(),
                        Beside::Before,
                        move || at.get() == last.get(),
                        turner(next_text, move || at.get() == last.get(), move || on(true)),
                    ));

                let panel = apply_style(
                    view()
                        .role(AccessibilityRole::Dialog)
                        .label(move || item.get().map_or_default(|item| item.alt))
                        .flex_col()
                        .w_full()
                        .max_w(px(WIDTH))
                        .p(px(t.space.s4))
                        .gap(px(t.space.s3))
                        .rounded(px(t.radius.lg))
                        .bg(token_color(|c| c.background_surface))
                        .border_1()
                        .border_color(token_color(|c| c.border_default))
                        .child(header)
                        .child(stage(item, zoomed, Rc::clone(&turn)))
                        .child(footer),
                    (*style).clone(),
                );
                view()
                    .flex_1()
                    .p_safe_area()
                    .items_center()
                    .justify_center()
                    .bg(token_color(|c| c.scrim))
                    .child(panel)
                    .into_element()
            },
        )
    }
}

/// Left and Right turn to the item on that side, which right to left is the other one.
fn keys(turn: &Rc<dyn Fn(bool)>) {
    let turn = Rc::clone(turn);
    effect(move || {
        let forward = if direction().is_rtl() {
            "left"
        } else {
            "right"
        };
        for key in ["left", "right"] {
            let turn = Rc::clone(&turn);
            on_key_with(
                key,
                KeyOptions {
                    repeat: true,
                    ..KeyOptions::default()
                },
                move |_| turn(key == forward),
            );
        }
    });
}

/// What draws the button for a neighbor, made again as an end is reached and left.
fn turner(
    label: SharedString,
    at_end: impl Fn() -> bool + 'static,
    turn: impl Fn() + Clone + 'static,
) -> impl Fn() -> AnyElement {
    let at_end = computed(at_end);
    move || {
        button(label.clone())
            .variant(ButtonVariant::Secondary)
            .control_size(ControlSize::Sm)
            .disabled(at_end.get())
            .on_press(turn.clone())
            .into_element()
    }
}

/// The item shown, which a finger turns to its neighbors.
fn stage(item: Memo<Option<LightboxItem>>, zoomed: Signal<bool>, turn: Rc<dyn Fn(bool)>) -> View {
    let t = theme();
    let x = animated_value(0.0);
    view()
        .w_full()
        .overflow_hidden()
        .rounded(px(t.radius.md))
        .bg(token_color(|c| c.background_raised))
        .child(
            view()
                .w_full()
                .pan_activation(
                    PanActivation::default().active_offset_x(PanActivation::MIN_DISTANCE),
                )
                .pan_values(Some(&x), None)
                .bind_translate_x(&x)
                .on_pan_end(move |event: &PanEvent| {
                    settle(x, 0.0);
                    let (by, speed) = (event.translation.x.0, event.velocity_x);
                    if !event.cancelled && (by.abs() > TURN || speed.abs() > FLICK) {
                        let leftward = if speed.abs() > FLICK { speed } else { by } < 0.0;
                        turn(leftward != direction().is_rtl());
                    }
                })
                .child(dynamic(move || {
                    item.get()
                        .map_or_else(|| view().into_element(), |item| media(item, zoomed))
                })),
        )
}

fn media(item: LightboxItem, zoomed: Signal<bool>) -> AnyElement {
    let t = theme();
    let height = move || px(if zoomed.get() { ZOOMED } else { FRAME });
    let failed = signal(false);
    let alt = item.alt;
    let src = item.src;
    let missing = src.is_none();
    let picture = when(move || missing || failed.get(), {
        let alt = alt.clone();
        move || {
            view()
                .w_full()
                .min_h(height)
                .flex_col()
                .items_center()
                .justify_center()
                .gap(px(t.space.s2))
                .child(
                    icon(tokens::Icon::Image)
                        .icon_size(IconSize::Xl)
                        .color(token_color(|c| c.text_secondary)),
                )
                .child(
                    text(alt.clone())
                        .typography(t.typography.body_strong)
                        .text_color(token_color(|c| c.text_primary)),
                )
                .into_element()
        }
    })
    .otherwise(move || {
        image(ImageSrc::from(src.clone().unwrap_or_default()))
            .role(AccessibilityRole::Image)
            .label(alt.clone())
            .w_full()
            .h(height)
            .object_fit(ResizeMode::Contain)
            .on_error(move |_: &str| failed.set(true))
            .into_element()
    });
    let mut column = view()
        .flex_col()
        .items_center()
        .w_full()
        .p(px(t.space.s4))
        .gap(px(t.space.s2))
        .child(picture);
    if let Some(caption) = item.caption {
        column = column.child(
            text(caption)
                .typography(t.typography.detail)
                .text_color(token_color(|c| c.text_secondary)),
        );
    }
    column.into_element()
}
