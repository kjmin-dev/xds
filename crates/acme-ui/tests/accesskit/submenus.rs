//! Drives the submenus of a Menu and of a Menubar: by the keys, by the pointer and by what they
//! tell assistive technology.

use std::cell::RefCell;
use std::rc::Rc;

use acme_ui::{Menu, MenuItem, Menubar, MenubarItem, MenubarMenu, Submenu, button};
use gpui_kit::accesskit::{HasPopup, Role};
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnyWindowHandle, IntoElement, ParentElement as _, Pixels, Point, Styled as _, div, point, px,
};

use super::layout::{Rect, drawn, enter, focused, rect, rtl, stage, walk};
use super::{Harness, all_nodes, middle_of};

const NONE: [&str; 0] = [];

type Chosen = Rc<RefCell<Vec<&'static str>>>;

fn act(label: &'static str, chosen: &Chosen) -> MenuItem {
    let chosen = chosen.clone();
    MenuItem::new(label).on_select(move |_, _, _| chosen.borrow_mut().push(label))
}

fn menu(chosen: &Chosen, items: usize) -> impl IntoElement {
    let menu = Menu::new("report", "Report")
        .trigger(button("trigger", "Actions"))
        .item(act("Rename", chosen))
        .separator()
        .item(
            Submenu::new("Share")
                .item(act("Locked", chosen).disabled(true))
                .item(act("Copy the link", chosen))
                .separator()
                .item(
                    Submenu::new("Send to")
                        .item(act("The team", chosen))
                        .item(act("Everyone", chosen)),
                ),
        )
        .item(
            Submenu::new("Export")
                .disabled(true)
                .item(act("PDF", chosen)),
        )
        .item(act("Delete", chosen));
    // Enough of them for a menu that draws only the rows in view.
    (0..items).fold(menu, |menu, number| {
        menu.item(MenuItem::new(format!("Row {number}")))
    })
}

/// The menus that are open, from the first in.
fn open_menus(harness: &mut Harness, window: AnyWindowHandle) -> Vec<String> {
    let tree = harness.tree(window);
    all_nodes(&tree)
        .into_iter()
        .filter(|node| node.role() == Role::Menu)
        .filter_map(|node| node.label())
        .collect()
}

/// Whether the row says that its menu is open, and that it opens one.
fn says_open(harness: &mut Harness, window: AnyWindowHandle, row: &str) -> Option<bool> {
    let tree = harness.tree(window);
    let node = all_nodes(&tree)
        .into_iter()
        .find(|node| node.role() == Role::MenuItem && node.label().as_deref() == Some(row))?;
    (node.data().has_popup() == Some(HasPopup::Menu))
        .then(|| node.data().is_expanded())
        .flatten()
}

const fn at(x: f64, y: f64) -> Point<Pixels> {
    #[expect(clippy::cast_possible_truncation, reason = "a place in the window")]
    point(px(x as f32), px(y as f32))
}

fn row(harness: &mut Harness, window: AnyWindowHandle, label: &str) -> Rect {
    drawn(harness, window, Role::MenuItem, label)
}

