//! Drives the fields that hold a choice: groups and disabled options, the control that takes the
//! choice away, and a search that the app does. The web's `test/behavior/choices.ts`.

use std::cell::{Cell, RefCell};
use std::rc::Rc;

use acme_ui::{
    Combobox, CommandPalette, CommandPaletteItem, DatePicker, DateRange, DateRangePicker,
    NaiveDate, RadioGroup, RadioOption, Select, SelectOption, TimePicker,
};
use gpui_kit::accesskit::Role;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{AnyWindowHandle, ParentElement as _, SharedString, Styled as _, div, px};

use super::fields::{named, press, type_text};
use super::layout::{drawn, focused, stage, walk};
use super::{Harness, all_nodes};

type Shared<T> = Rc<RefCell<T>>;

/// Given out of order: the options of a group are listed together, where its first one is.
const PLACES: [(&str, &str, Option<&str>); 5] = [
    ("anywhere", "Anywhere", None),
    ("seoul", "Seoul", Some("Asia")),
    ("berlin", "Berlin", Some("Europe")),
    ("osaka", "Osaka", Some("Asia")),
    ("busan", "Busan", Some("Asia")),
];

fn places() -> Vec<SelectOption> {
    PLACES
        .into_iter()
        .map(|(value, label, group)| {
            let option = SelectOption::new(value, label).disabled(value == "osaka");
            match group {
                Some(group) => option.group(group),
                None => option,
            }
        })
        .collect()
}

fn options(harness: &Harness, window: AnyWindowHandle) -> Vec<String> {
    named(harness, window, Role::ListBoxOption)
}

/// What the open list says, line by line, a group's name after a `#`.
fn lines(harness: &Harness, window: AnyWindowHandle) -> Vec<String> {
    all_nodes(&harness.tree(window))
        .into_iter()
        .filter_map(|node| match node.role() {
            Role::Heading => Some(format!("# {}", node.label()?)),
            Role::ListBoxOption => node.label(),
            _ => None,
        })
        .collect()
}

fn is_disabled(harness: &Harness, window: AnyWindowHandle, role: Role, label: &str) -> bool {
    all_nodes(&harness.tree(window))
        .into_iter()
        .find(|node| node.role() == role && node.label().as_deref() == Some(label))
        .unwrap_or_else(|| panic!("{label} is there"))
        .is_disabled()
}

/// Presses the end of a field's text and types over what it holds.
fn fill(harness: &mut Harness, window: AnyWindowHandle, label: &str, text: &str) {
    press(harness, window, Role::ComboBox, label);
    harness.dispatch_key(
        window,
        if cfg!(target_os = "macos") {
            "cmd-a"
        } else {
            "ctrl-a"
        },
    );
    type_text(harness, window, text);
}

/// What the text field `label` holds.
fn text_of(harness: &Harness, window: AnyWindowHandle, label: &str) -> String {
    all_nodes(&harness.tree(window))
        .into_iter()
        .find(|node| node.role() == Role::ComboBox && node.label().as_deref() == Some(label))
        .and_then(|node| node.value())
        .unwrap_or_default()
}

fn strings(values: &[SharedString]) -> Vec<String> {
    values.iter().map(ToString::to_string).collect()
}

fn check_select(harness: &mut Harness) {
    let place = Rc::new(RefCell::new(SharedString::from("seoul")));
    let window = {
        let place = place.clone();
        stage(harness, move |_, _| {
            let chosen = place.clone();
            div().w(px(320.0)).child(
                Select::new("place", "Place", places())
                    .value(place.borrow().clone())
                    .on_change(move |value, _, _| *chosen.borrow_mut() = value.clone()),
            )
        })
    };
    press(harness, window, Role::ComboBox, "Place");
    // behavior: Select.groupsOptions
    assert_eq!(
        lines(harness, window),
        [
            "Anywhere", "# Asia", "Seoul", "Osaka", "Busan", "# Europe", "Berlin"
        ]
    );
    let name = drawn(harness, window, Role::Heading, "Asia");
    let before = drawn(harness, window, Role::ListBoxOption, "Anywhere");
    let first = drawn(harness, window, Role::ListBoxOption, "Seoul");
    assert!(
        before.bottom <= name.top && name.bottom <= first.top,
        "a name is over the options of its group"
    );

    // behavior: Select.skipsDisabledOptions
    assert!(is_disabled(harness, window, Role::ListBoxOption, "Osaka"));
    assert!(!is_disabled(harness, window, Role::ListBoxOption, "Seoul"));
    press(harness, window, Role::ListBoxOption, "Osaka");
    assert_eq!(options(harness, window).len(), 5, "the list stays open");
    assert_eq!(place.borrow().as_ref(), "seoul");
    assert_eq!(focused(harness, window), "Seoul", "and keeps the focus");
    assert_eq!(
        walk(harness, window, &["down", "down", "up", "up"]),
        ["Busan", "Berlin", "Busan", "Seoul"],
        "in the order they are listed, past the disabled one"
    );
    assert_eq!(walk(harness, window, &["o"]), ["Seoul"], "nor by typing");
    walk(harness, window, &["down", "enter"]);
    assert_eq!(place.borrow().as_ref(), "busan");
    harness.close(window);
}

