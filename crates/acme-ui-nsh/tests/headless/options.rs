use std::time::Duration;

use acme_ui_nsh::{
    AppShell, AppShellSizeClass, Badge, CommandPalette, CommandPaletteItem, CommandPaletteShortcut,
    CopyButton, DateTimePickerSize, Menubar, NumberField, QueuedToast, ScrollArea, SizeClass,
    Slider, Splitter, SplitterPanel, Spoiler, Steps, SwipeableRow, TableFilter, TagInput,
    ToastQueue, Toolbar, ToolbarOrientation,
};
use nsh_core::Command;
use nsh_core::geometry::Axis;
use nsh_testing::DragOptions;

use super::*;

const SECOND: Duration = Duration::from_secs(1);

const fn day(year: i32, month: u32, day: u32) -> NaiveDate {
    NaiveDate::from_ymd_opt(year, month, day).expect("a day")
}

#[test]
fn copy_button_says_that_it_copied_for_as_long_as_it_is_told() {
    // behavior: CopyButton.confirmsCopy
    let _guard = serial();
    let mut app = mount_timed(Device::Desktop, || {
        CopyButton::new("secret")
            .copied_duration(3000)
            .into_element()
    });
    app.press("text:Copy").expect("copy");
    assert!(app.screen().shows("Copied"));
    assert!(app.screen().sent(&Command::Announce("Copied".into())));
    // A second copy starts the time again.
    app.run_for(2 * SECOND).expect("time passes");
    app.press("text:Copied").expect("copy again");
    app.run_for(2 * SECOND).expect("time passes");
    assert!(app.screen().shows("Copied"), "its time began again");
    app.run_for(2 * SECOND).expect("time passes");
    assert!(app.screen().shows("Copy"));
}

#[test]
fn a_completed_step_says_so_in_its_name() {
    let _guard = serial();
    let app = mount(|| {
        Steps::new([
            StepItem::new("Cart"),
            StepItem::new("Payment").description("Card or cash"),
        ])
        .value(1)
        .completed_label("Done")
        .into_element()
    });
    assert_eq!(app.screen().count("label:Cart, Done"), Ok(1));
    assert_eq!(app.screen().count("label:Payment, Card or cash"), Ok(1));
}

#[test]
fn a_toast_leaves_after_its_time() {
    let _guard = serial();
    for (given, millis) in [(Some(2000), 2000), (None, 5000)] {
        let (closed, on_close) = recorder::<()>();
        let mut app = mount_timed(Device::Desktop, move || {
            let on_close = on_close.clone();
            let mut toast = Toast::new("Saved").on_close(move || on_close(()));
            if let Some(millis) = given {
                toast = toast.duration(millis);
            }
            toast.into_element()
        });
        app.run_for(Duration::from_millis(millis - 100))
            .expect("time passes");
        assert!(app.screen().shows("Saved"));
        assert_eq!(recorded(&closed), None);
        app.run_for(Duration::from_millis(200))
            .expect("time passes");
        assert!(!app.screen().shows("Saved"), "after {millis} ms");
        assert_eq!(recorded(&closed), Some(()));
    }

    let mut app = mount_timed(Device::Desktop, || {
        Toast::new("Kept").duration(0).into_element()
    });
    app.run_for(60 * SECOND).expect("time passes");
    assert!(app.screen().shows("Kept"));
}

#[test]
fn a_toast_queue_shows_one_at_a_time() {
    let _guard = serial();
    let (closed, on_close) = recorder::<SharedString>();
    let mut app = mount_timed(Device::Desktop, move || {
        ToastQueue::new([
            QueuedToast::new("one", "First"),
            QueuedToast::new("two", "Second"),
        ])
        .on_close(on_close.clone())
        .into_element()
    });
    assert!(app.screen().shows("First") && !app.screen().shows("Second"));
    app.run_for(6 * SECOND).expect("time passes");
    assert_eq!(recorded(&closed).as_deref(), Some("one"));
    assert!(app.screen().shows("Second") && !app.screen().shows("First"));
}

#[test]
fn a_number_field_writes_the_decimal_mark_of_its_locale() {
    let _guard = serial();
    let (value, on_change) = recorder::<f64>();
    let mut app = mount(move || {
        NumberField::new(1.5)
            .step(0.25)
            .locale("de-DE")
            .on_change(on_change.clone())
            .into_element()
    });
    app.type_text("text:1,5", "5").expect("type a digit more");
    assert_eq!(recorded(&value), Some(1.55));
}

#[test]
fn a_tag_input_suggests_what_matches_and_adds_it() {
    // behavior: TagInput.suggests
    let _guard = serial();
    for device in [Device::Desktop, PHONES[0], PHONES[1]] {
        let (values, on_change) = recorder::<Vec<SharedString>>();
        let mut app = mount_on(device, move || {
            TagInput::new()
                .placeholder("Add a topic")
                .values(["Café"])
                .suggestions(["Café", "Cinema", "Music"])
                .on_values_change(on_change.clone())
                .into_element()
        });
        assert!(!app.screen().shows("Cinema"), "closed until it is used");
        app.type_text("text:Add a topic", "Ci").expect("type");
        assert!(app.screen().shows("Cinema"), "{device:?}");
        assert!(!app.screen().shows("Music"), "it does not match");
        assert_eq!(app.screen().count("role:option"), Ok(1), "one is there");
        app.press("role:option").expect("choose the suggestion");
        assert_eq!(recorded(&values), Some(ids(&["Café", "Cinema"])));
        assert_eq!(app.screen().count("text:Ci"), Ok(0), "it is gone");
    }
}

#[test]
fn a_tag_input_adds_what_is_typed_once_and_up_to_its_limit() {
    // behavior: TagInput.addsTyped
    let _guard = serial();
    let (values, on_change) = recorder::<Vec<SharedString>>();
    let mut app = mount(move || {
        TagInput::new()
            .placeholder("Add a topic")
            .values(["Music"])
            .max_tags(3)
            .on_values_change(on_change.clone())
            .into_element()
    });
    app.type_text("text:Add a topic", " Cinema ").expect("type");
    app.press_key("enter").expect("add it");
    assert_eq!(recorded(&values), Some(ids(&["Music", "Cinema"])));
    app.type_text("text:Add a topic", "music").expect("type");
    app.press_key("enter").expect("not again");
    assert_eq!(recorded(&values), Some(ids(&["Music", "Cinema"])));
    app.type_text("text:music", "al,")
        .expect("it stayed in the field, and a comma ends it");
    assert_eq!(
        recorded(&values),
        Some(ids(&["Music", "Cinema", "musical"]))
    );
    app.type_text("text:Add a topic", "Theatre").expect("type");
    app.press_key("enter").expect("one too many");
    assert_eq!(
        recorded(&values),
        Some(ids(&["Music", "Cinema", "musical"])),
        "three are the most"
    );
    // Backspace is the text's first, and in the empty field it removes the last tag.
    for _ in 0.."Theatre".len() {
        app.press_key("backspace").expect("a letter");
    }
    assert_eq!(recorded(&values).map(|tags| tags.len()), Some(3));
    app.press_key("backspace").expect("the last tag");
    assert_eq!(recorded(&values), Some(ids(&["Music", "Cinema"])));
}

