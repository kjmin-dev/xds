use std::time::Duration;

use acme_ui_nsh::{Menubar, MenubarItem, MenubarMenu, Submenu};
use nsh_core::Command;

use super::layout::{at, journal, told};
use super::*;

const SECOND: Duration = Duration::from_secs(1);
/// Longer than a menu waits for a pointer that heads for its submenu.
const PATIENCE: Duration = Duration::from_millis(600);

fn actions(on: impl Fn(&'static str) + Clone + 'static) -> Menu {
    let item = move |name: &'static str| {
        let on = on.clone();
        MenuItem::new(name).on_select(move || on(name))
    };
    Menu::new(button("Actions"))
        .label("File actions")
        .item(item("Rename"))
        .item(
            Submenu::new("Share")
                .icon(tokens::Icon::ExternalLink)
                .item(item("Locked").disabled(true))
                .item(item("Copy the link"))
                .separator()
                .item(
                    Submenu::new("Send to")
                        .item(item("The team"))
                        .item(item("Everyone")),
                ),
        )
        .item(Submenu::new("Archive").disabled(true).item(item("Never")))
        .item(item("Delete").danger(true))
}

fn page(on: impl Fn(&'static str) + Clone + 'static) -> AnyElement {
    let outside = on.clone();
    view()
        .flex_col()
        .items_start()
        .child(button("Outside").on_press(move || outside("Outside")))
        .child(actions(on))
        .into_element()
}

fn expanded(app: &Headless, row: &str) -> Option<bool> {
    let state = app.screen().accessibility_state(row).expect(row);
    assert!(state.has_popup, "{row} opens a menu");
    state.expanded
}

#[test]
fn a_row_with_items_opens_them_beside_it() {
    let _guard = serial();
    let (chosen, on) = journal::<&'static str>();
    let mut app = mount(move || page(on.clone()));
    app.press("text:Actions").expect("open the menu");
    app.wait_for("text:Rename").expect("the menu shows");
    assert_eq!(expanded(&app, "role:menuitem[Share]"), Some(false));

    // behavior: Menu.opensSubmenus
    app.hover("role:menuitem[Share]").expect("rest on the row");
    app.wait_for("text:Copy the link").expect("its menu opens");
    assert_eq!(expanded(&app, "role:menuitem[Share]"), Some(true));
    let row = at(&app, "role:menuitem[Share]");
    let first = at(&app, "role:menuitem[Locked]");
    assert!(first.left() >= row.right(), "beside it: {first:?} {row:?}");
    assert!(
        (first.top().0 - row.top().0).abs() < 1.0,
        "its first item is as high as the row: {first:?} {row:?}"
    );

    app.press_key("right").expect("go in");
    app.press_key("enter")
        .expect("on the first that is not locked");
    // behavior: Menu.choosesInSubmenu
    assert_eq!(told(&chosen), ["Copy the link"]);
    assert!(!app.screen().shows("Rename"), "that closes every menu");

    app.press("text:Actions").expect("open it again");
    app.press("role:menuitem[Share]").expect("press the row");
    app.wait_for("text:Send to").expect("a press opens it too");
    app.press("role:menuitem[Send to]").expect("and in it");
    app.wait_for("text:Everyone").expect("another");
    assert_eq!(told(&chosen), ["Copy the link"], "a row chooses nothing");
    app.press("text:Outside").expect("press outside");
    for name in ["Everyone", "Copy the link", "Rename"] {
        app.wait_for_gone(&format!("text:{name}"), SECOND)
            .expect(name);
    }
}

#[test]
fn a_pointer_may_cross_other_rows_on_its_way_to_a_submenu() {
    let _guard = serial();
    let mut app = mount(|| page(|_| {}));
    app.press("text:Actions").expect("open the menu");
    app.hover("role:menuitem[Share]").expect("rest on the row");
    app.wait_for("text:Copy the link").expect("its menu opens");
    app.hover("role:menuitem[Delete]").expect("cross a row");
    app.hover("role:menuitem[Copy the link]").expect("arrive");
    app.wait(PATIENCE).expect("longer than it waits");
    assert!(app.screen().shows("Copy the link"), "it is still open");
    app.hover("role:menuitem[Delete]").expect("go to a row");
    app.wait(PATIENCE).expect("and rest there");
    assert!(!app.screen().shows("Copy the link"), "that closes it");
    assert!(app.screen().shows("Rename"), "and not its menu");

    app.hover("role:menuitem[Archive]").expect("a disabled row");
    app.wait(PATIENCE).expect("rest there");
    assert!(!app.screen().shows("Never"), "it opens nothing");
}

#[test]
fn the_keys_go_into_a_submenu_and_back_out() {
    let _guard = serial();
    for rtl in [false, true] {
        let (into, out) = if rtl {
            ("left", "right")
        } else {
            ("right", "left")
        };
        let (chosen, on) = journal::<&'static str>();
        let mut app = mount(move || {
            set_direction(if rtl { Direction::Rtl } else { Direction::Ltr });
            page(on.clone())
        });
        app.set_environment("the way the page is read", |env| env.rtl = rtl)
            .expect("a page of that direction");
        app.press_key("tab").expect("Outside");
        app.press_key("tab").expect("Actions");
        app.press_key("enter").expect("open the menu");
        app.wait_for("text:Rename").expect("the menu shows");
        app.press_key(into).expect("on a row without items");
        assert!(!app.screen().shows("Copy the link"));
        app.press_key("down").expect("Share");
        for key in [into, "enter", "space"] {
            app.press_key(key).expect(key);
            app.wait_for("text:Copy the link").expect(key);
            // behavior: Menu.leavesSubmenus
            for leave in [out, "escape"] {
                app.press_key(leave).expect(leave);
                assert!(!app.screen().shows("Copy the link"), "{leave} closes it");
                assert!(app.screen().shows("Rename"), "{leave} leaves its menu");
                app.press_key(into).expect("its row has the focus");
                app.wait_for("text:Copy the link").expect(leave);
            }
            app.press_key(out).expect("back");
        }
        let (row, menu) = (
            at(&app, "role:menuitem[Share]"),
            at(&app, "role:menuitem[Rename]"),
        );
        app.press_key(into).expect("in");
        app.wait_for("text:Copy the link").expect("open");
        let first = at(&app, "role:menuitem[Locked]");
        assert_eq!(menu.left(), row.left());
        if rtl {
            assert!(
                first.right() <= row.left(),
                "on the left: {first:?} {row:?}"
            );
        } else {
            assert!(
                first.left() >= row.right(),
                "on the right: {first:?} {row:?}"
            );
        }
        app.press_key("end").expect("Send to");
        app.press_key(into).expect("its items");
        app.wait_for("text:Everyone").expect("a third menu");
        app.press_key(out).expect("back");
        assert!(!app.screen().shows("Everyone"));
        assert!(app.screen().shows("Copy the link"), "only the innermost");
        app.press_key(into).expect("in again");
        app.press_key("down").expect("Everyone");
        app.press_key("enter").expect("choose it");
        assert_eq!(told(&chosen), ["Everyone"]);
        assert!(!app.screen().shows("Rename"));
        app.press_key("enter").expect("the trigger has the focus");
        app.wait_for("text:Rename").expect("and opens it again");
    }
}

#[test]
fn a_submenu_opens_on_the_side_the_text_runs_to_while_there_is_room() {
    let _guard = serial();
    // Where the trigger is: near the edge, the menus have room on one side only.
    for (rtl, middle, on_the_right) in [
        (false, true, true),
        (true, true, false),
        (false, false, false),
        (true, false, true),
    ] {
        let mut app = mount(move || {
            set_direction(if rtl { Direction::Rtl } else { Direction::Ltr });
            let place = view().flex_row().w_full();
            let place = if middle {
                place.justify_center()
            } else {
                place.justify_end()
            };
            place.child(actions(|_| {})).into_element()
        });
        app.set_environment("the way the page is read", |env| env.rtl = rtl)
            .expect("a page of that direction");
        app.press("text:Actions").expect("open the menu");
        app.hover("role:menuitem[Share]").expect("rest on the row");
        app.wait_for("text:Copy the link").expect("its menu opens");
        if !middle {
            // That there is no room on the left is known once it was tried.
            app.wait(Duration::from_millis(50)).expect("a moment");
        }
        let row = at(&app, "role:menuitem[Share]");
        let first = at(&app, "role:menuitem[Locked]");
        let gap = if on_the_right {
            first.left() - row.right()
        } else {
            row.left() - first.right()
        };
        // Two edges of a menu are between them, whichever side it is.
        assert!(
            gap.0 > 0.0 && gap.0 < 16.0,
            "rtl {rtl}, in the middle {middle}: {row:?} {first:?}"
        );
        assert!((first.top().0 - row.top().0).abs() < 1.0);
    }
}

#[test]
fn a_sheet_shows_the_items_of_a_row_in_place_of_its_own() {
    let _guard = serial();
    for device in PHONES {
        let (chosen, on) = journal::<&'static str>();
        let mut app = mount_on(device, move || page(on.clone()));
        app.press("text:Actions").expect("open the menu");
        app.wait_for("role:header[File actions]")
            .expect("its title");
        assert_eq!(expanded(&app, "role:button[Share]"), Some(false));
        assert!(!app.screen().shows("Back"), "there is nothing before it");
        app.press("role:button[Archive]").ok();
        assert!(!app.screen().shows("Never"), "a disabled one opens nothing");

        // behavior: Menu.opensSubmenus
        app.press("role:button[Share]").expect("go in");
        app.wait_for("role:header[Share]").expect("its title");
        assert!(app.screen().shows("Copy the link"));
        assert!(!app.screen().shows("Rename"), "in place of the rows before");
        let title = app.screen().id("role:header[Share]").expect("the title");
        let heard = |app: &Headless, id| {
            app.screen()
                .commands()
                .iter()
                .any(|(to, command)| *to == id && *command == Command::AccessibilityFocus)
        };
        assert!(heard(&app, title), "a screen reader goes on from it");
        assert!(
            at(&app, "role:button[Back]").bottom() <= at(&app, "role:button[Locked]").top(),
            "the way back is over the rows"
        );

        app.press("role:button[Send to]").expect("further in");
        app.wait_for("role:header[Send to]").expect("its title");
        // behavior: Menu.leavesSubmenus
        app.press("role:button[Back]").expect("one step back");
        app.wait_for("role:header[Share]").expect("the one before");
        assert!(!app.screen().shows("Everyone"));
        let row = app.screen().id("role:button[Send to]").expect("its row");
        assert!(heard(&app, row), "at the row it went in from");
        if matches!(device, Device::Phone(Os::Android)) {
            app.back().expect("the back gesture");
        } else {
            app.press_key("escape").expect("a keyboard's way back");
        }
        app.wait_for("role:header[File actions]")
            .expect("the first");
        assert!(app.screen().shows("Rename"));

        app.press("role:button[Share]").expect("in again");
        app.wait_for("text:Copy the link").expect("its rows");
        app.press("text:Copy the link").expect("choose");
        // behavior: Menu.choosesInSubmenu
        assert_eq!(told(&chosen), ["Copy the link"]);
        app.wait_for_gone("text:Copy the link", SECOND * 2)
            .expect("that closes the sheet");
        app.press("text:Actions").expect("open it again");
        app.wait_for("role:header[File actions]")
            .expect("from the first rows");
        if matches!(device, Device::Phone(Os::Android)) {
            app.back().expect("the back gesture");
        } else {
            app.press_key("escape").expect("from the first rows");
        }
        app.wait_for_gone("text:Rename", SECOND * 2)
            .expect("it closes the sheet");
    }
}

fn bar(on_select: impl Fn(String) + Clone + 'static) -> AnyElement {
    Menubar::new(
        "Application",
        [
            MenubarMenu::new(
                "file",
                "File",
                [
                    MenubarItem::new("new", "New"),
                    MenubarItem::new("recent", "Open recent").items([
                        MenubarItem::new("report", "Weekly report"),
                        MenubarItem::new("line", "").separator(true),
                        MenubarItem::new("older", "Older")
                            .items([MenubarItem::new("roadmap", "Roadmap")]),
                    ]),
                ],
            ),
            MenubarMenu::new("edit", "Edit", [MenubarItem::new("copy", "Copy")]),
        ],
    )
    .on_select(move |id| on_select(id.to_string()))
    .into_element()
}

#[test]
fn a_menubar_goes_into_the_items_of_a_row_and_on_from_them() {
    let _guard = serial();
    for rtl in [false, true] {
        let (into, out) = if rtl {
            ("left", "right")
        } else {
            ("right", "left")
        };
        let (chosen, on_select) = journal::<String>();
        let mut app = mount(move || {
            set_direction(if rtl { Direction::Rtl } else { Direction::Ltr });
            bar(on_select.clone())
        });
        app.set_environment("the way the page is read", |env| env.rtl = rtl)
            .expect("a page of that direction");
        app.press_key("tab").expect("File");
        app.press_key("down").expect("open it");
        app.wait_for("text:New").expect("File's menu");
        app.press_key("down").expect("Open recent");
        // behavior: Menubar.opensSubmenus
        app.press_key(into).expect("its items");
        app.wait_for("text:Weekly report").expect("open");
        assert_eq!(expanded(&app, "role:menuitem[Open recent]"), Some(true));
        app.press_key(out).expect("back");
        assert!(!app.screen().shows("Weekly report"));
        assert!(app.screen().shows("New"), "it leaves only the submenu");

        app.press_key(into).expect("in again");
        app.press_key(into).expect("on a row without items");
        app.wait_for("text:Copy").expect("the next menu of the bar");
        assert!(!app.screen().shows("Weekly report"));
        assert!(!app.screen().shows("New"));

        app.press_key(out).expect("the menu before it");
        app.wait_for("text:New").expect("File's again");
        assert!(!app.screen().shows("Weekly report"), "without the submenu");
        app.press_key("down").expect("Open recent");
        app.press_key("enter").expect("its items");
        app.press_key("down").expect("Older");
        app.press_key(into).expect("its items");
        app.wait_for("text:Roadmap").expect("a third menu");
        app.press_key("enter").expect("choose it");
        // behavior: Menubar.choosesInSubmenu
        assert_eq!(told(&chosen), ["roadmap"]);
        for name in ["Roadmap", "Weekly report", "New"] {
            assert!(!app.screen().shows(name), "{name} is closed");
        }
        app.press_key("down").expect("its name has the focus");
        app.wait_for("text:New").expect("File's menu");
    }
}

#[test]
fn a_pointer_opens_a_submenu_of_a_menubar() {
    let _guard = serial();
    let (chosen, on_select) = journal::<String>();
    let mut app = mount(move || bar(on_select.clone()));
    app.press("text:File").expect("open it");
    app.wait_for("text:New").expect("File's menu");
    app.hover("role:menuitem[Open recent]").expect("rest on it");
    app.wait_for("text:Weekly report").expect("its items");
    app.hover("role:menuitem[Edit]").expect("the next name");
    app.wait_for("text:Copy").expect("its menu takes over");
    assert!(!app.screen().shows("Weekly report"));
    app.hover("role:menuitem[File]").expect("and back");
    app.wait_for("text:New").expect("File's menu");
    assert!(!app.screen().shows("Weekly report"), "it starts closed");
    app.press("role:menuitem[Open recent]").expect("press it");
    app.wait_for("text:Weekly report").expect("its items");
    app.press("text:Weekly report").expect("choose");
    assert_eq!(told(&chosen), ["report"]);
}
