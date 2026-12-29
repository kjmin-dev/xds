use std::time::Duration;

use acme_ui_nsh::{
    AppShell, AppShellSizeClass, Dialog, Drawer, FormWizard, FormWizardStep, HapticKind, Lightbox,
    LightboxItem, Menubar, MenubarItem, MenubarMenu, PullToRefresh, ScrollArea, ScrollOrientation,
    SortableList, SortableListItem, SwipeAction, SwipeableRow, TextField, Toolbar,
    ToolbarOrientation, Tour, TourStep, WheelOption, WheelPicker, icon_button, tour_target,
    trigger_haptic,
};
use nsh_core::scroll::fading_edges;
use nsh_core::{Command, FadingEdge, PayloadValue};
use nsh_testing::DragOptions;

use super::*;

const SECOND: Duration = Duration::from_secs(1);

/// Everything a callback was given, in order.
pub(crate) fn journal<T: Clone + Send + 'static>()
-> (Arc<Mutex<Vec<T>>>, impl Fn(T) + Clone + Send + Sync) {
    let all = Arc::new(Mutex::new(Vec::new()));
    let writer = Arc::clone(&all);
    (all, move |value| {
        writer.lock().expect("journal lock").push(value);
    })
}

pub(crate) fn told<T: Clone>(all: &Arc<Mutex<Vec<T>>>) -> Vec<T> {
    all.lock().expect("journal lock").clone()
}

fn haptics(app: &Headless) -> Vec<Haptic> {
    app.screen()
        .commands()
        .iter()
        .filter_map(|(_, command)| match command {
            Command::Haptic(haptic) => Some(*haptic),
            _ => None,
        })
        .collect()
}

pub(crate) fn at(app: &Headless, selector: &str) -> Bounds<Points> {
    let place = app.screen().layout(selector).expect(selector);
    place.expect(selector).bounds
}

fn shows(app: &Headless, selector: &str) -> bool {
    app.screen()
        .layout(selector)
        .is_ok_and(|place| place.is_some_and(|place| place.bounds.size.width.0 > 0.0))
}

/// The press of `selector`, which on a phone is a finger's.
fn finger(app: &mut Headless, selector: &str, by: (f32, f32)) {
    app.drag_and_hold(selector, point(px(by.0), px(by.1)), DragOptions::default())
        .expect(selector);
    app.drop_held().expect("the finger lifts at rest");
}

#[test]
fn each_kind_of_feedback_is_the_device_own() {
    let _guard = serial();
    let build = || {
        let feel = |name: &'static str, kind| button(name).on_press(move || trigger_haptic(kind));
        view()
            .child(feel("Tick", HapticKind::Selection))
            .child(feel("Tap", HapticKind::ImpactLight))
            .child(feel("Done", HapticKind::NotificationSuccess))
            .into_element()
    };
    for device in PHONES {
        let mut app = mount_on(device, build);
        for name in ["Tick", "Tap", "Done"] {
            app.press(&format!("text:{name}")).expect(name);
        }
        assert_eq!(
            haptics(&app),
            [
                Haptic::Selection,
                Haptic::Impact(HapticImpact::Light),
                Haptic::Notification(HapticNotification::Success),
            ],
            "{device:?}"
        );
    }
    let mut app = mount(build);
    app.press("text:Tick").expect("press");
    assert_eq!(haptics(&app), [], "a pointer feels nothing");
}

/// Goes one to seven stops into what `open` opens, and presses what has the focus there: never
/// the page behind it. `inside` tells whether it is open.
fn stays_inside(app: &mut Headless, inside: &str, behind: &Arc<Mutex<Vec<&'static str>>>) {
    for stops in 1..=7 {
        if !app.screen().shows(inside) {
            app.press_key("enter")
                .expect("open it from what the focus went back to");
            app.wait_for(&format!("text:{inside}")).expect("open");
        }
        for _ in 0..stops {
            app.press_key("tab").expect("move on");
        }
        app.press_key("enter").expect("press what has the focus");
        assert_eq!(told(behind), Vec::<&str>::new(), "{stops} stops in");
    }
}

#[test]
fn a_press_outside_closes_a_dialog_unless_it_is_told_to_stay() {
    // behavior: Dialog.staysOnPressOutside
    // behavior: Drawer.staysOnPressOutside
    let _guard = serial();
    for device in [Device::Desktop, PHONES[0], PHONES[1]] {
        for drawer in [false, true] {
            for stays in [false, true] {
                let (closed, on_close) = journal::<bool>();
                let mut app = mount_on(device, move || {
                    let on_close = on_close.clone();
                    if drawer {
                        Drawer::new("Filters")
                            .dismiss_on_press_outside(!stays)
                            .on_close(move || on_close(true))
                            .child(text("Inside"))
                            .into_element()
                    } else {
                        Dialog::new("Rename")
                            .dismiss_on_press_outside(!stays)
                            .on_close(move || on_close(true))
                            .child(text("Inside"))
                            .into_element()
                    }
                });
                let case = format!("{device:?}, drawer: {drawer}, stays: {stays}");
                let asked = usize::from(!stays);
                // On the panel it is no press outside.
                let inside = app.press("text:Inside");
                assert!(inside.is_err(), "nothing there takes a press: {case}");
                assert_eq!(told(&closed).len(), 0, "{case}");
                // A scrim that takes no press is none the harness can find to press.
                let outside = app.press_at("id:scrim", point(px(370.0), px(4.0)));
                assert_eq!(outside.is_err(), stays, "{case}: {outside:?}");
                assert_eq!(told(&closed).len(), asked, "{case}");
                match device {
                    Device::Phone(Os::Android) => app.back().expect("the back gesture"),
                    _ => app.press_key("escape").expect("leave it"),
                }
                assert_eq!(told(&closed).len(), asked + 1, "{case}");
            }
        }
    }
}

