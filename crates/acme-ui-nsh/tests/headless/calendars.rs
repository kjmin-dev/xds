use std::time::Duration;

use nsh_core::platform::{Locale, LocaleSettings};

use super::*;

const fn day(year: i32, month: u32, day: u32) -> NaiveDate {
    NaiveDate::from_ymd_opt(year, month, day).expect("a day")
}

/// The whole of what `build` makes, on a device whose person has set `identifier`: a locale, and
/// what they changed of it.
fn mount_in(
    device: Device,
    identifier: &'static str,
    build: impl Fn() -> AnyElement + Clone + Send + Sync + 'static,
) -> Headless {
    let mut app = mount_on(device, move || {
        let build = build.clone();
        dynamic(move || {
            // Made again in the locale the test sets.
            let _ = locale();
            build()
        })
        .into_element()
    });
    app.set_environment(identifier, |environment| {
        environment.locale = Locale::parse(identifier).expect("a locale");
        environment.locale_settings = LocaleSettings::parse(identifier);
    })
    .expect("the device's locale");
    app
}

/// The middle of the view that shows `text`, along its row.
fn middle(app: &Headless, text: &str) -> f32 {
    let layout = app.screen().layout(&format!("text:{text}"));
    let bounds = layout.expect("one view").expect("laid out").bounds;
    bounds.origin.x.0 + bounds.size.width.0 / 2.0
}

fn calendar() -> AnyElement {
    Calendar::new("Release date")
        .value(Some(day(2026, 6, 15)))
        .into_element()
}

fn picker() -> AnyElement {
    DatePicker::new()
        .label("Due")
        .value(Some(day(2026, 6, 15)))
        .into_element()
}

#[test]
fn a_calendar_starts_its_weeks_and_names_its_days_as_the_device_does() {
    let _guard = serial();
    // The 14th of June 2026 is a Sunday, and the 20th a Saturday.
    for (locale, month, sunday, first) in [
        ("en-US", "June 2026", "Sun", "14"),
        ("en-GB", "June 2026", "Sun", "15"),
        ("ko-KR", "2026년 6월", "일", "14"),
        ("en-US-u-fw-sat", "June 2026", "Sun", "20"),
    ] {
        for (picks, build) in [(false, calendar as fn() -> AnyElement), (true, picker)] {
            for device in [Device::Desktop, PHONES[0], PHONES[1]] {
                let mut app = mount_in(device, locale, build);
                if picks {
                    app.press("role:button[Due]").expect("open it");
                    app.wait_for("text:14").expect("its calendar");
                }
                let case = format!("{locale}, {device:?}, a picker: {picks}");
                assert!(
                    app.screen().shows(month),
                    "{case}: {:?}",
                    app.screen().texts()
                );
                assert!(!app.screen().shows("2026-06"), "{case}");
                let from_name = middle(&app, sunday) - middle(&app, "14");
                assert!(from_name.abs() < 1.0, "{case}: {from_name}");
                let in_order =
                    ["14", "15", "16", "17", "18", "19", "20"].map(|day| middle(&app, day));
                let least = in_order.into_iter().fold(f32::INFINITY, f32::min);
                assert_eq!(middle(&app, first), least, "{case}");
            }
        }
    }
}

#[test]
fn a_calendar_says_its_days_in_full_and_which_one_is_chosen() {
    let _guard = serial();
    let app = mount(calendar);
    for (name, chosen) in [
        ("Monday, June 15, 2026", true),
        ("Tuesday, June 16, 2026", false),
    ] {
        let selected = app.screen().selected(&format!("role:button[{name}]"));
        assert_eq!(selected, Ok(chosen), "{name}");
    }
}