#[test]
fn the_keys_go_through_the_suggestions_from_the_field() {
    // behavior: TagInput.suggests
    let _guard = serial();
    let (values, on_change) = recorder::<Vec<SharedString>>();
    let mut app = mount(move || {
        TagInput::new()
            .placeholder("Add a topic")
            .values(["cinema"])
            .suggestions(["Cinema", "Film", "Music", "Musical"])
            .on_values_change(on_change.clone())
            .into_element()
    });
    app.type_text("text:Add a topic", "M").expect("type");
    assert!(!app.screen().shows("Cinema"), "chosen, whatever its case");
    assert_eq!(app.screen().count("role:option"), Ok(3));
    app.press_key("up").expect("round to the last");
    app.press_key("up").expect("one back");
    app.press_key("enter").expect("add it");
    assert_eq!(recorded(&values), Some(ids(&["cinema", "Music"])));
    assert!(app.screen().shows("Film"), "still open for the next");
    app.press_key("escape").expect("close them");
    assert_eq!(app.screen().count("role:option"), Ok(0));
}

#[test]
fn a_context_menu_opens_on_a_secondary_click_only() {
    let _guard = serial();
    let (pressed, on_press) = recorder::<()>();
    let mut app = mount(move || {
        let on_press = on_press.clone();
        Menu::new(button("Row").on_press(move || on_press(())))
            .trigger_mode(MenuTriggerMode::Context)
            .item(MenuItem::new("Rename").on_select(|| {}))
            .into_element()
    });
    app.press("text:Row").expect("press the row");
    assert_eq!(recorded(&pressed), Some(()), "the row keeps its press");
    assert!(!app.screen().shows("Rename"));
    app.right_click("text:Row").expect("the secondary button");
    app.wait_for("text:Rename").expect("the menu opens");
    app.press("text:Rename").expect("choose");
    assert!(!app.screen().shows("Rename"));
    app.press_key("tab").expect("focus the row");
    app.press_key("shift+f10").expect("the menu key");
    assert!(app.screen().shows("Rename"), "the keyboard opens it");
}

fn palette(shortcut: impl Into<CommandPaletteShortcut>) -> CommandPalette {
    CommandPalette::new([CommandPaletteItem::new("new", "New File")]).shortcut(shortcut)
}

#[test]
fn a_command_palette_lists_groups_and_the_keys_go_through_them() {
    // behavior: CommandPalette.groupsCommands
    // behavior: CommandPalette.searchesCommands
    let _guard = serial();
    let (picked, on_select) = recorder::<SharedString>();
    let (asked, on_open_change) = recorder::<bool>();
    let mut app = mount(move || {
        let item = |id: &'static str, label: &'static str, group: &'static str| {
            CommandPaletteItem::new(id, label).group(group)
        };
        CommandPalette::new([
            item("new", "New file", "Files"),
            item("locked", "Locked file", "Files").disabled(true),
            item("deploy", "Deploy app", "Ops"),
            item("import", "Import folder", "Files"),
        ])
        .placeholder("Find")
        .on_select(on_select.clone())
        .on_open_change(on_open_change.clone())
        .into_element()
    });
    let listed = [
        "Files",
        "New file",
        "Locked file",
        "Import folder",
        "Ops",
        "Deploy app",
    ];
    let tops = listed.map(|said| at(&app, &format!("text:{said}")).origin.y);
    assert!(
        tops.windows(2).all(|pair| pair[0] < pair[1]),
        "group by group: {tops:?}"
    );
    // Past what cannot be chosen, in the order of the list, and round at its end.
    app.press_key("down").expect("to the next");
    app.press_key("enter").expect("choose");
    assert_eq!(recorded(&picked), Some("import".into()));
    assert_eq!(recorded(&asked), Some(false), "choosing asks to close it");
    app.press_key("up").expect("back");
    app.press_key("up").expect("round to the last");
    app.press_key("enter").expect("choose");
    assert_eq!(recorded(&picked), Some("deploy".into()));
    // Without a step, the first of what is left is chosen, and an empty group has no name.
    app.type_text("text:Find", "FILE").expect("search");
    assert!(app.screen().shows("Files") && !app.screen().shows("Ops"));
    app.press_key("enter").expect("choose");
    assert_eq!(recorded(&picked), Some("new".into()));
}

#[test]
fn a_command_palette_scrolls_to_the_command_the_keys_reach() {
    let _guard = serial();
    let mut app = mount(|| {
        let command = |at: usize| CommandPaletteItem::new(at.to_string(), format!("Command {at}"));
        CommandPalette::new((0..60).map(command)).into_element()
    });
    assert!(!app.screen().shows("Command 59"));
    app.press_key("up").expect("round to the last");
    app.wait_for("text:Command 59").expect("it is in view");
    app.press_key("down").expect("round to the first");
    app.wait_for("text:Command 0").expect("it is in view");
}

#[test]
fn a_command_palette_puts_what_starts_with_the_words_first() {
    // behavior: CommandPalette.ranksCommands
    let _guard = serial();
    let (picked, on_select) = recorder::<SharedString>();
    let mut app = mount(move || {
        CommandPalette::new([
            CommandPaletteItem::new("reissue", "Reissue invoice"),
            CommandPaletteItem::new("new", "New issue"),
            CommandPaletteItem::new("templates", "Issue templates"),
            CommandPaletteItem::new("cafe", "Open Caf\u{e9}"),
        ])
        .placeholder("Find")
        .on_select(on_select.clone())
        .into_element()
    });
    app.type_text("text:Find", "issue").expect("search");
    let tops = ["Issue templates", "New issue", "Reissue invoice"]
        .map(|said| at(&app, &format!("text:{said}")).origin.y);
    assert!(tops.windows(2).all(|pair| pair[0] < pair[1]), "{tops:?}");
    assert!(!app.screen().shows("Open Caf\u{e9}"));
    app.press_key("enter").expect("choose");
    assert_eq!(recorded(&picked), Some("templates".into()));
}

#[test]
fn a_command_palette_finds_words_in_any_order_and_without_accents() {
    let _guard = serial();
    for (typed, found) in [("issue new", "New issue"), ("CAFE open", "Open Caf\u{e9}")] {
        let mut app = mount(|| {
            CommandPalette::new([
                CommandPaletteItem::new("new", "New issue"),
                CommandPaletteItem::new("cafe", "Open Caf\u{e9}"),
            ])
            .placeholder("Find")
            .into_element()
        });
        app.type_text("text:Find", typed).expect("search");
        let shown = ["New issue", "Open Caf\u{e9}"].map(|said| app.screen().shows(said));
        assert_eq!(shown.map(usize::from).iter().sum::<usize>(), 1, "{typed}");
        assert!(app.screen().shows(found), "{typed}");
    }
}

