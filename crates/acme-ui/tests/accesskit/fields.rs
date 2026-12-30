//! Drives the fields that are made of others, and the buttons that keep a state of their own.

use std::cell::{Cell, RefCell};
use std::rc::Rc;
use std::time::Duration;

use acme_ui::{
    Calendar, Collapsible, Combobox, CommandPalette, CommandPaletteItem, CopyButton, DatePicker,
    DateTimePicker, Dialog, Labels, NaiveDate, NativeSelect, NativeSelectOption, SearchField,
    Select, SelectOption, StatCard, TagInput, Tracker, TrackerSegment, TrackerTone, button,
    set_labels, text,
};
use gpui_kit::accesskit::Role;
use gpui_kit::component::input::InputState;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnyWindowHandle, App, IntoElement as _, ParentElement as _, SharedString, Styled as _, Window,
    div, px,
};

use super::layout::{drawn, enter, focused, rect, stage, walk};
use super::{Harness, all_nodes, middle_of};

type Log<T> = Rc<RefCell<Vec<T>>>;

pub fn press(harness: &mut Harness, window: AnyWindowHandle, role: Role, label: &str) {
    let at = middle_of(harness, window, role, label);
    harness.click(window, at, 1);
    harness.settle(window, 2);
}

/// The names of the nodes of a role, in their order.
pub fn named(harness: &Harness, window: AnyWindowHandle, role: Role) -> Vec<String> {
    let tree = harness.tree(window);
    all_nodes(&tree)
        .into_iter()
        .filter(|node| node.role() == role)
        .filter_map(|node| node.label())
        .collect()
}

/// Has an input method compose `text` in the focused field.
fn compose(harness: &mut Harness, window: AnyWindowHandle, text: &str) {
    harness.with_input(window, |field| {
        field.replace_and_mark_text_in_range(None, text, None);
    });
    harness.settle(window, 2);
}

pub fn type_text(harness: &mut Harness, window: AnyWindowHandle, text: &str) {
    harness.with_input(window, |field| field.replace_text_in_range(None, text));
    harness.settle(window, 2);
}

fn check_copy_button(harness: &mut Harness) {
    // behavior: CopyButton.confirmsCopy
    let copied = Log::<String>::default();
    let window = {
        let copied = copied.clone();
        stage(harness, move |_, _| {
            let copied = copied.clone();
            CopyButton::new("copy", "xds-token")
                .label("Copy token")
                .copied_label("Token copied")
                .copied_duration(5000)
                .on_copy(move |value, _, _| copied.borrow_mut().push(value.to_string()))
        })
    };
    press(harness, window, Role::Button, "Copy token");
    assert_eq!(*copied.borrow(), ["xds-token"]);
    assert_eq!(named(harness, window, Role::Button), ["Token copied"]);
    assert_eq!(named(harness, window, Role::Status), ["Token copied"]);
    // A second copy starts the time again.
    harness.cx.advance_clock(Duration::from_secs(3));
    press(harness, window, Role::Button, "Token copied");
    harness.cx.advance_clock(Duration::from_secs(3));
    harness.settle(window, 1);
    assert_eq!(named(harness, window, Role::Button), ["Token copied"]);
    harness.cx.advance_clock(Duration::from_secs(3));
    harness.settle(window, 1);
    assert_eq!(named(harness, window, Role::Button), ["Copy token"]);
    harness.close(window);
}

fn check_collapsible(harness: &mut Harness) {
    let window = stage(harness, |_, _| {
        div()
            .child(
                Collapsible::new("notes", "Notes")
                    .default_open(true)
                    .child(text("Body of the notes")),
            )
            .child(Collapsible::new("locked", "Locked").disabled(true))
    });
    let height = |harness: &mut Harness| {
        let next = drawn(harness, window, Role::Button, "Locked");
        next.top
    };
    let open = height(harness);
    press(harness, window, Role::Button, "Notes");
    let closed = height(harness);
    assert!(closed < open, "a press closes it");
    enter(harness, window);
    assert_eq!(focused(harness, window), "Notes");
    walk(harness, window, &["enter"]);
    assert_eq!(height(harness), open, "Enter opens it");
    walk(harness, window, &["space"]);
    assert_eq!(height(harness), closed, "Space closes it");
    // A disabled one is no stop of the Tab key.
    assert_eq!(walk(harness, window, &["tab"]), ["Notes"]);
    harness.close(window);
}

