//! Drives a table's own scroll and that of the page it is on: what stays in view, and how wide
//! its columns are.

use std::cell::{Cell, RefCell};
use std::rc::Rc;

use acme_ui::{Badge, Direction, Table, TableColumn, TableData, TableFilter, TableRow, button};
use gpui_kit::accesskit::{Action, Role, Toggled};
use gpui_kit::{
    AnyWindowHandle, InteractiveElement as _, Modifiers, ParentElement as _, PlatformInput,
    ScrollDelta, ScrollEvent, SharedString, StatefulInteractiveElement as _, Styled as _,
    TouchPhase, div, point, px,
};

use super::Harness;
use super::layout::{Rect, drawn, enter, focused, rect, rtl, stage, walk};
use super::{Node, all_nodes, middle_of};

const CITIES: [&str; 3] = ["Constantinople", "Ulaanbaatar", "Rio"];

fn wide(count: usize) -> Table {
    Table::new(
        "people",
        "People",
        [
            TableColumn::new("name", "Name").sortable(),
            TableColumn::new("role", "Responsibility").filterable(false),
            TableColumn::new("city", "City").filterable(false),
            TableColumn::new("team", "Department").filterable(false),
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

fn press(harness: &mut Harness, window: AnyWindowHandle, role: Role, label: &str) {
    let at = middle_of(harness, window, role, label);
    harness.click(window, at, 1);
    harness.settle(window, 2);
}

/// Whether a check box is checked, or neither.
fn toggled(harness: &Harness, window: AnyWindowHandle, label: &str) -> Option<Toggled> {
    let tree = harness.tree(window);
    let named = |node: &Node<'_>| node.label().as_deref() == Some(label);
    let mut nodes = all_nodes(&tree).into_iter();
    let node = nodes.find(|node| node.role() == Role::CheckBox && named(node))?;
    node.toggled()
}

fn check_selection(harness: &mut Harness) {
    // behavior: Table.selectsRows
    // Rows the table is given, and those the app keeps, long enough to draw only those in view.
    for count in [3, 300] {
        let selected = Rc::new(RefCell::new(vec![SharedString::from("elsewhere")]));
        let window = {
            let selected = selected.clone();
            stage(harness, move |_, _| {
                let changed = selected.clone();
                wide(count)
                    .selectable(true)
                    .selected_rows(selected.borrow().clone())
                    .select_row_label("Choose")
                    .select_all_label("Choose all")
                    .on_selected_rows_change(move |rows, _, _| {
                        *changed.borrow_mut() = rows.to_vec();
                    })
                    .h(px(400.0))
            })
        };
        let ids = || -> Vec<String> { selected.borrow().iter().map(ToString::to_string).collect() };
        assert_eq!(toggled(harness, window, "Choose all"), Some(Toggled::False));
        press(harness, window, Role::CheckBox, "Choose Ada001");
        assert_eq!(ids(), ["elsewhere", "1"]);
        assert_eq!(
            toggled(harness, window, "Choose Ada001"),
            Some(Toggled::True)
        );
        assert_eq!(toggled(harness, window, "Choose all"), Some(Toggled::Mixed));
        press(harness, window, Role::CheckBox, "Choose all");
        assert_eq!(ids().len(), 1 + count);
        assert_eq!(toggled(harness, window, "Choose all"), Some(Toggled::True));
        press(harness, window, Role::CheckBox, "Choose all");
        assert_eq!(ids(), ["elsewhere"], "those the table does not show stay");
        // From the keyboard too, by the same box.
        press(harness, window, Role::CheckBox, "Choose Ada002");
        enter(harness, window);
        for _ in 0..4 {
            if focused(harness, window) == "Choose all" {
                break;
            }
            walk(harness, window, &["tab"]);
        }
        walk(harness, window, &["space"]);
        assert_eq!(ids().len(), 1 + count);
        harness.close(window);
    }
}

fn check_groups_and_details(harness: &mut Harness) {
    // The app's own order of the expanded rows, one of them on no page here.
    let expanded = ["4", "elsewhere", "1", "2", "0"].map(SharedString::from);
    let expanded = Rc::new(RefCell::new(expanded.to_vec()));
    let window = {
        let expanded = expanded.clone();
        stage(harness, move |_, _| {
            let changed = expanded.clone();
            let rows = (0..5).map(|index| {
                let cells = [format!("Ada{index}"), CITIES[index % 3].to_owned()];
                TableRow::new(index.to_string(), cells).details("Joined early.")
            });
            let columns = [
                TableColumn::new("name", "Name"),
                TableColumn::new("city", "City"),
            ];
            Table::new("people", "People", columns)
                .rows(rows)
                .group_by("city")
                .expandable(true)
                .expanded_rows(expanded.borrow().clone())
                .expand_row_label("Open")
                .collapse_row_label("Close")
                .on_expanded_rows_change(move |rows, _, _| {
                    *changed.borrow_mut() = rows.to_vec();
                })
        })
    };
    // The rows of a city together, where the first of them is.
    let mut names = labels_of(harness, window, Role::Cell);
    names.retain(|name| name.starts_with("Ada"));
    assert_eq!(names, ["Ada0", "Ada3", "Ada1", "Ada4", "Ada2"]);
    let buttons = |harness: &Harness| labels_of(harness, window, Role::Button);
    assert_eq!(
        buttons(harness),
        ["Close", "Open", "Close", "Close", "Close"]
    );
    press(harness, window, Role::Button, "Open");
    assert_eq!(
        *expanded.borrow(),
        ["4", "elsewhere", "1", "2", "0", "3"].map(SharedString::from)
    );
    assert_eq!(buttons(harness), ["Close"; 5]);
    harness.close(window);
}

fn check_pages(harness: &mut Harness) {
    // behavior: Table.paginates
    let asked = Rc::new(RefCell::new(Vec::new()));
    let (page, total) = (Rc::new(Cell::new(None)), Rc::new(Cell::new(None)));
    let window = {
        let (asked, page, total) = (asked.clone(), page.clone(), total.clone());
        stage(harness, move |_, _| {
            let asked = asked.clone();
            let mut table = wide(25)
                .page_size(10)
                .on_page_change(move |page, _, _| asked.borrow_mut().push(page));
            if let Some(page) = page.get() {
                table = table.page(page);
            }
            if let Some(total) = total.get() {
                table = table.total_rows(total);
            }
            table
        })
    };
    let shown = |harness: &mut Harness| -> Vec<usize> {
        (0..25)
            .filter(|index| rect(harness, window, Role::Cell, &format!("Ada{index:03}")).is_some())
            .collect()
    };
    assert_eq!(shown(harness), (0..10).collect::<Vec<_>>());
    let next = labels_of(harness, window, Role::Button)
        .pop()
        .expect("the step on");
    // By itself, and telling the app.
    press(harness, window, Role::Button, &next);
    assert_eq!(shown(harness), (10..20).collect::<Vec<_>>());
    press(harness, window, Role::Button, &next);
    assert_eq!(shown(harness), (20..25).collect::<Vec<_>>());
    assert_eq!(*asked.borrow(), [2, 3]);
    // The page is the app's once it gives one, and one past the end is the last.
    page.set(Some(1));
    harness.settle(window, 2);
    press(harness, window, Role::Button, &next);
    assert_eq!(shown(harness), (0..10).collect::<Vec<_>>());
    page.set(Some(9));
    harness.settle(window, 2);
    assert_eq!(shown(harness), (20..25).collect::<Vec<_>>());
    // The app gives the rows of a page alone, and says how many there are.
    total.set(Some(250));
    harness.settle(window, 2);
    assert_eq!(shown(harness).len(), 25);
    assert!(rect(harness, window, Role::Button, "25").is_some());
    harness.close(window);
}

/// The names of what can be pressed, in order.
fn labels_of(harness: &Harness, window: AnyWindowHandle, role: Role) -> Vec<String> {
    let tree = harness.tree(window);
    all_nodes(&tree)
        .into_iter()
        .filter(|node| node.role() == role)
        .filter_map(|node| node.label())
        .collect()
}

fn check_resizing(harness: &mut Harness) {
    // behavior: Table.resizesColumns
    for direction in [Direction::Ltr, Direction::Rtl] {
        let right_to_left = direction.is_rtl();
        rtl(harness, right_to_left);
        let window = stage(harness, |_, _| {
            wide(4)
                .resizable_columns(true)
                .resize_column_label("Resize")
        });
        let width = |harness: &mut Harness, label: &str| {
            let header = header(harness, window, label);
            header.right - header.left
        };
        let before = width(harness, "Name");
        let handle = middle_of(harness, window, Role::Splitter, "Resize: Name");
        let by = if right_to_left { -60.0 } else { 60.0 };
        harness.mouse_down(window, handle);
        for step in [0.2, 0.6, 1.0] {
            harness.mouse_move(window, point(handle.x + px(by * step), handle.y), true);
        }
        harness.mouse_up(window, point(handle.x + px(by), handle.y));
        harness.settle(window, 2);
        let after = width(harness, "Name");
        // The pointer has the middle of the handle, and the end of the column is beside it.
        assert!((after - before - 60.0).abs() <= 4.0, "{before} to {after}");
        let (name, row) = (
            header(harness, window, "Name"),
            cell(harness, window, "Ada001"),
        );
        assert_eq!((name.left, name.right), (row.left, row.right));

        // The arrow keys, in the direction the columns run, and never through a word.
        let (wider, narrower) = if right_to_left {
            ("left", "right")
        } else {
            ("right", "left")
        };
        enter(harness, window);
        for _ in 0..4 {
            if focused(harness, window) == "Resize: Name" {
                break;
            }
            walk(harness, window, &["tab"]);
        }
        assert_eq!(focused(harness, window), "Resize: Name");
        let now = width(harness, "Name");
        walk(harness, window, &[wider]);
        assert!((width(harness, "Name") - now - 16.0).abs() <= 1.0);
        for _ in 0..20 {
            walk(harness, window, &[narrower]);
        }
        let least = width(harness, "Name");
        let line = cell(harness, window, "Ada001");
        assert!(least >= 72.0 && line.bottom - line.top < 48.0, "{least}");
        harness.close(window);
    }
    rtl(harness, false);
}

/// What a table of planets reports as its columns are moved, and the order the app has them in.
#[derive(Default, Clone)]
struct Moves {
    reported: Rc<RefCell<Vec<String>>>,
    order: Rc<RefCell<Option<Vec<SharedString>>>>,
}

/// A table whose columns are moved. It keeps the order itself where `moves` has none.
fn planets(moves: &Moves) -> Table {
    let table = Table::new(
        "planets",
        "Planets",
        [
            TableColumn::new("name", "Name").sortable(),
            TableColumn::new("kind", "Kind"),
            TableColumn::new("moons", "Moons").align_end(),
            TableColumn::new("year", "Year").align_end(),
        ],
    )
    .rows([TableRow::new("jupiter", ["Jupiter", "Gas", "95", "12"])])
    .on_sort_change(|sort, _, _| panic!("a grip sorts nothing: {sort:?}"))
    .reorderable_columns(true)
    .on_column_order_change({
        let moves = moves.clone();
        move |keys, _, _| {
            moves.reported.borrow_mut().push(keys.join(" "));
            if let Some(order) = moves.order.borrow_mut().as_mut() {
                *order = keys.to_vec();
            }
        }
    });
    match &*moves.order.borrow() {
        Some(order) => table.column_order(order.clone()),
        None => table,
    }
}

/// The headers, and the cells of the first row, as they are read: from the start of the line.
fn order_of(harness: &Harness, window: AnyWindowHandle) -> (String, String) {
    let headers = labels_of(harness, window, Role::ColumnHeader);
    let cells = labels_of(harness, window, Role::Cell);
    (headers.join(" "), cells.join(" "))
}

fn check_moving_columns(harness: &mut Harness) {
    // behavior: Table.movesColumns
    for right_to_left in [false, true] {
        rtl(harness, right_to_left);
        let moves = Moves::default();
        let window = {
            let moves = moves.clone();
            stage(harness, move |_, _| {
                div().w(px(600.0)).child(planets(&moves))
            })
        };
        let grip = |harness: &mut Harness, column: &str| {
            middle_of(
                harness,
                window,
                Role::Slider,
                &format!("Move column: {column}"),
            )
        };
        // A share of the way through a header, from the start of the line.
        let within = |harness: &mut Harness, column: &str, share: f64| {
            let header = header(harness, window, column);
            let (from, to) = if right_to_left {
                (header.right, header.left)
            } else {
                (header.left, header.right)
            };
            point(px((from + (to - from) * share) as f32), middle(header))
        };
        assert_eq!(
            order_of(harness, window),
            ("Name Kind Moons Year".into(), "Jupiter Gas 95 12".into())
        );
        let (from, to) = (grip(harness, "Name"), within(harness, "Moons", 0.8));
        let past = within(harness, "Kind", 0.6);
        harness.mouse_down(window, from);
        harness.mouse_move(window, past, true);
        // One that strays up and down still moves the column.
        harness.mouse_move(window, point(to.x, to.y + px(80.0)), true);
        harness.settle(window, 2);
        assert!(moves.reported.borrow().is_empty(), "not before the release");
        harness.mouse_up(window, point(to.x, to.y + px(80.0)));
        harness.settle(window, 2);
        // Once, however many columns it went past, and the cells go with their column.
        assert_eq!(*moves.reported.borrow(), ["kind moons name year"]);
        assert_eq!(
            order_of(harness, window),
            ("Kind Moons Name Year".into(), "Gas 95 Jupiter 12".into())
        );
        let (from, to) = (grip(harness, "Year"), within(harness, "Kind", 0.2));
        harness.mouse_down(window, from);
        harness.mouse_move(window, to, true);
        harness.mouse_up(window, to);
        harness.settle(window, 2);
        assert_eq!(moves.reported.borrow()[1..], ["year kind moons name"]);

        // Escape gives it up, and one that ends where it began moves nothing.
        let (from, to) = (grip(harness, "Kind"), within(harness, "Name", 0.9));
        harness.mouse_down(window, from);
        harness.mouse_move(window, to, true);
        harness.dispatch_key(window, "escape");
        harness.mouse_move(window, to, true);
        harness.mouse_up(window, to);
        harness.mouse_down(window, from);
        harness.mouse_move(window, to, true);
        harness.mouse_move(window, from, true);
        harness.mouse_up(window, from);
        harness.settle(window, 2);
        assert_eq!(moves.reported.borrow().len(), 2);
        assert_eq!(order_of(harness, window).0, "Year Kind Moons Name");
        harness.close(window);
    }
    rtl(harness, false);
}

fn check_moving_with_keys(harness: &mut Harness) {
    // behavior: Table.movesColumns
    for (right_to_left, sticky) in [(false, false), (false, true), (true, false), (true, true)] {
        rtl(harness, right_to_left);
        let moves = Moves::default();
        *moves.order.borrow_mut() = Some(vec!["moons".into(), "name".into()]);
        let window = {
            let moves = moves.clone();
            // Too narrow for its columns, so that it has to scroll to where one goes.
            stage(harness, move |_, _| {
                div()
                    .w(px(200.0))
                    .child(planets(&moves).sticky_first_column(sticky))
            })
        };
        // The columns that the order does not name come after those it does.
        assert_eq!(order_of(harness, window).0, "Moons Name Kind Year");
        let (onward, back) = if right_to_left {
            ("left", "right")
        } else {
            ("right", "left")
        };
        enter(harness, window);
        for _ in 0..6 {
            if focused(harness, window) == "Move column: Moons" {
                break;
            }
            walk(harness, window, &["tab"]);
        }
        for (key, order) in [
            (onward, "name moons kind year"),
            ("end", "name kind year moons"),
            // There is nowhere to go from the end.
            (onward, "name kind year moons"),
            (back, "name kind moons year"),
            ("home", "moons name kind year"),
        ] {
            let context = format!("{key}, right to left {right_to_left}, sticky {sticky}");
            assert_eq!(
                walk(harness, window, &[key]),
                ["Move column: Moons"],
                "the focus stays on it: {context}"
            );
            harness.settle(window, 2);
            assert_eq!(
                moves.reported.borrow().last().map(String::as_str),
                Some(order),
                "{context}"
            );
            let table = drawn(harness, window, Role::Table, "Planets");
            let moved = header(harness, window, "Moons");
            assert!(
                moved.left >= table.left - 1.0 && moved.right <= table.right + 1.0,
                "the table scrolls to it: {moved:?} in {table:?}, {context}"
            );
        }
        assert_eq!(moves.reported.borrow().len(), 4);
        harness.close(window);
    }
    rtl(harness, false);
}

fn check_moving_for_assistive_technology(harness: &mut Harness) {
    // behavior: Table.movesColumns
    let moves = Moves::default();
    let window = {
        let moves = moves.clone();
        stage(harness, move |_, _| {
            planets(&moves)
                .hidden_columns(["kind", "year"])
                .move_column_label("Shift")
        })
    };
    let grip = |harness: &Harness| {
        let tree = harness.tree(window);
        let nodes = all_nodes(&tree);
        let node = nodes
            .into_iter()
            .find(|node| {
                node.role() == Role::Slider && node.label().as_deref() == Some("Shift: Name")
            })
            .expect("the grip is a slider");
        let says = (
            node.min_numeric_value(),
            node.numeric_value(),
            node.max_numeric_value(),
        );
        (says, node.locate().0)
    };
    let (says, id) = grip(harness);
    assert_eq!(says, (Some(1.0), Some(1.0), Some(2.0)));
    // There is nowhere to go before the first place.
    harness.dispatch_a11y_action(window, Action::Decrement, id);
    assert!(moves.reported.borrow().is_empty());
    harness.dispatch_a11y_action(window, Action::Increment, id);
    // The hidden columns keep their places, as the visible ones pass them.
    assert_eq!(*moves.reported.borrow(), ["moons kind name year"]);
    let (says, id) = grip(harness);
    assert_eq!(says, (Some(1.0), Some(2.0), Some(2.0)));
    harness.dispatch_a11y_action(window, Action::Decrement, id);
    assert_eq!(moves.reported.borrow()[1..], ["name kind moons year"]);
    harness.close(window);
}

/// A column held at the edge of a table that shows a part of its columns gets past the others.
fn check_moving_scrolls(harness: &mut Harness) {
    // behavior: Table.movesColumns
    for (right_to_left, sticky) in [(false, false), (false, true), (true, true)] {
        rtl(harness, right_to_left);
        let last = Rc::new(RefCell::new(String::new()));
        let window = {
            let last = last.clone();
            stage(harness, move |_, _| {
                let last = last.clone();
                div().w(px(300.0)).child(
                    wide(3)
                        .sticky_first_column(sticky)
                        .reorderable_columns(true)
                        .on_column_order_change(move |keys, _, _| {
                            *last.borrow_mut() = keys.join(" ");
                        }),
                )
            })
        };
        let grip = middle_of(harness, window, Role::Slider, "Move column: Responsibility");
        let place = |harness: &mut Harness| header(harness, window, "City").left;
        let before = place(harness);
        harness.mouse_down(window, grip);
        // Far from both edges nothing scrolls.
        harness.mouse_move(window, point(px(150.0), grip.y), true);
        harness.settle(window, 4);
        assert_eq!(place(harness), before);
        let edge = point(px(if right_to_left { 4.0 } else { 296.0 }), grip.y);
        harness.mouse_move(window, edge, true);
        harness.settle(window, 60);
        assert!((place(harness) - before).abs() > 100.0, "sticky {sticky}");
        harness.mouse_up(window, edge);
        assert_eq!(*last.borrow(), "name city team role", "sticky {sticky}");
        harness.close(window);
    }
    rtl(harness, false);
}

fn check_columns_decide(harness: &mut Harness) {
    // behavior: Table.columnsDecide
    // What the table says holds for the column that says nothing, and the others say it
    // themselves.
    let hidden = Rc::new(RefCell::new(Vec::<SharedString>::new()));
    for on in [false, true] {
        let window = {
            let hidden = hidden.clone();
            stage(harness, move |_, _| {
                let column = |key: &'static str, label| TableColumn::new(key, label);
                Table::new(
                    "tools",
                    "Tools",
                    [
                        column("own", "Own")
                            .filterable(true)
                            .editable(true)
                            .hideable(true),
                        column("table", "Table"),
                        column("never", "Never")
                            .filterable(false)
                            .editable(false)
                            .hideable(false),
                    ],
                )
                .rows([TableRow::new("1", ["a", "b", "c"])])
                .filterable(on)
                .editable(on)
                .column_toggle(true)
                .hidden_columns(hidden.borrow().clone())
            })
        };
        let fields = |harness: &Harness| labels_of(harness, window, Role::TextInput);
        let filters = |harness: &Harness| fields(harness).len();
        assert_eq!(
            fields(harness),
            if on {
                vec!["Filter column: Own", "Filter column: Table"]
            } else {
                vec!["Filter column: Own"]
            }
        );
        assert_eq!(labels_of(harness, window, Role::Button), ["Own", "Table"]);
        for (text, edits) in [("a", true), ("b", on), ("c", false)] {
            let before = filters(harness);
            press(harness, window, Role::Cell, text);
            assert_eq!(
                filters(harness) - before,
                usize::from(edits),
                "{text}, {on}"
            );
            if edits {
                harness.dispatch_key(window, "escape");
            }
        }
        // Without a column that has one there is no row of filters.
        if !on {
            hidden.borrow_mut().push("own".into());
            harness.settle(window, 2);
            assert_eq!(filters(harness), 0);
            assert!(rect(harness, window, Role::Cell, "b").is_some());
            hidden.borrow_mut().clear();
        }
        harness.close(window);
    }
}

fn type_text(harness: &mut Harness, window: AnyWindowHandle, text: &str) {
    harness.with_input(window, |field| field.replace_text_in_range(None, text));
}

fn check_edits(harness: &mut Harness) {
    // behavior: Table.editsCells
    let names = Rc::new(RefCell::new(["Ada", "Grace"].map(String::from)));
    let edits = Rc::new(RefCell::new(Vec::<String>::new()));
    let window = {
        let edits = edits.clone();
        stage(harness, move |_, _| {
            let (kept, edits) = (names.clone(), edits.clone());
            let rows: Vec<TableRow> = names
                .borrow()
                .iter()
                .enumerate()
                .map(|(index, name)| TableRow::new(index.to_string(), [name.clone()]))
                .collect();
            Table::new("people", "People", [TableColumn::new("name", "Name")])
                .rows(rows)
                .editable(true)
                .on_cell_edit(move |edit, _, _| {
                    let row: usize = edit.row_id.parse().expect("a row");
                    kept.borrow_mut()[row] = edit.value.to_string();
                    edits.borrow_mut().push(format!("{row} {}", edit.value));
                })
        })
    };
    let said = || std::mem::take(&mut *edits.borrow_mut());
    let field = "Edit cell: Name";
    let open = |harness: &Harness| field_count(harness, window, field);

    // Enter hands the text over once, and gives the cell its focus back.
    press(harness, window, Role::Cell, "Ada");
    assert_eq!(focused(harness, window), field);
    type_text(harness, window, "!");
    harness.dispatch_key_press(window, "enter");
    harness.settle(window, 2);
    assert_eq!(said(), ["0 Ada!"]);
    assert_eq!(
        (open(harness), focused(harness, window)),
        (0, "Ada!".into())
    );

    // From there the keys open it again, and Escape leaves the cell as it was.
    harness.dispatch_key_press(window, "enter");
    assert_eq!(focused(harness, window), field);
    type_text(harness, window, "?");
    harness.dispatch_key_press(window, "escape");
    harness.settle(window, 2);
    assert_eq!(
        (open(harness), focused(harness, window)),
        (0, "Ada!".into())
    );

    // So does the button, which the focus would leave the field for.
    press(harness, window, Role::Cell, "Ada!");
    type_text(harness, window, "?");
    press(harness, window, Role::Button, "Cancel");
    assert_eq!(
        (open(harness), focused(harness, window)),
        (0, "Ada!".into())
    );
    assert_eq!(said(), Vec::<String>::new());
    press(harness, window, Role::Cell, "Ada!");
    type_text(harness, window, "!");
    press(harness, window, Role::Button, "Edit cell");
    assert_eq!(said(), ["0 Ada!!"]);

    // Another cell takes the field after the text of the first was handed over.
    press(harness, window, Role::Cell, "Ada!!");
    type_text(harness, window, "!");
    press(harness, window, Role::Cell, "Grace");
    assert_eq!(said(), ["0 Ada!!!"]);
    assert_eq!((open(harness), focused(harness, window)), (1, field.into()));

    // Enter that takes the word of an input method ends no edit.
    harness.with_input(window, |field| {
        field.replace_and_mark_text_in_range(None, "ni", None);
    });
    harness.dispatch_key(window, "enter");
    assert_eq!((open(harness), said()), (1, Vec::new()));
    harness.with_input(window, |field| field.replace_text_in_range(None, "你"));

    // The focus leaves the field for nothing in the table.
    harness
        .cx
        .update_window(window, |_, window, cx| window.blur(cx))
        .expect("window is open");
    harness.settle(window, 3);
    assert_eq!((open(harness), said()), (0, vec!["1 Grace你".into()]));
    harness.close(window);
}

fn services() -> [TableColumn; 3] {
    [
        TableColumn::new("name", "Service"),
        TableColumn::new("state", "State").custom().filterable(true),
        TableColumn::new("action", "Action")
            .custom()
            .min_width(160.0),
    ]
}

fn check_custom_cells(harness: &mut Harness) {
    // behavior: Table.drawsCustomCells
    let filters = Rc::new(RefCell::new(Vec::<TableFilter>::new()));
    let window = {
        let filters = filters.clone();
        stage(harness, move |_, _| {
            div().w(px(330.0)).child(
                Table::new("services", "Services", services())
                    .rows([
                        TableRow::new("api", ["Gateway", "Running", ""]),
                        TableRow::new("mail", ["Mail", "Stopped", ""]),
                    ])
                    .editable(true)
                    .filters(filters.borrow().clone())
                    .render_cell(|cell, _, _| {
                        let id = SharedString::from(format!("{}-{}", cell.column, cell.row_id));
                        let says = format!("{} {} {}", cell.row_id, cell.column, cell.value);
                        div().w_full().child(button(id, says))
                    }),
            )
        })
    };
    let drawn_cells = |harness: &Harness| labels_of(harness, window, Role::Button);
    assert_eq!(
        drawn_cells(harness),
        [
            "api state Running",
            "api action ",
            "mail state Stopped",
            "mail action "
        ]
    );
    // The table edits its own cells, and not those the app draws.
    let field = "Edit cell: Name";
    press(harness, window, Role::Cell, "Mail");
    assert_eq!(field_count(harness, window, "Edit cell: Service"), 1);
    harness.dispatch_key(window, "escape");
    assert_eq!(field_count(harness, window, field), 0);
    // The column is as wide as it says, where its texts are short.
    let action = header(harness, window, "Action");
    assert_eq!(action.right - action.left, 160.0);
    filters.borrow_mut().push(TableFilter::new("state", "runn"));
    harness.settle(window, 2);
    assert_eq!(
        drawn_cells(harness),
        ["api state Running", "api action "],
        "the text of a cell is what a filter reads"
    );
    harness.close(window);
}

fn check_row_press(harness: &mut Harness) {
    // behavior: Table.pressesRows
    // Drawn whole, and only in view.
    for count in [2, 300] {
        let pressed = Rc::new(RefCell::new(Vec::<String>::new()));
        let window = {
            let pressed = pressed.clone();
            stage(harness, move |_, _| {
                let (rows, stops, boxes, opens) = (
                    pressed.clone(),
                    pressed.clone(),
                    pressed.clone(),
                    pressed.clone(),
                );
                Table::new("services", "Services", services())
                    .rows((0..count).map(|index| {
                        TableRow::new(
                            index.to_string(),
                            [format!("Service{index}"), "Running".into()],
                        )
                        .details("Two regions.")
                    }))
                    .selectable(true)
                    .expandable(true)
                    .expand_row_label("Open")
                    .on_selected_rows_change(move |_, _, _| boxes.borrow_mut().push("box".into()))
                    .on_expanded_rows_change(move |_, _, _| opens.borrow_mut().push("open".into()))
                    .on_row_press(move |id, _, _| rows.borrow_mut().push(format!("row {id}")))
                    .render_cell(move |cell, _, _| {
                        let stops = stops.clone();
                        let row = cell.row_id.clone();
                        if cell.column == "state" {
                            div().child(Badge::new(cell.value.clone()))
                        } else {
                            let id = SharedString::from(format!("stop-{row}"));
                            div().child(button(id, format!("Stop {row}")).on_click(
                                move |_, _, _| {
                                    stops.borrow_mut().push(format!("stop {row}"));
                                },
                            ))
                        }
                    })
                    .h(px(400.0))
            })
        };
        let said = || std::mem::take(&mut *pressed.borrow_mut());
        let name = drawn(harness, window, Role::Button, "Service1");
        // Beside the name, where the row holds nothing.
        harness.click(window, point(px(name.right as f32 + 12.0), middle(name)), 1);
        harness.settle(window, 2);
        assert_eq!(said(), ["row 1"], "{count} rows");
        press(harness, window, Role::Button, "Service0");
        assert_eq!(
            said(),
            ["row 0"],
            "once, by the button in the row: {count} rows"
        );
        press(harness, window, Role::Button, "Stop 1");
        assert_eq!(said(), ["stop 1"], "{count} rows");
        press(harness, window, Role::CheckBox, "Select row Service1");
        assert_eq!(said(), ["box"], "{count} rows");
        press(harness, window, Role::Button, "Open");
        assert_eq!(said(), ["open"], "{count} rows");
        // The keyboard goes to the button of a row.
        press(harness, window, Role::Button, "Service0");
        said();
        for _ in 0..12 {
            if focused(harness, window) == "Service1" {
                break;
            }
            walk(harness, window, &["tab"]);
        }
        assert_eq!(focused(harness, window), "Service1", "{count} rows");
        harness.dispatch_key_press(window, "enter");
        harness.settle(window, 2);
        assert_eq!(said(), ["row 1"], "{count} rows");
        harness.close(window);
    }
}

const fn middle(part: Rect) -> gpui_kit::Pixels {
    px(f64::midpoint(part.top, part.bottom) as f32)
}

/// How many text fields have a name.
fn field_count(harness: &Harness, window: AnyWindowHandle, label: &str) -> usize {
    let fields = labels_of(harness, window, Role::TextInput);
    fields.iter().filter(|name| *name == label).count()
}

pub fn check(harness: &mut Harness) {
    check_columns_decide(harness);
    check_custom_cells(harness);
    check_row_press(harness);
    check_edits(harness);
    check_selection(harness);
    check_groups_and_details(harness);
    check_pages(harness);
    check_resizing(harness);
    check_moving_columns(harness);
    check_moving_with_keys(harness);
    check_moving_for_assistive_technology(harness);
    check_moving_scrolls(harness);
    check_own_scroll(harness);
    check_page(harness);
    check_first_column(harness);
    check_words(harness);
    check_keys(harness);
    check_filters_at_rest(harness);
}