#[test]
fn a_splitters_pane_is_no_smaller_than_its_least() {
    let _guard = serial();
    let mut app = mount(|| {
        view()
            .w(px(600.0))
            .h(px(200.0))
            .child(
                Splitter::new([
                    SplitterPanel::new(text("Left")).min_size(160.0),
                    SplitterPanel::new(text("Right")),
                ])
                .label("Resize")
                .sizes([240.0, 360.0]),
            )
            .into_element()
    });
    let place = |app: &Headless| at(app, "text:Right").origin.x.0;
    let before = place(&app);
    app.drag(
        "role:adjustable",
        point(px(-200.0), px(0.0)),
        DragOptions::default(),
    )
    .expect("drag it past the least");
    let moved = before - place(&app);
    assert!((moved - 80.0).abs() <= 1.0, "from 240 to 160, not {moved}");
}

#[test]
fn a_column_of_numbers_is_lined_up_at_its_end() {
    let _guard = serial();
    let app = mount(|| {
        let columns = [
            TableColumn::new("name", "Name"),
            TableColumn::new("size", "Size").numeric(true),
        ];
        let rows = [TableRow::new("a", ids(&["Ada", "42"]))];
        view()
            .w(px(600.0))
            .child(Table::new(columns, rows))
            .into_element()
    });
    let header = at(&app, "text:Size");
    let cell = at(&app, "text:42");
    let end = |bounds: &Bounds<Points>| (bounds.origin.x + bounds.size.width).0;
    assert!((end(&header) - end(&cell)).abs() <= 1.0);
    assert!(header.origin.x > cell.origin.x, "the header is at the end");
}

#[test]
fn a_command_palette_answers_to_its_shortcut() {
    let _guard = serial();
    // Text that is no keystroke, as an app may have shown it, is the standard one.
    for (keys, given) in [
        ("cmd+k", CommandPaletteShortcut::from(true)),
        ("cmd+shift+p", "mod+shift+p".into()),
        ("cmd+k", "⌘K".into()),
    ] {
        let mut app = mount(move || {
            let open = signal(false);
            let given = given.clone();
            dynamic(move || {
                palette(given.clone())
                    .open(open.get())
                    .on_open_change(move |next| open.set(next))
            })
            .into_element()
        });
        assert!(!app.screen().shows("New File"));
        app.press_key(keys).expect("the shortcut");
        assert!(app.screen().shows("New File"), "{keys} opens it");
        app.press_key(keys).expect("the shortcut again");
        assert!(!app.screen().shows("New File"), "{keys} closes it");
    }

    let (asked, on_open_change) = recorder::<bool>();
    let mut app = mount(move || {
        palette(false)
            .on_open_change(on_open_change.clone())
            .into_element()
    });
    // Nothing is bound, which the driver may say.
    drop(app.press_key("cmd+k"));
    assert_eq!(recorded(&asked), None);
}

#[test]
fn a_date_range_keeps_to_its_length_and_shows_its_placeholder() {
    // behavior: DateRangePicker.countsDaysFromTheStart
    let _guard = serial();
    let (range, on_change) = recorder::<Option<DateRange>>();
    let mut app = mount(move || {
        DateRangePicker::new()
            .value(Some(DateRange {
                start: day(2026, 6, 10),
                end: day(2026, 6, 12),
            }))
            .min_length(3)
            .max_length(5)
            .placeholder("Pick a day")
            .on_change(on_change.clone())
            .into_element()
    });
    let end = "role:button >> nth=1";
    let enabled = |app: &Headless, day: &str| {
        app.screen()
            .enabled(&format!("text:{day}"))
            .expect("the calendar shows the day")
    };
    app.press(end).expect("open the end's calendar");
    for (day, takes) in [
        ("9", false),
        ("12", false),
        ("13", true),
        ("15", true),
        ("16", false),
    ] {
        assert_eq!(enabled(&app, day), takes, "June {day}");
    }
    app.press("text:15").expect("choose the end");
    assert_eq!(
        recorded(&range),
        Some(Some(DateRange {
            start: day(2026, 6, 10),
            end: day(2026, 6, 15),
        }))
    );
    // A start the end is too far from lets go of it.
    app.press("role:button >> nth=0").expect("open the start's");
    app.press("text:2").expect("choose a start");
    assert!(app.screen().shows("Pick a day"));
}

#[test]
fn a_time_picker_shows_the_clock_of_its_locale() {
    let _guard = serial();
    for (locale, shown) in [("en-US", "2:30 PM"), ("de-DE", "14:30")] {
        let app = mount(move || {
            TimePicker::new()
                .value("14:30")
                .locale(locale)
                .into_element()
        });
        assert!(
            app.screen().shows(shown),
            "{locale}: {:?}",
            app.screen().texts()
        );
    }
}

#[test]
fn a_date_time_picker_keeps_to_its_bounds_and_shows_its_options() {
    // behavior: DateTimePicker.picksDateAndTime
    // behavior: DateTimePicker.staysInRange
    // behavior: DateTimePicker.hourCycle
    let _guard = serial();
    let (value, on_change) = recorder::<SharedString>();
    let mut app = mount(move || {
        DateTimePicker::new()
            .value("2026-06-15T14:00")
            .min("2026-06-10T09:30")
            .max("2026-06-15T16:00")
            .step(60)
            .use24_hour(true)
            .on_value_change(on_change.clone())
            .into_element()
    });
    app.press("text:14:00").expect("open the times");
    app.wait_for("text:16:00").expect("the last time");
    assert!(!app.screen().shows("17:00"), "after the maximum");
    app.press("text:16:00").expect("choose it");
    assert_eq!(recorded(&value).as_deref(), Some("2026-06-15T16:00"));

    app.press("role:button >> nth=0")
        .expect("open the calendar");
    for (day, takes) in [("9", false), ("10", true), ("15", true), ("16", false)] {
        assert_eq!(app.screen().enabled(&format!("text:{day}")), Ok(takes));
    }
    app.press("text:10").expect("the first day");
    assert_eq!(recorded(&value).as_deref(), Some("2026-06-10T16:00"));
    app.press("text:16:00").expect("open the times");
    app.wait_for("text:09:30").expect("the first time");
    assert!(!app.screen().shows("08:30"), "before the minimum");

    let app = mount(|| {
        DateTimePicker::new()
            .placeholder("When?")
            .value("")
            .into_element()
    });
    assert!(app.screen().shows("When?"));

    let height = |size| {
        let app = mount(move || {
            DateTimePicker::new()
                .value("2026-06-15T14:00")
                .size(size)
                .into_element()
        });
        let field = app.screen().layout("role:button >> nth=0");
        field.expect("one").expect("laid out").bounds.size.height.0
    };
    assert!(height(DateTimePickerSize::Sm) < height(DateTimePickerSize::Md));
}