fn check_combobox(harness: &mut Harness) {
    let office = Rc::new(RefCell::new(Some(SharedString::from("berlin"))));
    let window = {
        let office = office.clone();
        stage(harness, move |_, _| {
            let (chosen, cleared) = (office.clone(), office.clone());
            div().w(px(320.0)).child(
                Combobox::new("office", "Office", places())
                    .when_some(office.borrow().clone(), Combobox::value)
                    .on_change(move |value, _, _| *chosen.borrow_mut() = Some(value.clone()))
                    .clearable(true)
                    .on_clear(move |(), _, _| *cleared.borrow_mut() = None),
            )
        })
    };
    // behavior: Combobox.groupsOptions
    fill(harness, window, "Office", "b");
    assert_eq!(
        lines(harness, window),
        ["# Europe", "Berlin", "# Asia", "Busan"],
        "the groups of those that match, the best answer first"
    );

    // behavior: Combobox.skipsDisabledOptions
    fill(harness, window, "Office", "osa");
    assert!(is_disabled(harness, window, Role::ListBoxOption, "Osaka"));
    walk(harness, window, &["enter"]);
    press(harness, window, Role::ListBoxOption, "Osaka");
    assert_eq!(office.borrow().as_deref(), Some("berlin"));
    fill(harness, window, "Office", "a");
    assert_eq!(options(harness, window), ["Anywhere", "Osaka", "Busan"]);
    walk(harness, window, &["down", "enter"]);
    assert_eq!(office.borrow().as_deref(), Some("busan"));
    fill(harness, window, "Office", "s");
    assert_eq!(options(harness, window), ["Seoul", "Osaka", "Busan"]);
    walk(harness, window, &["up", "up", "enter"]);
    assert_eq!(office.borrow().as_deref(), Some("seoul"), "up, past it too");

    // behavior: Combobox.clears
    press(harness, window, Role::Button, "Clear Office");
    assert_eq!(*office.borrow(), None);
    assert_eq!(text_of(harness, window, "Office"), "");
    assert_eq!(focused(harness, window), "Office");
    assert_eq!(options(harness, window), Vec::<String>::new());
    assert!(!named(harness, window, Role::Button).contains(&"Clear Office".to_owned()));
    walk(harness, window, &["down"]);
    assert_eq!(
        lines(harness, window),
        [
            "Anywhere", "# Asia", "Seoul", "Osaka", "Busan", "# Europe", "Berlin"
        ],
        "every option again"
    );
    harness.close(window);
}

/// What an app keeps of the fields that hold a choice.
struct Choices {
    place: Option<SharedString>,
    places: Vec<SharedString>,
    offices: Vec<SharedString>,
    day: Option<NaiveDate>,
    stay: Option<DateRange>,
    time: Option<SharedString>,
    /// What was reported, in order.
    heard: Vec<&'static str>,
}