fn check_keys(harness: &mut Harness, items: usize) {
    let chosen = Chosen::default();
    let window = {
        let chosen = chosen.clone();
        stage(harness, move |_, _| {
            div().size_full().child(menu(&chosen, items))
        })
    };
    enter(harness, window);
    walk(harness, window, &["enter"]);
    harness.settle(window, 2);

    // behavior: Menu.opensSubmenus
    assert_eq!(focused(harness, window), "Rename");
    assert_eq!(says_open(harness, window, "Rename"), None);
    assert_eq!(walk(harness, window, &["down"]), ["Share"]);
    for key in ["right", "enter", "space"] {
        assert_eq!(says_open(harness, window, "Share"), Some(false));
        harness.dispatch_key_press(window, key);
        harness.settle(window, 2);
        assert_eq!(focused(harness, window), "Copy the link", "{key} opens");
        assert_eq!(says_open(harness, window, "Share"), Some(true));
        assert_eq!(open_menus(harness, window), ["Report", "Share"]);
        assert_eq!(walk(harness, window, &["left"]), ["Share"]);
        assert_eq!(open_menus(harness, window), ["Report"]);
    }
    // The disabled one is passed over, and one that acts has nothing to open.
    assert_eq!(
        walk(harness, window, &["down", "right"]),
        ["Delete", "Delete"]
    );
    assert_eq!(*chosen.borrow(), Vec::<&str>::new());

    // behavior: Menu.leavesSubmenus
    for key in ["escape", "left"] {
        walk(harness, window, &["home", "down", "right"]);
        harness.settle(window, 2);
        walk(harness, window, &["down", "right"]);
        harness.settle(window, 2);
        assert_eq!(focused(harness, window), "The team");
        assert_eq!(open_menus(harness, window), ["Report", "Share", "Send to"]);
        assert_eq!(walk(harness, window, &[key]), ["Send to"], "{key} leaves");
        assert_eq!(open_menus(harness, window), ["Report", "Share"]);
        assert_eq!(walk(harness, window, &[key]), ["Share"]);
        assert_eq!(open_menus(harness, window), ["Report"]);
    }
    assert_eq!(walk(harness, window, &["left"]), ["Share"]);
    // Typing finds a row of the menu it is typed in.
    walk(harness, window, &["right"]);
    harness.settle(window, 2);
    assert_eq!(walk(harness, window, &["s"]), ["Send to"]);
    walk(harness, window, &["escape", "escape"]);
    harness.settle(window, 2);
    assert_eq!(open_menus(harness, window), NONE);
    assert_eq!(focused(harness, window), "Actions");

    // behavior: Menu.choosesInSubmenu
    for key in ["enter", "down", "right", "down", "right", "down", "enter"] {
        walk(harness, window, &[key]);
        harness.settle(window, 2);
    }
    assert_eq!(*chosen.borrow(), ["Everyone"]);
    assert_eq!(open_menus(harness, window), NONE);
    assert_eq!(focused(harness, window), "Actions");
    harness.close(window);
}