/// A date and time picker held to three days, and what it reports.
fn picker(harness: &mut Harness, value: Option<&'static str>) -> (AnyWindowHandle, Log<String>) {
    let reported = Log::<String>::default();
    let window = {
        let reported = reported.clone();
        stage(harness, move |_, _| {
            let reported = reported.clone();
            let mut picker = DateTimePicker::new("publish", "Publish")
                .min("2026-03-10T10:00")
                .max("2026-03-12T17:30")
                .use24_hour(true)
                .on_value_change(move |value, _, _| reported.borrow_mut().push(value.to_string()));
            if let Some(value) = value {
                picker = picker.default_value(value);
            }
            div().w(px(520.0)).child(picker)
        })
    };
    (window, reported)
}

/// The box of the time: named by its label, unlike the day's, which says its day first.
fn open_times(harness: &mut Harness, window: AnyWindowHandle) -> Vec<String> {
    press(harness, window, Role::ComboBox, "Publish time");
    named(harness, window, Role::ListBoxOption)
}

fn open_days(harness: &mut Harness, window: AnyWindowHandle) {
    let field = named(harness, window, Role::Button)
        .into_iter()
        .find(|name| name.ends_with("Publish date"))
        .expect("the field of the day");
    press(harness, window, Role::Button, &field);
}

/// A day of March 2026 in the open calendar, whose name is in the language of the system.
fn day_of(harness: &Harness, window: AnyWindowHandle, number: &str) -> (Role, String) {
    let tree = harness.tree(window);
    all_nodes(&tree)
        .into_iter()
        .filter_map(|node| Some((node.role(), node.label()?)))
        .find(|(_, label)| {
            let mut numbers = label.split(|c: char| !c.is_ascii_digit());
            label.contains("2026") && numbers.any(|part| part == number)
        })
        .expect("a day of the calendar")
}

fn check_date_time_picker(harness: &mut Harness) {
    // behavior: DateTimePicker.picksDateAndTime
    // behavior: DateTimePicker.staysInRange
    // behavior: DateTimePicker.hourCycle
    let (window, reported) = picker(harness, Some("2026-03-11T20:00"));
    // Between the ends of the range, the whole day, on a 24-hour clock.
    let times = open_times(harness, window);
    assert_eq!(times.first().map(String::as_str), Some("00:00"));
    assert_eq!(times.last().map(String::as_str), Some("23:30"));
    walk(harness, window, &["escape"]);
    open_days(harness, window);
    let (role, day) = day_of(harness, window, "12");
    press(harness, window, role, &day);
    assert_eq!(*reported.borrow(), ["2026-03-12T17:30"], "held to the end");
    let times = open_times(harness, window);
    assert_eq!(times.last().map(String::as_str), Some("17:30"));
    walk(harness, window, &["home", "enter"]);
    assert_eq!(
        reported.borrow().last().map(String::as_str),
        Some("2026-03-12T00:00"),
        "the day stays as the time is chosen"
    );
    harness.close(window);

    // A day chosen first takes nine in the morning, here held to the start of the range.
    let (window, reported) = picker(harness, None);
    open_days(harness, window);
    let (role, day) = day_of(harness, window, "11");
    press(harness, window, role, &day);
    assert_eq!(*reported.borrow(), ["2026-03-11T09:00"]);
    harness.close(window);

    let window = stage(harness, |_, _| {
        div().w(px(520.0)).child(
            DateTimePicker::new("publish", "Publish")
                .value("2026-03-11T20:00")
                .disabled(true),
        )
    });
    assert_eq!(open_times(harness, window), Vec::<String>::new());
    harness.close(window);
}

/// Whether assistive technology hears that a day of March 2026 is disabled.
fn is_day_disabled(harness: &Harness, window: AnyWindowHandle, number: &str) -> bool {
    let (role, label) = day_of(harness, window, number);
    let tree = harness.tree(window);
    all_nodes(&tree).into_iter().any(|node| {
        node.role() == role && node.label() == Some(label.clone()) && node.is_disabled()
    })
}

