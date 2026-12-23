//! Drives a table's own scroll and that of the page it is on: what stays in view, and how wide
//! its columns are.

use std::cell::{Cell, RefCell};
use std::rc::Rc;

use acme_ui::{Table, TableColumn, TableData, TableFilter, TableRow};
use gpui_kit::accesskit::Role;
use gpui_kit::{
    AnyWindowHandle, InteractiveElement as _, Modifiers, ParentElement as _, PlatformInput,
    ScrollDelta, ScrollEvent, StatefulInteractiveElement as _, Styled as _, TouchPhase, div, point,
    px,
};

use super::Harness;
use super::layout::{Rect, drawn, enter, focused, rect, rtl, stage};

const CITIES: [&str; 3] = ["Constantinople", "Ulaanbaatar", "Rio"];

fn wide(count: usize) -> Table {
    Table::new(
        "people",
        "People",
        [
            TableColumn::new("name", "Name").sortable().filterable(),
            TableColumn::new("role", "Responsibility"),
            TableColumn::new("city", "City"),
            TableColumn::new("team", "Department"),
        ],
    )
    .rows((0..count).map(|index| {
        TableRow::new(
            format!("{index}"),
            [
                format!("Ada{index:03}"),
                format!("Engineering{index:03}"),
                format!("{}{index:03}", CITIES[index % 3]),
                format!("Infrastructure{index:03}"),
            ],
        )
        .details("Joined early.")
    }))
}

fn wheel(harness: &mut Harness, window: AnyWindowHandle, across: f32, down: f32) {
    harness.dispatch_input(
        window,
        PlatformInput::Scroll(ScrollEvent {
            position: point(px(100.0), px(150.0)),
            delta: ScrollDelta::Pixels(point(px(-across), px(-down))),
            modifiers: Modifiers::default(),
            touch_phase: TouchPhase::Moved,
            ..ScrollEvent::default()
        }),
    );
    harness.settle(window, 3);
}

/// What is drawn in a part of the window.
fn picture(harness: &mut Harness, window: AnyWindowHandle, part: Rect) -> Vec<u8> {
    let scale = harness
        .cx
        .update_window(window, |_, window, _| f64::from(window.scale_factor()))
        .expect("window is open");
    let image = harness
        .cx
        .capture_screenshot(window)
        .expect("the window is drawn");
    let at = |length: f64| (length * scale) as u32;
    let (width, height) = (
        at(part.right) - at(part.left),
        at(part.bottom) - at(part.top),
    );
    image::imageops::crop_imm(&image, at(part.left), at(part.top), width, height)
        .to_image()
        .into_raw()
}

fn header(harness: &mut Harness, window: AnyWindowHandle, label: &str) -> Rect {
    drawn(harness, window, Role::ColumnHeader, label)
}

fn cell(harness: &mut Harness, window: AnyWindowHandle, label: &str) -> Rect {
    drawn(harness, window, Role::Cell, label)
}

/// Everything drawn between a table's edges, from its top to `height` under it.
const fn strip(height: f64) -> Rect {
    Rect {
        left: 20.0,
        top: 2.0,
        right: 280.0,
        bottom: height,
    }
}