fn check_pointer(harness: &mut Harness) {
    let chosen = Chosen::default();
    let window = {
        let chosen = chosen.clone();
        stage(harness, move |_, _| {
            div().size_full().child(menu(&chosen, 0))
        })
    };
    let trigger = middle_of(harness, window, Role::Button, "Actions");
    harness.click(window, trigger, 1);
    harness.settle(window, 2);

    // Resting on a row opens its menu, and resting on another closes it.
    let share = middle_of(harness, window, Role::MenuItem, "Share");
    harness.mouse_move(window, share, false);
    harness.settle(window, 1);
    assert_eq!(open_menus(harness, window), ["Report"], "it has just come");
    harness.settle(window, 2);
    assert_eq!(open_menus(harness, window), ["Report", "Share"]);
    assert_eq!(focused(harness, window), "Share", "no item of it is lit");
    let menu = drawn(harness, window, Role::Menu, "Share");
    let (from, first) = (
        row(harness, window, "Share"),
        row(harness, window, "Locked"),
    );
    assert!(
        (first.top - from.top).abs() < 1.0 && first.left >= from.right,
        "its first item is beside the row: {first:?} beside {from:?}"
    );
    // The arrow key goes into it.
    assert_eq!(walk(harness, window, &["right"]), ["Copy the link"]);

    // On the way to it the pointer crosses the row below, however slowly.
    let export = row(harness, window, "Export");
    harness.mouse_move(window, at(from.right - 40.0, from.bottom - 2.0), false);
    harness.settle(window, 1);
    for step in 1..=4 {
        let step = f64::from(step);
        harness.mouse_move(
            window,
            at(export.right - 40.0 + step * 6.0, export.top + step),
            false,
        );
        harness.settle(window, 1);
        assert_eq!(
            open_menus(harness, window),
            ["Report", "Share"],
            "step {step}"
        );
    }
    let send = middle_of(harness, window, Role::MenuItem, "Send to");
    harness.mouse_move(window, send, false);
    harness.settle(window, 4);
    assert_eq!(open_menus(harness, window), ["Report", "Share", "Send to"]);
    // Down along the rows is no way to it.
    harness.mouse_move(window, at(from.left + 30.0, from.bottom - 2.0), false);
    harness.settle(window, 1);
    let delete = row(harness, window, "Delete");
    harness.mouse_move(window, at(delete.left + 30.0, delete.top + 2.0), false);
    harness.mouse_move(window, at(delete.left + 28.0, delete.top + 4.0), false);
    harness.settle(window, 1);
    assert_eq!(open_menus(harness, window), ["Report"]);

    // A press opens it at once, and another leaves it open.
    for _ in 0..2 {
        harness.click(window, share, 1);
        harness.settle(window, 1);
        assert_eq!(open_menus(harness, window), ["Report", "Share"]);
    }
    assert_eq!(*chosen.borrow(), Vec::<&str>::new());
    // A press where only the submenu is does not close them, and one in neither does.
    let locked = middle_of(harness, window, Role::MenuItem, "Locked");
    harness.click(window, locked, 1);
    harness.settle(window, 1);
    assert_eq!(open_menus(harness, window), ["Report", "Share"]);
    harness.click(window, at(menu.right - 4.0, menu.bottom + 80.0), 1);
    harness.settle(window, 2);
    assert_eq!(open_menus(harness, window), NONE);
    assert_eq!(*chosen.borrow(), Vec::<&str>::new());

    for label in ["Actions", "Share", "Send to", "Everyone"] {
        let role = if label == "Actions" {
            Role::Button
        } else {
            Role::MenuItem
        };
        let place = middle_of(harness, window, role, label);
        harness.click(window, place, 1);
        harness.settle(window, 2);
    }
    assert_eq!(*chosen.borrow(), ["Everyone"]);
    assert_eq!(open_menus(harness, window), NONE);
    harness.close(window);
}

/// Where the text goes on, and on the other side where only that has room.
fn check_sides(harness: &mut Harness) {
    for (mirrored, at_end) in [(false, false), (false, true), (true, false), (true, true)] {
        rtl(harness, mirrored);
        let window = stage(harness, move |_, _| {
            div()
                .size_full()
                .flex()
                .items_start()
                // The trigger is at the right for a menu that starts there.
                .when(mirrored != at_end, |stage| stage.justify_end())
                .child(menu(&Chosen::default(), 0))
        });
        let trigger = middle_of(harness, window, Role::Button, "Actions");
        harness.click(window, trigger, 1);
        harness.settle(window, 2);
        let onward = if mirrored { "left" } else { "right" };
        let back = if mirrored { "right" } else { "left" };
        assert_eq!(walk(harness, window, &["down", back]), ["Share", "Share"]);
        walk(harness, window, &[onward]);
        harness.settle(window, 2);
        assert_eq!(focused(harness, window), "Copy the link");
        let (from, item) = (
            row(harness, window, "Share"),
            row(harness, window, "Locked"),
        );
        assert!(
            (item.top - from.top).abs() < 1.0,
            "{item:?} is at the height of {from:?}"
        );
        if mirrored == at_end {
            assert!(item.left >= from.right, "{item:?} is right of {from:?}");
        } else {
            assert!(item.right <= from.left, "{item:?} is left of {from:?}");
        }
        assert_eq!(walk(harness, window, &[back]), ["Share"]);
        harness.close(window);
    }
    rtl(harness, false);
}