fn check_unavailable_days(harness: &mut Harness) {
    // behavior: Calendar.keepsUnavailableDays
    // behavior: DatePicker.keepsUnavailableDays
    let march = |day: u32| NaiveDate::from_ymd_opt(2026, 3, day).expect("a day");
    for in_field in [false, true] {
        let chosen = Log::<NaiveDate>::default();
        let window = {
            let chosen = chosen.clone();
            stage(harness, move |_, _| {
                let chosen = chosen.clone();
                let choose = move |day: &NaiveDate, _: &mut Window, _: &mut App| {
                    chosen.borrow_mut().push(*day);
                };
                let booked = move |day: NaiveDate| day == march(18);
                div().w(px(360.0)).child(if in_field {
                    DatePicker::new("due", "Publish date")
                        .value(march(17))
                        .is_date_unavailable(booked)
                        .on_change(choose)
                        .into_any_element()
                } else {
                    Calendar::new("due", "Due")
                        .value(Some(march(17)))
                        .is_date_unavailable(booked)
                        .on_change(choose)
                        .into_any_element()
                })
            })
        };
        if in_field {
            open_days(harness, window);
        }
        let (role, day) = day_of(harness, window, "18");
        press(harness, window, role, &day);
        assert_eq!(*chosen.borrow(), [], "in a field: {in_field}");
        if in_field {
            // The keys go over it, and choose nothing on it.
            assert!(is_day_disabled(harness, window, "18"));
            assert!(!is_day_disabled(harness, window, "19"));
            walk(harness, window, &["right", "enter"]);
            assert_eq!(*chosen.borrow(), []);
            walk(harness, window, &["right", "enter"]);
        } else {
            let (role, day) = day_of(harness, window, "19");
            press(harness, window, role, &day);
        }
        assert_eq!(*chosen.borrow(), [march(19)], "in a field: {in_field}");
        harness.close(window);
    }
}

fn check_clearing_a_date_time_picker(harness: &mut Harness) {
    // behavior: DateTimePicker.clears
    for kept in [true, false] {
        // Empty at first, so that what is chosen is the picker's own until the app gives it.
        let value = Rc::new(RefCell::new(None::<SharedString>));
        let window = {
            let value = value.clone();
            stage(harness, move |_, _| {
                let (chosen, cleared) = (value.clone(), value.clone());
                div().w(px(520.0)).child(
                    DateTimePicker::new("publish", "Publish")
                        .placeholder("No day")
                        .use24_hour(true)
                        .when_some(
                            value.borrow().clone().filter(|_| kept),
                            DateTimePicker::value,
                        )
                        .on_value_change(move |value, _, _| {
                            *chosen.borrow_mut() = Some(value.clone());
                        })
                        .clearable(true)
                        .on_clear(move |(), _, _| *cleared.borrow_mut() = None),
                )
            })
        };
        let clears = |harness: &Harness| {
            let names = named(harness, window, Role::Button).into_iter();
            names
                .filter(|name| name.starts_with("Clear"))
                .collect::<Vec<_>>()
        };
        assert_eq!(clears(harness), Vec::<String>::new());
        open_times(harness, window);
        walk(harness, window, &["home", "down", "enter"]);
        assert!(
            value
                .borrow()
                .as_ref()
                .is_some_and(|value| value.ends_with("T00:30"))
        );
        assert_eq!(clears(harness), ["Clear Publish date"]);
        press(harness, window, Role::Button, "Clear Publish date");
        assert_eq!(clears(harness), Vec::<String>::new());
        assert!(value.borrow().is_none(), "the app heard of it");
        // Its name begins with the day while there is one.
        assert_eq!(focused(harness, window), "No day, Publish date");
        // No time is chosen either: one after the first would be checked, and the list on it.
        open_times(harness, window);
        walk(harness, window, &["enter"]);
        assert!(
            value
                .borrow()
                .as_ref()
                .is_some_and(|value| value.ends_with("T00:00"))
        );
        harness.close(window);
    }

    let window = stage(harness, |_, _| {
        div().w(px(520.0)).child(
            DateTimePicker::new("publish", "Publish")
                .value("2026-03-11T20:00")
                .clearable(true)
                .disabled(true),
        )
    });
    let names = named(harness, window, Role::Button);
    assert!(names.iter().all(|name| !name.starts_with("Clear")));
    harness.close(window);
}