fn check_clearing(harness: &mut Harness) {
    let day = |day: u32| NaiveDate::from_ymd_opt(2026, 3, day).expect("a day");
    let kept = Rc::new(RefCell::new(Choices {
        place: Some("seoul".into()),
        places: vec!["seoul".into(), "busan".into()],
        offices: vec!["berlin".into()],
        day: Some(day(10)),
        stay: Some(DateRange::new(day(10), day(12))),
        time: Some("09:30".into()),
        heard: Vec::new(),
    }));
    let window = {
        let kept = kept.clone();
        stage(harness, move |_, _| {
            let on = |change: fn(&mut Choices)| {
                let kept = kept.clone();
                move |(): &(), _: &mut gpui_kit::Window, _: &mut gpui_kit::App| {
                    change(&mut kept.borrow_mut());
                }
            };
            let (places_kept, offices_kept) = (kept.clone(), kept.clone());
            let now = kept.borrow();
            div()
                .w(px(320.0))
                .child(
                    Select::new("place", "Place", places())
                        .when_some(now.place.clone(), Select::value)
                        .clearable(true)
                        .on_clear(on(|kept| kept.place = None)),
                )
                .child(
                    Select::new("places", "Places", places())
                        .multiple(true)
                        .values(now.places.clone())
                        .on_values_change(move |values, _, _| {
                            let mut kept = places_kept.borrow_mut();
                            kept.places.clone_from(values);
                            kept.heard.push("places");
                        })
                        .clearable(true)
                        .on_clear(on(|kept| kept.heard.push("places cleared"))),
                )
                .child(
                    Combobox::multiple("offices", "Offices", places())
                        .values(now.offices.clone())
                        .on_values_change(move |values, _, _| {
                            let mut kept = offices_kept.borrow_mut();
                            kept.offices = values.to_vec();
                            kept.heard.push("offices");
                        })
                        .clearable(true)
                        .on_clear(on(|kept| kept.heard.push("offices cleared"))),
                )
                .child(
                    DatePicker::new("day", "Day")
                        .placeholder("No day")
                        .when_some(now.day, DatePicker::value)
                        .clearable(true)
                        .on_clear(on(|kept| kept.day = None)),
                )
                .child(
                    DateRangePicker::new("stay", "Stay")
                        .placeholder("No stay")
                        .when_some(now.stay, DateRangePicker::value)
                        .clearable(true)
                        .on_clear(on(|kept| kept.stay = None)),
                )
                .child(
                    TimePicker::new("time", "Time")
                        .when_some(now.time.clone(), TimePicker::value)
                        .clearable(true)
                        .on_clear(on(|kept| kept.time = None)),
                )
                .child(
                    TimePicker::new("locked", "Locked")
                        .value("09:30")
                        .disabled(true)
                        .clearable(true),
                )
        })
    };
    let buttons = |harness: &Harness| named(harness, window, Role::Button);
    assert!(!buttons(harness).contains(&"Clear Locked".to_owned()));
    // behavior: Select.clears
    // behavior: DatePicker.clears
    // behavior: DateRangePicker.clears
    // behavior: TimePicker.clears
    for (label, field) in [
        ("Place", "Place"),
        ("Places", "Places"),
        ("Offices", "Offices"),
        ("Day", "No day, Day"),
        ("Stay", "No stay, Stay"),
        ("Time", "Time"),
    ] {
        let clear = format!("Clear {label}");
        let area = drawn(harness, window, Role::Button, &clear);
        assert!(area.right - area.left >= 24.0 && area.bottom - area.top >= 24.0);
        press(harness, window, Role::Button, &clear);
        assert!(!buttons(harness).contains(&clear), "{clear} goes with it");
        assert_eq!(focused(harness, window), field);
        let open = all_nodes(&harness.tree(window)).into_iter().any(|node| {
            matches!(
                node.role(),
                Role::ListBox | Role::Grid | Role::ListBoxOption
            )
        });
        assert!(!open, "{label} stays closed");
    }
    let kept = kept.borrow();
    assert!(kept.place.is_none() && kept.day.is_none());
    assert!(kept.stay.is_none() && kept.time.is_none());
    assert!(kept.places.is_empty() && kept.offices.is_empty());
    assert_eq!(
        kept.heard,
        ["places", "places cleared", "offices", "offices cleared"],
        "a field of several reports its empty list first"
    );
    drop(kept);
    harness.close(window);
}

/// The keys reach the control, and what they do there is not done to the field.
fn check_clearing_by_key(harness: &mut Harness) {
    let place = Rc::new(RefCell::new(Some(SharedString::from("seoul"))));
    let window = {
        let place = place.clone();
        stage(harness, move |_, _| {
            let cleared = place.clone();
            div().w(px(320.0)).child(
                Select::new("place", "Place", places())
                    .when_some(place.borrow().clone(), Select::value)
                    .clearable(true)
                    .on_clear(move |(), _, _| *cleared.borrow_mut() = None),
            )
        })
    };
    press(harness, window, Role::ComboBox, "Place");
    walk(harness, window, &["escape"]);
    assert_eq!(walk(harness, window, &["tab"]), ["Clear Place"]);
    assert_eq!(walk(harness, window, &["enter"]), ["Place"]);
    assert_eq!(*place.borrow(), None);
    assert_eq!(options(harness, window), Vec::<String>::new());
    harness.close(window);
}

