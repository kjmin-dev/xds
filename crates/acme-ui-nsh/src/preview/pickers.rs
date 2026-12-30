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
    // The rooms of a building by floor, one of them closed.
    let room = Select::new([
        SelectOption::new("maple", "Maple").group("First floor"),
        SelectOption::new("cedar", "Cedar")
            .description("Closed for repairs")
            .disabled(true)
            .group("First floor"),
        SelectOption::new("birch", "Birch").group("Second floor"),
        SelectOption::new("elm", "Elm").group("Second floor"),
    ])
    .label("Meeting room")
    .placeholder("Choose a room")
    .value("maple")
    .clearable(true);
    let combobox = Combobox::new(options)
        .label("Region")
        .placeholder("Search region...");
    let offices = signal(vec![
        SelectOption::new("berlin", "Berlin"),
        SelectOption::new("lisbon", "Lisbon"),
        SelectOption::new("seoul", "Seoul"),
    ]);
    let cities = signal(vec![SharedString::from("seoul")]);
    let several = Combobox::new([])
        .label("Offices")
        .placeholder("Add cities")
        .description("Choose one or more offices, or type a new one.")
        .options(offices)
        .multiple(true)
        .chosen(cities)
        .on_values_change(move |values| cities.set(values))
        .on_create(move |name| {
            offices.update(|all| all.push(SelectOption::new(name.clone(), name.clone())));
            cities.update(|chosen| chosen.push(name));
        });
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
        .value("2026-06-15T14:00")
        .clearable(true);
    let color = ColorPicker::new("#4F46E5").label("Brand accent");

    section_card(
        "Pickers",
        "Select, combobox, date/time/range pickers, and color picker.",
        view()
            .flex_col()
            .gap(px(tok.space.s3))
            .child(select)
            .child(room)
            .child(combobox)
            .child(several)
            .child(date)
            .child(date_range)
            .child(time)
            .child(date_time)
            .child(color),
    )
}
