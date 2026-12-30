//! Controls: selects, a combobox, date, date range and time pickers, and sliders.

use chrono::NaiveDate;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{Context, Div, ParentElement as _, SharedString, Styled as _, div, px};

use crate::Combobox;
use crate::DatePicker;
use crate::DateRange;
use crate::DateRangePicker;
use crate::DirectionalExt as _;
use crate::Select;
use crate::SelectOption;
use crate::Slider;
use crate::TimePicker;

use super::DesignPreview;
use super::Look;
use super::PreviewOverlay;
use super::labelled;
use super::section;

const COUNTRIES: [(&str, &str); 6] = [
    ("br", "Brazil"),
    ("ca", "Canada"),
    ("fr", "France"),
    ("de", "Germany"),
    ("jp", "Japan"),
    ("kr", "South Korea"),
];

/// The rooms of a building by floor, one of them closed.
fn rooms() -> [SelectOption; 4] {
    [
        SelectOption::new("maple", "Maple").group("First floor"),
        SelectOption::new("cedar", "Cedar")
            .description("Closed for repairs")
            .disabled(true)
            .group("First floor"),
        SelectOption::new("birch", "Birch").group("Second floor"),
        SelectOption::new("elm", "Elm").group("Second floor"),
    ]
}

/// More than the list shows at once, so it scrolls, with the chosen one near the end.
const TIME_ZONES: [(&str, &str, &str); 12] = [
    ("honolulu", "Honolulu", "UTC−10"),
    ("los-angeles", "Los Angeles", "UTC−8"),
    ("denver", "Denver", "UTC−7"),
    ("chicago", "Chicago", "UTC−6"),
    ("new-york", "New York", "UTC−5"),
    ("sao-paulo", "São Paulo", "UTC−3"),
    ("london", "London", "UTC+0"),
    ("berlin", "Berlin", "UTC+1"),
    ("dubai", "Dubai", "UTC+4"),
    ("delhi", "Delhi", "UTC+5:30"),
    ("seoul", "Seoul", "UTC+9"),
    ("sydney", "Sydney", "UTC+10"),
];

const LANGUAGES: [(&str, &str); 4] = [
    ("en", "English"),
    ("ko", "한국어"),
    ("ja", "日本語"),
    ("de", "Deutsch"),
];

/// The cities the combobox finds by typing; one has an accent that typing can leave out.
const CITIES: [(&str, &str); 8] = [
    ("berlin", "Berlin"),
    ("busan", "Busan"),
    ("lisbon", "Lisbon"),
    ("melbourne", "Melbourne"),
    ("osaka", "Osaka"),
    ("sao-paulo", "São Paulo"),
    ("seoul", "Seoul"),
    ("toronto", "Toronto"),
];

/// The days the select of several chooses reminders on.
const WEEKDAYS: [(&str, &str); 5] = [
    ("mon", "Monday"),
    ("tue", "Tuesday"),
    ("wed", "Wednesday"),
    ("thu", "Thursday"),
    ("fri", "Friday"),
];

/// Tags for the multi-select combobox preview.
const TAGS: [(&str, &str); 6] = [
    ("design", "Design"),
    ("desktop", "Desktop"),
    ("mobile", "Mobile"),
    ("tokens", "Tokens"),
    ("a11y", "Accessibility"),
    ("release", "Release"),
];

/// A day of the preview's fixtures.
const fn day(year: i32, month: u32, day: u32) -> NaiveDate {
    NaiveDate::from_ymd_opt(year, month, day).expect("a fixture day is a real day")
}

/// What the controls are set to.
pub(super) struct State {
    time_zone: SharedString,
    country: Option<SharedString>,
    room: Option<SharedString>,
    reminder_days: Vec<SharedString>,
    city: SharedString,
    tags: Vec<SharedString>,
    /// The tags there are, to which the person may add.
    known_tags: Vec<(SharedString, SharedString)>,
    due_date: NaiveDate,
    start_date: Option<NaiveDate>,
    stay: DateRange,
    leave: Option<DateRange>,
    reminder_time: SharedString,
    meeting_time: Option<SharedString>,
    volume: f32,
    speed: f32,
    price_range: (f32, f32),
}