fn check_radio_group(harness: &mut Harness) {
    // behavior: RadioGroup.skipsDisabledOptions
    let place = Rc::new(RefCell::new(SharedString::from("berlin")));
    let window = {
        let place = place.clone();
        stage(harness, move |_, _| {
            let chosen = place.clone();
            let options = PLACES
                .map(|(value, label, _)| RadioOption::new(value, label).disabled(value == "osaka"));
            RadioGroup::new("place", "Place", options)
                .value(place.borrow().clone())
                .on_change(move |value, _, _| *chosen.borrow_mut() = value.clone())
        })
    };
    assert!(is_disabled(harness, window, Role::RadioButton, "Osaka"));
    assert!(!is_disabled(harness, window, Role::RadioButton, "Berlin"));
    press(harness, window, Role::RadioButton, "Osaka");
    assert_eq!(place.borrow().as_ref(), "berlin");
    super::layout::enter(harness, window);
    assert_eq!(walk(harness, window, &["down"]), ["Busan"]);
    assert_eq!(place.borrow().as_ref(), "busan");
    assert_eq!(walk(harness, window, &["up"]), ["Berlin"]);
    // A disabled choice is no stop of the Tab key: the first that can be chosen is.
    *place.borrow_mut() = "osaka".into();
    harness.settle(window, 2);
    super::layout::enter(harness, window);
    assert_eq!(focused(harness, window), "Anywhere");
    harness.close(window);
}

/// The people the app's own search finds: one before anything is typed, then who matches, or who
/// is known by another name, which the field's own search would not find.
fn people(typed: &str) -> Vec<(SharedString, SharedString)> {
    let all = [
        "Ada Lovelace",
        "Adele Goldberg",
        "Alan Turing",
        "Grace Hopper",
    ];
    all.into_iter()
        .filter(|name| {
            if typed.is_empty() {
                *name == "Alan Turing"
            } else {
                name.to_lowercase().starts_with(typed)
                    || (typed == "amazing" && *name == "Grace Hopper")
            }
        })
        .map(|name| {
            let first = name.split(' ').next().unwrap_or_default();
            (first.to_lowercase().into(), name.into())
        })
        .collect()
}

/// An app that answers when the test says so.
#[derive(Default)]
struct Search {
    told: Vec<SharedString>,
    answered: SharedString,
    owner: Option<SharedString>,
    team: Vec<SharedString>,
}

impl Search {
    fn typed(&self) -> SharedString {
        self.told.last().cloned().unwrap_or_default()
    }

    fn waits(&self) -> bool {
        !self.typed().is_empty() && self.typed() != self.answered
    }

    fn found(&self) -> Vec<(SharedString, SharedString)> {
        if self.waits() {
            Vec::new()
        } else {
            people(&self.typed())
        }
    }
}

fn answer(harness: &mut Harness, window: AnyWindowHandle, app: &Shared<Search>) {
    let typed = app.borrow().typed();
    app.borrow_mut().answered = typed;
    harness.settle(window, 2);
}