#[test]
fn one_control_takes_the_day_and_the_time_of_a_picker_away() {
    // behavior: DateTimePicker.clears
    let _guard = serial();
    let clear = "role:button[Clear Release date]";
    for device in [Device::Desktop, PHONES[0], PHONES[1]] {
        let (value, on_change) = recorder::<SharedString>();
        let (cleared, on_clear) = recorder::<()>();
        let mut app = mount_on(device, move || {
            let on_clear = on_clear.clone();
            DateTimePicker::new()
                .label("Release")
                .value("2026-06-15T14:30")
                .placeholder("No day")
                .use24_hour(true)
                .clearable(true)
                .on_value_change(on_change.clone())
                .on_clear(move || on_clear(()))
                .into_element()
        });
        assert_eq!(app.screen().count("role:button[Clear Release time]"), Ok(0));
        app.press(clear).expect("clear it");
        app.wait_for_gone(clear, SECOND).expect("it goes with them");
        assert_eq!(recorded(&cleared), Some(()));
        assert_eq!(recorded(&value), None, "an empty value is not reported");
        assert!(app.screen().shows("No day"), "{:?}", app.screen().texts());
        assert!(!app.screen().shows("14:30"), "{:?}", app.screen().texts());
        assert_eq!(
            app.screen().count("label:Next month"),
            Ok(0),
            "it is closed"
        );
        if matches!(device, Device::Desktop) {
            app.press_key("enter").expect("the field has the focus");
            app.wait_for("label:Next month").expect("its calendar");
        }

        let app = mount_on(device, || {
            DateTimePicker::new()
                .label("Release")
                .value("2026-06-15T14:30")
                .clearable(true)
                .disabled(true)
                .into_element()
        });
        assert_eq!(app.screen().count(clear), Ok(0), "it is disabled");
    }
}

#[test]
fn the_containers_say_what_they_are_and_their_label() {
    let _guard = serial();
    let mut app = mount(|| {
        view()
            .child(Menubar::new("Main menu", []))
            .child(ScrollArea::new("Terms").child(text("Long")))
            .child(Spoiler::new("Answer").child(text("42")))
            .child(SwipeableRow::new("Mail from Ada").child(text("Hi")))
            .child(Toolbar::new("Formatting").orientation(ToolbarOrientation::Vertical))
            .into_element()
    });
    app.settle();
    for name in [
        "role:menubar[Main menu]",
        "role:region[Terms]",
        "role:group[Answer]",
        "role:group[Mail from Ada]",
        "role:toolbar[Formatting]",
    ] {
        assert_eq!(app.screen().count(name), Ok(1), "{name}");
    }
    assert_eq!(
        app.screen().accessibility_orientation("role:toolbar"),
        Ok(Some(Axis::Vertical))
    );
}

fn wide_table() -> Table {
    let columns = ["Name", "Role", "City", "Team", "Mail"].map(|label| {
        TableColumn::new(label.to_lowercase(), label)
            .width(320.0)
            .sortable(true)
    });
    let rows = (0..40).map(|row| {
        TableRow::new(
            format!("row-{row}"),
            ["Ada", "Dev", "Seoul", "Core", "a@b.c"]
                .map(|cell| SharedString::from(format!("{cell} {row}")))
                .to_vec(),
        )
    });
    Table::new(columns, rows)
}

/// Where a view is in the window.
fn at(app: &Headless, selector: &str) -> Bounds<Points> {
    let layout = app.screen().layout(selector).expect("one view");
    layout.expect("laid out").bounds
}

/// The first view that scrolls that way.
fn scroller(app: &Headless, horizontal: bool) -> Option<String> {
    let that_way = |node: &nsh_testing::LayoutNode| {
        let scroll = node.scroll.as_ref();
        scroll.is_some_and(|scroll| scroll.horizontal == horizontal)
    };
    let nodes = app.screen().layout_nodes();
    let node = nodes.iter().find(|node| that_way(node));
    node.map(|node| format!("view:{}", node.id))
}

/// The view that scrolls sideways.
pub(super) fn across(app: &Headless) -> Option<String> {
    scroller(app, true)
}

#[test]
fn a_tables_header_stays_over_its_rows_unless_told_to_scroll() {
    let _guard = serial();
    // behavior: Table.headerStaysInItsScroll
    for (sticky, moved) in [(true, 0.0), (false, -200.0)] {
        let mut app = mount(move || wide_table().sticky_header(sticky).into_element());
        let name = |app: &Headless| at(app, "text:Name").origin.y.0;
        let before = name(&app);
        assert!(before < at(&app, "text:Ada 0").origin.y.0);
        app.scroll("text:Ada 0", px(200.0))
            .expect("scroll the rows");
        assert_eq!(name(&app), before + moved, "sticky_header({sticky})");
    }
    // behavior: Table.headerStaysInPage
    // Drawn whole, it scrolls with the page it is on.
    for (sticky, moved) in [(true, 0.0), (false, -200.0)] {
        let mut app = mount(move || {
            let table = wide_table().expandable(true).sticky_header(sticky);
            scroll().h(px(400.0)).child(table).into_element()
        });
        let before = at(&app, "text:Name").origin.y.0;
        // The nearest view that scrolls is the table's own, sideways.
        let page = scroller(&app, false).expect("the page scrolls");
        app.scroll(&page, px(200.0)).expect("scroll the page");
        let now = at(&app, "text:Name").origin.y.0;
        // At the very top, over the table's own border.
        let off = now - (before + moved);
        assert!(
            (-1.0..=0.0).contains(&off),
            "sticky_header({sticky}) of a page: {off}"
        );
    }
}

#[test]
fn a_tables_first_column_stays_while_the_others_scroll() {
    // behavior: Table.firstColumnStays
    let _guard = serial();
    for (rtl, sticky) in [(false, true), (false, false), (true, true), (true, false)] {
        // Where a view is drawn, moved by the scroll, is where the mouse has to go for it.
        let (mouse, on_move) = recorder::<f32>();
        let mut app = mount(move || {
            set_direction(if rtl { Direction::Rtl } else { Direction::Ltr });
            let on_move = on_move.clone();
            view()
                .direction(direction().layout_direction())
                .on_mouse_move(move |event: &MouseEvent| on_move(event.page_position.x.0))
                .child(
                    wide_table()
                        .sticky_first_column(sticky)
                        .resizable_columns(true),
                )
                .into_element()
        });
        let drawn = |app: &mut Headless, selector: &str| {
            app.hover("text:Dev 1").expect("rest elsewhere");
            app.hover(selector).expect("rest on it");
            recorded(&mouse).expect("the mouse moved")
        };
        let before = ["text:Name", "text:Ada 0", "text:Role"].map(|cell| drawn(&mut app, cell));
        let view = across(&app).expect("it scrolls sideways");
        let by = if rtl { -150.0 } else { 150.0 };
        app.scroll(&view, px(by)).expect("scroll across");
        let after = ["text:Name", "text:Ada 0", "text:Role"].map(|cell| drawn(&mut app, cell));
        let stays = if sticky { 0.0 } else { -by };
        let moved: Vec<f32> = after
            .iter()
            .zip(before)
            .map(|(now, then)| now - then)
            .collect();
        assert_eq!(moved, [stays, stays, -by], "rtl {rtl}, sticky {sticky}");
    }
}