#[test]
fn a_date_picker_opens_in_a_sheet_for_a_finger_and_closes_with_the_choice() {
    let _guard = serial();
    for device in [Device::Desktop, PHONES[0], PHONES[1]] {
        let (chosen, on_change) = recorder::<Option<NaiveDate>>();
        let mut app = mount_on(device, move || {
            DatePicker::new()
                .label("Due")
                .value(Some(day(2026, 6, 15)))
                .on_change(on_change.clone())
                .into_element()
        });
        assert!(app.screen().shows("Jun 15, 2026"));
        app.press("role:button[Due]").expect("open it");
        app.wait_for("text:18").expect("its calendar");
        let touch = matches!(device, Device::Phone(_));
        // The sheet's title is the label again, and it has a control that closes it.
        assert_eq!(app.screen().count("text:Due"), Ok(1 + usize::from(touch)));
        assert_eq!(app.screen().count("label:Close"), Ok(usize::from(touch)));
        app.press("text:18").expect("choose a day");
        assert_eq!(recorded(&chosen), Some(Some(day(2026, 6, 18))));
        app.wait_for_gone("label:Next month", Duration::from_secs(2))
            .expect("it closes");
        assert!(app.screen().shows("Jun 18, 2026"));
    }
}

/// Presses keys on the day that has the focus, and says which day Enter then chooses.
fn led_to(app: &mut Headless, chosen: &Arc<Mutex<Option<NaiveDate>>>, keys: &[&str]) -> NaiveDate {
    for key in keys {
        app.press_key(key).expect(key);
    }
    app.press_key("enter").expect("choose the day");
    recorded(chosen).expect("a day was chosen")
}

#[test]
fn the_keys_move_the_focus_through_the_days_of_a_calendar() {
    // behavior: Calendar.movesFocusWithKeys
    let _guard = serial();
    let bounded = || {
        Calendar::new("Release date")
            .value(Some(day(2026, 6, 15)))
            .min(day(2026, 5, 10))
            .max(day(2027, 8, 20))
    };
    let (chosen, on_change) = recorder::<NaiveDate>();
    let mut app = mount(move || bounded().on_change(on_change.clone()).into_element());
    // The two month buttons, and then the days, which are one stop: the chosen one.
    for _ in 0..3 {
        app.press_key("tab").expect("into the days");
    }
    for (keys, to) in [
        (&["right"][..], day(2026, 6, 16)),
        (&["left", "left"], day(2026, 6, 14)),
        (&["down"], day(2026, 6, 21)),
        (&["up", "up"], day(2026, 6, 7)),
        (&["home"], day(2026, 6, 1)),
        (&["end"], day(2026, 6, 30)),
        // Into the next month, whose days are made as it is shown.
        (&["right", "right"], day(2026, 7, 2)),
        (&["left", "left", "left"], day(2026, 6, 29)),
        (&["pagedown"], day(2026, 7, 29)),
        (&["shift+pagedown"], day(2027, 7, 29)),
        // To the last day there is, and never past it.
        (&["pagedown"], day(2027, 8, 20)),
        (&["right"], day(2027, 8, 20)),
        (&["down"], day(2027, 8, 20)),
        (&["end"], day(2027, 8, 20)),
        (&["shift+pageup", "shift+pageup"], day(2026, 5, 10)),
        (&["left"], day(2026, 5, 10)),
        (&["home"], day(2026, 5, 10)),
    ] {
        assert_eq!(led_to(&mut app, &chosen, keys), to, "{keys:?}");
    }
    assert!(app.screen().shows("May 2026"));

    // The keys go the way the page is read.
    let (chosen, on_change) = recorder::<NaiveDate>();
    let mut app = mount(move || {
        set_direction(Direction::Rtl);
        bounded().on_change(on_change.clone()).into_element()
    });
    app.set_environment("right to left", |env| env.rtl = true)
        .expect("a page read from the right");
    for _ in 0..3 {
        app.press_key("tab").expect("into the days");
    }
    assert_eq!(led_to(&mut app, &chosen, &["left"]), day(2026, 6, 16));
}