fn check_combobox_search(harness: &mut Harness) {
    // behavior: Combobox.leavesTheSearchToTheApp
    let app = Shared::<Search>::default();
    let window = {
        let app = app.clone();
        stage(harness, move |_, _| {
            let (told, chosen, now) = (app.clone(), app.clone(), app.borrow());
            let found = now.found();
            div().w(px(320.0)).child(
                Combobox::new(
                    "owner",
                    "Owner",
                    found
                        .into_iter()
                        .map(|(id, name)| SelectOption::new(id, name)),
                )
                .when_some(now.owner.clone(), Combobox::value)
                .on_change(move |value, _, _| chosen.borrow_mut().owner = Some(value.clone()))
                .filter(false)
                .loading(now.waits())
                .empty_label("Nobody")
                .on_query_change(move |query, _, _| told.borrow_mut().told.push(query.clone())),
            )
        })
    };
    let status = |harness: &Harness| named(harness, window, Role::Status);
    fill(harness, window, "Owner", "ad");
    assert_eq!(status(harness), ["Loading"]);
    // There is nothing to choose yet.
    walk(harness, window, &["enter"]);
    assert_eq!(app.borrow().owner, None);
    answer(harness, window, &app);
    assert_eq!(options(harness, window), ["Ada Lovelace", "Adele Goldberg"]);
    assert_eq!(status(harness), Vec::<String>::new());
    walk(harness, window, &["enter"]);
    assert_eq!(app.borrow().owner.as_deref(), Some("ada"));
    // Closed, nothing is typed: the app lists one other person, and the field keeps its name.
    assert_eq!(strings(&app.borrow().told), ["ad", ""]);
    assert_eq!(text_of(harness, window, "Owner"), "Ada Lovelace");
    walk(harness, window, &["down"]);
    assert_eq!(options(harness, window), ["Alan Turing"]);
    walk(harness, window, &["escape"]);
    assert_eq!(text_of(harness, window, "Owner"), "Ada Lovelace");

    // The keys go on from the first of an answer that does not list where they were.
    fill(harness, window, "Owner", "a");
    answer(harness, window, &app);
    assert_eq!(options(harness, window).len(), 3);
    walk(harness, window, &["down"]);
    type_text(harness, window, "l");
    answer(harness, window, &app);
    assert_eq!(options(harness, window), ["Alan Turing"]);
    type_text(harness, window, "x");
    answer(harness, window, &app);
    assert_eq!(status(harness), ["Nobody"]);
    // Escape closes the list, and tells the app that nothing is searched for.
    walk(harness, window, &["escape"]);
    assert_eq!(
        strings(&app.borrow().told),
        ["ad", "", "a", "al", "alx", ""]
    );
    harness.close(window);

    // Several, found by one search after another, stay in the order they were chosen.
    let app = Shared::<Search>::default();
    let window = {
        let app = app.clone();
        stage(harness, move |_, _| {
            let (told, chosen, now) = (app.clone(), app.clone(), app.borrow());
            let found = people(&now.typed());
            div().w(px(480.0)).child(
                Combobox::multiple(
                    "team",
                    "Team",
                    found
                        .into_iter()
                        .map(|(id, name)| SelectOption::new(id, name)),
                )
                .values(now.team.clone())
                .on_values_change(move |values, _, _| chosen.borrow_mut().team = values.to_vec())
                .filter(false)
                .on_query_change(move |query, _, _| told.borrow_mut().told.push(query.clone())),
            )
        })
    };
    press(harness, window, Role::ComboBox, "Team");
    for typed in ["amazing", "ada", "al"] {
        type_text(harness, window, typed);
        walk(harness, window, &["enter"]);
    }
    assert_eq!(strings(&app.borrow().team), ["grace", "ada", "alan"]);
    assert_eq!(
        named(harness, window, Role::Button),
        [
            "Remove Grace Hopper",
            "Remove Ada Lovelace",
            "Remove Alan Turing"
        ]
    );
    press(harness, window, Role::Button, "Remove Ada Lovelace");
    assert_eq!(strings(&app.borrow().team), ["grace", "alan"]);
    walk(harness, window, &["backspace"]);
    assert_eq!(strings(&app.borrow().team), ["grace"]);
    harness.close(window);
}

const TOPICS: [(&str, &str); 3] = [("bug", "Bug"), ("cafe", "Café"), ("bugle", "Bugle")];

fn topics() -> Vec<(SharedString, SharedString)> {
    TOPICS
        .map(|(value, label)| (value.into(), label.into()))
        .into()
}

fn listed(topics: &[(SharedString, SharedString)]) -> Vec<SelectOption> {
    topics
        .iter()
        .map(|(value, label)| SelectOption::new(value.clone(), label.clone()))
        .collect()
}

/// What an app that lets options be made is told, and whether it waits for them.
#[derive(Default)]
struct Making {
    chosen: Vec<SharedString>,
    made: Vec<SharedString>,
    told: Vec<SharedString>,
    loading: bool,
}