#[test]
fn a_tables_columns_are_as_wide_as_their_words_and_scroll_where_they_do_not_fit() {
    // behavior: Table.wordsStayWhole
    let _guard = serial();
    let words = ["Ada", "Constantinople", "Infrastructure", "Engineering"];
    for expandable in [false, true] {
        for width in [900.0, 330.0] {
            let mut app = mount_timed(Device::Desktop, move || {
                let columns = ["Name", "City", "Team", "Role"]
                    .map(|label| TableColumn::new(label.to_lowercase(), label));
                let rows = [TableRow::new("a", words.map(SharedString::from).to_vec())];
                let table = Table::new(columns, rows).expandable(expandable);
                view().w(px(width)).child(table).into_element()
            });
            app.run_for(SECOND).expect("it is laid out");
            let line = at(&app, "text:Ada").size.height;
            // The last one is out of view in the narrow table, and has no place yet.
            for word in &words[..3] {
                let cell = at(&app, &format!("text:{word}"));
                assert_eq!(cell.size.height, line, "{word} is on one line in {width}");
            }
            for (word, header) in words.iter().zip(["Name", "City", "Team"]) {
                let [cell, header] = [*word, header].map(|text| at(&app, &format!("text:{text}")));
                assert_eq!(cell.origin.x, header.origin.x, "{word} is under its header");
            }
            let view = across(&app).expect("a view that scrolls sideways");
            let scrolled = app.scroll(&view, px(80.0));
            assert_eq!(scrolled.is_ok(), width < 500.0, "{scrolled:?} in {width}");
        }
    }
}

#[test]
fn a_tables_columns_are_dragged_and_stepped_to_other_widths() {
    // behavior: Table.resizesColumns
    let _guard = serial();
    let mut app = mount(|| {
        wide_table()
            .resizable_columns(true)
            .resize_column_label("Resize")
            .into_element()
    });
    let handle = "label:Resize: Role";
    let city = |app: &Headless| at(app, "text:Seoul 0").origin.x.0;
    let before = city(&app);
    app.drag(handle, point(px(60.0), px(0.0)), DragOptions::default())
        .expect("drag the edge");
    assert_eq!(city(&app), before + 60.0, "the next column moved");
    app.drag(handle, point(px(-900.0), px(0.0)), DragOptions::default())
        .expect("drag it closed");
    assert_eq!(city(&app), before - 320.0 + 72.0, "no narrower than this");
    // To the handle by the keyboard: past the first column and its handle, and this one.
    for _ in 0..4 {
        app.press_key("tab").expect("move the focus");
    }
    app.press_key("right").expect("a step wider");
    assert_eq!(city(&app), before - 320.0 + 72.0 + 16.0);

    let app = mount_on(PHONES[0], || {
        wide_table().resizable_columns(true).into_element()
    });
    assert_eq!(
        app.screen().count("role:adjustable"),
        Ok(0),
        "no handle for a finger"
    );
}

#[test]
fn the_rows_of_a_long_list_are_those_it_is_scrolled_to() {
    let _guard = serial();
    let ada = |at: usize| SharedString::from(format!("Ada {at}"));
    let seen = |app: &Headless| -> Vec<usize> {
        let shows = |at: &usize| app.screen().shows(&format!("Ada {at}"));
        (0..300).filter(shows).collect()
    };
    let scrolled = |app: &mut Headless| {
        let from = seen(app);
        assert_eq!(from.first(), Some(&0));
        let list = scroller(app, false).expect("the list scrolls");
        app.scroll(&list, px(3000.0)).expect("scroll it");
        let to = seen(app);
        assert!(to[0] > from[from.len() - 1], "{from:?} then {to:?}");
    };
    scrolled(&mut mount(move || {
        let rows = (0..300)
            .map(|at| TableRow::new(at.to_string(), vec![ada(at)]))
            .collect::<Vec<_>>();
        Table::new([TableColumn::new("name", "Name")], rows).into_element()
    }));
    let mut app = mount(move || {
        let options = (0..300)
            .map(|at| SelectOption::new(at.to_string(), ada(at)))
            .collect::<Vec<_>>();
        Select::new(options).placeholder("Who?").into_element()
    });
    app.press("text:Who?").expect("open the options");
    scrolled(&mut app);
}

#[test]
fn a_table_shows_a_page_of_its_rows_and_chooses_those() {
    // behavior: Table.paginates
    // behavior: Table.selectsRows
    let _guard = serial();
    // Drawn as a list that scrolls, and as rows with more to them.
    for expandable in [false, true] {
        let (page, on_page) = recorder::<usize>();
        let (chosen, on_chosen) = recorder::<Vec<SharedString>>();
        let mut app = mount(move || {
            let rows = (0..5)
                .map(|at| {
                    TableRow::new(
                        at.to_string(),
                        vec![SharedString::from(format!("Ada {at}"))],
                    )
                })
                .collect::<Vec<_>>();
            Table::new([TableColumn::new("name", "Name")], rows)
                .expandable(expandable)
                .selectable(true)
                .selected_rows(["0"])
                .select_all_label("Choose all")
                .select_row_label("Choose")
                .on_selected_rows_change(on_chosen.clone())
                .page_size(2)
                .on_page_change(on_page.clone())
                .into_element()
        });
        let shown = |app: &Headless| -> Vec<usize> {
            (0..5)
                .filter(|at| app.screen().shows(&format!("Ada {at}")))
                .collect()
        };
        assert_eq!(shown(&app), [0, 1]);
        app.press("label:Next page").expect("the step on");
        assert_eq!(recorded(&page), Some(2));
        assert_eq!(shown(&app), [2, 3]);
        app.press("label:Choose all").expect("choose the page");
        assert_eq!(recorded(&chosen), Some(ids(&["0", "2", "3"])));
        app.press("label:Choose Ada 2").expect("not this one");
        assert_eq!(recorded(&chosen), Some(ids(&["0", "3"])));
        app.press("label:Next page").expect("to the last");
        assert_eq!(shown(&app), [4]);
    }
}

#[test]
fn a_tables_boxes_are_named_by_their_rows() {
    let _guard = serial();
    for expandable in [false, true] {
        let app = mount(move || {
            wide_table()
                .selectable(true)
                .expandable(expandable)
                .select_row_label("Choose")
                .into_element()
        });
        assert_eq!(app.screen().count("role:checkbox[Choose Ada 0]"), Ok(1));
        assert!(!app.screen().shows("Choose Ada 0"), "said, not shown");
    }
}