fn check_own_scroll(harness: &mut Harness) {
    // behavior: Table.headerStaysInItsScroll
    // Under the limit of the rows drawn whole, and over it, where only those in view are.
    for count in [40, 1000] {
        for sticky in [true, false] {
            let sorted = Rc::new(Cell::new(0));
            let window = {
                let sorted = sorted.clone();
                stage(harness, move |_, _| {
                    let sorted = sorted.clone();
                    div().size_full().child(
                        wide(count)
                            .sticky_header(sticky)
                            .filterable(true)
                            .on_sort_change(move |_, _, _| sorted.set(sorted.get() + 1))
                            .h(px(300.0)),
                    )
                })
            };
            let table = drawn(harness, window, Role::Table, "People");
            assert_eq!(table.bottom - table.top, 300.0);
            let (name, first) = (
                header(harness, window, "Name"),
                cell(harness, window, "Ada000"),
            );
            let filters = strip(first.top - 1.0);
            let before = picture(harness, window, filters);
            wheel(harness, window, 0.0, 200.0);
            let context = format!("{count} rows, sticky_header({sticky})");
            let moved = if sticky { 0.0 } else { -200.0 };
            assert_eq!(
                header(harness, window, "Name").top,
                name.top + moved,
                "{context}"
            );
            assert_eq!(
                picture(harness, window, filters) == before,
                sticky,
                "the header and its filters: {context}"
            );
            assert_eq!(
                cell(harness, window, "Ada006").top - first.top,
                (first.bottom - first.top + 1.0).mul_add(6.0, -200.0),
                "the rows go on: {context}"
            );
            if sticky {
                // A press on it is its own, not that of the row under it.
                harness.click(
                    window,
                    point(px(name.left as f32 + 20.0), px(name.top as f32 + 18.0)),
                    1,
                );
                assert_eq!(sorted.get(), 1, "{context}");
            }
            wheel(harness, window, 0.0, 1e6);
            let last = cell(harness, window, &format!("Ada{:03}", count - 1));
            assert!(last.bottom <= 300.0, "the last row is reached: {context}");
            harness.close(window);
        }
    }
}

fn check_page(harness: &mut Harness) {
    // behavior: Table.headerStaysInPage
    for count in [40, 1000] {
        for sticky in [true, false] {
            let window = stage(harness, move |_, _| {
                div().id("page").size_full().overflow_y_scroll().child(
                    div()
                        .flex()
                        .flex_col()
                        .child(div().h(px(100.0)).flex_shrink_0())
                        .child(wide(count).sticky_header(sticky))
                        .child(div().h(px(3000.0)).flex_shrink_0()),
                )
            });
            let context = format!("{count} rows, sticky_header({sticky})");
            let name = header(harness, window, "Name");
            assert_eq!(name.top, 101.0, "at rest in the page: {context}");
            wheel(harness, window, 0.0, 500.0);
            let now = header(harness, window, "Name");
            assert_eq!(now.top, if sticky { 0.0 } else { -399.0 }, "{context}");
            // The last row takes it along.
            let table = drawn(harness, window, Role::Table, "People");
            wheel(harness, window, 0.0, (table.bottom - 20.0) as f32);
            wheel(harness, window, 0.0, 0.0);
            let table = drawn(harness, window, Role::Table, "People");
            if sticky && count < 200 {
                assert_eq!(header(harness, window, "Name").bottom, table.bottom - 1.0);
            }
            harness.close(window);
        }
    }
}

fn check_first_column(harness: &mut Harness) {
    // behavior: Table.firstColumnStays
    for right_to_left in [false, true] {
        rtl(harness, right_to_left);
        for sticky in [true, false] {
            let window = stage(harness, move |_, _| {
                div().w(px(400.0)).h_full().child(
                    wide(12)
                        .sticky_first_column(sticky)
                        .filterable(true)
                        .expandable(true)
                        .expanded_rows(["2"]),
                )
            });
            let context = format!("sticky_first_column({sticky}), right to left {right_to_left}");
            let places = |harness: &mut Harness| {
                [
                    header(harness, window, "Name").left,
                    cell(harness, window, "Ada003").left,
                    drawn(harness, window, Role::TextInput, "Filter column: Name").left,
                    header(harness, window, "Responsibility").left,
                    cell(harness, window, "Engineering003").left,
                ]
            };
            let before = places(harness);
            let name = header(harness, window, "Name");
            if right_to_left {
                assert_eq!(name.right, 400.0 - 1.0 - 32.0, "it starts at the right");
            } else {
                assert_eq!(name.left, 33.0);
            }
            let by = if right_to_left { -90.0 } else { 90.0 };
            wheel(harness, window, by, 0.0);
            let moved: Vec<f64> = places(harness)
                .iter()
                .zip(before)
                .map(|(now, then)| now - then)
                .collect();
            let (stays, goes) = (if sticky { 0.0 } else { f64::from(-by) }, f64::from(-by));
            assert_eq!(moved, [stays, stays, stays, goes, goes], "{context}");
            harness.close(window);
        }
    }
    rtl(harness, false);
}