fn check_tag_input(harness: &mut Harness) {
    // behavior: TagInput.addsTyped
    // behavior: TagInput.suggests
    let changes = Log::<Vec<SharedString>>::default();
    let duplicates = Rc::new(Cell::new(false));
    let window = {
        let (changes, duplicates) = (changes.clone(), duplicates.clone());
        stage(harness, move |_, _| {
            let changes = changes.clone();
            div().w(px(400.0)).child(
                TagInput::new("tags", "Tags")
                    .default_values(["Rust"])
                    .suggestions(["Kotlin", "React", "Rust", "Swift"])
                    .max_tags(4)
                    .allow_duplicates(duplicates.get())
                    .remove_label("Drop {name}")
                    .on_values_change(move |values, _, _| {
                        changes.borrow_mut().push(values.to_vec());
                    }),
            )
        })
    };
    let last = |changes: &Log<Vec<SharedString>>| -> Vec<String> {
        let changes = changes.borrow();
        let last = changes.last().cloned().unwrap_or_default();
        last.iter().map(ToString::to_string).collect()
    };
    let offered = |harness: &Harness| named(harness, window, Role::ListBoxOption);
    assert_eq!(offered(harness), Vec::<String>::new());
    let field = drawn(harness, window, Role::TextInput, "Tags");
    harness.click(
        window,
        gpui_kit::point(px(field.left as f32 + 4.0), px(field.top as f32 + 8.0)),
        1,
    );
    harness.settle(window, 3);
    assert_eq!(offered(harness), ["Kotlin", "React", "Swift"]);

    // Refused, and left in the field.
    type_text(harness, window, "rust");
    assert_eq!(offered(harness), Vec::<String>::new());
    walk(harness, window, &["enter"]);
    assert_eq!(changes.borrow().len(), 0);
    duplicates.set(true);
    harness.settle(window, 2);
    walk(harness, window, &["enter"]);
    assert_eq!(last(&changes), ["Rust", "rust"]);
    duplicates.set(false);
    harness.settle(window, 2);
    walk(harness, window, &["backspace"]);
    assert_eq!(last(&changes), ["Rust"]);

    // Enter that takes the word an input method offers adds none.
    compose(harness, window, "go");
    let added = changes.borrow().len();
    harness.dispatch_key(window, "enter");
    assert_eq!(changes.borrow().len(), added);

    // A comma ends a tag.
    type_text(harness, window, "Go");
    type_text(harness, window, ",");
    assert_eq!(last(&changes), ["Rust", "Go"]);

    // The keys reach the suggestions from the field.
    type_text(harness, window, "t");
    assert_eq!(offered(harness), ["Kotlin", "React", "Swift"]);
    walk(harness, window, &["down", "down", "enter"]);
    assert_eq!(last(&changes), ["Rust", "Go", "React"]);
    walk(harness, window, &["escape"]);
    assert_eq!(offered(harness), Vec::<String>::new());
    walk(harness, window, &["up"]);
    assert_eq!(offered(harness), ["Kotlin", "Swift"]);
    press(harness, window, Role::ListBoxOption, "Kotlin");
    assert_eq!(last(&changes), ["Rust", "Go", "React", "Kotlin"]);
    // Four are the most.
    assert_eq!(offered(harness), Vec::<String>::new());
    press(harness, window, Role::Button, "Drop Go");
    assert_eq!(last(&changes), ["Rust", "React", "Kotlin"]);
    assert!(rect(harness, window, Role::Button, "Drop Go").is_none());
    harness.close(window);
}

/// Where a line of the palette is drawn, by the text of its node.
fn top_of(harness: &mut Harness, window: AnyWindowHandle, role: Role, label: &str) -> f64 {
    drawn(harness, window, role, label).top
}

