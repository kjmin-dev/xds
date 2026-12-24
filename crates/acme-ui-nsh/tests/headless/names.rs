use super::*;
use acme_ui_nsh::{
    CommandPalette, CommandPaletteItem, FormField, NativeSelect, NativeSelectOption, NumberField,
    PinInput, SearchField, TagInput, TextField,
};

/// What is said of a view: its name, its value, what describes it, and whether it is invalid.
#[derive(Debug, PartialEq, Eq)]
struct Heard {
    name: String,
    value: Option<String>,
    message: Option<String>,
}

fn heard(name: &str, value: Option<&str>, message: Option<&str>) -> Heard {
    Heard {
        name: name.to_owned(),
        value: value.map(str::to_owned),
        message: message.map(str::to_owned),
    }
}

/// Everything on screen that says something, in the order it is read.
fn all_heard(app: &Headless) -> Vec<Heard> {
    let mut left = vec![
        app.screen()
            .accessibility(None)
            .expect("the tree")
            .expect("a root"),
    ];
    let mut found = Vec::new();
    while let Some(node) = left.pop() {
        found.push(Heard {
            name: node.name,
            value: node.value,
            message: node.description,
        });
        left.extend(node.children.into_iter().rev());
    }
    found
}

/// A field, on what it is mounted, and what has to be heard of it.
type Case = (&'static str, fn() -> AnyElement, Vec<Heard>);

fn check(device: Device, cases: Vec<Case>) {
    for (component, build, expected) in cases {
        let app = mount_on(device, build);
        let all = all_heard(&app);
        for one in expected {
            assert!(
                all.contains(&one),
                "{component} on {device:?} does not say {one:?}, only {all:#?}"
            );
        }
    }
}

#[test]
fn a_field_is_named_by_its_label_and_described_by_the_message_under_it() {
    let _guard = serial();
    let named = |value| vec![heard("Fruit", value, Some("Fresh"))];
    let refused = |value| vec![heard("Fruit", value, Some("Required"))];
    for device in [
        Device::Desktop,
        Device::Phone(Os::Ios),
        Device::Phone(Os::Android),
    ] {
        check(
            device,
            vec![
                (
                    "TextField",
                    || {
                        TextField::new()
                            .label("Fruit")
                            .description("Fresh")
                            .into_element()
                    },
                    named(None),
                ),
                (
                    // The error takes the place of the help, as it does under the field.
                    "TextField",
                    || {
                        TextField::new()
                            .label("Fruit")
                            .description("Fresh")
                            .error("Required")
                            .into_element()
                    },
                    refused(None),
                ),
                (
                    "SearchField",
                    || SearchField::new().label("Fruit").into_element(),
                    vec![heard("Fruit", None, None)],
                ),
                (
                    "NumberField",
                    || {
                        NumberField::new(3.0)
                            .label("Fruit")
                            .description("Fresh")
                            .into_element()
                    },
                    named(None),
                ),
                (
                    "PinInput",
                    || {
                        PinInput::new(2)
                            .label("Fruit")
                            .error("Required")
                            .into_element()
                    },
                    vec![
                        heard("Fruit", None, Some("Required")),
                        heard("Digit 1 of 2", None, None),
                    ],
                ),
                (
                    "TagInput",
                    || {
                        TagInput::new()
                            .label("Fruit")
                            .description("Fresh")
                            .into_element()
                    },
                    named(None),
                ),
                (
                    "Select",
                    || {
                        Select::new(fruits())
                            .label("Fruit")
                            .value("apple")
                            .description("Fresh")
                            .into_element()
                    },
                    named(Some("Apple")),
                ),
                (
                    "Select",
                    || {
                        Select::new(fruits())
                            .label("Fruit")
                            .error("Required")
                            .into_element()
                    },
                    refused(Some("Select…")),
                ),
                (
                    "NativeSelect",
                    || {
                        NativeSelect::new("Fruit", [NativeSelectOption::new("apple", "Apple")])
                            .value("apple")
                            .error("Required")
                            .into_element()
                    },
                    refused(Some("Apple")),
                ),
                (
                    "DatePicker",
                    || {
                        DatePicker::new()
                            .label("Fruit")
                            .value(NaiveDate::from_ymd_opt(2026, 3, 10))
                            .error("Required")
                            .into_element()
                    },
                    refused(Some("2026-03-10")),
                ),
                (
                    "TimePicker",
                    || {
                        TimePicker::new()
                            .label("Fruit")
                            .value("09:00")
                            .locale("en-US")
                            .description("Fresh")
                            .into_element()
                    },
                    named(Some("9:00 AM")),
                ),
                (
                    // Its label and its message are shown once, and said of both fields.
                    "DateTimePicker",
                    || {
                        DateTimePicker::new()
                            .label("Fruit")
                            .value("2026-03-10T00:00")
                            .use24_hour(true)
                            .error("Required")
                            .into_element()
                    },
                    vec![
                        heard("Fruit date", Some("2026-03-10"), Some("Required")),
                        heard("Fruit time", Some("00:00"), Some("Required")),
                    ],
                ),
                (
                    "FileUpload",
                    || {
                        FileUpload::new()
                            .label("Fruit")
                            .description("Fresh")
                            .into_element()
                    },
                    named(None),
                ),
                (
                    // The control is the app's own, so the label is the group's around it.
                    "FormField",
                    || {
                        FormField::new("Fruit")
                            .description("Fresh")
                            .child(text("Apple"))
                            .into_element()
                    },
                    named(None),
                ),
            ],
        );
    }
}

#[test]
fn a_field_that_takes_another_form_under_a_finger_is_named_in_both() {
    let _guard = serial();
    let combobox: fn() -> AnyElement = || {
        Combobox::new(fruits())
            .label("Fruit")
            .value("apple")
            .description("Fresh")
            .into_element()
    };
    let range: fn() -> AnyElement = || {
        DateRangePicker::new()
            .label("Stay")
            .value(Some(DateRange {
                start: NaiveDate::from_ymd_opt(2026, 3, 10).expect("a day"),
                end: NaiveDate::from_ymd_opt(2026, 3, 12).expect("a day"),
            }))
            .error("Required")
            .into_element()
    };
    let color: fn() -> AnyElement = || {
        ColorPicker::new("#4f46e5")
            .label("Accent")
            .description("Of links")
            .into_element()
    };
    check(
        Device::Desktop,
        vec![
            (
                "Combobox",
                combobox,
                // The field, and the button that opens its list.
                vec![
                    heard("Fruit", None, Some("Fresh")),
                    heard("Fruit", None, None),
                ],
            ),
            (
                "DateRangePicker",
                range,
                vec![
                    heard("Stay, Start", Some("2026-03-10"), Some("Required")),
                    heard("Stay, End", Some("2026-03-12"), Some("Required")),
                ],
            ),
            (
                "ColorPicker",
                color,
                vec![
                    heard("Accent", None, Some("Of links")),
                    heard("Hex color", None, None),
                ],
            ),
        ],
    );
    for device in PHONES {
        check(
            device,
            vec![
                (
                    "Combobox",
                    combobox,
                    vec![heard("Fruit", Some("Apple"), Some("Fresh"))],
                ),
                (
                    "DateRangePicker",
                    range,
                    vec![heard(
                        "Stay",
                        Some("2026-03-10 – 2026-03-12"),
                        Some("Required"),
                    )],
                ),
                (
                    "ColorPicker",
                    color,
                    vec![heard("Accent", Some("#4f46e5"), Some("Of links"))],
                ),
            ],
        );
    }
}

#[test]
fn a_field_with_an_error_says_that_it_is_invalid() {
    let _guard = serial();
    let mut app = mount(|| {
        view()
            .flex_col()
            .child(TextField::new().label("Name").error("Required"))
            .child(TextField::new().label("Note").description("Optional"))
            .child(Select::new(fruits()).label("Fruit").error("Required"))
            .child(Select::new(fruits()).label("Second").value("apple"))
            .into_element()
    });
    for (name, invalid) in [
        ("Name", true),
        ("Note", false),
        ("Fruit", true),
        ("Second", false),
    ] {
        let state = app
            .screen()
            .accessibility_state(&format!("label:{name}"))
            .expect("the field");
        assert_eq!(state.invalid, invalid, "{name}");
    }
    // The state is kept beside what the button says itself.
    app.press("label:Fruit").expect("open the list");
    let open = app
        .screen()
        .accessibility_state("label:Fruit")
        .expect("the field");
    assert_eq!((open.expanded, open.invalid), (Some(true), true));
}

#[test]
fn a_field_says_what_is_chosen_as_it_changes() {
    let _guard = serial();
    let mut app = mount(|| Select::new(fruits()).label("Fruit").into_element());
    let value = |app: &Headless| {
        app.screen()
            .accessibility(Some("label:Fruit"))
            .expect("one field")
            .expect("the field")
            .value
    };
    assert_eq!(value(&app).as_deref(), Some("Select…"));
    app.press("label:Fruit").expect("open the list");
    app.press("text:Banana").expect("choose");
    assert_eq!(value(&app).as_deref(), Some("Banana"));
}

#[test]
fn a_search_fields_label_is_said_and_not_shown() {
    let _guard = serial();
    let app = mount(|| {
        SearchField::new()
            .label("Search people")
            .placeholder("Name or team")
            .into_element()
    });
    assert!(!app.screen().shows("Search people"));
    assert!(
        app.screen()
            .accessibility(Some("label:Search people"))
            .expect("one")
            .is_some()
    );
}

#[test]
fn the_fields_inside_a_table_and_a_command_palette_are_named() {
    let _guard = serial();
    let mut app = mount(|| {
        Table::new(
            [TableColumn::new("name", "Name")
                .filterable(true)
                .editable(true)],
            [TableRow::new("1", ["Ada"])],
        )
        .filterable(true)
        .editable(true)
        .into_element()
    });
    let fields = |app: &Headless, name: &str| {
        all_heard(app)
            .iter()
            .filter(|heard| heard.name == name)
            .count()
    };
    assert_eq!(fields(&app, "Filter column: Name"), 1);
    // The cell's button has the name, and then the field that takes its place.
    app.press("label:Edit cell: Name").expect("edit the cell");
    assert_eq!(fields(&app, "Edit cell: Name"), 1);

    let app = mount(|| {
        CommandPalette::new([CommandPaletteItem::new("open", "Open")])
            .label("Commands")
            .into_element()
    });
    // The dialog, and the field in it.
    assert_eq!(fields(&app, "Commands"), 2);
}
