//! Selection: switches, checkboxes, a segmented control and radio groups.

use gpui_kit::component::Disableable as _;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{Context, Div, ParentElement as _, SharedString, Styled as _, div, px};

use crate::RadioGroup;
use crate::RadioOption;
use crate::SegmentedControl;
use crate::checkbox;
use crate::switch;

use super::DesignPreview;
use super::Look;
use super::labelled;
use super::section;

const BILLING: [(&str, &str, &str); 3] = [
    ("monthly", "Monthly", "Pay as you go, and stop at any time."),
    ("yearly", "Yearly", "Two months free, paid once a year."),
    ("team", "Team", "Five people or more, paid per seat."),
];

const DELIVERY: [(&str, &str); 3] = [
    ("standard", "Standard"),
    ("express", "Express"),
    ("pickup", "Pick up in store"),
];

const VIEWS: [&str; 3] = ["Day", "Week", "Month"];

/// What is switched on and chosen.
pub(super) struct State {
    /// The List section's row switches it too: the two are one setting.
    pub(super) notifications: bool,
    remember: bool,
    view: usize,
    billing: SharedString,
    delivery: Option<SharedString>,
}

impl Default for State {
    fn default() -> Self {
        Self {
            notifications: true,
            remember: true,
            view: 1,
            billing: "yearly".into(),
            delivery: None,
        }
    }
}

pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    let Look {
        t, dir, secondary, ..
    } = look;
    let state = &preview.selection;
    let delivery = || DELIVERY.map(|(value, label)| RadioOption::new(value, label));
    let radio_groups = labelled("radio", secondary, t, dir)
        .items_start()
        .child(
            div().w(px(280.0)).child(
                RadioGroup::new(
                    "billing",
                    "Billing",
                    BILLING.map(|(value, label, terms)| {
                        RadioOption::new(value, label).description(terms)
                    }),
                )
                .value(state.billing.clone())
                .on_change(cx.listener(|this, value: &SharedString, _, cx| {
                    this.selection.billing = value.clone();
                    cx.notify();
                })),
            ),
        )
        .child(
            div().w(px(220.0)).child(
                RadioGroup::new("delivery", "Delivery", delivery())
                    .when_some(state.delivery.clone(), |group, value| group.value(value))
                    .error(
                        state
                            .delivery
                            .is_none()
                            .then_some("Choose how the order reaches you."),
                    )
                    .on_change(cx.listener(|this, value: &SharedString, _, cx| {
                        this.selection.delivery = Some(value.clone());
                        cx.notify();
                    })),
            ),
        )
        .child(
            div().w(px(180.0)).child(
                RadioGroup::new("delivery-locked", "Delivery, locked", delivery())
                    .value("express")
                    .disabled(true),
            ),
        );

    section("Selection", t)
        .child(
            labelled("switch", secondary, t, dir)
                .child(
                    switch("notifications", state.notifications)
                        .label("Notifications")
                        .on_click(cx.listener(|this, checked: &bool, _, cx| {
                            this.selection.notifications = *checked;
                            cx.notify();
                        })),
                )
                .child(switch("switch-off", false).label("Off"))
                .child(switch("switch-locked", true).label("Locked").disabled(true)),
        )
        .child(
            labelled("checkbox", secondary, t, dir)
                .child(
                    checkbox("remember", state.remember)
                        .label("Remember me")
                        .on_click(cx.listener(|this, checked: &bool, _, cx| {
                            this.selection.remember = *checked;
                            cx.notify();
                        })),
                )
                .child(checkbox("checkbox-off", false).label("Unchecked"))
                .child(
                    checkbox("checkbox-some", false)
                        .label("Some selected")
                        .indeterminate(true),
                )
                .child(
                    checkbox("checkbox-locked", true)
                        .label("Locked")
                        .disabled(true),
                )
                .child(
                    checkbox("checkbox-some-locked", false)
                        .label("Some selected, locked")
                        .indeterminate(true)
                        .disabled(true),
                ),
        )
        .child(
            labelled("segmented", secondary, t, dir).child(
                SegmentedControl::new("view", VIEWS)
                    .label("Calendar view")
                    .selected(state.view)
                    .on_change(cx.listener(|this, index: &usize, _, cx| {
                        this.selection.view = *index;
                        cx.notify();
                    })),
            ),
        )
        .child(radio_groups)
}
