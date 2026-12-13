//! Controls preview section: Checkbox, `CheckboxGroup`, Switch, `RadioGroup`, `SegmentedControl`, Slider, Rating.

use nsh_core::prelude::*;

use super::section_card;
use crate::components::controls::{
    CheckboxGroup, CheckboxOption, RadioGroup, RadioOption, Rating, SegmentedControl, Slider,
    checkbox, switch,
};
use crate::theme::theme;

pub(super) fn render() -> AnyElement {
    let tok = theme();

    let checks = view()
        .flex_row()
        .flex_wrap()
        .items_center()
        .gap(px(tok.space.s4))
        .child(checkbox(true).label("Accept terms"))
        .child(checkbox(false).label("Indeterminate").indeterminate(true))
        .child(switch(true).label("Notifications"));

    let group = CheckboxGroup::new(vec![
        CheckboxOption::new("email", "Email"),
        CheckboxOption::new("push", "Push"),
        CheckboxOption::new("sms", "SMS"),
    ])
    .label("Channels")
    .values(vec![SharedString::from("email")]);

    let radios = RadioGroup::new(vec![
        RadioOption::new("fast", "Fast"),
        RadioOption::new("balanced", "Balanced"),
        RadioOption::new("thorough", "Thorough"),
    ])
    .label("Mode")
    .value("balanced");

    let segmented = SegmentedControl::new(["Day", "Week", "Month"]).selected(1);

    let slider = Slider::new(40.0)
        .label("Volume")
        .min(0.0)
        .max(100.0)
        .show_value(true);
    let rating = Rating::new(4.0).max(5).label("Quality");

    section_card(
        "Controls",
        "Checkboxes, switches, radio groups, segmented controls, sliders, and ratings.",
        view()
            .flex_col()
            .gap(px(tok.space.s3))
            .child(checks)
            .child(group)
            .child(radios)
            .child(segmented)
            .child(slider)
            .child(rating),
    )
}