#[test]
fn the_days_are_one_stop_of_the_tab_key_in_whatever_month_is_shown() {
    let _guard = serial();
    let (chosen, on_change) = recorder::<NaiveDate>();
    let mut app = mount(move || {
        view()
            .child(
                Calendar::new("Release date")
                    .value(Some(day(2026, 1, 31)))
                    .on_change(on_change.clone()),
            )
            .child(button("After"))
            .into_element()
    });
    for key in ["tab", "tab", "enter"] {
        app.press_key(key).expect("a month on");
    }
    assert!(app.screen().shows("February 2026"));
    // From the button to the days: the last one, since February has no 31st.
    app.press_key("tab").expect("into the days");
    assert_eq!(led_to(&mut app, &chosen, &[]), day(2026, 2, 28));
    // Out of them, and back to where they were left.
    app.press_key("tab").expect("out of them");
    app.press_key("shift+tab").expect("and back");
    assert_eq!(led_to(&mut app, &chosen, &["up"]), day(2026, 2, 21));
}

#[test]
fn a_date_picker_is_used_from_the_keyboard() {
    // behavior: DatePicker.returnsFocus
    let _guard = serial();
    let (chosen, on_change) = recorder::<Option<NaiveDate>>();
    let mut app = mount(move || {
        DatePicker::new()
            .label("Due")
            .value(Some(day(2026, 6, 15)))
            .on_change(on_change.clone())
            .into_element()
    });
    let closes = |app: &mut Headless| {
        app.wait_for_gone("label:Next month", Duration::from_secs(2))
            .expect("it closes");
    };
    app.press_key("tab").expect("the field");
    app.press_key("enter").expect("open it");
    app.wait_for("label:Next month").expect("its calendar");
    app.press_key("down").expect("a week on");
    app.press_key("escape").expect("think better of it");
    closes(&mut app);
    assert_eq!(recorded(&chosen), None, "nothing was chosen");
    // The field has the focus again: Enter opens it, on the day that is still chosen.
    app.press_key("enter").expect("open it again");
    app.wait_for("label:Next month").expect("its calendar");
    app.press_key("right").expect("a day on");
    app.press_key("enter").expect("choose it");
    closes(&mut app);
    assert_eq!(recorded(&chosen), Some(Some(day(2026, 6, 16))));
    app.press_key("space").expect("the field once more");
    app.wait_for("label:Next month").expect("its calendar");

    // From a month button too, which keeps its own keys.
    app.press_key("shift+tab").expect("the next month's");
    app.press_key("enter").expect("press it");
    assert!(app.screen().shows("July 2026"));
    app.press_key("escape").expect("leave it");
    closes(&mut app);
}

#[test]
fn escape_closes_the_calendar_alone_and_not_the_dialog_around_it() {
    let _guard = serial();
    let (closed, on_close) = recorder::<()>();
    let mut app = mount(move || {
        let on_close = on_close.clone();
        acme_ui_nsh::Dialog::new("Plan")
            .open(true)
            .on_close(move || on_close(()))
            .child(DatePicker::new().label("Due").value(Some(day(2026, 6, 15))))
            .into_element()
    });
    app.press("role:button[Due]").expect("open it");
    app.wait_for("label:Next month").expect("its calendar");
    app.press_key("escape").expect("close the calendar");
    app.wait_for_gone("label:Next month", Duration::from_secs(2))
        .expect("it closes");
    assert_eq!(recorded(&closed), None);
    app.press_key("escape").expect("close the dialog");
    assert_eq!(recorded(&closed), Some(()));
}