fn check_command_palette(harness: &mut Harness) {
    // behavior: CommandPalette.groupsCommands
    // behavior: CommandPalette.searchesCommands
    let (open, picked) = (Rc::new(Cell::new(false)), Log::<String>::default());
    let close_calls = Rc::new(Cell::new(0usize));
    let window = {
        let (open, picked, close_calls) = (open.clone(), picked.clone(), close_calls.clone());
        stage(harness, move |_, _| {
            let (asked, picked, close_calls) = (open.clone(), picked.clone(), close_calls.clone());
            let item = |id: &'static str, label: &'static str, group: &'static str| {
                CommandPaletteItem::new(id, label).group(group)
            };
            div().child(button("before", "Before")).child(
                CommandPalette::new(
                    "palette",
                    open.get(),
                    "Commands",
                    [
                        item("new", "New file", "Files"),
                        item("locked", "Locked file", "Files").disabled(true),
                        item("deploy", "Deploy app", "Ops").description("To production"),
                        item("cafe", "Open Café", "Files"),
                    ],
                )
                .empty("Nothing")
                .on_open_change(move |ask, _, _| {
                    if !ask {
                        close_calls.set(close_calls.get() + 1);
                    }
                    asked.set(ask);
                })
                .on_select(move |id, _, _| picked.borrow_mut().push(id.to_string())),
            )
        })
    };
    let options = |harness: &Harness| named(harness, window, Role::ListBoxOption);
    assert_eq!(options(harness), Vec::<String>::new());

    // Its shortcut opens it, and the focus is in its field.
    enter(harness, window);
    let shortcut = if cfg!(target_os = "macos") {
        "cmd-k"
    } else {
        "ctrl-k"
    };
    walk(harness, window, &[shortcut]);
    assert!(open.get(), "the shortcut asks to open it");
    harness.settle(window, 2);
    let listed = ["New file", "Locked file", "Open Café", "Deploy app"];
    assert_eq!(options(harness), listed, "group by group");
    let tops = listed.map(|label| top_of(harness, window, Role::ListBoxOption, label));
    assert!(tops.is_sorted());
    // The name of the second group is in the room between the last of the first and its own.
    let row = tops[1] - tops[0];
    assert!(tops[3] - tops[2] > row + 8.0, "{tops:?}");

    // The keys, past what cannot be chosen, in the order of the list.
    walk(harness, window, &["down", "enter"]);
    assert_eq!(*picked.borrow(), ["cafe"]);
    assert!(!open.get(), "choosing asks to close it");
    harness.settle(window, 2);
    assert_eq!(focused(harness, window), "Before", "the focus is back");

    // What is typed narrows them, whatever its case and accents, and by their other texts.
    walk(harness, window, &[shortcut]);
    harness.settle(window, 2);
    type_text(harness, window, "CAFE");
    assert_eq!(options(harness), ["Open Café"]);
    walk(
        harness,
        window,
        &["backspace", "backspace", "backspace", "backspace"],
    );
    type_text(harness, window, "production");
    assert_eq!(options(harness), ["Deploy app"]);
    type_text(harness, window, "x");
    assert_eq!(options(harness), Vec::<String>::new());
    walk(harness, window, &["enter"]);
    assert_eq!(picked.borrow().len(), 1, "there is nothing to choose");
    for _ in 0.."productionx".len() {
        walk(harness, window, &["backspace"]);
    }
    compose(harness, window, "de");
    harness.dispatch_key(window, "enter");
    assert!(
        open.get() && picked.borrow().len() == 1,
        "Enter took a word"
    );
    let closes_before = close_calls.get();
    walk(harness, window, &["escape"]);
    assert!(!open.get(), "Escape asks to close it");
    assert_eq!(
        close_calls.get() - closes_before,
        1,
        "Escape asks to close CommandPalette once"
    );
    harness.settle(window, 2);

    // It starts anew, and the pointer chooses too.
    open.set(true);
    harness.settle(window, 3);
    assert_eq!(options(harness).len(), 4);
    press(harness, window, Role::ListBoxOption, "Locked file");
    assert!(open.get() && picked.borrow().len() == 1);
    press(harness, window, Role::ListBoxOption, "Deploy app");
    assert_eq!(picked.borrow().last().map(String::as_str), Some("deploy"));
    assert!(!open.get());
    harness.close(window);
}

/// Enter that takes the word an input method offers is the input method's own.
fn check_composition(harness: &mut Harness) {
    let asked = Log::<String>::default();
    let window = {
        let asked = asked.clone();
        stage(harness, move |window, cx| {
            let query = window.use_keyed_state("query", cx, InputState::new);
            let (submitted, chosen) = (asked.clone(), asked.clone());
            div()
                .w(px(400.0))
                .child(
                    SearchField::new("search", "Search", &query)
                        .on_submit(move |text, _, _| submitted.borrow_mut().push(text.to_string())),
                )
                .child(
                    Combobox::new("city", "City", [SelectOption::new("seoul", "Seoul")])
                        .on_change(move |city, _, _| chosen.borrow_mut().push(city.to_string())),
                )
        })
    };
    for (field, label, typed) in [
        (Role::SearchInput, "Search", "se"),
        (Role::ComboBox, "City", "seoul"),
    ] {
        press(harness, window, field, label);
        compose(harness, window, "se");
        harness.dispatch_key(window, "enter");
        assert_eq!(*asked.borrow(), Vec::<String>::new(), "{label}");
        type_text(harness, window, "se");
        harness.dispatch_key(window, "enter");
        assert_eq!(std::mem::take(&mut *asked.borrow_mut()), [typed]);
    }
    harness.close(window);
}

