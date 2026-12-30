use std::time::Duration;

use nsh_core::{Command, PayloadValue};
use nsh_testing::{DragOptions, TouchAction, TouchPointer};

use super::layout::{at, journal, told};
use super::options::across;
use super::*;

/// The order in which a row's texts are drawn, from the start of the line.
fn drawn(app: &Headless, texts: &[&'static str], rtl: bool) -> Vec<&'static str> {
    let mut texts: Vec<(f32, &'static str)> = texts
        .iter()
        .filter(|text| app.screen().count(&format!("text:{text}")) == Ok(1))
        .map(|text| (at(app, &format!("text:{text}")).origin.x.0, *text))
        .collect();
    texts.sort_by(|a, b| a.0.total_cmp(&b.0));
    if rtl {
        texts.reverse();
    }
    texts.into_iter().map(|(_, text)| text).collect()
}

fn headers(app: &Headless, rtl: bool) -> Vec<&'static str> {
    drawn(app, &["Name", "Kind", "Moons", "Year"], rtl)
}

fn cells(app: &Headless, rtl: bool) -> Vec<&'static str> {
    drawn(app, &["Jupiter", "Gas", "95", "12"], rtl)
}

fn planets(on_move: impl Fn(Vec<SharedString>) + 'static) -> Table {
    Table::new(
        [
            TableColumn::new("name", "Name").sortable(true),
            TableColumn::new("kind", "Kind"),
            TableColumn::new("moons", "Moons").numeric(true),
            TableColumn::new("year", "Year").numeric(true),
        ],
        [TableRow::new("jupiter", ["Jupiter", "Gas", "95", "12"])],
    )
    .label("Planets")
    .on_sort_change(|sort| panic!("a grip sorts nothing: {sort:?}"))
    .on_row_press(|row| panic!("a grip presses nothing: {row}"))
    .reorderable_columns(true)
    .on_column_order_change(on_move)
}

/// `table` in a line that runs that way.
fn along(rtl: bool, width: f32, table: impl IntoElement) -> AnyElement {
    set_direction(if rtl { Direction::Rtl } else { Direction::Ltr });
    view()
        .direction(direction().layout_direction())
        .w(px(width))
        .child(table)
        .into_element()
}

/// How far the middle of a column's grip is from a share of the way through another's header.
fn way(app: &Headless, from: &str, to: &str, share: f32, rtl: bool) -> Point<Points> {
    let from = at(app, &format!("id:move-{from}"));
    // The headers of a table that is wide enough share its width alike.
    let to = at(app, &format!("id:move-{to}"));
    let cell = at(app, "text:Gas").origin.x.0 - at(app, "text:Jupiter").origin.x.0;
    let edge = if rtl {
        to.origin.x.0 + to.size.width.0
    } else {
        to.origin.x.0
    };
    let middle = from.origin.x.0 + from.size.width.0 / 2.0;
    point(px(edge + cell * share - middle), px(0.0))
}

#[test]
fn a_column_dragged_by_its_grip_takes_its_place_among_the_others() {
    let _guard = serial();
    // Drawn as a list of rows, and whole.
    for (device, rtl, whole) in [
        (Device::Desktop, false, false),
        (Device::Desktop, true, true),
        (PHONES[0], false, true),
        (PHONES[1], true, false),
    ] {
        let (moved, on_move) = journal::<Vec<SharedString>>();
        let mut app = mount_on(device, move || {
            let table = planets(on_move.clone());
            along(rtl, 380.0, table.expandable(whole))
        });
        let context = format!("{device:?}, right to left {rtl}, whole {whole}");
        assert_eq!(headers(&app, rtl), ["Name", "Kind", "Moons", "Year"]);
        // behavior: Table.movesColumns
        let by = way(&app, "name", "kind", 0.8, rtl);
        app.drag_and_hold("id:move-name", by, DragOptions::default())
            .expect("drag it past the next");
        assert_eq!(told(&moved).len(), 0, "nothing is said before the end");
        let line = at(&app, "id:drop-kind");
        let kind = at(&app, "id:move-kind");
        // At the end of the header it goes after.
        let past = if rtl {
            kind.origin.x.0 - line.origin.x.0
        } else {
            line.origin.x.0 - kind.origin.x.0
        };
        assert!(past > kind.size.width.0, "{line:?} and {kind:?}, {context}");
        assert_eq!(line.size.width, px(2.0));
        app.drop_held().expect("let go");
        assert_eq!(
            told(&moved),
            [ids(&["kind", "name", "moons", "year"])],
            "{context}"
        );
        assert_eq!(
            headers(&app, rtl),
            ["Kind", "Name", "Moons", "Year"],
            "{context}"
        );
        assert_eq!(
            cells(&app, rtl),
            ["Gas", "Jupiter", "95", "12"],
            "{context}"
        );
        assert_eq!(app.screen().count("id:drop-kind"), Ok(0));
    }
}

#[test]
fn a_column_that_is_put_back_or_given_up_stays_where_it_was() {
    let _guard = serial();
    let (moved, on_move) = journal::<Vec<SharedString>>();
    let mut app = mount(move || along(false, 600.0, planets(on_move.clone())));
    let far = point(px(520.0), px(0.0));
    // behavior: Table.movesColumns
    app.drag_and_hold("id:move-name", far, DragOptions::default())
        .expect("drag it");
    assert_eq!(app.screen().count("id:drop-year"), Ok(1));
    app.press_key("escape").expect("think better of it");
    assert_eq!(app.screen().count("id:drop-year"), Ok(0));
    app.drop_held().expect("let go");

    // The system takes the finger, and one ends where it began.
    let finger = |end: Vec<TouchAction>| {
        let mut actions = vec![
            TouchAction::Down {
                target: "id:move-name".into(),
                position: None,
            },
            TouchAction::Move {
                position: point(px(520.0), px(5.0)),
            },
        ];
        actions.extend(end);
        TouchPointer::new(1, actions)
    };
    app.touch(&[finger(vec![TouchAction::Cancel])])
        .expect("it is taken");
    let back = TouchAction::Move {
        position: point(px(5.0), px(5.0)),
    };
    app.touch(&[finger(vec![back, TouchAction::Up])])
        .expect("it comes back");
    assert_eq!(told(&moved).len(), 0);
    assert_eq!(headers(&app, false), ["Name", "Kind", "Moons", "Year"]);

    // The same finger moves it where it lifts there.
    app.touch(&[finger(vec![TouchAction::Up])])
        .expect("it lifts");
    assert_eq!(told(&moved), [ids(&["kind", "moons", "year", "name"])]);
}

/// A table that an app makes again with the order it is given, or one that keeps its own, with
/// its header and its first column that stay or not.
fn ordered(
    again: bool,
    sticky: (bool, bool),
    on_move: impl Fn(Vec<SharedString>) + Clone + 'static,
) -> AnyElement {
    let order = signal(ids(&["moons", "name"]));
    let table = move || {
        let on_move = on_move.clone();
        planets(move |ids| {
            if again {
                order.set(ids.clone());
            }
            on_move(ids);
        })
        .column_order(if again {
            order.get()
        } else {
            order.get_untracked()
        })
        .sticky_header(sticky.0)
        .sticky_first_column(sticky.1)
    };
    if again {
        dynamic(move || table().into_element()).into_element()
    } else {
        table().into_element()
    }
}

#[test]
fn a_column_moves_with_the_keys_and_keeps_the_focus() {
    let _guard = serial();
    // A narrow one has to scroll to where a column goes. Its header is in what scrolls: the test's
    // screen knows a view by its layout alone, and the header beside it moves by a transform.
    for (rtl, again, sticky, width) in [
        (false, false, false, 200.0),
        (false, true, true, 200.0),
        (true, true, false, 200.0),
        (true, false, true, 200.0),
        (false, false, false, 600.0),
        (true, true, true, 600.0),
    ] {
        let context = format!("rtl {rtl}, made again {again}, sticky {sticky}, {width} wide");
        let (moved, on_move) = journal::<Vec<SharedString>>();
        let wide = width > 200.0;
        let mut app = mount(move || {
            let on_move = on_move.clone();
            along(rtl, width, ordered(again, (wide, sticky), on_move))
        });
        if wide {
            // The columns that the order does not name come after those it does.
            let order = ["Moons", "Name", "Kind", "Year"];
            assert_eq!(headers(&app, rtl), order, "{context}");
        }
        let (onward, back) = if rtl {
            ("left", "right")
        } else {
            ("right", "left")
        };
        app.press_key("tab").expect("the first grip");
        // behavior: Table.movesColumns
        for (key, order, says) in [
            (onward, ["name", "moons", "kind", "year"], "2 / 4"),
            ("up", ["name", "kind", "moons", "year"], "3 / 4"),
            ("end", ["name", "kind", "year", "moons"], "4 / 4"),
            (back, ["name", "kind", "moons", "year"], "3 / 4"),
            ("down", ["name", "moons", "kind", "year"], "2 / 4"),
            ("home", ["moons", "name", "kind", "year"], "1 / 4"),
        ] {
            app.clear_commands();
            app.press_key(key).expect(key);
            assert_eq!(told(&moved).last(), Some(&ids(&order)), "{key}, {context}");
            if wide {
                let grip = app
                    .screen()
                    .accessibility(Some("label:Move column: Moons"))
                    .expect("one grip")
                    .expect("it is on screen");
                assert_eq!(grip.value.as_deref(), Some(says), "{key}, {context}");
            } else if key == "end" {
                let scrolls = app.screen().commands().iter().any(|(_, command)| {
                    matches!(command, Command::ScrollTo { x, .. } if rtl == (x.0 == 0.0))
                });
                assert!(scrolls, "to the end of the line, {context}");
            }
        }
        // There is nowhere to go before the first place.
        app.press_key("down").expect("down");
        assert_eq!(told(&moved).len(), 6, "{context}");
    }
}

#[test]
fn a_screen_reader_moves_a_column_and_stays_on_it() {
    let _guard = serial();
    for device in [Device::Desktop, PHONES[0], PHONES[1]] {
        let (moved, on_move) = journal::<Vec<SharedString>>();
        let mut app = mount_on(device, move || {
            planets(on_move.clone())
                .hidden_columns(["kind", "year"])
                .move_column_label("Shift")
                .into_element()
        });
        let act = |app: &mut Headless, name: &str| {
            let grip = app.screen().id("label:Shift: Name").expect("the grip");
            app.engine().control().dispatch_event(
                grip,
                EventKind::AccessibilityAction,
                EventPayload::Map(vec![("actionName", PayloadValue::Str(name.into()))]),
            );
            app.settle();
        };
        // behavior: Table.movesColumns
        act(&mut app, "decrement");
        assert_eq!(told(&moved).len(), 0, "there is nowhere to go");
        act(&mut app, "increment");
        // The hidden columns keep their places, as the visible ones pass them.
        assert_eq!(told(&moved), [ids(&["moons", "kind", "name", "year"])]);
        assert_eq!(headers(&app, false), ["Moons", "Name"]);
        let grip = app.screen().id("label:Shift: Name").expect("the grip");
        assert!(
            app.screen()
                .commands()
                .contains(&(grip, Command::AccessibilityFocus)),
            "{device:?}"
        );
        act(&mut app, "decrement");
        assert_eq!(told(&moved)[1..], [ids(&["name", "kind", "moons", "year"])]);
    }
}

#[test]
fn a_column_held_at_the_edge_scrolls_the_table_and_gets_past_the_others() {
    let _guard = serial();
    for (rtl, sticky) in [(false, false), (true, false), (false, true), (true, true)] {
        let (moved, on_move) = journal::<Vec<SharedString>>();
        let mut app = mount_timed(Device::Desktop, move || {
            let columns = ["name", "kind", "moons", "year"]
                .map(|id| TableColumn::new(id, id.to_uppercase()).width(200.0));
            let table = Table::new(columns, [TableRow::new("1", ["a", "b", "c", "d"])])
                .reorderable_columns(true)
                .sticky_first_column(sticky)
                .on_column_order_change(on_move.clone());
            along(rtl, 420.0, table)
        });
        app.run_for(Duration::from_secs(1)).expect("it is laid out");
        app.clear_commands();
        let context = format!("right to left {rtl}, sticky {sticky}");
        // behavior: Table.movesColumns
        let way = if rtl { -1.0 } else { 1.0 };
        app.drag_and_hold(
            "id:move-kind",
            point(px(way * 60.0), px(0.0)),
            DragOptions::default(),
        )
        .expect("not near an edge");
        app.run_for(Duration::from_secs(1)).expect("time passes");
        let scrolls = |app: &Headless| {
            let commands = app.screen().commands();
            commands
                .iter()
                .filter(|(_, command)| matches!(command, Command::ScrollTo { .. }))
                .count()
        };
        assert_eq!(scrolls(&app), 0, "{context}");
        app.drop_held().expect("let go");
        app.drag_and_hold(
            "id:move-kind",
            point(px(way * 190.0), px(0.0)),
            DragOptions::default(),
        )
        .expect("at the edge");
        app.run_for(Duration::from_secs(2)).expect("time passes");
        assert!(scrolls(&app) > 5, "{context}");
        app.drop_held().expect("let go");
        assert_eq!(
            told(&moved),
            [ids(&["name", "moons", "year", "kind"])],
            "{context}"
        );
    }
}

#[test]
fn a_table_made_again_for_new_rows_keeps_the_order_and_knows_where_it_is_scrolled() {
    let _guard = serial();
    for (rtl, whole) in [(false, false), (true, false), (false, true)] {
        let (moved, on_move) = journal::<Vec<SharedString>>();
        let mut app = mount(move || {
            let on_move = on_move.clone();
            let rows = signal(1);
            let table = dynamic(move || {
                let columns = ["name", "kind", "moons", "year"]
                    .map(|id| TableColumn::new(id, id.to_uppercase()).width(200.0));
                let cells = |row: usize| ["a", "b", "c", "d"].map(|text| format!("{text}{row}"));
                Table::new(
                    columns,
                    (0..rows.get()).map(|row| TableRow::new(row.to_string(), cells(row))),
                )
                .label("Planets")
                // In what scrolls, for the test's screen to find it where it is.
                .sticky_header(whole)
                .expandable(whole)
                .reorderable_columns(true)
                .on_column_order_change(on_move.clone())
                .into_element()
            });
            let more = button("More").on_press(move || rows.update(|rows| *rows += 1));
            along(rtl, 420.0, view().flex_col().child(table).child(more))
        });
        let context = format!("right to left {rtl}, whole {whole}");
        let way = if rtl { -1.0 } else { 1.0 };
        let step = |by: f32| point(px(way * by), px(0.0));
        // behavior: Table.movesColumns
        app.drag("id:move-name", step(300.0), DragOptions::default())
            .expect("one place on");
        assert_eq!(
            told(&moved),
            [ids(&["kind", "name", "moons", "year"])],
            "{context}"
        );
        app.press("text:More").expect("a new row");
        assert!(app.screen().shows("a1"), "{context}");
        let cell = |app: &Headless, text: &str| way * at(app, &format!("text:{text}")).origin.x.0;
        assert!(cell(&app, "b1") < cell(&app, "a1"), "{context}");
        if whole {
            continue;
        }

        let view = across(&app).expect("it scrolls sideways");
        app.scroll(&view, px(way * 200.0)).expect("by hand");
        app.press("text:More").expect("another");
        // From the first place in view past the middle of the next, and not of the one after.
        app.drag("id:move-name", step(300.0), DragOptions::default())
            .expect("one place on");
        assert_eq!(
            told(&moved)[1..],
            [ids(&["kind", "moons", "name", "year"])],
            "{context}"
        );
    }
}
