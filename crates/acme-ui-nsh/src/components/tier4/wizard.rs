//! The steps of a [`FormWizard`] and the buttons between them.

use std::rc::Rc;

use acme_tokens as tokens;
use nsh_core::LiveRegion;
use nsh_core::prelude::*;

use super::layer::{Beside, kept};
use super::{FormWizard, FormWizardStep, HapticKind, trigger_haptic};
use crate::a11y::{apply_style, format_pin_digit_label};
use crate::components::buttons::{ButtonVariant, ControlSize, button};
use crate::components::media::{IconSize, icon};
use crate::labels::labels;
use crate::theme::{TypographyExt as _, theme, token_color};

/// The circle with a step's number.
const BADGE: f32 = 22.0;

impl IntoElement for FormWizard {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let lbl = labels();
        let steps: Rc<[FormWizardStep]> = self.steps.into();
        let last = steps.len().saturating_sub(1);
        let given = self.current_step;
        let at = computed(move || given.get().min(last));
        let can_advance = self.can_advance;
        let can_advance = computed(move || can_advance.get());

        let progress = lbl.step_progress;
        let header = view()
            .flex_row()
            .items_center()
            .justify_between()
            .gap(px(t.space.s2))
            .child(
                text(self.label.clone())
                    .role(AccessibilityRole::Header)
                    .typography(t.typography.body_strong)
                    .text_color(token_color(|c| c.text_primary)),
            )
            .child(
                text(move || format_pin_digit_label(&progress, at.get() + 1, last + 1))
                    // Read out as each step comes up.
                    .accessibility_live_region(|| LiveRegion::Polite)
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.text_secondary)),
            );

        let mut step_bar = view().flex_row().flex_wrap().gap(px(t.space.s3));
        for (index, step) in steps.iter().enumerate() {
            step_bar = step_bar.child(marker(step, index, at, lbl.optional.clone()));
        }

        let mut root = view()
            .role(AccessibilityRole::Group)
            .label(self.label)
            .flex_col()
            .w_full()
            .gap(px(t.space.s3))
            .p(px(t.space.s4))
            .rounded(px(t.radius.md))
            .bg(token_color(|c| c.background_surface))
            .border_1()
            .border_color(token_color(|c| c.border_default))
            .child(header)
            .child(step_bar);

        let described = Rc::clone(&steps);
        let description = computed(move || {
            let step = described.get(at.get())?;
            step.description.clone()
        });
        root = root.child(when(
            move || description.with(Option::is_some),
            move || {
                text(move || description.get().unwrap_or_default())
                    .typography(t.typography.body)
                    .text_color(token_color(|c| c.text_secondary))
            },
        ));
        if let Some(summary) = self.summary {
            root = root.child(
                view()
                    .p(px(t.space.s3))
                    .rounded(px(t.radius.sm))
                    .bg(token_color(|c| c.background_raised))
                    .child(
                        text(summary)
                            .typography(t.typography.body)
                            .text_color(token_color(|c| c.text_primary)),
                    ),
            );
        }
        if !self.children.is_empty() {
            root = root.child(
                view()
                    .flex_col()
                    .gap(px(t.space.s2))
                    .children(self.children),
            );
        }

        let on_step_change = self.on_step_change;
        let go: Rc<dyn Fn(usize)> = Rc::new(move |to| {
            if let Some(cb) = &on_step_change {
                cb(to);
            }
        });
        let on_complete = self.on_complete;
        let complete: Rc<dyn Fn()> = Rc::new(move || {
            trigger_haptic(HapticKind::NotificationSuccess);
            if let Some(cb) = &on_complete {
                cb();
            }
        });
        let back_text = self.previous_label.unwrap_or(lbl.back);
        let next_text = self.next_label.unwrap_or(lbl.next);
        let complete_text = self.complete_label.unwrap_or(lbl.complete);
        let back = Rc::clone(&go);
        root = root.child(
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
                            .on_press(move || back(at.get_untracked().saturating_sub(1)))
                            .into_element()
                    },
                ))
                .child(kept(
                    element_ref(),
                    Beside::Before,
                    move || !can_advance.get(),
                    move || {
                        let (go, complete) = (Rc::clone(&go), Rc::clone(&complete));
                        let done = at.get() == last;
                        button(if done {
                            complete_text.clone()
                        } else {
                            next_text.clone()
                        })
                        .variant(ButtonVariant::Primary)
                        .control_size(ControlSize::Sm)
                        .disabled(!can_advance.get())
                        .on_press(move || {
                            if done {
                                complete();
                            } else {
                                go(at.get_untracked() + 1);
                            }
                        })
                        .into_element()
                    },
                )),
        );
        apply_style(root, self.style).into_element()
    }
}

/// A step among the others: its number, or a check once it is done, and its title.
fn marker(step: &FormWizardStep, index: usize, at: Memo<usize>, optional: SharedString) -> View {
    let t = theme();
    let current = computed(move || at.get() == index);
    let done = computed(move || index < at.get());
    let filled = move || current.get() || done.get();
    let said = if step.optional {
        SharedString::from(format!("{}, {optional}", step.title))
    } else {
        step.title.clone()
    };
    let mut words = view().flex_col().child(
        text(step.title.clone())
            .typography(t.typography.body)
            .style_when(
                move || current.get(),
                |st| st.typography(theme().typography.body_strong),
            )
            .text_color(move || {
                if current.get() {
                    token_color(|c| c.text_primary)
                } else {
                    token_color(|c| c.text_secondary)
                }
            }),
    );
    if step.optional {
        words = words.child(
            text(optional)
                .typography(t.typography.detail)
                .text_color(token_color(|c| c.text_secondary)),
        );
    }
    view()
        .accessible(true)
        .label(said)
        .accessibility_state(move || AccessibilityState {
            selected: current.get(),
            ..AccessibilityState::default()
        })
        .flex_row()
        .items_center()
        .gap(px(t.space.s2))
        .child(
            view()
                .size(px(BADGE))
                .rounded(px(t.radius.full))
                .items_center()
                .justify_center()
                .bg(move || {
                    if filled() {
                        token_color(|c| c.accent_default)
                    } else {
                        token_color(|c| c.background_raised)
                    }
                })
                .child(
                    when(
                        move || done.get(),
                        || {
                            icon(tokens::Icon::Check)
                                .icon_size(IconSize::Sm)
                                .color(token_color(|c| c.text_on_accent))
                                .into_element()
                        },
                    )
                    .otherwise(move || {
                        text(format!("{}", index + 1))
                            .typography(t.typography.detail)
                            .text_color(move || {
                                if filled() {
                                    token_color(|c| c.text_on_accent)
                                } else {
                                    token_color(|c| c.text_secondary)
                                }
                            })
                            .into_element()
                    }),
                ),
        )
        .child(words)
}