#[test]
fn the_keys_pass_over_the_days_a_range_cannot_end_on() {
    let _guard = serial();
    let (range, on_change) = recorder::<Option<DateRange>>();
    let mut app = mount(move || {
        DateRangePicker::new()
            .value(Some(DateRange {
                start: day(2026, 6, 10),
                end: day(2026, 6, 13),
            }))
            .min_length(3)
            .max_length(5)
            .on_change(on_change.clone())
            .into_element()
    });
    let mut ends_at = |keys: &[&str]| {
        app.press("role:button >> nth=1")
            .expect("open the end's calendar");
        app.wait_for("label:Next month").expect("its calendar");
        for key in keys {
            app.press_key(key).expect(key);
        }
        app.press_key("enter").expect("choose the end");
        app.wait_for_gone("label:Next month", Duration::from_secs(2))
            .expect("it closes");
        recorded(&range).flatten().expect("a range").end
    };
    // The end is from the 13th to the 15th.
    assert_eq!(ends_at(&["left"]), day(2026, 6, 13));
    assert_eq!(ends_at(&["end"]), day(2026, 6, 15));
    assert_eq!(ends_at(&["right"]), day(2026, 6, 15));
    assert_eq!(ends_at(&["home"]), day(2026, 6, 13));
    // A month on there is none, so it is the last one on the way.
    assert_eq!(ends_at(&["pagedown"]), day(2026, 6, 15));
}

#[test]
fn a_calendar_opens_between_its_bounds_and_its_month_buttons_stop_at_them() {
    let _guard = serial();
    // Nothing is chosen, and today is years after the last day.
    let bounded: fn() -> AnyElement = || {
        Calendar::new("Release date")
            .min(day(2020, 3, 10))
            .max(day(2020, 4, 20))
            .into_element()
    };
    let picks: fn() -> AnyElement = || {
        DatePicker::new()
            .label("Due")
            .min(day(2020, 3, 10))
            .max(day(2020, 4, 20))
            .into_element()
    };
    for (picks, build) in [(false, bounded), (true, picks)] {
        let mut app = mount(build);
        if picks {
            app.press("role:button[Due]").expect("open it");
        }
        let can = |app: &Headless| {
            ["Previous month", "Next month"].map(|label| {
                app.screen()
                    .enabled(&format!("label:{label}"))
                    .expect(label)
            })
        };
        assert!(
            app.screen().shows("April 2020"),
            "{:?}",
            app.screen().texts()
        );
        assert_eq!(can(&app), [true, false]);
        app.press("label:Previous month").expect("a month back");
        assert!(app.screen().shows("March 2020"));
        assert_eq!(can(&app), [false, true]);
    }
}

#[test]
fn a_time_chosen_before_a_day_is_todays() {
    // behavior: DateTimePicker.picksDateAndTime
    let _guard = serial();
    let picked = |min: Option<&'static str>, max: Option<&'static str>| {
        let (value, on_change) = recorder::<SharedString>();
        let mut app = mount(move || {
            let mut picker = DateTimePicker::new()
                .label("Slot")
                .use24_hour(true)
                .on_value_change(on_change.clone());
            if let Some(min) = min {
                picker = picker.min(min);
            }
            if let Some(max) = max {
                picker = picker.max(max);
            }
            picker.into_element()
        });
        app.press("role:button[Slot time]").expect("open the times");
        app.wait_for("text:01:30").expect("half an hour apart");
        assert!(!app.screen().shows("01:15"));
        app.press("text:01:30").expect("choose a time");
        let shown = app.screen().texts().join(" ");
        (recorded(&value).expect("it reports"), shown)
    };
    let today = chrono::Local::now().date_naive().to_string();
    let (value, shown) = picked(None, None);
    assert_eq!(value.as_str(), format!("{today}T01:30"));
    assert!(
        shown.contains(&today[..4]),
        "the field shows the day: {shown}"
    );
    // Today is outside the range, so it is the closest moment in it.
    assert_eq!(picked(None, Some("2020-04-20T16:00")).0, "2020-04-20T16:00");
    assert_eq!(picked(Some("2999-04-20T16:00"), None).0, "2999-04-20T16:00");
}

#[test]
fn typing_the_hour_moves_to_the_first_time_that_starts_with_it() {
    let _guard = serial();
    let (chosen, on_change) = recorder::<SharedString>();
    let mut app = mount(move || {
        TimePicker::new()
            .label("Starts")
            .value("02:00")
            .locale("de-DE")
            .on_change(on_change.clone())
            .into_element()
    });
    app.press("role:button[Starts]").expect("open the times");
    app.press_char("1").expect("type the hour");
    app.press_char("4").expect("and the rest of it");
    app.wait_for("text:14:00").expect("its first time in view");
    app.press_key("enter").expect("choose it");
    assert_eq!(recorded(&chosen).as_deref(), Some("14:00"));
    app.wait_for_gone("text:00:30", Duration::from_secs(2))
        .expect("it closes");
    assert!(app.screen().shows("14:00"));
}