/// The parts a component is made of, and what it shows for the app, are in the app's language.
fn check_labels(harness: &mut Harness) {
    harness
        .cx
        .update(|cx| set_labels(Labels::for_locale("ko-KR"), cx));
    let window = stage(harness, |_, _| {
        div()
            .w(px(480.0))
            .child(DateTimePicker::new("release", "출시"))
            .child(StatCard::new("방문", "120").sparkline([1.0, 3.0, 2.0]))
            .child(NativeSelect::new("size", "크기", []))
            .child(Tracker::new(
                "상태",
                [
                    TrackerSegment::new("1", TrackerTone::Success),
                    TrackerSegment::new("2", TrackerTone::Danger).label("중단"),
                ],
            ))
    });
    let said: Vec<String> = all_nodes(&harness.tree(window))
        .into_iter()
        .flat_map(|node| [node.label(), node.value()])
        .flatten()
        .collect();
    for part in ["출시 날짜", "출시 시간", "방문 추이", "선택…", "중단"] {
        assert!(
            said.iter().any(|text| text.contains(part)),
            "{part}: {said:?}"
        );
    }
    // A segment is named only when the app does.
    assert!(!said.iter().any(|text| text == "Operational"), "{said:?}");
    harness.cx.update(|cx| set_labels(Labels::default(), cx));
    harness.close(window);
}