impl Default for State {
    fn default() -> Self {
        Self {
            time_zone: "seoul".into(),
            country: None,
            room: Some("maple".into()),
            reminder_days: vec!["mon".into(), "thu".into()],
            city: "lisbon".into(),
            tags: vec!["design".into(), "a11y".into()],
            known_tags: TAGS
                .map(|(value, label)| (value.into(), label.into()))
                .into(),
            due_date: day(2026, 3, 10),
            start_date: None,
            stay: DateRange::new(day(2026, 3, 10), day(2026, 3, 14)),
            leave: None,
            reminder_time: "09:30".into(),
            meeting_time: None,
            volume: 60.0,
            speed: 1.25,
            price_range: (20.0, 75.0),
        }
    }
}

pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    let Look {
        t, dir, secondary, ..
    } = look;
    let state = &preview.controls;
    let field = |select: Select| div().w(px(300.0)).child(select);
    let countries = || COUNTRIES.map(|(value, label)| SelectOption::new(value, label));
    let selects = preview.mark_overlay(
        PreviewOverlay::Select,
        labelled("select", secondary, t, dir).items_start().child(
            div()
                .flex_1()
                .flex()
                .flex_row_in(dir)
                .flex_wrap()
                .gap(px(t.space.s4))
                .child(field(
                    Select::new(
                        "time-zone",
                        "Time zone",
                        TIME_ZONES.map(|(value, label, offset)| {
                            SelectOption::new(value, label).description(offset)
                        }),
                    )
                    .value(state.time_zone.clone())
                    .description("Reminders follow it.")
                    .default_open(preview.overlay == Some(PreviewOverlay::Select))
                    .on_change(cx.listener(
                        |this, value: &SharedString, _, cx| {
                            this.controls.time_zone = value.clone();
                            cx.notify();
                        },
                    )),
                ))
                .child(field(
                    Select::new("country", "Country", countries())
                        .placeholder("Choose a country")
                        .when_some(state.country.clone(), |select, value| select.value(value))
                        .on_change(cx.listener(|this, value: &SharedString, _, cx| {
                            this.controls.country = Some(value.clone());
                            cx.notify();
                        })),
                ))
                .child(field(
                    Select::new(
                        "language",
                        "Language",
                        LANGUAGES.map(|(value, label)| SelectOption::new(value, label)),
                    )
                    .placeholder("Choose a language")
                    .error(Some("Choose the language of the app.")),
                ))
                .child(field(
                    Select::new(
                        "reminder-days",
                        "Reminder days",
                        WEEKDAYS.map(|(value, label)| SelectOption::new(value, label)),
                    )
                    .placeholder("Choose days")
                    .description("Choose as many as you like.")
                    .multiple(true)
                    .values(state.reminder_days.clone())
                    .on_values_change(cx.listener(
                        |this, values: &Vec<SharedString>, _, cx| {
                            this.controls.reminder_days.clone_from(values);
                            cx.notify();
                        },
                    )),
                ))
                .child(
                    div().w(px(300.0)).child(
                        Combobox::new(
                            "city",
                            "City",
                            CITIES.map(|(value, label)| SelectOption::new(value, label)),
                        )
                        .placeholder("Search cities")
                        .description("Type a few letters to find it.")
                        .value(state.city.clone())
                        .on_change(cx.listener(
                            |this, value: &SharedString, _, cx| {
                                this.controls.city = value.clone();
                                cx.notify();
                            },
                        )),
                    ),
                )
                .child(
                    div().w(px(300.0)).child(
                        Combobox::multiple(
                            "tags",
                            "Tags",
                            state.known_tags.iter().map(|(value, label)| {
                                SelectOption::new(value.clone(), label.clone())
                            }),
                        )
                        .placeholder("Add tags")
                        .description(
                            "Choose several tags, or type a new one. Backspace removes the last.",
                        )
                        .values(state.tags.clone())
                        .on_values_change(cx.listener(|this, values: &[SharedString], _, cx| {
                            this.controls.tags = values.to_vec();
                            cx.notify();
                        }))
                        .on_create(cx.listener(
                            |this, name: &SharedString, _, cx| {
                                this.controls.known_tags.push((name.clone(), name.clone()));
                                this.controls.tags.push(name.clone());
                                cx.notify();
                            },
                        )),
                    ),
                )
                .child(field(
                    Select::new("room", "Meeting room", rooms())
                        .placeholder("Choose a room")
                        .when_some(state.room.clone(), |select, value| select.value(value))
                        .on_change(cx.listener(|this, value: &SharedString, _, cx| {
                            this.controls.room = Some(value.clone());
                            cx.notify();
                        }))
                        .clearable(true)
                        .on_clear(cx.listener(|this, (): &(), _, cx| {
                            this.controls.room = None;
                            cx.notify();
                        })),
                ))
                .child(field(
                    Select::new("region", "Region", countries())
                        .value("kr")
                        .description("Set by your organization.")
                        .disabled(true),
                )),
        ),
    );
    // Fixed days, so the calendar opens on a month that holds no today and a capture of it
    // does not change from day to day.
    let date_pickers = preview.mark_overlay(
        PreviewOverlay::DatePicker,
        labelled("date picker", secondary, t, dir)
            .items_start()
            .child(
                div()
                    .flex_1()
                    .flex()
                    .flex_row_in(dir)
                    .flex_wrap()
                    .gap(px(t.space.s4))
                    .child(
                        div().w(px(300.0)).child(
                            DatePicker::new("due-date", "Due date")
                                .value(state.due_date)
                                .min(day(2026, 3, 5))
                                .max(day(2026, 4, 20))
                                .description("Within the current sprint.")
                                .default_open(preview.overlay == Some(PreviewOverlay::DatePicker))
                                .on_change(cx.listener(|this, value: &NaiveDate, _, cx| {
                                    this.controls.due_date = *value;
                                    cx.notify();
                                })),
                        ),
                    )
                    .child(
                        div().w(px(300.0)).child(
                            DatePicker::new("start-date", "Start date")
                                .when_some(state.start_date, |picker, value| picker.value(value))
                                .placeholder("Choose a day")
                                .error(
                                    state
                                        .start_date
                                        .is_none()
                                        .then_some("Choose when the project starts."),
                                )
                                .on_change(cx.listener(|this, value: &NaiveDate, _, cx| {
                                    this.controls.start_date = Some(*value);
                                    cx.notify();
                                })),
                        ),
                    )
                    .child(
                        div().w(px(300.0)).child(
                            DatePicker::new("locked-date", "Locked")
                                .value(day(2026, 3, 10))
                                .disabled(true),
                        ),
                    ),
            ),
    );
    // The same fixed days as the date pickers': a stay inside March, and a leave with no
    // bounds and no minimum, where the same day twice is a range of one day.
    let date_range_pickers = preview.mark_overlay(
        PreviewOverlay::DateRange,
        labelled("date range picker", secondary, t, dir)
            .items_start()
            .child(
                div()
                    .flex_1()
                    .flex()
                    .flex_row_in(dir)
                    .flex_wrap()
                    .gap(px(t.space.s4))
                    .child(
                        div().w(px(300.0)).child(
                            DateRangePicker::new("stay", "Stay")
                                .value(state.stay)
                                .min(day(2026, 3, 5))
                                .max(day(2026, 4, 20))
                                .min_length(2)
                                .max_length(14)
                                .start_label("Check-in")
                                .end_label("Check-out")
                                .description("Two nights at least.")
                                .default_open(preview.overlay == Some(PreviewOverlay::DateRange))
                                .on_change(cx.listener(|this, value: &DateRange, _, cx| {
                                    this.controls.stay = *value;
                                    cx.notify();
                                })),
                        ),
                    )
                    .child(
                        div().w(px(300.0)).child(
                            DateRangePicker::new("leave", "Leave")
                                .when_some(state.leave, |picker, value| picker.value(value))
                                .placeholder("Choose the days")
                                .error(
                                    state
                                        .leave
                                        .is_none()
                                        .then_some("Choose the days of your leave."),
                                )
                                .on_change(cx.listener(|this, value: &DateRange, _, cx| {
                                    this.controls.leave = Some(*value);
                                    cx.notify();
                                })),
                        ),
                    )
                    .child(
                        div().w(px(300.0)).child(
                            DateRangePicker::new("locked-range", "Locked range")
                                .value(DateRange::new(day(2026, 3, 10), day(2026, 3, 14)))
                                .disabled(true),
                        ),
                    ),
            ),
    );
    // The times of the working day, half an hour apart; any quarter of an hour; and a locked
    // one.
    let time_pickers = labelled("time picker", secondary, t, dir)
        .items_start()
        .child(
            div()
                .flex_1()
                .flex()
                .flex_row_in(dir)
                .flex_wrap()
                .gap(px(t.space.s4))
                .child(
                    div().w(px(300.0)).child(
                        TimePicker::new("reminder-time", "Reminder time")
                            .value(state.reminder_time.clone())
                            .min("08:00")
                            .max("20:00")
                            .description("Every half hour, through the working day.")
                            .on_change(cx.listener(|this, value: &SharedString, _, cx| {
                                this.controls.reminder_time = value.clone();
                                cx.notify();
                            })),
                    ),
                )
                .child(
                    div().w(px(300.0)).child(
                        TimePicker::new("meeting-time", "Meeting time")
                            .when_some(state.meeting_time.clone(), |picker, value| {
                                picker.value(value)
                            })
                            .step(15)
                            .placeholder("Choose a time")
                            .error(
                                state
                                    .meeting_time
                                    .is_none()
                                    .then_some("Choose when the meeting starts."),
                            )
                            .on_change(cx.listener(|this, value: &SharedString, _, cx| {
                                this.controls.meeting_time = Some(value.clone());
                                cx.notify();
                            })),
                    ),
                )
                .child(
                    div().w(px(300.0)).child(
                        TimePicker::new("locked-time", "Locked time")
                            .value("09:00")
                            .disabled(true),
                    ),
                ),
        );
    let sliders = labelled("slider", secondary, t, dir)
        .items_start()
        .child(
            div().w(px(240.0)).child(
                Slider::new("volume", "Volume", state.volume)
                    .show_value(true)
                    .on_change(cx.listener(|this, value: &f32, _, cx| {
                        this.controls.volume = *value;
                        cx.notify();
                    })),
            ),
        )
        .child(
            div().w(px(240.0)).child(
                Slider::new("speed", "Playback speed", state.speed)
                    .min(0.5)
                    .max(2.0)
                    .step(0.25)
                    .show_value(true)
                    .on_change(cx.listener(|this, value: &f32, _, cx| {
                        this.controls.speed = *value;
                        cx.notify();
                    })),
            ),
        )
        .child(
            div().w(px(240.0)).child(
                Slider::range("price-range", "Price range", state.price_range)
                    .min(0.0)
                    .max(100.0)
                    .step(5.0)
                    .show_value(true)
                    .on_values_change(cx.listener(|this, values: &(f32, f32), _, cx| {
                        this.controls.price_range = *values;
                        cx.notify();
                    })),
            ),
        )
        .child(
            div().w(px(240.0)).child(
                Slider::new("brightness", "Brightness", 40.0)
                    .show_value(true)
                    .disabled(true),
            ),
        );

    section("Controls", t)
        .child(selects)
        .child(date_pickers)
        .child(date_range_pickers)
        .child(time_pickers)
        .child(sliders)
}
