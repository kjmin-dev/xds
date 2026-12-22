//! Pickers preview section: Select, Combobox, `DatePicker`, `DateRangePicker`, `TimePicker`, `DateTimePicker`, `ColorPicker`.

use chrono::NaiveDate;
use nsh_core::prelude::*;

use super::section_card;
use crate::components::pickers::{
    ColorPicker, Combobox, DatePicker, DateRangePicker, DateTimePicker, Select, SelectOption,
    TimePicker,
};
use crate::theme::theme;

pub(super) fn render() -> AnyElement {
    let tok = theme();

    let options = vec![
        SelectOption::new("us", "United States"),
        SelectOption::new("kr", "South Korea"),
        SelectOption::new("jp", "Japan"),
        SelectOption::new("de", "Germany"),
    ];

    let select = Select::new(options.clone()).label("Country").value("kr");
    let combobox = Combobox::new(options)
        .label("Region")
        .placeholder("Search region...");
    let date = DatePicker::new()
        .label("Launch date")
        .value(NaiveDate::from_ymd_opt(2026, 6, 15));
    let date_range = DateRangePicker::new()
        .label("Sprint window")
        .min_length(7)
        .max_length(21);
    let time = TimePicker::new().label("Standup").value("09:30");
    let date_time = DateTimePicker::new()
        .label("Release slot")
        .value("2026-06-15T14:00");
    let color = ColorPicker::new("#4F46E5").label("Brand accent");

    section_card(
        "Pickers",
        "Select, combobox, date/time/range pickers, and color picker.",
        view()
            .flex_col()
            .gap(px(tok.space.s3))
            .child(select)
            .child(combobox)
            .child(date)
            .child(date_range)
            .child(time)
            .child(date_time)
            .child(color),
    )
}