#[test]
fn an_app_shell_shows_the_navigation_its_own_width_has_room_for() {
    let _guard = serial();
    let shell = |class: AppShellSizeClass| {
        AppShell::new()
            .size_class(class)
            .tab_bar(text("Tabs"))
            .navigation_rail(text("Rail"))
            .sidebar(|| text("Side"))
            .child(switch(false).label("Kept"))
    };
    let shown = |app: &Headless| {
        ["Tabs", "Rail", "Side"].map(|part| {
            let part = app.screen().layout(&format!("text:{part}"));
            part.is_ok_and(|part| part.is_some_and(|at| at.bounds.size.width.0 > 0.0))
        })
    };
    let (class, on_change) = recorder::<SizeClass>();
    let mut app = mount(move || {
        shell(AppShellSizeClass::Auto)
            .on_size_class_change(on_change.clone())
            .into_element()
    });
    app.press("text:Kept").expect("turn it on");
    for (width, now, parts) in [
        (1000.0, SizeClass::Expanded, [false, false, true]),
        (700.0, SizeClass::Medium, [false, true, false]),
        (500.0, SizeClass::Compact, [true, false, false]),
    ] {
        app.set_viewport(Size::new(px(width), px(800.0)))
            .expect("the window changes");
        assert_eq!(recorded(&class), Some(now));
        assert_eq!(shown(&app), parts, "at {width}");
    }
    let state = app.screen().accessibility_state("role:switch");
    assert_eq!(
        state.expect("the switch").checked,
        Some(nsh_core::Checked::True)
    );

    let app = mount(move || shell(AppShellSizeClass::Compact).into_element());
    assert_eq!(shown(&app), [true, false, false], "the app's word wins");
}

/// How many fields and how many cells' buttons have a name.
fn named(app: &Headless, name: &str) -> (usize, usize) {
    let nodes = app.screen().layout_nodes();
    let inputs = nodes
        .iter()
        .filter(|node| node.kind == nsh_core::ViewKind::Input)
        .count();
    let all = app.screen().count(&format!("label:{name}")).expect(name);
    (inputs, all - inputs)
}

#[test]
fn a_column_decides_over_what_its_table_says() {
    // behavior: Table.columnsDecide
    let _guard = serial();
    for on in [false, true] {
        let mut app = mount(move || {
            let columns = [
                TableColumn::new("own", "Own")
                    .filterable(true)
                    .editable(true)
                    .hideable(true),
                TableColumn::new("table", "Table"),
                TableColumn::new("never", "Never")
                    .filterable(false)
                    .editable(false)
                    .hideable(false),
            ];
            Table::new(columns, [TableRow::new("1", ids(&["a", "b", "c"]))])
                .filterable(on)
                .editable(on)
                .column_toggle(true)
                .into_element()
        });
        let holds = |app: &Headless, what: &str| {
            ["Own", "Table", "Never"].map(|column| {
                let found = app.screen().count(&format!("label:{what}: {column}"));
                found.expect("a name") == 1
            })
        };
        assert_eq!(holds(&app, "Filter column"), [true, on, false], "{on}");
        assert_eq!(holds(&app, "Edit cell"), [true, on, false], "{on}");
        // The text over the column, and the button that hides it.
        let hides = |column: &str| app.screen().count(&format!("text:{column}"));
        assert_eq!(["Own", "Table", "Never"].map(hides), [Ok(2), Ok(2), Ok(1)]);
        // Without a column that has one there is no row of filters.
        let top = |app: &Headless| {
            let cell = app.screen().layout("text:c").expect("one").expect("placed");
            cell.bounds.origin.y.0
        };
        let before = top(&app);
        app.press("text:Own >> nth=0").expect("hide the column");
        assert_eq!(top(&app) < before - 20.0, !on);
    }
}

/// Two rows whose names can be edited, and what the app hears.
fn edited(on: Device) -> (Headless, Arc<Mutex<Vec<String>>>) {
    let edits = Arc::new(Mutex::new(Vec::new()));
    let heard = Arc::clone(&edits);
    let app = mount_on(on, move || {
        let heard = Arc::clone(&heard);
        let rows = ["Ada", "Grace"].map(|name| TableRow::new(name, ids(&[name])));
        let table = Table::new([TableColumn::new("name", "Name")], rows)
            .editable(true)
            .on_cell_edit(move |edit| {
                let said = format!("{} {}", edit.row_id, edit.value);
                heard.lock().expect("edits").push(said);
            });
        view().child(table).child(button("After")).into_element()
    });
    (app, edits)
}

#[test]
fn an_edit_is_handed_over_once_or_left_alone() {
    // behavior: Table.editsCells
    const CELL: &str = "label:Edit cell: Name >> nth=0";
    const NEXT: &str = "label:Edit cell: Name >> nth=1";
    let _guard = serial();
    for device in [Device::Desktop, PHONES[0], PHONES[1]] {
        let (mut app, edits) = edited(device);
        let said = || std::mem::take(&mut *edits.lock().expect("edits"));
        let name = "Edit cell: Name";

        app.press(CELL).expect("open a cell");
        assert_eq!(named(&app, name), (1, 1), "a field in place of its button");
        app.type_text("text:Ada", "!").expect("type");
        app.submit("text:Ada!").expect("Return");
        assert_eq!(said(), ["Ada Ada!"], "{device:?}");
        assert_eq!(named(&app, name), (0, 2));

        // The button that cancels, for which a desktop's field would lose the focus.
        app.press(CELL).expect("open a cell");
        app.type_text("text:Ada", "?").expect("type");
        app.press("label:Cancel").expect("cancel");
        assert_eq!((named(&app, name), said()), ((0, 2), vec![]), "{device:?}");

        // Another cell takes the field after the text of the first is handed over.
        app.press(CELL).expect("open a cell");
        app.type_text("text:Ada", "?").expect("type");
        app.press(NEXT).expect("open the next");
        assert_eq!(said(), ["Ada Ada?"], "{device:?}");
        assert!(app.screen().input_text("text:Grace").is_ok(), "{device:?}");
        assert_eq!(named(&app, name), (1, 1));

        app.press("label:Edit cell").expect("the button that saves");
        assert_eq!(said(), ["Grace Grace"], "{device:?}");
        assert_eq!(named(&app, name), (0, 2));
    }
}