#[test]
fn an_option_shows_its_line_of_help_in_the_list_alone() {
    let _guard = serial();
    let options = || {
        [
            SelectOption::new("free", "Free").description("For one person"),
            SelectOption::new("team", "Team"),
        ]
    };
    for device in [Device::Desktop, PHONES[0]] {
        for combobox in [false, true] {
            let mut app = mount_on(device, move || {
                if combobox {
                    Combobox::new(options())
                        .label("Plan")
                        .value("free")
                        .into_element()
                } else {
                    Select::new(options())
                        .label("Plan")
                        .value("free")
                        .into_element()
                }
            });
            let case = format!("{device:?}, a combobox: {combobox}");
            assert!(!app.screen().shows("For one person"), "{case}");
            app.press("role:button[Plan]").expect("open it");
            app.wait_for("text:For one person").expect("its help");
        }
    }
}

#[test]
fn the_item_that_is_the_current_choice_says_so() {
    let _guard = serial();
    for (device, role) in [
        (Device::Desktop, "menuitem"),
        (PHONES[0], "button"),
        (PHONES[1], "button"),
    ] {
        let app = mount_on(device, || {
            Menu::new(text("Sort"))
                .label("Sort by")
                .default_open(true)
                .item(MenuItem::new("Newest").selected(true))
                .item(MenuItem::new("Oldest"))
                .into_element()
        });
        for (name, chosen) in [("Newest", true), ("Oldest", false)] {
            let selected = app.screen().selected(&format!("role:{role}[{name}]"));
            assert_eq!(selected, Ok(chosen), "{name} on {device:?}");
        }
    }
}

#[test]
fn a_tab_shows_its_icon_and_an_item_its_description() {
    let _guard = serial();
    let left = |with_icon: bool| {
        let app = mount(move || {
            let mut tab = TabItem::new("one", "One", text("First"));
            if with_icon {
                tab = tab.icon(tokens::Icon::House);
            }
            Tabs::new([tab]).into_element()
        });
        at_text(&app, "One").origin.x
    };
    assert!(left(true) > left(false), "the icon is before the label");

    let app = mount(|| {
        Accordion::new([
            AccordionItem::new("a", "Shipping", text("Body")).description("Two to five days")
        ])
        .into_element()
    });
    assert!(app.screen().shows("Two to five days"));
    assert!(!app.screen().shows("Body"), "it is closed");
}

fn at_text(app: &Headless, text: &str) -> Bounds<Points> {
    let layout = app.screen().layout(&format!("text:{text}"));
    layout.expect("one view").expect("laid out").bounds
}

#[test]
fn a_day_that_is_unavailable_is_chosen_by_neither_a_press_nor_a_key() {
    // behavior: Calendar.keepsUnavailableDays
    // behavior: DatePicker.keepsUnavailableDays
    let _guard = serial();
    let booked = |date: NaiveDate| date == day(2026, 6, 16);
    let (chosen, on_change) = recorder::<NaiveDate>();
    let mut app = mount(move || {
        Calendar::new("Release date")
            .value(Some(day(2026, 6, 15)))
            .is_date_unavailable(booked)
            .on_change(on_change.clone())
            .into_element()
    });
    let enabled = |app: &Headless| {
        ["15", "16", "17"].map(|day| {
            let enabled = app.screen().enabled(&format!("text:{day}"));
            enabled.expect("the calendar shows the day")
        })
    };
    assert_eq!(enabled(&app), [true, false, true]);
    // Which the driver may say, too.
    drop(app.press("text:16"));
    assert_eq!(recorded(&chosen), None);
    for _ in 0..3 {
        app.press_key("tab").expect("into the days");
    }
    // The keys pass over it.
    assert_eq!(led_to(&mut app, &chosen, &["right"]), day(2026, 6, 17));

    for device in [Device::Desktop, PHONES[0], PHONES[1]] {
        let (chosen, on_change) = recorder::<Option<NaiveDate>>();
        let mut app = mount_on(device, move || {
            DatePicker::new()
                .label("Due")
                .value(Some(day(2026, 6, 15)))
                .is_date_unavailable(booked)
                .on_change(on_change.clone())
                .into_element()
        });
        app.press("role:button[Due]").expect("open it");
        app.wait_for("text:17").expect("its calendar");
        assert_eq!(enabled(&app), [true, false, true], "{device:?}");
        drop(app.press("text:16"));
        assert_eq!(recorded(&chosen), None, "{device:?}");
        app.press("text:17").expect("choose the day after");
        assert_eq!(recorded(&chosen), Some(Some(day(2026, 6, 17))));
    }
}