fn check_creating(harness: &mut Harness) {
    // behavior: Combobox.createsOption
    let app = Shared::<Making>::default();
    let window = {
        let app = app.clone();
        stage(harness, move |_, _| {
            let (chosen, made) = (app.clone(), app.clone());
            div().w(px(320.0)).child(
                Combobox::new("topic", "Topic", listed(&topics()))
                    .value("cafe")
                    .on_change(move |value, _, _| chosen.borrow_mut().chosen.push(value.clone()))
                    .on_create(move |name, _, _| made.borrow_mut().made.push(name.clone())),
            )
        })
    };
    let made = || strings(&app.borrow().made);
    let chosen = || strings(&app.borrow().chosen);
    // The field holds the label of the chosen option, which creates nothing.
    press(harness, window, Role::ComboBox, "Topic");
    walk(harness, window, &["down"]);
    assert_eq!(options(harness, window), ["Bug", "Café", "Bugle"]);
    fill(harness, window, "Topic", "bug");
    assert_eq!(options(harness, window), ["Bug", "Bugle"]);
    fill(harness, window, "Topic", " CAFE ");
    assert_eq!(options(harness, window), ["Café"]);
    fill(harness, window, "Topic", " bu ");
    assert_eq!(
        options(harness, window),
        ["Bug", "Bugle", "Create \"bu\""],
        "after those that match"
    );
    press(harness, window, Role::ListBoxOption, "Create \"bu\"");
    assert_eq!(made(), ["bu"]);
    assert_eq!(chosen(), Vec::<String>::new(), "it chooses nothing");
    assert_eq!(options(harness, window), Vec::<String>::new());
    assert_eq!(text_of(harness, window, "Topic"), "Café");
    // Enter creates it where nothing else matches, and otherwise once the keys have reached it.
    fill(harness, window, "Topic", "Chore");
    assert_eq!(options(harness, window), ["Create \"Chore\""]);
    walk(harness, window, &["enter"]);
    assert_eq!(made(), ["bu", "Chore"]);
    fill(harness, window, "Topic", "bu");
    walk(harness, window, &["enter"]);
    assert_eq!(chosen(), ["bug"]);
    fill(harness, window, "Topic", "bu");
    walk(harness, window, &["up", "enter"]);
    assert_eq!(made(), ["bu", "Chore", "bu"]);
    assert_eq!(chosen(), ["bug"]);
    harness.close(window);
}

fn check_creating_of_several(harness: &mut Harness) {
    let app = Shared::<Making>::default();
    let kept = Rc::new(RefCell::new((topics(), vec![SharedString::from("bug")])));
    let window = {
        let (app, kept) = (app.clone(), kept.clone());
        stage(harness, move |_, _| {
            let (told, chosen, made) = (app.clone(), kept.clone(), kept.clone());
            let now = kept.borrow();
            div().w(px(480.0)).child(
                Combobox::multiple("topics", "Topics", listed(&now.0))
                    .values(now.1.clone())
                    .on_values_change(move |values, _, _| chosen.borrow_mut().1 = values.to_vec())
                    .on_query_change(move |query, _, _| told.borrow_mut().told.push(query.clone()))
                    .on_create(move |name, _, _| {
                        let mut kept = made.borrow_mut();
                        kept.0.push((name.clone(), name.clone()));
                        kept.1.push(name.clone());
                    }),
            )
        })
    };
    press(harness, window, Role::ComboBox, "Topics");
    type_text(harness, window, "Go ");
    walk(harness, window, &["enter"]);
    assert_eq!(strings(&kept.borrow().1), ["bug", "Go"]);
    assert_eq!(
        options(harness, window),
        ["Bug", "Café", "Bugle", "Go"],
        "the list stays, on every option"
    );
    assert_eq!(strings(&app.borrow().told), ["Go ", ""]);
    harness.close(window);
}

fn check_creating_while_loading(harness: &mut Harness) {
    let app = Rc::new(RefCell::new(Making {
        loading: true,
        ..Making::default()
    }));
    let window = {
        let app = app.clone();
        stage(harness, move |_, _| {
            div().w(px(320.0)).child(
                Combobox::new("topic", "Topic", listed(&topics()[..2]))
                    .filter(false)
                    .loading(app.borrow().loading)
                    .on_create(|_, _, _| {}),
            )
        })
    };
    press(harness, window, Role::ComboBox, "Topic");
    type_text(harness, window, "Grace");
    assert_eq!(options(harness, window), ["Bug", "Café"]);
    app.borrow_mut().loading = false;
    harness.settle(window, 2);
    assert_eq!(
        options(harness, window),
        ["Bug", "Café", "Create \"Grace\""]
    );
    harness.close(window);
}