#[test]
fn the_keys_edit_a_cell_and_give_it_the_focus_back() {
    let _guard = serial();
    let (mut app, edits) = edited(Device::Desktop);
    let said = || std::mem::take(&mut *edits.lock().expect("edits"));
    let open = |app: &Headless| named(app, "Edit cell: Name").0 == 1;
    app.press_key("tab").expect("go to the first cell");
    app.press_key("enter").expect("open it");
    assert!(open(&app));
    app.press_key("x").expect("type in it");
    app.compose("text:Adax", "は").expect("compose");
    app.press_key("enter").expect("Return takes the word");
    assert!(open(&app) && said().is_empty());
    app.press_key("enter").expect("Return hands it over");
    assert!(!open(&app));
    assert_eq!(said(), ["Ada Adaxは"]);

    app.press_key("enter").expect("open it again");
    assert!(open(&app), "the cell has the focus back");
    app.press_key("y").expect("type in it");
    app.press_key("escape").expect("leave it as it was");
    assert!(!open(&app) && said().is_empty());
    app.press_key("enter").expect("open it again");
    assert!(open(&app), "after Escape too");
    app.press_key("z").expect("type in it");
    app.press_key("tab").expect("leave the field");
    assert!(!open(&app));
    assert_eq!(said(), ["Ada Adaz"], "leaving the field hands it over");
}

#[test]
fn a_rebuilt_table_keeps_the_next_open_cell_and_focus() {
    const CELL: &str = "label:Edit cell: Name >> nth=0";
    const NEXT: &str = "label:Edit cell: Name >> nth=1";
    let _guard = serial();

    for device in [Device::Desktop, PHONES[0], PHONES[1]] {
        let mut app = mount_on(device, || {
            let names = signal(vec![SharedString::from("Ada"), SharedString::from("Grace")]);
            dynamic(move || {
                let rows = names
                    .get()
                    .into_iter()
                    .enumerate()
                    .map(|(index, name)| {
                        let id = SharedString::from(index.to_string());
                        TableRow::new(id, [name])
                    })
                    .collect::<Vec<_>>();
                Table::new([TableColumn::new("name", "Name")], rows)
                    .label("People")
                    .editable(true)
                    .on_cell_edit(move |edit| {
                        let Ok(index) = edit.row_id.parse::<usize>() else {
                            return;
                        };
                        names.update(|rows| {
                            if let Some(cell) = rows.get_mut(index) {
                                *cell = edit.value;
                            }
                        });
                    })
                    .into_element()
            })
        });

        app.press(CELL).expect("open first cell");
        app.type_text("text:Ada", "!").expect("edit first cell");
        app.press(NEXT)
            .expect("commit first cell and open second cell");
        assert!(app.screen().shows("Ada!"), "{device:?}");
        assert_eq!(
            app.screen().input_text("text:Grace"),
            Ok(Some("Grace")),
            "second cell stays open across rebuild on {device:?}"
        );
        app.type_text("text:Grace", "?").expect("edit second cell");
        app.press("label:Cancel").expect("cancel second cell");
        assert!(app.screen().shows("Grace"), "{device:?}");
        assert!(!app.screen().shows("Grace?"), "{device:?}");
    }

    // Focus returns to the edited cell after Enter even when on_cell_edit rebuilds the table.
    let mut app = mount_on(Device::Desktop, || {
        let names = signal(vec![SharedString::from("Ada")]);
        dynamic(move || {
            let rows = names
                .get()
                .into_iter()
                .enumerate()
                .map(|(index, name)| TableRow::new(index.to_string(), [name]))
                .collect::<Vec<_>>();
            Table::new([TableColumn::new("name", "Name")], rows)
                .editable(true)
                .on_cell_edit(move |edit| {
                    let Ok(index) = edit.row_id.parse::<usize>() else {
                        return;
                    };
                    names.update(|rows| {
                        if let Some(cell) = rows.get_mut(index) {
                            *cell = edit.value;
                        }
                    });
                })
                .into_element()
        })
    });
    app.press(CELL).expect("open first cell");
    app.press_key("x").expect("type");
    app.press_key("enter").expect("commit and rebuild");
    assert!(app.screen().shows("Adax"));
    app.press_key("enter")
        .expect("focus returned to the cell after rebuild");
    assert_eq!(app.screen().input_text("text:Adax"), Ok(Some("Adax")));

    // Two tables built in the same dynamic block (with explicit ids) keep separate edit state.
    let mut app = mount_on(Device::Desktop, || {
        let left = signal(vec![SharedString::from("Alpha")]);
        let right = signal(vec![SharedString::from("Beta")]);
        let make = |id: &'static str, rows_sig: Signal<Vec<SharedString>>| {
            let rows = rows_sig
                .get()
                .into_iter()
                .enumerate()
                .map(|(index, name)| TableRow::new(index.to_string(), [name]))
                .collect::<Vec<_>>();
            Table::new([TableColumn::new("name", "Name")], rows)
                .id(id)
                .editable(true)
                .on_cell_edit(move |edit| {
                    let Ok(index) = edit.row_id.parse::<usize>() else {
                        return;
                    };
                    rows_sig.update(|rows| {
                        if let Some(cell) = rows.get_mut(index) {
                            *cell = edit.value;
                        }
                    });
                })
        };
        dynamic(move || view().child(make("left", left)).child(make("right", right)))
    });
    app.press("label:Edit cell: Name >> nth=0")
        .expect("open left table cell");
    assert_eq!(named(&app, "Edit cell: Name"), (1, 1));
    assert_eq!(app.screen().input_text("text:Alpha"), Ok(Some("Alpha")));
    assert!(app.screen().shows("Beta"));
}

/// Services whose state and action the app draws, and what was pressed in them.
fn services(
    device: Device,
    expandable: bool,
    columns: fn() -> Vec<TableColumn>,
) -> (Headless, Arc<Mutex<Vec<String>>>) {
    let said = Arc::new(Mutex::new(Vec::new()));
    let told = said.clone();
    let app = mount_on(device, move || {
        let tell = |told: &Arc<Mutex<Vec<String>>>| {
            let told = told.clone();
            move |what: String| told.lock().expect("said").push(what)
        };
        let (row, stop, select) = (tell(&told), tell(&told), tell(&told));
        let stop = std::rc::Rc::new(stop);
        Table::new(
            columns(),
            [
                TableRow::new("api", ["Gateway", "Running", ""]).details("Two regions."),
                TableRow::new("mail", ["Mail", "Stopped", ""]),
            ],
        )
        .label("Services")
        .selectable(true)
        .expandable(expandable)
        .on_selected_rows_change(move |ids| select(format!("select {}", ids.join(" "))))
        .on_row_press(move |id| row(format!("row {id}")))
        .render_cell(move |cell| {
            let stop = stop.clone();
            if cell.column == "state" {
                Badge::new(format!("{} is {}", cell.row_id, cell.value)).into_element()
            } else {
                button(format!("Stop {}", cell.row_id))
                    .on_press(move || stop(format!("stop {}", cell.row_id)))
                    .into_element()
            }
        })
        .into_element()
    });
    (app, said)
}

fn service_columns() -> Vec<TableColumn> {
    vec![
        TableColumn::new("name", "Service"),
        TableColumn::new("state", "State").custom(true),
        TableColumn::new("action", "Action")
            .custom(true)
            .min_width(180.0),
    ]
}