fn drawer_shell(
    on_open: impl Fn(bool) + Clone + 'static,
    on_behind: impl Fn(&'static str) + 'static,
) -> AnyElement {
    let open = signal(false);
    AppShell::new()
        .title("Workspace")
        .size_class(AppShellSizeClass::Compact)
        .sidebar(|| text("Side"))
        .drawer(|| button("Inside"))
        .drawer_open(open)
        .on_drawer_open_change(move |next| {
            on_open(next);
            open.set(next);
        })
        .child(button("Behind").on_press(move || on_behind("Behind")))
        .h(px(600.0))
        .into_element()
}

#[test]
fn an_app_shell_drawer_keeps_the_focus_and_gives_it_back() {
    let _guard = serial();
    let (opened, on_open) = journal::<bool>();
    let (behind, on_behind) = journal::<&'static str>();
    let mut app = mount(move || drawer_shell(on_open.clone(), on_behind.clone()));
    // behavior: AppShell.drawerIsModal
    app.press_key("tab").expect("the menu button");
    app.press_key("enter").expect("open it");
    app.wait_for("text:Inside").expect("the drawer is open");
    assert_eq!(told(&opened), [true]);

    app.press_key("escape").expect("leave it");
    assert!(!app.screen().shows("Inside"));
    assert_eq!(told(&opened), [true, false]);
    app.press_key("enter")
        .expect("the focus is back on the menu button");
    app.wait_for("text:Inside").expect("open again");

    app.press("id:drawer-scrim").expect("press outside");
    assert!(!app.screen().shows("Inside"));
    app.press_key("enter")
        .expect("back on the menu button again");
    app.wait_for("text:Inside").expect("open");
    stays_inside(&mut app, "Inside", &behind);

    for device in PHONES {
        let (opened, on_open) = journal::<bool>();
        let mut app = mount_on(device, move || drawer_shell(on_open.clone(), |_| {}));
        app.press("label:Navigation").expect("open it");
        app.wait_for("text:Inside").expect("the drawer is open");
        app.back().expect("the back gesture");
        assert_eq!(told(&opened), [true, false], "{device:?}");
        assert!(!app.screen().shows("Inside"));
    }
}

#[test]
fn a_compact_app_shell_without_a_tab_bar_has_its_sidebar_in_the_drawer() {
    let _guard = serial();
    let mut app = mount(|| {
        let open = signal(false);
        AppShell::new()
            .title("Workspace")
            .sidebar(|| text("Side"))
            .drawer_open(open)
            .on_drawer_open_change(move |next| open.set(next))
            .child(switch(false).label("Kept"))
            .into_element()
    });
    // behavior: AppShell.adaptsToWidth
    assert!(shows(&app, "text:Side"), "beside the page");
    assert!(!shows(&app, "label:Navigation >> role:button"));
    assert_eq!(app.screen().count("role:button[Navigation]"), Ok(0));
    app.press("text:Kept").expect("turn it on");

    app.set_viewport(Size::new(px(500.0), px(800.0)))
        .expect("narrower");
    assert!(!app.screen().shows("Side"));
    app.press("role:button[Navigation]")
        .expect("open the drawer");
    app.wait_for("text:Side").expect("in the drawer");
    let state = app.screen().accessibility_state("role:switch");
    assert_eq!(
        state.expect("the switch").checked,
        Some(nsh_core::Checked::True),
        "what the page holds is as it was"
    );
}

#[test]
fn an_app_shell_that_fills_a_phone_stays_clear_of_its_edges() {
    let _guard = serial();
    for device in PHONES {
        let mut app = mount_on(device, || {
            AppShell::new()
                .title("Workspace")
                .tab_bar(text("Tabs"))
                .child(text("Page"))
                .h(px(844.0))
                .into_element()
        });
        let before = (
            at(&app, "text:Workspace").top(),
            at(&app, "text:Tabs").bottom(),
        );
        app.set_environment("safe area", |env| {
            env.safe_area = EdgeInsets {
                top: px(47.0),
                bottom: px(34.0),
                ..EdgeInsets::default()
            };
        })
        .expect("a phone with a notch");
        let after = (
            at(&app, "text:Workspace").top(),
            at(&app, "text:Tabs").bottom(),
        );
        assert_eq!((after.0 - before.0).0, 47.0, "{device:?}");
        assert_eq!((before.1 - after.1).0, 34.0, "{device:?}");
    }
}

/// Three buttons and a switch in a toolbar between two others, each telling its name.
fn formatting(
    orientation: ToolbarOrientation,
    on: impl Fn(&'static str) + Clone + 'static,
) -> View {
    let tell = |name: &'static str| {
        let on = on.clone();
        button(name).on_press(move || on(name))
    };
    let spelling = on.clone();
    view()
        .child(tell("Before"))
        .child(
            Toolbar::new("Formatting")
                .orientation(orientation)
                .child(tell("Bold"))
                .child(tell("Locked").disabled(true))
                .child(view().child(tell("Italic")))
                .child(
                    switch(false)
                        .label("Spelling")
                        .on_change(move |_| spelling("Spelling")),
                ),
        )
        .child(tell("After"))
}

#[test]
fn a_toolbar_is_one_stop_that_the_arrows_move_in() {
    let _guard = serial();
    for (orientation, next, previous) in [
        (ToolbarOrientation::Horizontal, "right", "left"),
        (ToolbarOrientation::Vertical, "down", "up"),
    ] {
        let (pressed, on) = journal::<&'static str>();
        let mut app = mount(move || formatting(orientation, on.clone()).into_element());
        let mut focus = |key: &str| {
            app.press_key(key).expect(key);
            app.press_key("enter").expect("press what has the focus");
            told(&pressed).last().copied().expect("something has it")
        };
        // behavior: Toolbar.hasOneTabStop
        assert_eq!(focus("tab"), "Before");
        assert_eq!(focus("tab"), "Bold");
        // behavior: Toolbar.movesWithArrows
        assert_eq!(focus(next), "Italic", "past the disabled one");
        assert_eq!(focus(next), "Spelling", "a switch is one of its controls");
        assert_eq!(focus(previous), "Italic");
        assert_eq!(focus("tab"), "After", "out of it in one step");
        assert_eq!(focus("shift+tab"), "Italic", "back where it was");
        assert_eq!(focus("end"), "Spelling");
        assert_eq!(focus("home"), "Bold");
        assert_eq!(focus("shift+tab"), "Before");
    }
}

#[test]
fn a_toolbar_goes_the_way_the_page_is_read_and_leaves_a_field_its_keys() {
    let _guard = serial();
    let (pressed, on) = journal::<&'static str>();
    let mut app = mount(move || {
        set_direction(Direction::Rtl);
        formatting(ToolbarOrientation::Horizontal, on.clone()).into_element()
    });
    app.set_environment("right to left", |env| env.rtl = true)
        .expect("a page read from the right");
    app.press_key("tab").expect("Before");
    app.press_key("tab").expect("Bold");
    app.press_key("left").expect("the next one is on the left");
    app.press_key("enter").expect("press it");
    assert_eq!(told(&pressed), ["Italic"]);

    let (pressed, on) = journal::<&'static str>();
    let mut app = mount(move || {
        let on = on.clone();
        Toolbar::new("Search")
            .child(TextField::new().label("Term").placeholder("Search term"))
            .child(button("Go").on_press(move || on("Go")))
            .into_element()
    });
    app.type_text("text:Search term", "ab").expect("type in it");
    app.press_key("right").expect("the caret's own key");
    app.press_key("enter").expect("the field's own key");
    assert_eq!(told(&pressed), Vec::<&str>::new());
}

fn bar(on_select: impl Fn(String) + Clone + Send + Sync + 'static) -> AnyElement {
    Menubar::new(
        "Application",
        [
            MenubarMenu::new(
                "file",
                "File",
                [
                    MenubarItem::new("locked", "Locked").disabled(true),
                    MenubarItem::new("new", "New").shortcut("Cmd+N"),
                    MenubarItem::new("line", "Never drawn").separator(true),
                    MenubarItem::new("open", "Open"),
                    MenubarItem::new("delete", "Delete").danger(true),
                ],
            ),
            MenubarMenu::new("edit", "Edit", [MenubarItem::new("copy", "Copy")]),
            MenubarMenu::new("view", "View", [MenubarItem::new("zoom", "Zoom")]),
        ],
    )
    .on_select(move |id| on_select(id.to_string()))
    .into_element()
}

#[test]
fn a_menubar_menu_is_moved_in_with_the_keyboard() {
    let _guard = serial();
    let (chosen, on_select) = journal::<String>();
    let mut app = mount(move || bar(on_select.clone()));
    // Every way in, the keys pressed there, and what Enter then chooses.
    // behavior: Menubar.movesWithinMenu
    for (open, keys, item) in [
        ("down", vec![], "new"),
        ("enter", vec!["down"], "open"),
        ("space", vec!["down", "down", "up"], "open"),
        ("down", vec!["end"], "delete"),
        ("down", vec!["end", "home"], "new"),
    ] {
        if told(&chosen).is_empty() {
            app.press_key("tab").expect("the bar");
        }
        app.press_key(open).expect(open);
        app.wait_for("text:New").expect("the menu is open");
        for key in &keys {
            app.press_key(key).expect(key);
        }
        app.press_key("enter").expect("choose it");
        assert_eq!(
            told(&chosen).last().map(String::as_str),
            Some(item),
            "{open} {keys:?}"
        );
        assert!(!app.screen().shows("New"), "it closed");
        // behavior: Menubar.returnsFocus
        // Its name has the focus again: the next way in starts from it.
    }
    app.press_key("down").expect("open it");
    app.press_char("d").expect("type ahead");
    app.press_key("enter").expect("choose it");
    assert_eq!(told(&chosen).last().map(String::as_str), Some("delete"));

    app.press_key("down").expect("open it");
    app.wait_for("text:New").expect("open");
    assert!(!app.screen().shows("Never drawn"), "a separator is a line");
    app.press_key("escape").expect("leave it");
    assert!(!app.screen().shows("New"));
    app.press_key("down").expect("from its name again");
    app.wait_for("text:New").expect("open");
}

#[test]
fn a_menubar_moves_across_its_menus() {
    let _guard = serial();
    let (chosen, on_select) = journal::<String>();
    let mut app = mount(move || bar(on_select.clone()));
    let last = |chosen: &Arc<Mutex<Vec<String>>>| told(chosen).last().cloned().unwrap_or_default();
    // behavior: Menubar.movesAcrossMenus
    app.press_key("tab").expect("File");
    app.press_key("right").expect("Edit");
    app.press_key("down").expect("open it");
    app.press_key("enter").expect("choose its first");
    assert_eq!(last(&chosen), "copy");

    app.press_key("down").expect("Edit's menu");
    app.wait_for("text:Copy").expect("open");
    app.press_key("right").expect("its neighbor's");
    app.wait_for("text:Zoom").expect("View's is open");
    assert!(!app.screen().shows("Copy"), "and only it");
    app.press_key("enter").expect("on its first item");
    assert_eq!(last(&chosen), "zoom");

    app.press_key("down").expect("View's menu");
    app.press_key("right").expect("round to the first");
    app.wait_for("text:New").expect("File's is open");
    app.press_key("left").expect("and back");
    app.wait_for("text:Zoom").expect("View's is open");
    app.press_key("escape").expect("leave it");
    app.press_key("home").expect("the first name");
    app.press_key("down").expect("open it");
    app.wait_for("text:New").expect("File's is open");
}

#[test]
fn a_pointer_opens_a_menubar_menu_over_the_page() {
    let _guard = serial();
    let (chosen, on_select) = journal::<String>();
    let mut app = mount(move || {
        view()
            .child(bar(on_select.clone()))
            .child(button("Below"))
            .into_element()
    });
    let below = at(&app, "text:Below");
    app.press("text:File").expect("open it");
    app.wait_for("text:New").expect("open");
    assert_eq!(at(&app, "text:Below"), below, "nothing makes room for it");
    let (name, item) = (at(&app, "role:menuitem[File]"), at(&app, "text:New"));
    assert!(item.top().0 > name.bottom().0, "it hangs from its name");
    app.press("text:Locked").ok();
    assert_eq!(
        told(&chosen),
        Vec::<String>::new(),
        "a disabled one is not chosen"
    );

    app.hover("role:menuitem[Edit]")
        .expect("come to the next name");
    app.wait_for("text:Copy").expect("its menu takes over");
    assert!(!app.screen().shows("New"));
    app.press("text:Copy").expect("choose it");
    assert_eq!(told(&chosen), ["copy"]);
    assert!(!app.screen().shows("Copy"));

    app.press("text:File").expect("open it");
    app.wait_for("text:New").expect("open");
    app.press("text:Below").expect("press outside");
    assert!(!app.screen().shows("New"), "that closes it");
}

#[test]
fn a_scroll_area_fades_only_where_there_is_more() {
    let _guard = serial();
    let fade = Arc::new(Mutex::new(FadingEdge::default()));
    let writer = Arc::clone(&fade);
    let mut app = mount(|| {
        let there = signal(false);
        view()
            .child(button("Show").on_press(move || there.set(true)))
            .child(when(
                move || there.get(),
                || {
                    ScrollArea::new("Events")
                        .fade_edges(true)
                        .max_height(100.0)
                        .child(view().test_id("content").w(px(100.0)).h(px(400.0)))
                },
            ))
            .into_element()
    });
    app.observe(move |_, batch| {
        for item in &batch.items {
            if let MountItem::ScrollBehavior { behavior, .. } = item {
                *writer.lock().expect("the fade") = behavior.fading_edge;
            }
        }
    });
    app.press("text:Show").expect("show it");
    let mut faded = |by: Option<f32>| {
        if let Some(by) = by {
            app.scroll("label:Events", px(by)).expect("scroll");
        }
        let (port, content) = (at(&app, "label:Events"), at(&app, "id:content"));
        // The content's own padding is around it.
        let around = 2.0 * 8.0;
        let (start, end) = fading_edges(
            *fade.lock().expect("the fade"),
            port.size.height,
            content.size.height + px(around),
            port.top() + px(around / 2.0) - content.top(),
        );
        (start.is_visible(), end.is_visible())
    };
    // behavior: ScrollArea.fadesOverflow
    assert_eq!(faded(None), (false, true), "at its start");
    assert_eq!(faded(Some(100.0)), (true, true), "between its ends");
    assert_eq!(faded(Some(300.0)), (true, false), "at its end");
}

#[test]
fn a_scroll_area_scrolls_with_the_arrows_along_both_axes() {
    let _guard = serial();
    let mut app = mount(|| {
        ScrollArea::new("Map")
            .orientation(ScrollOrientation::Both)
            .max_height(100.0)
            .w(px(100.0))
            .child(view().w(px(400.0)).h(px(400.0)).child(text("Here")))
            .into_element()
    });
    let start = at(&app, "text:Here").origin;
    app.press_key("tab").expect("it takes the focus");
    app.press_key("down").expect("down");
    app.press_key("right").expect("right");
    app.settle();
    let sent: Vec<_> = app
        .screen()
        .commands()
        .iter()
        .filter(|(_, command)| matches!(command, Command::ScrollTo { .. }))
        .collect();
    assert_eq!(sent.len(), 2, "one along each, from {start:?}: {sent:?}");
}

fn photos() -> Vec<LightboxItem> {
    ["One", "Two", "Three"]
        .map(|alt| LightboxItem::new(alt, alt))
        .to_vec()
}

fn viewer(
    on_index: impl Fn(usize) + Clone + 'static,
    on_behind: impl Fn(&'static str) + 'static,
) -> AnyElement {
    let open = signal(false);
    view()
        .child(button("Open").on_press(move || open.set(true)))
        .child(button("Behind").on_press(move || on_behind("Behind")))
        .child(
            Lightbox::new(open, photos())
                .on_index_change(on_index)
                .on_open_change(move |next| open.set(next)),
        )
        .into_element()
}

#[test]
fn a_lightbox_turns_and_stops_at_its_ends() {
    let _guard = serial();
    let (index, on_index) = journal::<usize>();
    let mut app = mount(move || viewer(on_index.clone(), |_| {}));
    app.press("text:Open").expect("open it");
    app.wait_for("text:One").expect("the first");
    // behavior: Lightbox.navigates
    app.press_key("left")
        .expect("before the first there is none");
    app.press_key("right").expect("on");
    app.wait_for("text:Two").expect("the second");
    app.press("text:Next slide").expect("on");
    app.wait_for("text:Three").expect("the third");
    app.press_key("right")
        .expect("after the last there is none");
    app.press("text:Next slide").ok();
    assert_eq!(told(&index), [1, 2]);
    app.press("text:Previous slide").expect("back");
    app.wait_for("text:Two").expect("the second");
    assert_eq!(app.screen().count("label:Step 2 of 3"), Ok(1));

    for device in PHONES {
        let (index, on_index) = journal::<usize>();
        let mut app = mount_on(device, move || viewer(on_index.clone(), |_| {}));
        app.press("text:Open").expect("open it");
        app.wait_for("text:One").expect("the first");
        finger(&mut app, "text:One", (-120.0, 0.0));
        app.wait_for("text:Two").expect("a finger turns it");
        finger(&mut app, "text:Two", (-20.0, 0.0));
        assert_eq!(told(&index), [1], "not by a little, {device:?}");
    }
}

#[test]
fn a_lightbox_keeps_the_focus_and_gives_it_back() {
    let _guard = serial();
    let (index, on_index) = journal::<usize>();
    let (behind, on_behind) = journal::<&'static str>();
    let mut app = mount(move || viewer(on_index.clone(), on_behind.clone()));
    // behavior: Lightbox.trapsFocus
    app.press_key("tab").expect("Open");
    app.press_key("enter").expect("open it");
    app.wait_for("text:One").expect("the first");
    // Zoom, Close and Next: Previous is disabled at the first.
    app.press_key("tab").expect("Close");
    app.press_key("tab").expect("Next");
    app.press_key("enter").expect("on");
    app.press_key("enter")
        .expect("and on: the button kept the focus");
    assert_eq!(told(&index), [1, 2]);
    // At the last one Next takes no focus, and the one beside it does.
    app.press_key("enter").expect("back");
    assert_eq!(told(&index), [1, 2, 1]);
    app.press_key("escape").expect("leave it");
    assert!(!app.screen().shows("Two"));
    app.press_key("enter").expect("the focus is back on Open");
    app.wait_for("text:Two").expect("open again");
    stays_inside(&mut app, "Zoom", &behind);
}

fn setup(step: Signal<usize>, ready: Signal<bool>) -> FormWizard {
    FormWizard::new(
        "Setup",
        [
            FormWizardStep::new("a", "Basics").description("Name it."),
            FormWizardStep::new("b", "Members").optional(true),
            FormWizardStep::new("c", "Review"),
        ],
        step,
    )
    .can_advance(ready)
    .on_step_change(move |next| step.set(next))
}

#[test]
fn a_form_wizard_names_its_steps_and_keeps_the_focus_across_them() {
    let _guard = serial();
    for device in [Device::Desktop, PHONES[0], PHONES[1]] {
        let (done, on_done) = recorder::<bool>();
        let mut app = mount_on(device, move || {
            let on_done = on_done.clone();
            setup(signal(0), signal(true))
                .on_complete(move || on_done(true))
                .into_element()
        });
        assert!(app.screen().shows("Step 1 of 3"), "{device:?}");
        assert!(app.screen().shows("Optional"));
        assert_eq!(app.screen().count("label:Members, Optional"), Ok(1));
        assert_eq!(app.screen().selected("label:Basics"), Ok(true));
        if matches!(device, Device::Desktop) {
            app.press_key("tab").expect("Next: Back is disabled");
            app.press_key("enter").expect("on");
            app.press_key("enter").expect("the button kept the focus");
            assert!(app.screen().shows("Step 3 of 3"));
            app.press_key("enter").expect("it is now the last step's");
        } else {
            app.press("text:Next").expect("on");
            app.press("text:Next").expect("on");
            app.press("text:Complete").expect("finish");
            assert_eq!(
                haptics(&app),
                [Haptic::Notification(HapticNotification::Success)]
            );
        }
        assert_eq!(recorded(&done), Some(true));
    }
}

#[test]
fn a_form_wizard_goes_on_only_from_a_step_that_is_done() {
    let _guard = serial();
    let mut app = mount(|| {
        let ready = signal(false);
        view()
            .child(setup(signal(0), ready))
            .child(button("Fill in").on_press(move || ready.set(true)))
            .into_element()
    });
    assert_eq!(app.screen().enabled("role:button[Next]"), Ok(false));
    app.press("text:Fill in").expect("fill it in");
    app.press("text:Next").expect("on");
    assert!(app.screen().shows("Step 2 of 3"));
}

/// A tour of a page that scrolls: a target near the top, one far down, and one that is nowhere.
fn guided(
    on_open: impl Fn(bool) + Clone + 'static,
    on_behind: impl Fn(&'static str) + 'static,
) -> AnyElement {
    let open = signal(false);
    view()
        .flex_col()
        .h(px(600.0))
        .child(button("Start").on_press(move || open.set(true)))
        .child(button("Behind").on_press(move || on_behind("Behind")))
        .child(
            scroll()
                .label("Page")
                .flex_1()
                .child(
                    tour_target("search", text("Search"))
                        .w(px(200.0))
                        .h(px(40.0)),
                )
                .child(view().h(px(2000.0)))
                .child(tour_target("save", text("Save")).w(px(200.0)).h(px(40.0))),
        )
        .child(
            Tour::new(
                open,
                [
                    TourStep::new("a", "Find", "Look for a thing.").target("search"),
                    TourStep::new("b", "Keep", "Save the thing.").target("save"),
                    TourStep::new("c", "Lost", "It is nowhere.").target("nowhere"),
                ],
            )
            .on_open_change(move |next| {
                on_open(next);
                open.set(next);
            }),
        )
        .into_element()
}

#[test]
fn a_tour_card_is_beside_a_target_brought_into_view() {
    let _guard = serial();
    for device in [Device::Desktop, PHONES[0], PHONES[1]] {
        let mut app = mount_on(device, || guided(|_| {}, |_| {}));
        let window = match device {
            Device::Desktop => (1280.0, 800.0),
            Device::Phone(_) => (390.0, 844.0),
        };
        app.press("text:Start").expect("start it");
        app.wait_for("text:Find").expect("the first step");
        // behavior: Tour.pointsAtTarget
        for name in ["Search", "Save"] {
            app.run_for(SECOND).ok();
            app.settle();
            let (lit, card) = (at(&app, "id:tour-target"), at(&app, "role:dialog"));
            let target = at(&app, &format!("text:{name}"));
            assert!(
                lit.contains(&target.origin) && lit.size.height.0 < 60.0,
                "{name} is lit at {target:?}: {lit:?}, {device:?}"
            );
            assert!(
                !lit.intersects(&card),
                "{name}'s card is beside it: {card:?}"
            );
            assert!(
                card.left().0 >= 0.0 && card.right().0 <= window.0,
                "{card:?}"
            );
            assert!(
                card.top().0 >= 0.0 && card.bottom().0 <= window.1,
                "{card:?}"
            );
            app.press("text:Next").expect("on");
        }
        app.wait_for("text:Lost").expect("the last step");
        assert!(!shows(&app, "id:tour-target"), "nothing is lit");
        let card = at(&app, "role:dialog");
        let middle = f32::midpoint(card.left().0, card.right().0);
        assert!(
            (middle - window.0 / 2.0).abs() < 1.0,
            "in the middle: {card:?}"
        );
    }
}

#[test]
fn a_tour_takes_the_focus_with_each_step_and_gives_it_back() {
    let _guard = serial();
    let (opened, on_open) = journal::<bool>();
    let (behind, on_behind) = journal::<&'static str>();
    let mut app = mount(move || guided(on_open.clone(), on_behind.clone()));
    // behavior: Tour.movesFocus
    app.press_key("tab").expect("Start");
    app.press_key("enter").expect("start it");
    app.wait_for("text:Step 1 of 3").expect("the first step");
    app.press_key("enter")
        .expect("the card has the focus, on what goes on");
    app.wait_for("text:Step 2 of 3").expect("the second");
    app.press_key("enter").expect("and with the next step");
    app.wait_for("text:Step 3 of 3").expect("the third");
    app.press_key("escape").expect("skip it");
    assert!(!app.screen().shows("Lost"));
    assert_eq!(told(&opened), [false]);
    app.press_key("enter").expect("the focus is back on Start");
    app.wait_for("text:Step 1 of 3")
        .expect("from the first step again");
    stays_inside(&mut app, "Skip", &behind);

    for device in PHONES {
        let (opened, on_open) = journal::<bool>();
        let mut app = mount_on(device, move || guided(on_open.clone(), |_| {}));
        app.press("text:Start").expect("start it");
        app.wait_for("text:Find").expect("the first step");
        let title = app.screen().id("role:header[Find]").expect("its title");
        assert!(
            app.screen()
                .commands()
                .contains(&(title, Command::AccessibilityFocus)),
            "a screen reader starts at the step, {device:?}"
        );
        app.back().expect("the back gesture");
        assert_eq!(told(&opened), [false], "{device:?}");
        assert!(!app.screen().shows("Find"));
    }
}

fn message(on_action: impl Fn(String) + Clone + 'static, on_move: impl Fn(f32) + 'static) -> View {
    view().p(px(20.0)).child(
        SwipeableRow::new("Message")
            .leading_actions([SwipeAction::new("pin", "Pin")])
            .trailing_actions([
                SwipeAction::new("archive", "Archive"),
                SwipeAction::new("delete", "Delete").icon(tokens::Icon::Trash),
            ])
            .on_action(move |id| on_action(id.to_string()))
            .child(
                view()
                    .on_mouse_move(move |event: &MouseEvent| on_move(event.page_position.x.0))
                    .child(text("Hello")),
            ),
    )
}

#[test]
fn a_swipeable_row_follows_the_finger_and_opens_past_half_of_its_actions() {
    let _guard = serial();
    // A finger's row under a mouse, which the test can see through: it tells where the row is.
    let (seen, on_move) = recorder::<f32>();
    let mut app = mount(move || {
        set_input(Input::Touch);
        message(|_| {}, on_move.clone()).into_element()
    });
    let place = |app: &mut Headless| {
        app.settle();
        app.hover("text:Hello").expect("find the row");
        recorded(&seen).expect("it is there")
    };
    let closed = place(&mut app);
    let actions = at(&app, "role:button[Archive]").size.width.0
        + at(&app, "role:button[Delete]").size.width.0;
    // behavior: SwipeableRow.followsFinger
    finger(&mut app, "text:Hello", (-actions / 2.0 + 5.0, 0.0));
    assert_eq!(place(&mut app), closed, "less than half of them closes it");
    finger(&mut app, "text:Hello", (-actions / 2.0 - 5.0, 0.0));
    assert!(
        (closed - place(&mut app) - actions).abs() < 1.0,
        "past half opens it"
    );
    finger(&mut app, "text:Hello", (actions, 0.0));
    assert_eq!(place(&mut app), closed);
    app.drag(
        "text:Hello",
        point(px(-40.0), px(0.0)),
        DragOptions::default(),
    )
    .expect("a flick");
    assert!(
        (closed - place(&mut app) - actions).abs() < 1.0,
        "opens it too"
    );
    app.press("text:Hello").ok();
}

#[test]
fn a_swipeable_row_on_a_phone_leaves_the_page_its_scroll_and_ticks_once() {
    let _guard = serial();
    for device in PHONES {
        let mut app = mount_on(device, || {
            scroll()
                .h(px(300.0))
                .child(message(|_| {}, |_| {}))
                .child(view().h(px(900.0)))
                .into_element()
        });
        finger(&mut app, "text:Hello", (0.0, -100.0));
        assert_eq!(haptics(&app), [], "down the page it scrolls, {device:?}");
        app.scroll("text:Hello", px(-100.0)).expect("back up");
        finger(&mut app, "text:Hello", (-150.0, -200.0));
        assert_eq!(haptics(&app), [], "and more down than across it does too");
        app.scroll("text:Hello", px(-200.0)).expect("back up");
        finger(&mut app, "text:Hello", (-200.0, 0.0));
        assert_eq!(haptics(&app), [Haptic::Impact(HapticImpact::Light)]);
    }
}

#[test]
fn a_swipeable_row_offers_its_actions_without_a_swipe() {
    let _guard = serial();
    for device in PHONES {
        let (acted, on_action) = journal::<String>();
        let mut app = mount_on(device, move || {
            message(on_action.clone(), |_| {}).into_element()
        });
        // behavior: SwipeableRow.offersActionsWithoutSwipe
        for (name, id) in [("Pin", "pin"), ("Archive", "archive"), ("Delete", "delete")] {
            let button = format!("role:button[{name}]");
            assert_eq!(
                app.screen().count(&button),
                Ok(1),
                "a screen reader finds {name}"
            );
            // The row covers them from a finger, not from a screen reader.
            let action = app.screen().id(&button).expect(name);
            app.engine()
                .control()
                .dispatch_event(action, EventKind::Press, EventPayload::None);
            app.settle();
            assert_eq!(
                told(&acted).last().map(String::as_str),
                Some(id),
                "{device:?}"
            );
        }
    }
}

fn density(on_change: impl Fn(String) + Clone + 'static) -> AnyElement {
    let value = signal(SharedString::from("b"));
    view()
        .child(
            WheelPicker::new(
                "Density",
                [
                    WheelOption::new("a", "Alpha"),
                    WheelOption::new("b", "Beta"),
                    WheelOption::new("c", "Gamma").disabled(true),
                    WheelOption::new("d", "Delta"),
                ],
                value,
            )
            .on_change(move |next| {
                on_change(next.to_string());
                value.set(next);
            }),
        )
        .child(button("First").on_press(move || value.set("a".into())))
        .into_element()
}

fn picked(app: &Headless) -> Option<String> {
    let wheel = app.screen().accessibility(Some("label:Density"));
    wheel.expect("the wheel").expect("in sight").value
}

#[test]
fn a_wheel_settles_on_an_option_that_can_be_picked() {
    let _guard = serial();
    for device in PHONES {
        let (changed, on_change) = journal::<String>();
        let mut app = mount_on(device, move || density(on_change.clone()));
        let row = sizes_row(&app);
        assert_eq!(picked(&app).as_deref(), Some("Beta"));
        // behavior: WheelPicker.settlesOnOption
        finger(&mut app, "text:Beta", (0.0, -row * 0.9));
        assert_eq!(
            told(&changed),
            ["d"],
            "past the disabled one, once: {device:?}"
        );
        assert_eq!(picked(&app).as_deref(), Some("Delta"));
        finger(&mut app, "text:Delta", (0.0, row * 0.3));
        assert_eq!(told(&changed), ["d"], "back where it was is no change");
        assert!(
            haptics(&app).contains(&Haptic::Selection),
            "what passes ticks"
        );
        app.press("text:Beta").expect("tap one in sight");
        assert_eq!(told(&changed), ["d", "b"]);
    }
}

/// The height of a row of the wheel: how far apart two options are.
fn sizes_row(app: &Headless) -> f32 {
    (at(app, "text:Beta").top() - at(app, "text:Alpha").top()).0
}

#[test]
fn a_wheel_turns_to_the_value_the_app_sets() {
    let _guard = serial();
    for device in PHONES {
        let (changed, on_change) = journal::<String>();
        let mut app = mount_on(device, move || density(on_change.clone()));
        app.clear_commands();
        app.press("text:First").expect("the app sets it");
        // behavior: WheelPicker.followsValue
        assert_eq!(picked(&app).as_deref(), Some("Alpha"), "{device:?}");
        assert!(
            app.screen()
                .commands()
                .iter()
                .any(|(_, command)| matches!(command, Command::ScrollTo { .. })),
            "it turns"
        );
        assert_eq!(
            told(&changed),
            Vec::<String>::new(),
            "that is no news to the app"
        );
    }
}

#[test]
fn a_wheel_steps_with_the_keyboard_and_a_screen_reader() {
    let _guard = serial();
    let (changed, on_change) = journal::<String>();
    let mut app = mount(move || {
        set_input(Input::Touch);
        density(on_change.clone())
    });
    app.press_key("tab").expect("the wheel");
    app.press_key("down").expect("the next that can be picked");
    app.press_key("home").expect("the first");
    app.press_key("up").expect("none before it");
    assert_eq!(told(&changed), ["d", "a"]);
    let wheel = app.screen().id("label:Density").expect("the wheel");
    app.engine().control().dispatch_event(
        wheel,
        EventKind::AccessibilityAction,
        EventPayload::Map(vec![("actionName", PayloadValue::Str("increment".into()))]),
    );
    app.settle();
    assert_eq!(told(&changed), ["d", "a", "b"]);
}

fn feed(on_refresh: impl Fn(()) + Clone + 'static) -> AnyElement {
    let refreshing = signal(false);
    view()
        .flex_col()
        .h(px(400.0))
        .child(
            PullToRefresh::new(refreshing)
                .flex_1()
                .on_refresh(move || {
                    refreshing.set(true);
                    on_refresh(());
                })
                .child(text("Newest"))
                .child(view().h(px(1000.0)))
                .child(text("Oldest")),
        )
        .child(button("Done").on_press(move || refreshing.set(false)))
        .into_element()
}

#[test]
fn a_pull_refreshes_once_past_its_threshold() {
    let _guard = serial();
    for device in PHONES {
        let (refreshed, on_refresh) = journal::<()>();
        let mut app = mount_on(device, move || feed(on_refresh.clone()));
        // behavior: PullToRefresh.refreshesPastThreshold
        finger(&mut app, "text:Newest", (0.0, 40.0));
        assert_eq!(
            told(&refreshed).len(),
            0,
            "a little is only a scroll, {device:?}"
        );
        assert_eq!(haptics(&app), []);
        finger(&mut app, "text:Newest", (0.0, 300.0));
        assert_eq!(told(&refreshed).len(), 1);
        assert_eq!(
            haptics(&app),
            [Haptic::Impact(HapticImpact::Light)],
            "felt as it gets there"
        );
        finger(&mut app, "text:Newest", (0.0, 300.0));
        assert_eq!(
            told(&refreshed).len(),
            1,
            "one under way is not started again"
        );
        assert_eq!(ai::announced(&app), ["Refresh"]);
        let tree = app.screen().accessibility(None).expect("a tree");
        assert!(
            !format!("{tree:?}").contains("Progressbar"),
            "said once, not found again as a spinner"
        );

        app.press("text:Done").expect("it is done");
        finger(&mut app, "text:Newest", (0.0, -300.0));
        app.scroll("text:Oldest", px(-100.0))
            .expect("a little back up");
        assert_eq!(
            told(&refreshed).len(),
            1,
            "from further down it only scrolls"
        );
    }
}

#[test]
fn a_screen_reader_has_a_button_to_refresh() {
    let _guard = serial();
    for device in PHONES {
        let (refreshed, on_refresh) = journal::<()>();
        let mut app = mount_on(device, move || feed(on_refresh.clone()));
        assert_eq!(app.screen().count("role:button[Refresh]"), Ok(0));
        app.set_environment("screen reader", |env| env.screen_reader = true)
            .expect("turn it on");
        app.press("role:button[Refresh]").expect("refresh");
        assert_eq!(told(&refreshed).len(), 1, "{device:?}");
    }
}

fn tasks(on_reorder: impl Fn(Vec<String>) + Clone + 'static) -> AnyElement {
    let items = signal(vec![
        SortableListItem::new("a", "Alpha").description("The first"),
        SortableListItem::new("b", "Beta"),
        SortableListItem::new("c", "Gamma").disabled(true),
        SortableListItem::new("d", "Delta"),
    ]);
    SortableList::new("Tasks", items)
        .on_reorder(move |ids| {
            on_reorder(ids.iter().map(ToString::to_string).collect());
            items.update(|items| {
                items.sort_by_key(|item| ids.iter().position(|id| *id == item.id));
            });
        })
        .into_element()
}

/// Where the rows are, from the top.
fn order(app: &Headless) -> Vec<&'static str> {
    let mut rows = ["Alpha", "Beta", "Gamma", "Delta"]
        .map(|name| (at(app, &format!("text:{name}")).top().0, name));
    rows.sort_by(|a, b| a.0.total_cmp(&b.0));
    rows.map(|(_, name)| name).to_vec()
}

#[test]
fn a_row_dragged_by_its_handle_takes_its_place_among_the_others() {
    let _guard = serial();
    for device in [Device::Desktop, PHONES[0], PHONES[1]] {
        let (reordered, on_reorder) = journal::<Vec<String>>();
        let mut app = mount_on(device, move || tasks(on_reorder.clone()));
        let far = (at(&app, "text:Delta").top() - at(&app, "text:Alpha").top()).0;
        // behavior: SortableList.dragsToReorder
        app.drag_and_hold(
            "id:grip-a",
            point(px(0.0), px(far + 10.0)),
            DragOptions::default(),
        )
        .expect("drag it down");
        assert_eq!(
            told(&reordered).len(),
            0,
            "nothing is said before it is let go"
        );
        app.drop_held().expect("let go");
        // Past Gamma, which keeps its place.
        assert_eq!(told(&reordered), [["b", "d", "c", "a"]], "{device:?}");
        assert_eq!(order(&app), ["Beta", "Delta", "Gamma", "Alpha"]);
        if matches!(device, Device::Phone(_)) {
            assert!(haptics(&app).contains(&Haptic::Selection));
        }

        finger(&mut app, "id:grip-b", (0.0, 5.0));
        finger(&mut app, "id:grip-c", (0.0, 200.0));
        assert_eq!(told(&reordered).len(), 1, "neither moved");
    }
}

#[test]
fn escape_puts_a_dragged_row_back() {
    let _guard = serial();
    let (reordered, on_reorder) = journal::<Vec<String>>();
    let mut app = mount(move || tasks(on_reorder.clone()));
    app.drag_and_hold(
        "id:grip-a",
        point(px(0.0), px(120.0)),
        DragOptions::default(),
    )
    .expect("drag it down");
    app.press_key("escape").expect("think better of it");
    app.drop_held().expect("let go");
    assert_eq!(told(&reordered).len(), 0);
    assert_eq!(order(&app), ["Alpha", "Beta", "Gamma", "Delta"]);
}

#[test]
fn a_row_moves_with_its_buttons_and_keeps_the_focus() {
    let _guard = serial();
    let (reordered, on_reorder) = journal::<Vec<String>>();
    let mut app = mount(move || tasks(on_reorder.clone()));
    // behavior: SortableList.movesWithButtons
    assert_eq!(
        app.screen().enabled("role:button[Move up Alpha]"),
        Ok(false)
    );
    assert_eq!(
        app.screen().enabled("role:button[Move down Gamma]"),
        Ok(false)
    );
    app.press_key("tab").expect("Alpha's way down");
    app.press_key("enter").expect("down");
    app.press_key("enter")
        .expect("and down: the focus went with it");
    assert_eq!(
        told(&reordered),
        [["b", "a", "c", "d"], ["b", "d", "c", "a"]]
    );
    // The last has no way down, so the focus is on its way up.
    app.press_key("enter").expect("up again");
    assert_eq!(told(&reordered)[2], ["b", "a", "c", "d"]);
    assert_eq!(order(&app), ["Beta", "Alpha", "Gamma", "Delta"]);

    for device in PHONES {
        let (reordered, on_reorder) = journal::<Vec<String>>();
        let mut app = mount_on(device, move || tasks(on_reorder.clone()));
        app.press("role:button[Move up Delta]").expect("up");
        assert_eq!(told(&reordered), [["a", "d", "c", "b"]], "{device:?}");
    }
}

#[test]
fn a_long_sortable_list_scrolls_under_the_finger() {
    let _guard = serial();
    for device in PHONES {
        let mut app = mount_on(device, || {
            let items: Vec<_> = (0..20)
                .map(|at| SortableListItem::new(at.to_string(), format!("Row {at}")))
                .collect();
            scroll()
                .h(px(300.0))
                .child(SortableList::new("Rows", items))
                .into_element()
        });
        app.clear_commands();
        app.drag_and_hold(
            "id:grip-0",
            point(px(0.0), px(230.0)),
            DragOptions::default(),
        )
        .expect("to the edge of the window");
        assert!(
            app.screen()
                .commands()
                .iter()
                .any(|(_, command)| matches!(command, Command::ScrollTo { .. })),
            "the next rows come into view, {device:?}"
        );
        app.drop_held().expect("let go");
    }
}

#[test]
fn an_icon_button_stays_an_item_of_a_toolbar() {
    let _guard = serial();
    let (pressed, on) = journal::<&'static str>();
    let mut app = mount(move || {
        let on = on.clone();
        Toolbar::new("Edit")
            .child(checkbox(false).label("Wrap"))
            .child(icon_button(tokens::Icon::Copy, "Copy").on_press(move || on("Copy")))
            .into_element()
    });
    app.press_key("tab").expect("the checkbox");
    app.press_key("right").expect("the icon");
    app.press_key("enter").expect("press it");
    assert_eq!(told(&pressed), ["Copy"]);
}