fn check_palette_search(harness: &mut Harness) {
    // behavior: CommandPalette.leavesTheSearchToTheApp
    let app = Shared::<Search>::default();
    let open = Rc::new(Cell::new(true));
    let window = {
        let (app, open) = (app.clone(), open.clone());
        stage(harness, move |_, _| {
            let (told, chosen, now) = (app.clone(), app.clone(), app.borrow());
            let asked = open.clone();
            let found = now.found();
            CommandPalette::new(
                "people",
                open.get(),
                "Find a person",
                found
                    .into_iter()
                    .map(|(id, name)| CommandPaletteItem::new(id, name)),
            )
            .filter(false)
            .loading(now.waits())
            .on_query_change(move |query, _, _| told.borrow_mut().told.push(query.clone()))
            .on_select(move |id, _, _| chosen.borrow_mut().owner = Some(id.clone()))
            .on_open_change(move |open, _, _| asked.set(open))
        })
    };
    let status = |harness: &Harness| named(harness, window, Role::Status);
    assert_eq!(options(harness, window), ["Alan Turing"]);
    type_text(harness, window, "amazing");
    assert_eq!(status(harness), ["Loading"]);
    answer(harness, window, &app);
    assert_eq!(options(harness, window), ["Grace Hopper"]);
    type_text(harness, window, "x");
    answer(harness, window, &app);
    assert_eq!(status(harness), ["No matches"]);
    walk(harness, window, &["escape"]);
    assert_eq!(strings(&app.borrow().told), ["amazing", "amazingx"]);
    // Its field is empty as it opens again, and the app hears of it.
    open.set(true);
    harness.settle(window, 3);
    assert_eq!(strings(&app.borrow().told), ["amazing", "amazingx", ""]);
    assert_eq!(options(harness, window), ["Alan Turing"]);
    walk(harness, window, &["enter"]);
    assert_eq!(app.borrow().owner.as_deref(), Some("alan"));
    harness.close(window);
}

/// A list that draws only the rows in view names its groups too, and counts their height.
fn check_long_groups(harness: &mut Harness) {
    let rooms = || {
        (0..1200).map(|room| {
            SelectOption::new(format!("r{room:04}"), format!("Room {room:04}"))
                .group(format!("Floor {:02}", room / 40))
        })
    };
    let window = stage(harness, move |_, _| {
        div()
            .w(px(320.0))
            .child(Select::new("room", "Room", rooms()).value("r0800"))
            .child(Combobox::new("find", "Find", rooms()))
    });
    press(harness, window, Role::ComboBox, "Room");
    harness.settle(window, 4);
    assert_eq!(focused(harness, window), "Room 0800");
    let seen = |harness: &mut Harness, role: Role, label: &str| {
        let list = drawn(harness, window, Role::ListBox, "Room");
        let row = drawn(harness, window, role, label);
        assert!(
            row.top >= list.top && row.bottom <= list.bottom + 0.5,
            "{label} {row:?} is in view in {list:?}"
        );
        row
    };
    seen(harness, Role::ListBoxOption, "Room 0800");
    let last = walk(harness, window, &["end"]);
    assert_eq!(last, ["Room 1199"]);
    harness.settle(window, 4);
    seen(harness, Role::ListBoxOption, "Room 1199");
    walk(harness, window, &["home"]);
    harness.settle(window, 4);
    for _ in 0..40 {
        walk(harness, window, &["down"]);
    }
    harness.settle(window, 4);
    assert_eq!(focused(harness, window), "Room 0040");
    let name = drawn(harness, window, Role::Heading, "Floor 01");
    let row = seen(harness, Role::ListBoxOption, "Room 0040");
    assert!(name.bottom <= row.top + 0.5 && name.bottom > row.top - 2.0);
    walk(harness, window, &["escape"]);

    fill(harness, window, "Find", "room");
    let drawn_lines = lines(harness, window);
    assert_eq!(&drawn_lines[..2], ["# Floor 00", "Room 0000"]);
    assert!(drawn_lines.len() < 60, "{} rows", drawn_lines.len());
    harness.close(window);
}

pub fn check(harness: &mut Harness) {
    check_select(harness);
    check_combobox(harness);
    check_clearing(harness);
    check_clearing_by_key(harness);
    check_radio_group(harness);
    check_combobox_search(harness);
    check_creating(harness);
    check_creating_of_several(harness);
    check_creating_while_loading(harness);
    check_palette_search(harness);
    check_long_groups(harness);
}