/// Escape that closes a field's open list or clears a search leaves the Dialog around it open;
/// a second Escape closes the Dialog.
fn check_dialog_escape(harness: &mut Harness) {
    let dialog_open = Rc::new(Cell::new(true));
    let window = {
        let dialog_open = dialog_open.clone();
        stage(harness, move |window, cx| {
            let query = window.use_keyed_state("dialog-search", cx, InputState::new);
            let close = dialog_open.clone();
            div().child(
                Dialog::new("dialog-escape", "Edit item")
                    .open(dialog_open.get())
                    .on_close(move |(), _, _| close.set(false))
                    .child(
                        div()
                            .flex()
                            .flex_col()
                            .gap(px(8.0))
                            .child(
                                TagInput::new("dlg-tags", "Tags")
                                    .suggestions(["Kotlin", "React", "Rust"]),
                            )
                            .child(Combobox::new(
                                "dlg-city",
                                "City",
                                [
                                    SelectOption::new("seoul", "Seoul"),
                                    SelectOption::new("lisbon", "Lisbon"),
                                ],
                            ))
                            .child(SearchField::new("dlg-search", "Search", &query))
                            .child(Select::new(
                                "dlg-plan",
                                "Plan",
                                [
                                    SelectOption::new("free", "Free"),
                                    SelectOption::new("pro", "Pro"),
                                ],
                            ))
                            .child(NativeSelect::new(
                                "dlg-region",
                                "Region",
                                [NativeSelectOption::new("us", "US West")],
                            ))
                            .child(DatePicker::new("dlg-date", "Due date")),
                    ),
            )
        })
    };
    let reopen = |harness: &mut Harness| {
        dialog_open.set(true);
        harness.settle(window, 3);
    };

    // TagInput: first Escape closes suggestions, second closes Dialog.
    let field = drawn(harness, window, Role::TextInput, "Tags");
    harness.click(
        window,
        gpui_kit::point(px(field.left as f32 + 4.0), px(field.top as f32 + 8.0)),
        1,
    );
    harness.settle(window, 3);
    assert_eq!(
        named(harness, window, Role::ListBoxOption),
        ["Kotlin", "React", "Rust"]
    );
    walk(harness, window, &["escape"]);
    assert!(dialog_open.get(), "TagInput Escape keeps Dialog open");
    assert_eq!(
        named(harness, window, Role::ListBoxOption),
        Vec::<String>::new()
    );
    walk(harness, window, &["escape"]);
    assert!(
        !dialog_open.get(),
        "second Escape closes Dialog after TagInput"
    );

    // Combobox: first Escape closes list, second closes Dialog.
    reopen(harness);
    press(harness, window, Role::ComboBox, "City");
    walk(harness, window, &["down"]);
    assert_eq!(
        named(harness, window, Role::ListBoxOption),
        ["Seoul", "Lisbon"]
    );
    walk(harness, window, &["escape"]);
    assert!(dialog_open.get(), "Combobox Escape keeps Dialog open");
    assert_eq!(
        named(harness, window, Role::ListBoxOption),
        Vec::<String>::new()
    );
    walk(harness, window, &["escape"]);
    assert!(
        !dialog_open.get(),
        "second Escape closes Dialog after Combobox"
    );

    // SearchField: first Escape clears text, second closes Dialog.
    reopen(harness);
    press(harness, window, Role::SearchInput, "Search");
    type_text(harness, window, "hello");
    walk(harness, window, &["escape"]);
    assert!(dialog_open.get(), "SearchField Escape keeps Dialog open");
    walk(harness, window, &["escape"]);
    assert!(
        !dialog_open.get(),
        "second Escape closes Dialog after SearchField"
    );

    // Select: first Escape closes popup, second closes Dialog.
    reopen(harness);
    press(harness, window, Role::ComboBox, "Plan");
    assert_eq!(named(harness, window, Role::ListBoxOption), ["Free", "Pro"]);
    walk(harness, window, &["escape"]);
    assert!(dialog_open.get(), "Select Escape keeps Dialog open");
    assert_eq!(
        named(harness, window, Role::ListBoxOption),
        Vec::<String>::new()
    );
    walk(harness, window, &["escape"]);
    assert!(
        !dialog_open.get(),
        "second Escape closes Dialog after Select"
    );

    // NativeSelect: Escape and a press outside each close the list, and only it.
    // behavior: NativeSelect.choosesFromList
    reopen(harness);
    press(harness, window, Role::ComboBox, "Region");
    assert_eq!(named(harness, window, Role::ListBoxOption), ["US West"]);
    walk(harness, window, &["escape"]);
    assert!(dialog_open.get(), "NativeSelect Escape keeps Dialog open");
    assert_eq!(
        named(harness, window, Role::ListBoxOption),
        Vec::<String>::new()
    );
    press(harness, window, Role::ComboBox, "Region");
    let label = drawn(harness, window, Role::TextInput, "Tags");
    harness.click(
        window,
        gpui_kit::point(px(label.left as f32), px(label.top as f32 - 12.0)),
        1,
    );
    harness.settle(window, 3);
    assert_eq!(
        named(harness, window, Role::ListBoxOption),
        Vec::<String>::new()
    );
    assert!(dialog_open.get(), "a press outside the list keeps it open");
    press(harness, window, Role::ComboBox, "Region");
    walk(harness, window, &["escape", "escape"]);
    assert!(
        !dialog_open.get(),
        "second Escape closes Dialog after NativeSelect"
    );

    // DatePicker: first Escape closes calendar, second closes Dialog.
    reopen(harness);
    let date_field = named(harness, window, Role::Button)
        .into_iter()
        .find(|name| name.ends_with("Due date"))
        .expect("Due date button");
    press(harness, window, Role::Button, &date_field);
    assert!(
        all_nodes(&harness.tree(window))
            .iter()
            .any(|node| node.role() == Role::Grid),
        "DatePicker calendar opened"
    );
    walk(harness, window, &["escape"]);
    assert!(dialog_open.get(), "DatePicker Escape keeps Dialog open");
    assert!(
        !all_nodes(&harness.tree(window))
            .iter()
            .any(|node| node.role() == Role::Grid),
        "DatePicker calendar closed"
    );
    walk(harness, window, &["escape"]);
    assert!(
        !dialog_open.get(),
        "second Escape closes Dialog after DatePicker"
    );

    harness.close(window);
}

/// Whether the select called `label` says its list is open.
fn expanded(harness: &Harness, window: AnyWindowHandle, label: &str) -> Option<bool> {
    let tree = harness.tree(window);
    all_nodes(&tree)
        .into_iter()
        .find(|node| node.role() == Role::ComboBox && node.label().as_deref() == Some(label))?
        .data()
        .is_expanded()
}