fn check_menubar(harness: &mut Harness) {
    let chosen = Rc::new(RefCell::new(Vec::<String>::new()));
    let window = {
        let chosen = chosen.clone();
        stage(harness, move |_, _| {
            let chosen = chosen.clone();
            let file = [
                MenubarItem::new("new", "New"),
                MenubarItem::new("recent", "Open recent").items([
                    MenubarItem::new("line", "").separator(true),
                    MenubarItem::new("weekly", "Weekly report"),
                    MenubarItem::new("older", "Older")
                        .items([MenubarItem::new("roadmap", "Roadmap")]),
                ]),
            ];
            div()
                .size_full()
                .flex()
                .flex_col()
                .child(
                    Menubar::new(
                        "bar",
                        "Application",
                        [
                            MenubarMenu::new("file", "File", file),
                            MenubarMenu::new("edit", "Edit", [MenubarItem::new("undo", "Undo")]),
                        ],
                    )
                    .on_select(move |id, _, _| chosen.borrow_mut().push(id.to_string())),
                )
                .child(button("after", "After"))
        })
    };
    let go = |harness: &mut Harness, keys: &[&'static str]| {
        for key in keys {
            harness.dispatch_key_press(window, key);
            harness.settle(window, 2);
        }
        focused(harness, window)
    };

    // behavior: Menubar.opensSubmenus
    enter(harness, window);
    assert_eq!(go(harness, &["down", "down"]), "Open recent");
    assert_eq!(says_open(harness, window, "Open recent"), Some(false));
    for key in ["right", "enter", "space"] {
        assert_eq!(go(harness, &[key]), "Weekly report", "{key} opens");
        assert_eq!(says_open(harness, window, "Open recent"), Some(true));
        assert_eq!(open_menus(harness, window), ["File", "Open recent"]);
        assert_eq!(go(harness, &["left"]), "Open recent");
    }
    assert_eq!(go(harness, &["right", "down", "right"]), "Roadmap");
    assert_eq!(go(harness, &["escape"]), "Older");
    assert_eq!(open_menus(harness, window), ["File", "Open recent"]);
    // Right goes on to the next menu where there is nothing to open.
    assert_eq!(go(harness, &["right", "right"]), "Undo");
    assert_eq!(open_menus(harness, window), ["Edit"]);
    // In a menu of the bar Left goes to the one before.
    assert_eq!(go(harness, &["left"]), "New");
    // Tab closes them all and goes on from the name.
    assert_eq!(go(harness, &["down", "right", "tab"]), "After");
    assert_eq!(open_menus(harness, window), NONE);

    // behavior: Menubar.choosesInSubmenu
    assert_eq!(
        go(
            harness,
            &[
                "shift-tab",
                "down",
                "down",
                "right",
                "down",
                "right",
                "enter"
            ]
        ),
        "File"
    );
    assert_eq!(*chosen.borrow(), ["roadmap"]);
    assert_eq!(open_menus(harness, window), NONE);

    // By the pointer: at a press, and once it rests on the row.
    for label in ["File", "Open recent", "Weekly report"] {
        let place = middle_of(harness, window, Role::MenuItem, label);
        harness.click(window, place, 1);
        harness.settle(window, 2);
    }
    assert_eq!(*chosen.borrow(), ["roadmap", "weekly"]);
    let file = middle_of(harness, window, Role::MenuItem, "File");
    harness.click(window, file, 1);
    harness.settle(window, 2);
    let recent = middle_of(harness, window, Role::MenuItem, "Open recent");
    harness.mouse_move(window, recent, false);
    harness.settle(window, 3);
    assert_eq!(open_menus(harness, window), ["File", "Open recent"]);
    harness.click(window, point(px(700.0), px(600.0)), 1);
    harness.settle(window, 2);
    assert_eq!(open_menus(harness, window), NONE);
    assert_eq!(rect(harness, window, Role::Menu, "File"), None);
    harness.close(window);
}

pub fn check(harness: &mut Harness) {
    check_keys(harness, 0);
    check_keys(harness, 200);
    check_pointer(harness);
    check_sides(harness);
    check_menubar(harness);
}