#[test]
fn no_range_holds_a_day_that_is_unavailable() {
    // behavior: DateRangePicker.keepsUnavailableDays
    let _guard = serial();
    let booked = |date: NaiveDate| date == day(2026, 6, 18);
    for device in [Device::Desktop, PHONES[0], PHONES[1]] {
        let (chosen, on_change) = recorder::<Option<DateRange>>();
        let mut app = mount_on(device, move || {
            DateRangePicker::new()
                .label("Stay")
                .value(Some(DateRange {
                    start: day(2026, 6, 2),
                    end: day(2026, 6, 4),
                }))
                .min(day(2026, 6, 1))
                .max(day(2026, 6, 30))
                .is_date_unavailable(booked)
                .on_change(on_change.clone())
                .into_element()
        });
        let enabled = |app: &Headless, days: &[&str]| {
            days.iter()
                .map(|day| {
                    let enabled = app.screen().enabled(&format!("text:{day}"));
                    enabled.expect("the calendar shows the day")
                })
                .collect::<Vec<_>>()
        };
        app.press("role:button >> nth=0").expect("open it");
        app.wait_for("text:16").expect("its days");
        assert_eq!(enabled(&app, &["17", "18", "19"]), [true, false, true]);
        // After its end, so that the start is alone.
        app.press("text:16").expect("choose the start");
        if matches!(device, Device::Desktop) {
            app.press("role:button >> nth=1").expect("open the end's");
            app.wait_for("text:17").expect("its days");
        }
        assert_eq!(
            enabled(&app, &["17", "18", "19", "30"]),
            [true, false, false, false],
            "{device:?}"
        );
        app.press("text:17").expect("choose the end");
        assert_eq!(
            recorded(&chosen),
            Some(Some(DateRange {
                start: day(2026, 6, 16),
                end: day(2026, 6, 17),
            })),
            "{device:?}"
        );
    }
}

#[test]
fn a_time_chosen_before_a_day_is_of_the_first_day_that_can_be_chosen() {
    // behavior: DateTimePicker.keepsUnavailableDays
    let _guard = serial();
    let today = chrono::Local::now().date_naive();
    let last = today + chrono::Days::new(1);
    let picked = |max: Option<String>| {
        let (value, on_change) = recorder::<SharedString>();
        let mut app = mount(move || {
            let mut picker = DateTimePicker::new()
                .label("Slot")
                .use24_hour(true)
                .is_date_unavailable(move |day| day <= last)
                .on_value_change(on_change.clone());
            if let Some(max) = max.clone() {
                picker = picker.max(max);
            }
            picker.into_element()
        });
        app.press("role:button[Slot time]").expect("open the times");
        app.wait_for("text:01:30").expect("half an hour apart");
        app.press("text:01:30").expect("choose a time");
        recorded(&value).map(|value| value.to_string())
    };
    let first = today + chrono::Days::new(2);
    assert_eq!(picked(None), Some(format!("{first}T01:30")));
    // There is none up to the last day there is.
    assert_eq!(picked(Some(format!("{last}T23:00"))), None);
}