fn check_native_select(harness: &mut Harness) {
    // behavior: NativeSelect.choosesFromList
    let chosen = Log::<String>::default();
    let window = {
        let chosen = chosen.clone();
        stage(harness, move |_, _| {
            let chosen = chosen.clone();
            div()
                .size_full()
                .flex()
                .flex_col()
                .child(
                    NativeSelect::new(
                        "size",
                        "Size",
                        [
                            NativeSelectOption::new("s", "Small"),
                            NativeSelectOption::new("m", "Medium").disabled(true),
                            NativeSelectOption::new("l", "Large"),
                            NativeSelectOption::new("xl", "Extra large"),
                        ],
                    )
                    .value("s")
                    .on_change(move |size, _, _| chosen.borrow_mut().push(size.to_string())),
                )
                .child(button("after", "After"))
                .child(NativeSelect::new("off", "Off", []).disabled(true))
                .child(div().flex_1())
                .child(NativeSelect::new(
                    "low",
                    "Low",
                    (0..6).map(|n| NativeSelectOption::new(n.to_string(), format!("Low {n}"))),
                ))
        })
    };
    let options = |harness: &Harness| named(harness, window, Role::ListBoxOption);
    let none = Vec::<String>::new();
    enter(harness, window);
    assert_eq!(focused(harness, window), "Size", "the Tab key reaches it");
    assert_eq!(walk(harness, window, &["tab"]), ["After"]);
    assert_eq!(walk(harness, window, &["tab"]), ["Low"], "not one disabled");
    assert_eq!(
        walk(harness, window, &["shift-tab", "shift-tab"])[1],
        "Size"
    );
    assert_eq!(expanded(harness, window, "Size"), Some(false));

    let after = top_of(harness, window, Role::Button, "After");
    for open in ["space", "enter"] {
        assert_eq!(walk(harness, window, &[open]), ["Small"], "{open}");
        assert_eq!(
            options(harness),
            ["Small", "Medium", "Large", "Extra large"],
            "{open}"
        );
        assert_eq!(expanded(harness, window, "Size"), Some(true));
        assert_eq!(
            walk(harness, window, &["down", "down", "up", "up"]),
            ["Large", "Extra large", "Large", "Small"],
            "past the disabled one"
        );
        assert_eq!(
            top_of(harness, window, Role::Button, "After"),
            after,
            "the list lies over what is under it"
        );
        assert_eq!(walk(harness, window, &["escape"]), ["Size"]);
        assert_eq!(options(harness), none);
    }
    assert!(chosen.borrow().is_empty());

    walk(harness, window, &["enter"]);
    assert_eq!(walk(harness, window, &["l"]), ["Large"], "typed");
    assert_eq!(walk(harness, window, &["enter"]), ["Size"]);
    assert_eq!(std::mem::take(&mut *chosen.borrow_mut()), ["l"]);
    assert_eq!(options(harness), none);

    press(harness, window, Role::ComboBox, "Size");
    press(harness, window, Role::ListBoxOption, "Medium");
    assert!(chosen.borrow().is_empty(), "it cannot be chosen");
    press(harness, window, Role::ListBoxOption, "Extra large");
    assert_eq!(std::mem::take(&mut *chosen.borrow_mut()), ["xl"]);
    assert_eq!(focused(harness, window), "Size");

    press(harness, window, Role::ComboBox, "Size");
    harness.click(window, gpui_kit::point(px(500.0), px(500.0)), 1);
    harness.settle(window, 2);
    assert_eq!(options(harness), none, "a press outside closes it");
    assert!(chosen.borrow().is_empty());

    // At the end of the window the list opens where it has room.
    let low = drawn(harness, window, Role::ComboBox, "Low");
    press(harness, window, Role::ComboBox, "Low");
    let last = drawn(harness, window, Role::ListBoxOption, "Low 5");
    assert!(last.bottom <= low.bottom, "{last:?} is in the window");
    press(harness, window, Role::ComboBox, "Off");
    harness.close(window);
}

pub fn check(harness: &mut Harness) {
    check_native_select(harness);
    check_command_palette(harness);
    check_copy_button(harness);
    check_collapsible(harness);
    check_date_time_picker(harness);
    check_unavailable_days(harness);
    check_clearing_a_date_time_picker(harness);
    check_tag_input(harness);
    check_dialog_escape(harness);
    check_composition(harness);
    check_labels(harness);
    super::value_options::check(harness);
}