fn check_words(harness: &mut Harness) {
    // behavior: Table.wordsStayWhole
    let kept = TableData::new(
        |index: &usize| format!("{index}").into(),
        |index: &usize| [format!("MMMMWWWW{index}"), format!("illfated{index}")],
    );
    kept.extend(0..5);
    let (width, given) = (Rc::new(Cell::new(900.0)), Rc::new(Cell::new(true)));
    let window = {
        let (width, given) = (width.clone(), given.clone());
        stage(harness, move |_, _| {
            div().w(px(width.get())).child(if given.get() {
                wide(5)
            } else {
                Table::new(
                    "kept",
                    "Kept",
                    [TableColumn::new("a", "A"), TableColumn::new("b", "B")],
                )
                .rows(&kept)
            })
        })
    };
    let height = |harness: &mut Harness, label: &str| {
        let cell = cell(harness, window, label);
        cell.bottom - cell.top
    };
    let line = height(harness, "Ada000");
    wheel(harness, window, 60.0, 0.0);
    assert_eq!(
        header(harness, window, "Name").left,
        1.0,
        "where they fit, there is nothing to scroll"
    );
    for narrow in [600.0, 300.0, 120.0] {
        width.set(narrow);
        harness.settle(window, 3);
        for label in ["Constantinople000", "Infrastructure004", "Engineering002"] {
            assert_eq!(height(harness, label), line, "{label} at {narrow}");
        }
        let (name, city) = (
            header(harness, window, "Name"),
            cell(harness, window, "Ulaanbaatar001"),
        );
        assert_eq!(header(harness, window, "City").left, city.left);
        assert!(city.left > name.right);
    }
    // Of rows the app keeps, no text is read for it.
    given.set(false);
    harness.settle(window, 3);
    for label in ["MMMMWWWW4", "illfated4"] {
        assert_eq!(height(harness, label), line, "{label} of kept rows");
    }
    harness.close(window);
}

fn check_keys(harness: &mut Harness) {
    let tall = Rc::new(Cell::new(false));
    let window = {
        let tall = tall.clone();
        stage(harness, move |_, _| {
            let table = wide(40).sticky_header(true);
            div()
                .size_full()
                .child(table.h(px(if tall.get() { 2000.0 } else { 300.0 })))
        })
    };
    enter(harness, window);
    assert_eq!(focused(harness, window), "People", "one that scrolls");
    let first = cell(harness, window, "Ada000").top;
    harness.dispatch_key(window, "down");
    assert!(cell(harness, window, "Ada000").top < first);
    harness.dispatch_key(window, "end");
    assert!(cell(harness, window, "Ada039").bottom <= 300.0);
    harness.dispatch_key(window, "home");
    assert_eq!(cell(harness, window, "Ada000").top, first);
    tall.set(true);
    harness.settle(window, 4);
    enter(harness, window);
    assert_eq!(focused(harness, window), "Name", "one that is shown whole");
    harness.close(window);
}

fn check_filters_at_rest(harness: &mut Harness) {
    let filters = Rc::new(RefCell::new(Vec::<TableFilter>::new()));
    let window = {
        let filters = filters.clone();
        stage(harness, move |_, _| {
            wide(40)
                .sticky_header(true)
                .filterable(true)
                .filters(filters.borrow().clone())
                .h(px(300.0))
        })
    };
    wheel(harness, window, 0.0, 400.0);
    filters
        .borrow_mut()
        .push(TableFilter::new("name", "ada003"));
    harness.settle(window, 3);
    // Fewer rows than were scrolled past: the one left is in view, under its header.
    let (name, row) = (
        header(harness, window, "Name"),
        cell(harness, window, "Ada003"),
    );
    assert_eq!(name.top, 1.0);
    assert!(row.top >= name.bottom && row.bottom <= 300.0);
    assert!(rect(harness, window, Role::Cell, "Ada004").is_none());
    harness.close(window);
}

pub fn check(harness: &mut Harness) {
    check_own_scroll(harness);
    check_page(harness);
    check_first_column(harness);
    check_words(harness);
    check_keys(harness);
    check_filters_at_rest(harness);
}
