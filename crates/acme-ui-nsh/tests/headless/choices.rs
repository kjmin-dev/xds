use std::time::Duration;

use acme_ui_nsh::{CommandPalette, CommandPaletteItem, RadioGroup, RadioOption};
use nsh_core::keymap::When;

use super::*;

const SOON: Duration = Duration::from_secs(2);

/// Offices by continent, one of them closed, given out of the order of their groups.
fn offices() -> Vec<SelectOption> {
    let office = |value: &'static str, label: &'static str| SelectOption::new(value, label);
    vec![
        office("any", "Anywhere"),
        office("seoul", "Seoul").group("Asia"),
        office("berlin", "Berlin").group("Europe"),
        office("osaka", "Osaka").group("Asia").disabled(true),
        office("busan", "Busan").group("Asia"),
    ]
}

/// The lines a list shows among `names`, from its top.
fn listed(app: &Headless, names: &[&'static str]) -> Vec<&'static str> {
    let screen = app.screen();
    let mut lines: Vec<(f32, &'static str)> = names
        .iter()
        .filter_map(|name| {
            let layout = screen.layout(&format!("text:{name}")).ok()??;
            Some((layout.bounds.origin.y.0, *name))
        })
        .collect();
    lines.sort_by(|one, other| one.0.total_cmp(&other.0));
    lines.into_iter().map(|(_, name)| name).collect()
}

const LINES: [&str; 7] = [
    "Anywhere", "Seoul", "Berlin", "Osaka", "Busan", "Asia", "Europe",
];

const DEVICES: [Device; 3] = [Device::Desktop, PHONES[0], PHONES[1]];

/// Everything a component said, in order.
fn log() -> (
    Arc<Mutex<Vec<String>>>,
    impl Fn(String) + Clone + Send + Sync + 'static,
) {
    let said = Arc::new(Mutex::new(Vec::new()));
    let writer = Arc::clone(&said);
    (said, move |line| writer.lock().expect("the log").push(line))
}

fn said(log: &Arc<Mutex<Vec<String>>>) -> Vec<String> {
    log.lock().expect("the log").clone()
}

#[test]
fn a_select_lists_the_options_of_a_group_together_under_its_name() {
    // behavior: Select.groupsOptions
    let _guard = serial();
    for device in DEVICES {
        let mut app = mount_on(device, || {
            Select::new(offices()).label("Place").into_element()
        });
        app.press("role:button[Place]").expect("open it");
        app.wait_for("text:Berlin").expect("the options");
        assert_eq!(
            listed(&app, &LINES),
            [
                "Anywhere", "Asia", "Seoul", "Osaka", "Busan", "Europe", "Berlin"
            ],
            "{device:?}"
        );
        for name in ["Asia", "Europe"] {
            assert_eq!(app.screen().count(&format!("role:header[{name}]")), Ok(1));
        }
    }
}

#[test]
fn a_select_does_not_choose_a_disabled_option_and_its_keys_pass_over_it() {
    // behavior: Select.skipsDisabledOptions
    let _guard = serial();
    for device in DEVICES {
        let (chosen, on_change) = recorder::<SharedString>();
        let mut app = mount_on(device, move || {
            Select::new(offices())
                .label("Place")
                .value("seoul")
                .on_change(on_change.clone())
                .into_element()
        });
        app.press("role:button[Place]").expect("open it");
        app.wait_for("text:Osaka").expect("the options");
        assert_eq!(app.screen().enabled("text:Osaka"), Ok(false));
        assert_eq!(app.screen().enabled("text:Busan"), Ok(true));
        // The driver may say that nothing hears the press.
        drop(app.press("text:Osaka"));
        assert_eq!(recorded(&chosen), None, "{device:?}");
        assert!(app.screen().shows("Osaka"), "it is still open");
        if matches!(device, Device::Desktop) {
            app.press_char("o").expect("type its first letter");
            app.press_key("down").expect("from Seoul");
            app.press_key("enter").expect("choose");
            assert_eq!(recorded(&chosen).as_deref(), Some("busan"));
        }
    }
}

#[test]
fn a_selects_list_is_opened_gone_through_and_closed_by_the_keyboard() {
    let _guard = serial();
    let (chosen, on_change) = recorder::<SharedString>();
    let mut app = mount(move || {
        let place = Select::new(offices())
            .label("Place")
            .on_change(on_change.clone());
        view().child(place).child(button("Next")).into_element()
    });
    let mut choose = |keys: &[&str], value: &str| {
        for key in keys {
            app.press_key(key).expect("a key");
        }
        assert_eq!(recorded(&chosen).as_deref(), Some(value), "{keys:?}");
        assert!(!app.screen().shows("Europe"), "it closes with the choice");
    };
    // The focus stays in the field, so each opens it again.
    choose(&["tab", "enter", "down", "enter"], "any");
    choose(&["down", "end", "enter"], "berlin");
    choose(&["up", "home", "down", "space"], "seoul");
    // It opens on the chosen one, and stays at an end.
    choose(&["enter", "up", "up", "enter"], "any");
    app.press_key("down").expect("open it");
    assert!(app.screen().shows("Europe"));
    app.press_key("escape").expect("close it");
    assert!(!app.screen().shows("Europe"));
    assert_eq!(recorded(&chosen).as_deref(), Some("any"));
    // Its options are no stops of the focus, and it does not stay open without it.
    app.press_key("down").expect("open it");
    app.press_key("tab").expect("leave it");
    app.wait_for_gone("text:Europe", SOON).expect("it closes");
}

#[test]
fn a_combobox_keeps_the_groups_as_typing_narrows_them() {
    // behavior: Combobox.groupsOptions
    let _guard = serial();
    for device in DEVICES {
        let mut app = mount_on(device, || {
            Combobox::new(offices())
                .label("Office")
                .placeholder("Find")
                .into_element()
        });
        if !matches!(device, Device::Desktop) {
            app.press("role:button[Office]").expect("open it");
            app.wait_for("text:Berlin").expect("the options");
        }
        app.type_text("text:Find", "b").expect("search");
        app.wait_for_gone("text:Seoul", SOON).expect("no match");
        assert_eq!(
            listed(&app, &LINES),
            ["Europe", "Berlin", "Asia", "Busan"],
            "{device:?}"
        );
        assert_eq!(app.screen().count("role:header[Asia]"), Ok(1));
    }
}

#[test]
fn a_combobox_passes_over_a_disabled_option() {
    // behavior: Combobox.skipsDisabledOptions
    let _guard = serial();
    for device in DEVICES {
        let (chosen, on_change) = recorder::<SharedString>();
        let desktop = matches!(device, Device::Desktop);
        let mut app = mount_on(device, move || {
            let office = SelectOption::new;
            Combobox::new([
                office("osaka", "Osaka").disabled(true),
                office("oslo", "Oslo"),
            ])
            .label("Office")
            .placeholder("Find")
            .on_change(on_change.clone())
            .into_element()
        });
        if !desktop {
            app.press("role:button[Office]").expect("open it");
            app.wait_for("text:Osaka").expect("the options");
        }
        app.type_text("text:Find", "osa").expect("search");
        app.wait_for_gone("text:Oslo", SOON).expect("no match");
        assert_eq!(app.screen().enabled("text:Osaka"), Ok(false));
        drop(app.press("text:Osaka"));
        app.press_key("enter").expect("nothing to choose");
        assert_eq!(recorded(&chosen), None, "{device:?}");
        // The first that can be chosen is the one Enter takes.
        app.clear("label:Office").expect("start again");
        app.type_text("label:Office", "os").expect("search");
        app.wait_for("text:Oslo").expect("a match");
        app.press_key("enter").expect("choose");
        assert_eq!(recorded(&chosen).as_deref(), Some("oslo"), "{device:?}");
    }
}

#[test]
fn the_keys_go_through_a_comboboxs_options_and_escape_puts_the_choice_back() {
    let _guard = serial();
    let (chosen, on_change) = recorder::<SharedString>();
    let mut app = mount(move || {
        Combobox::new(offices())
            .label("Office")
            .value("seoul")
            .on_change(on_change.clone())
            .into_element()
    });
    let field = "role:combobox[Office]";
    let shows = |app: &Headless| {
        let text = app.screen().input_text(field).expect("one field");
        text.map(ToOwned::to_owned)
    };
    assert_eq!(shows(&app).as_deref(), Some("Seoul"));
    app.press_key("tab").expect("into the field");
    app.press_key("down").expect("open it, on the chosen one");
    assert!(app.screen().shows("Europe"));
    app.press_key("down").expect("past the disabled one");
    app.press_key("enter").expect("choose");
    assert_eq!(recorded(&chosen).as_deref(), Some("busan"));
    assert_eq!(shows(&app).as_deref(), Some("Busan"));
    assert!(!app.screen().shows("Europe"));
    // Round from the last to the first.
    for key in ["down", "end", "down", "enter"] {
        app.press_key(key).expect("a key");
    }
    assert_eq!(recorded(&chosen).as_deref(), Some("any"));
    for key in ["up", "home", "down", "enter"] {
        app.press_key(key).expect("a key");
    }
    assert_eq!(recorded(&chosen).as_deref(), Some("seoul"));

    app.type_text(field, " x").expect("text that names none");
    assert!(app.screen().shows("No matches"));
    app.press_key("escape").expect("close it");
    assert!(!app.screen().shows("No matches"));
    assert_eq!(shows(&app).as_deref(), Some("Seoul"));
    assert_eq!(recorded(&chosen).as_deref(), Some("seoul"));
}

#[test]
fn the_arrow_keys_pass_over_a_disabled_radio() {
    // behavior: RadioGroup.skipsDisabledOptions
    let _guard = serial();
    for device in [Device::Desktop, PHONES[0]] {
        let (chosen, on_change) = recorder::<SharedString>();
        let mut app = mount_on(device, move || {
            let radio = RadioOption::new;
            RadioGroup::new([
                radio("berlin", "Berlin"),
                radio("osaka", "Osaka").disabled(true),
                radio("busan", "Busan"),
            ])
            .label("Office")
            .value("berlin")
            .on_change(on_change.clone())
            .into_element()
        });
        assert_eq!(app.screen().enabled("text:Osaka"), Ok(false));
        drop(app.press("text:Osaka"));
        assert_eq!(recorded(&chosen), None);
        if matches!(device, Device::Desktop) {
            app.press_key("tab").expect("into the group");
            app.press_key("down").expect("to the next");
            assert_eq!(recorded(&chosen).as_deref(), Some("busan"));
        }
    }
}

/// A field of each kind that can be cleared, by its label, with a choice in it.
fn clearable(
    label: &'static str,
    disabled: bool,
    log: impl Fn(String) + Clone + 'static,
) -> AnyElement {
    let day = |day| NaiveDate::from_ymd_opt(2026, 3, day).expect("a day");
    let (changed, cleared) = (log.clone(), move || log("clear".to_owned()));
    match label {
        "Place" => Select::new(offices())
            .label(label)
            .value("seoul")
            .placeholder("Nothing")
            .disabled(disabled)
            .clearable(true)
            .on_change(move |_| changed("change".to_owned()))
            .on_clear(cleared)
            .into_element(),
        "Places" => Select::new(offices())
            .label(label)
            .values(["seoul", "busan"])
            .placeholder("Nothing")
            .disabled(disabled)
            .clearable(true)
            .on_values_change(move |values| changed(format!("{values:?}")))
            .on_clear(cleared)
            .into_element(),
        "Office" => Combobox::new(offices())
            .label(label)
            .value("seoul")
            .placeholder("Nothing")
            .disabled(disabled)
            .clearable(true)
            .on_change(move |_| changed("change".to_owned()))
            .on_clear(cleared)
            .into_element(),
        "Offices" => Combobox::new(offices())
            .label(label)
            .values(["seoul", "busan"])
            .placeholder("Nothing")
            .disabled(disabled)
            .clearable(true)
            .on_values_change(move |values| changed(format!("{values:?}")))
            .on_clear(cleared)
            .into_element(),
        "Day" => DatePicker::new()
            .label(label)
            .value(Some(day(10)))
            .placeholder("Nothing")
            .disabled(disabled)
            .clearable(true)
            .on_change(move |_| changed("change".to_owned()))
            .on_clear(cleared)
            .into_element(),
        "Stay" => DateRangePicker::new()
            .label(label)
            .value(Some(DateRange {
                start: day(10),
                end: day(12),
            }))
            .placeholder("Nothing")
            .disabled(disabled)
            .clearable(true)
            .on_change(move |_| changed("change".to_owned()))
            .on_clear(cleared)
            .into_element(),
        _ => TimePicker::new()
            .label(label)
            .value("14:00")
            .placeholder("Nothing")
            .disabled(disabled)
            .clearable(true)
            .on_change(move |_| changed("change".to_owned()))
            .on_clear(cleared)
            .into_element(),
    }
}

#[test]
fn the_control_in_a_field_takes_the_choice_away_and_leaves_the_focus_in_the_field() {
    // behavior: Select.clears
    // behavior: Combobox.clears
    // behavior: DatePicker.clears
    // behavior: DateRangePicker.clears
    // behavior: TimePicker.clears
    let _guard = serial();
    for device in DEVICES {
        for label in [
            "Place", "Places", "Office", "Offices", "Day", "Stay", "Time",
        ] {
            let case = format!("{label} on {device:?}");
            let (heard, write) = log();
            let mut app = mount_on(device, move || clearable(label, false, write.clone()));
            let clear = format!("role:button[Clear {label}]");
            let bounds = app.screen().layout(&clear).expect("one control");
            let size = bounds.expect("laid out").bounds.size;
            let least = if matches!(device, Device::Desktop) {
                24.0
            } else {
                44.0
            };
            assert!(size.width.0 >= least && size.height.0 >= least, "{case}");

            app.press(&clear).expect("clear it");
            app.wait_for_gone(&clear, SOON).expect("it goes");
            let several = matches!(label, "Places" | "Offices");
            let expected: &[&str] = if several {
                &["[]", "clear"]
            } else {
                &["clear"]
            };
            assert_eq!(said(&heard), expected, "{case}");
            // The text of the field, or of the input's placeholder.
            let empty = app.screen().matches("text:Nothing") == Ok(true)
                || app
                    .screen()
                    .count("text:Nothing")
                    .is_ok_and(|count| count > 0);
            assert!(empty, "{case}: {:?}", app.screen().texts());
            // Only the choice goes: the field did not open.
            assert!(!app.screen().shows("Berlin"), "{case}");
            assert_eq!(app.screen().count("label:Next month"), Ok(0), "{case}");
            if matches!(device, Device::Desktop) {
                let open = if label.starts_with("Office") {
                    "down"
                } else {
                    "enter"
                };
                app.press_key(open).expect("the field has the focus");
                let opened = match label {
                    "Day" | "Stay" => "label:Next month",
                    "Time" => "text:00:30",
                    _ => "text:Berlin",
                };
                let opened = if label == "Time" && app.screen().shows("12:30 AM") {
                    "text:12:30 AM"
                } else {
                    opened
                };
                app.wait_for(opened).expect(&case);
            }
        }
        for label in [
            "Place", "Places", "Office", "Offices", "Day", "Stay", "Time",
        ] {
            let app = mount_on(device, move || clearable(label, true, |_| ()));
            assert_eq!(
                app.screen().count(&format!("role:button[Clear {label}]")),
                Ok(0),
                "{label} is disabled"
            );
        }
    }
}

/// People as a server finds them.
fn people(query: &str) -> Vec<SelectOption> {
    [
        ("ada", "Ada Lovelace"),
        ("adele", "Adele Goldberg"),
        ("alan", "Alan Turing"),
        ("grace", "Grace Hopper"),
    ]
    .into_iter()
    .filter(|(value, _)| {
        if query.is_empty() {
            *value == "alan"
        } else {
            value.starts_with(query)
        }
    })
    .map(|(value, label)| SelectOption::new(value, label))
    .collect()
}

/// Has the app answer a search at F5, which leaves the focus and the pointer where they are.
fn answers(answer: impl Fn() + 'static) {
    let always = KeyOptions {
        when: When::Always,
        ..KeyOptions::default()
    };
    on_key_with("f5", always, move |_| answer());
}

/// A Combobox whose app answers a search at F5. The list would not find that by itself: `*` is
/// all that `ad` finds.
fn searched(several: bool, log: impl Fn(String) + Clone + 'static) -> AnyElement {
    let asked = signal(String::new());
    let found = signal(people(""));
    let loading = signal(false);
    let (typed, chosen, all) = (log.clone(), log.clone(), log);
    let mut field = Combobox::new([])
        .options(found)
        .loading(loading)
        .filter(false)
        .label("Owner")
        .placeholder("Find")
        .on_query_change(move |query| {
            typed(format!("?{query}"));
            asked.set(query.to_string());
            if query.is_empty() {
                loading.set(false);
                found.set(people(""));
            } else {
                loading.set(true);
                found.set(Vec::new());
            }
        })
        .on_change(move |value| chosen(value.to_string()))
        .on_values_change(move |values| all(values.join(",")));
    if several {
        field = field.multiple(true);
    }
    answers(move || {
        loading.set(false);
        found.set(people(&asked.get_untracked().replace('*', "ad")));
    });
    field.into_element()
}

#[test]
fn a_combobox_whose_app_searches_lists_its_answer_and_keeps_the_choice() {
    // behavior: Combobox.leavesTheSearchToTheApp
    let _guard = serial();
    for device in DEVICES {
        let (heard, write) = log();
        let desktop = matches!(device, Device::Desktop);
        let mut app = mount_on(device, move || searched(false, write.clone()));
        if !desktop {
            app.press("role:button[Owner]").expect("open it");
            app.wait_for("text:Alan Turing")
                .expect("what the app gives");
        }
        let field = "label:Owner";
        app.type_text(field, "*").expect("search");
        app.wait_for("text:Loading").expect("it says that it waits");
        assert!(!app.screen().shows("No matches"));
        app.press_key("f5").expect("the answer comes");
        app.wait_for("text:Adele Goldberg").expect("the answer");
        assert!(app.screen().shows("Ada Lovelace"));
        assert!(!app.screen().shows("Loading"));
        // The first of it is what Enter takes.
        app.press_key("enter").expect("choose");
        app.wait_for_gone("text:Adele Goldberg", SOON)
            .expect("it closes");
        assert_eq!(said(&heard), ["?*", "ada", "?"], "{device:?}");
        // The app lists one other person now, and the field keeps the name.
        if desktop {
            assert_eq!(app.screen().input_text(field), Ok(Some("Ada Lovelace")));
            app.press_key("down").expect("open it");
        } else {
            assert!(app.screen().shows("Ada Lovelace"));
            app.press("role:button[Owner]").expect("open it");
        }
        app.wait_for("text:Alan Turing")
            .expect("what the app gives");
        // An answer of nothing is no match.
        app.type_text(field, "zz").expect("search");
        app.press_key("f5").expect("the answer comes");
        app.wait_for("text:No matches").expect("it says so");
    }
}

#[test]
fn what_was_chosen_from_earlier_answers_stays_among_the_values() {
    let _guard = serial();
    for device in DEVICES {
        let (heard, write) = log();
        let desktop = matches!(device, Device::Desktop);
        let mut app = mount_on(device, move || searched(true, write.clone()));
        if !desktop {
            app.press("role:button[Owner]").expect("open it");
        }
        for (query, name) in [("gr", "Grace Hopper"), ("ada", "Ada Lovelace")] {
            app.type_text("label:Owner", query).expect("search");
            app.press_key("f5").expect("the answer comes");
            let option = if desktop {
                format!("role:option[{name}]")
            } else {
                format!("text:{name}")
            };
            app.wait_for(&option).expect("the answer");
            app.press(&option).expect("choose");
        }
        let values: Vec<String> = said(&heard)
            .into_iter()
            .filter(|line| !line.starts_with('?'))
            .collect();
        assert_eq!(values, ["grace", "grace,ada"], "{device:?}");
        if desktop {
            assert_eq!(listed(&app, &["Ada Lovelace", "Grace Hopper"]).len(), 2);
            app.press("label:Remove Grace Hopper")
                .expect("take a tag out");
            assert_eq!(said(&heard).last().map(String::as_str), Some("ada"));
            assert!(!app.screen().shows("Grace Hopper"));
            // The field has the focus, and nothing in it.
            app.press_key("backspace").expect("take the last one out");
            assert_eq!(said(&heard).last().map(String::as_str), Some(""));
        }
    }
}

#[test]
fn a_command_palette_whose_app_searches_lists_its_answer() {
    // behavior: CommandPalette.leavesTheSearchToTheApp
    let _guard = serial();
    let (heard, write) = log();
    let mut app = mount(move || {
        let (typed, chosen) = (write.clone(), write.clone());
        let command = |person: SelectOption| CommandPaletteItem::new(person.value, person.label);
        let all = move |query: &str| people(query).into_iter().map(command).collect::<Vec<_>>();
        let open = signal(false);
        let asked = signal(String::new());
        let loading = signal(false);
        let found = signal(all(""));
        answers(move || {
            loading.set(false);
            found.set(all(&asked.get_untracked().replace('*', "ad")));
        });
        view()
            .child(button("Find").on_press(move || open.set(true)))
            .child(
                CommandPalette::new([])
                    .commands(found)
                    .loading(loading)
                    .filter(false)
                    .open(open)
                    .label("People")
                    .on_open_change(move |next| open.set(next))
                    .on_select(move |id| chosen(id.to_string()))
                    .on_query_change(move |query| {
                        typed(format!("?{query}"));
                        loading.set(!query.is_empty());
                        found.set(if query.is_empty() {
                            all("")
                        } else {
                            Vec::new()
                        });
                        asked.set(query.to_string());
                    }),
            )
            .into_element()
    });
    app.press("text:Find").expect("open it");
    app.wait_for("text:Alan Turing")
        .expect("what the app gives");
    assert_eq!(said(&heard), [""; 0], "nothing is typed yet");
    app.type_text("label:People", "*").expect("search");
    app.wait_for("text:Loading").expect("it says that it waits");
    assert!(!app.screen().shows("No matches"));
    app.press_key("f5").expect("the answer comes");
    app.wait_for("text:Adele Goldberg").expect("the answer");
    // Its field is empty as it opens again, and the app hears of it.
    app.press_key("escape").expect("close it");
    app.wait_for_gone("text:Adele Goldberg", SOON)
        .expect("it closes");
    app.press("text:Find").expect("open it again");
    app.wait_for("text:Alan Turing")
        .expect("what the app gives");
    assert_eq!(app.screen().input_text("label:People"), Ok(Some("")));
    assert_eq!(said(&heard), ["?*", "?"]);
    app.press_key("enter").expect("the first");
    assert_eq!(said(&heard).last().map(String::as_str), Some("alan"));
}

/// What a TSX app does with what it hears, give it back as the props, leaves the field it is
/// typed in and the one that was cleared in place, with the focus.
#[test]
fn a_tsx_app_that_searches_and_clears_leaves_the_fields_in_place() {
    use acme_ui_nsh::native::Day;
    use acme_ui_nsh::native::pickers;

    let _guard = serial();
    let mut app = mount(|| {
        let found = signal(people(""));
        let owner = signal(None::<SharedString>);
        let loading = signal(None::<bool>);
        let due = signal(Some(Day(
            NaiveDate::from_ymd_opt(2026, 3, 10).expect("a day")
        )));
        let asked = signal(String::new());
        answers(move || {
            loading.set(Some(false));
            found.set(people(&asked.get_untracked()));
        });
        view()
            .child(
                pickers::combobox()
                    .label("Owner")
                    .options(found)
                    .value(owner)
                    .loading(loading)
                    .filter(false)
                    .clearable(true)
                    .on_query_change(move |query: &SharedString| {
                        asked.set(query.to_string());
                        loading.set(Some(!query.is_empty()));
                        found.set(if query.is_empty() {
                            people("")
                        } else {
                            Vec::new()
                        });
                    })
                    .on_change(move |value: &SharedString| owner.set(Some(value.clone())))
                    .on_clear(move || owner.set(None)),
            )
            .child(
                pickers::date_picker()
                    .label("Due")
                    .value(due)
                    .clearable(true)
                    .on_clear(move || due.set(None)),
            )
            .into_element()
    });
    let field = "role:combobox[Owner]";
    let kept = app.screen().id(field).expect("the field");
    app.type_text(field, "gr").expect("search");
    app.wait_for("text:Loading").expect("it says that it waits");
    app.press_key("f5").expect("the answer comes");
    app.wait_for("text:Grace Hopper").expect("the answer");
    app.press_key("enter").expect("choose");
    assert_eq!(app.screen().input_text(field), Ok(Some("Grace Hopper")));
    app.press("role:button[Clear Owner]").expect("clear it");
    assert_eq!(app.screen().input_text(field), Ok(Some("")));
    assert_eq!(app.screen().id(field), Ok(kept));

    let kept = app.screen().id("role:button[Due]").expect("the field");
    app.press("role:button[Clear Due]").expect("clear it");
    assert!(!app.screen().shows("Mar 10, 2026"));
    assert_eq!(app.screen().id("role:button[Due]"), Ok(kept));
}

fn topics() -> Vec<SelectOption> {
    [("bug", "Bug"), ("cafe", "Café"), ("bugle", "Bugle")]
        .map(|(value, label)| SelectOption::new(value, label))
        .into()
}

const TOPICS: [&str; 5] = ["Bug", "Bugle", "Create \"bu\"", "Create \"Chore\"", "Go"];

#[test]
fn what_is_typed_and_names_no_option_is_made_one() {
    // behavior: Combobox.createsOption
    let _guard = serial();
    for device in DEVICES {
        let (heard, write) = log();
        let desktop = matches!(device, Device::Desktop);
        let mut app = mount_on(device, move || {
            let (chosen, made) = (write.clone(), write.clone());
            Combobox::new(topics())
                .label("Topic")
                .value("cafe")
                .on_change(move |value| chosen(value.to_string()))
                .on_create(move |name| made(format!("+{name}")))
                .into_element()
        });
        let field = "label:Topic";
        let search = |app: &mut Headless, query: &str| {
            if desktop {
                app.clear(field).expect("start again");
            } else {
                app.press("role:button[Topic]").expect("open it");
                app.wait_for("text:Bugle").expect("the options");
            }
            app.type_text(field, query).expect("search");
        };
        search(&mut app, "bug");
        app.wait_for("text:Bugle").expect("the matches");
        assert_eq!(listed(&app, &TOPICS), ["Bug", "Bugle"], "{device:?}");
        app.clear(field).expect("start again");
        app.type_text(field, " CAFE ").expect("search");
        app.wait_for_gone("text:Bugle", SOON).expect("no match");
        assert_eq!(app.screen().count("text:Create \"CAFE\""), Ok(0));
        app.clear(field).expect("start again");
        app.type_text(field, " bu ").expect("search");
        app.wait_for("text:Create \"bu\"").expect("the offer");
        assert_eq!(
            listed(&app, &TOPICS),
            ["Bug", "Bugle", "Create \"bu\""],
            "{device:?}"
        );
        app.press("text:Create \"bu\"").expect("create it");
        app.wait_for_gone("text:Bugle", SOON).expect("it closes");
        // It chose nothing by itself.
        assert_eq!(said(&heard), ["+bu"], "{device:?}");
        if desktop {
            assert_eq!(app.screen().input_text(field), Ok(Some("Café")));
        } else {
            assert!(app.screen().shows("Café"));
        }

        // With nothing else to choose, Enter creates it. Otherwise it is the last to reach.
        search(&mut app, "Chore");
        app.wait_for("text:Create \"Chore\"").expect("the offer");
        assert_eq!(listed(&app, &TOPICS), ["Create \"Chore\""], "{device:?}");
        app.press_key("enter").expect("create it");
        assert_eq!(said(&heard), ["+bu", "+Chore"], "{device:?}");
        if desktop {
            search(&mut app, "bu");
            app.press_key("enter").expect("choose the first");
            search(&mut app, "bu");
            app.press_key("up").expect("round to the last");
            app.press_key("enter").expect("create it");
            assert_eq!(said(&heard), ["+bu", "+Chore", "bug", "+bu"]);
        }
    }
}

/// Topics that the app keeps, and adds those the person makes to.
fn growing(log: impl Fn(String) + Clone + 'static) -> AnyElement {
    let options = signal(topics());
    let chosen = signal(vec![SharedString::from("bug")]);
    let asked = log.clone();
    Combobox::new([])
        .options(options)
        .multiple(true)
        .chosen(chosen)
        .label("Topics")
        .on_values_change(move |values| chosen.set(values))
        .on_query_change(move |query| asked(format!("?{query}")))
        .on_create(move |name| {
            log(format!("+{name}"));
            options.update(|options| options.push(SelectOption::new(name.clone(), name.clone())));
            chosen.update(|chosen| chosen.push(name));
        })
        .into_element()
}

#[test]
fn a_combobox_of_several_stays_open_once_an_option_is_made() {
    let _guard = serial();
    for device in DEVICES {
        let (heard, write) = log();
        let desktop = matches!(device, Device::Desktop);
        let mut app = mount_on(device, move || growing(write.clone()));
        if !desktop {
            app.press("role:button[Topics]").expect("open it");
        }
        app.type_text("label:Topics", "Go ").expect("search");
        app.wait_for("text:Create \"Go\"").expect("the offer");
        app.press("text:Create \"Go\"").expect("create it");
        app.wait_for("text:Bugle").expect("every option again");
        assert_eq!(
            said(&heard),
            ["?G", "?Go", "?Go ", "+Go", "?"],
            "{device:?}"
        );
        assert_eq!(app.screen().count("text:Create \"Go\""), Ok(0));
        if desktop {
            assert_eq!(app.screen().count("label:Remove Go"), Ok(1));
            assert_eq!(app.screen().count("role:option[Go]"), Ok(1));
        } else {
            assert!(app.screen().shows("Bug, Go"));
        }
    }
}

#[test]
fn an_app_that_searches_offers_to_create_once_its_options_are_there() {
    let _guard = serial();
    let mut app = mount(|| {
        let loading = signal(true);
        answers(move || loading.set(false));
        Combobox::new(people("a"))
            .filter(false)
            .loading(loading)
            .label("Owner")
            .on_create(|_| {})
            .into_element()
    });
    app.type_text("label:Owner", "Grace").expect("search");
    app.wait_for("text:Ada Lovelace").expect("what there is");
    assert_eq!(app.screen().count("text:Create \"Grace\""), Ok(0));
    app.press_key("f5").expect("the answer comes");
    app.wait_for("text:Create \"Grace\"").expect("the offer");
}

/// The app gives back an option it has just made, and chooses it: the field stays as it is, open
/// and with the focus.
#[test]
fn a_tsx_app_that_makes_an_option_leaves_the_field_open() {
    use acme_ui_nsh::native::pickers;

    let _guard = serial();
    let mut app = mount(|| {
        let options = signal(topics());
        let chosen = signal(Some(vec![SharedString::from("bug")]));
        pickers::combobox()
            .label("Topics")
            .options(options)
            .values(chosen)
            .creatable(true)
            .on_values_change(move |values: &Vec<SharedString>| chosen.set(Some(values.clone())))
            .on_create(move |name: &SharedString| {
                let name = name.clone();
                options.update(|options| {
                    options.push(SelectOption::new(name.clone(), name.clone()));
                });
                chosen.update(|chosen| chosen.get_or_insert_default().push(name));
            })
            .into_element()
    });
    let field = "role:combobox[Topics]";
    let kept = app.screen().id(field).expect("the field");
    app.type_text(field, "Go").expect("search");
    app.wait_for("text:Create \"Go\"").expect("the offer");
    app.press_key("enter").expect("create it");
    app.wait_for("role:option[Go]").expect("it is an option");
    assert_eq!(app.screen().count("label:Remove Go"), Ok(1));
    assert_eq!(app.screen().id(field), Ok(kept));
    assert_eq!(app.screen().input_text(field), Ok(Some("")));
    // Still typed in, for the next one.
    app.press_key("b").expect("search on");
    app.wait_for_gone("role:option[Go]", SOON)
        .expect("no match");
}