#[test]
fn the_app_draws_the_cells_of_a_custom_column() {
    // behavior: Table.drawsCustomCells
    let _guard = serial();
    for device in [Device::Desktop, PHONES[0], PHONES[1]] {
        let app = mount_on(device, || {
            Table::new(
                service_columns(),
                [
                    TableRow::new("api", ["Gateway", "Running", ""]),
                    TableRow::new("mail", ["Mail", "Stopped", ""]),
                ],
            )
            .editable(true)
            .filters([TableFilter {
                column: "state".into(),
                value: "runn".into(),
            }])
            .render_cell(|cell| Badge::new(format!("{} of {}", cell.column, cell.row_id)))
            .into_element()
        });
        let shown = |text: &str| app.screen().count(&format!("text:{text}")).expect(text) > 0;
        assert!(
            shown("state of api") && shown("action of api"),
            "{device:?}"
        );
        assert!(!shown("Running"), "the app draws it: {device:?}");
        assert!(
            !shown("state of mail"),
            "the text of a cell is what a filter reads: {device:?}"
        );
        // Only the column of text is the table's to edit.
        assert_eq!(named(&app, "Edit cell: Service"), (0, 1), "{device:?}");
        assert_eq!(named(&app, "Edit cell: State"), (0, 0), "{device:?}");
    }
}

#[test]
fn a_row_is_pressed_anywhere_but_on_what_its_cells_hold() {
    // behavior: Table.pressesRows
    let _guard = serial();
    // The rows of a table that expands are drawn whole, and those of one that does not in a list.
    for (device, expandable) in [Device::Desktop, PHONES[0], PHONES[1]]
        .into_iter()
        .flat_map(|device| [(device, true), (device, false)])
    {
        let (mut app, told) = services(device, expandable, service_columns);
        let said = || std::mem::take(&mut *told.lock().expect("said"));
        let context = format!("{device:?}, expandable({expandable})");
        app.press("text:api is Running").expect("press the row");
        assert_eq!(said(), ["row api"], "{context}");
        app.press("label:Mail")
            .expect("press the button of the row");
        assert_eq!(said(), ["row mail"], "{context}");
        app.press("text:Stop api")
            .expect("press what the app draws");
        assert_eq!(said(), ["stop api"], "{context}");
        app.press("label:Select row Mail").expect("choose the row");
        assert_eq!(said(), ["select mail"], "{context}");
        if expandable {
            app.press("label:Expand row").expect("expand the row");
            assert!(said().is_empty(), "{context}");
        }
    }
}

#[test]
fn a_row_whose_every_cell_is_edited_cannot_be_pressed() {
    let _guard = serial();
    let (mut app, told) = services(Device::Desktop, true, || {
        vec![TableColumn::new("name", "Service").editable(true)]
    });
    app.press("label:Edit cell: Service >> nth=0")
        .expect("open the cell");
    assert_eq!(named(&app, "Edit cell: Service").0, 1);
    assert!(told.lock().expect("said").is_empty());
}

#[test]
fn a_slider_tells_of_the_end_of_a_change_once_after_its_last_value() {
    // behavior: Slider.reportsEnd
    let _guard = serial();
    let heard = Arc::new(Mutex::new(Vec::<String>::new()));
    let taken = {
        let heard = heard.clone();
        move || std::mem::take(&mut *heard.lock().expect("the log"))
    };
    let mut app = mount(move || {
        let told = |what: &'static str| {
            let heard = heard.clone();
            move |value: String| {
                heard
                    .lock()
                    .expect("the log")
                    .push(format!("{what} {value}"));
            }
        };
        let (to, end) = (told("to"), told("end"));
        let (bounds_to, bounds_end) = (told("to"), told("end"));
        view()
            .w(px(300.0))
            .child(
                Slider::new(50.0)
                    .label("Volume")
                    .on_change(move |value| to(value.to_string()))
                    .on_change_end(move |value| end(value.to_string())),
            )
            .child(
                Slider::new(0.0)
                    .label("Price")
                    .values((20.0, 80.0))
                    .step(10.0)
                    .on_values_change(move |(a, b)| bounds_to(format!("{a}-{b}")))
                    .on_values_change_end(move |(a, b)| bounds_end(format!("{a}-{b}"))),
            )
            .into_element()
    });
    let volume = "role:adjustable[Volume]";
    app.drag_and_hold(volume, point(px(60.0), px(0.0)), DragOptions::default())
        .expect("drag the thumb");
    let moves = taken();
    assert!(
        moves.iter().all(|event| event.starts_with("to")),
        "{moves:?}"
    );
    app.drop_held().expect("let go");
    let last = moves.last().expect("a value");
    assert_eq!(taken(), [last.replace("to", "end")]);

    // A key that is held is one change, which ends as it comes up. The driver says so on Linux.
    app.set_environment("on Linux", |environment| environment.os = Os::Linux)
        .expect("another system");
    app.press_key("tab").expect("to the thumb");
    app.press_key("end").expect("to the largest");
    assert_eq!(taken(), ["to 100", "end 100"]);
    app.press_key("right").expect("nowhere to go");
    assert_eq!(taken(), Vec::<String>::new());
    app.hold_key("left", 2).expect("hold it");
    assert_eq!(taken(), ["to 99", "to 98", "to 97", "end 97"]);

    // A press where the thumb is moves nothing.
    app.press(volume).expect("press the thumb");
    assert_eq!(taken(), Vec::<String>::new());

    app.press_key("tab").expect("to the start of the range");
    app.press_key("right").expect("raise it");
    assert_eq!(taken(), ["to 30-80", "end 30-80"]);
}

#[test]
fn a_checkbox_for_some_of_a_set_says_that_it_is_mixed() {
    // behavior: Checkbox.showsMixed
    let _guard = serial();
    let (chosen, on_change) = recorder::<bool>();
    let mut app = mount(move || {
        let shown = signal(false);
        let on_change = on_change.clone();
        view()
            .child(button("Show").on_press(move || shown.set(true)))
            .child(when(
                move || shown.get(),
                move || {
                    checkbox(false)
                        .label("All files")
                        .indeterminate(true)
                        .on_change(on_change.clone())
                        .into_element()
                },
            ))
            .into_element()
    });
    let drawn = backgrounds(&mut app);
    app.press("text:Show").expect("show it");
    let state = app.screen().accessibility_state("role:checkbox");
    assert_eq!(
        state.expect("the checkbox").checked,
        Some(nsh_core::Checked::Mixed)
    );
    // The dash has the color of what is on the accent, so the box is filled with it.
    let accent = nsh_core::Color::from(color(tokens::DEFAULT_THEME.light.accent_default));
    let drawn = drawn.lock().expect("backgrounds lock").clone();
    let boxes = drawn.values().filter(|&&background| background == accent);
    assert_eq!(boxes.count(), 1, "the box is filled as a checked one is");
    // From some of them to all of them.
    app.press("text:All files").expect("press it");
    assert_eq!(recorded(&chosen), Some(true));
}
