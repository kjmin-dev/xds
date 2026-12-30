//! Headless integration tests for `acme-ui-nsh` using `nsh_testing::Headless` (zero JS runtime).
//!
//! Every test says which device it runs on: the engine's own default is a phone, so a test
//! that left it would check the touch form of a component while reading as a desktop's.

use std::collections::HashMap;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};

use acme_tokens as tokens;
use acme_ui_nsh::{
    Accordion, AccordionItem, Banner, BannerTone, BottomSheet, Calendar, Collapsible, ColorPicker,
    Combobox, CountBadge, DatePicker, DateRange, DateRangePicker, DateTimePicker, DesignPreview,
    Direction, FileUpload, IconSize, Input, Labels, Menu, MenuItem, MenuTriggerMode, NaiveDate,
    NavigationRail, Popover, PreviewSection, Select, SelectOption, StatCard, StepItem, Surface,
    TabBar, TabBarItem, TabItem, Table, TableColumn, TableRow, Tabs, TimePicker, Toast, TopBar,
    TreeNode, TreeView, UploadFile, button, checkbox, color, direction, follow_system_mode, icon,
    icon_filled, init, input, labels, set_contrast, set_density, set_direction, set_input,
    set_labels, set_locale, set_mode, sizes, switch, text, token_color,
};
use nsh_core::element::Props;
use nsh_core::platform::{ColorScheme, Idiom, Os};
use nsh_core::prelude::*;
use nsh_core::{MountItem, NodeId};
use nsh_engine::{App, EngineConfig};
use nsh_testing::Headless;

/// The AI components, under a pointer and under a finger.
#[path = "headless/ai.rs"]
mod ai;
/// The calendars of the pickers, and the days and times they say and take.
#[path = "headless/calendars.rs"]
mod calendars;
/// The charts: what they place where, and what they say.
#[path = "headless/charts.rs"]
mod charts;
/// The choice fields: groups, options that cannot be chosen, their keys, clearing, and a search
/// the app makes.
#[path = "headless/choices.rs"]
mod choices;
/// The columns of a table that a person puts in order.
#[path = "headless/columns.rs"]
mod columns;
/// What a person enters in a field of a set form: a code, a number.
#[path = "headless/entry.rs"]
mod entry;
/// The shell, the bars, the overlays and what a finger moves.
#[path = "headless/layout.rs"]
mod layout;
/// What a screen reader hears of each field.
#[path = "headless/names.rs"]
mod names;
/// What the options of the contract do.
#[path = "headless/options.rs"]
mod options;
/// How far something is, and how it went.
#[path = "headless/progress.rs"]
mod progress;
/// The places of an app beside its content.
#[path = "headless/sidebar.rs"]
mod sidebar;
/// The items a menu opens from its own: beside a row, or in its place in the sheet.
#[path = "headless/submenus.rs"]
mod submenus;

type BuilderFn = Arc<dyn Fn() -> AnyElement + Send + Sync>;

/// One test at a time: they share the builder the harness mounts. A test that failed leaves
/// the lock poisoned, which says nothing about the next one.
fn serial() -> std::sync::MutexGuard<'static, ()> {
    TEST_LOCK
        .lock()
        .unwrap_or_else(std::sync::PoisonError::into_inner)
}

static TEST_LOCK: Mutex<()> = Mutex::new(());
static CURRENT_BUILDER: Mutex<Option<BuilderFn>> = Mutex::new(None);

#[derive(Clone, PartialEq, Props)]
#[expect(
    clippy::empty_structs_with_brackets,
    reason = "nsh Props derive requires braced struct syntax"
)]
struct HarnessProps {}

struct Harness;

impl Component for Harness {
    type Props = HarnessProps;
    type Event = NoEvent;

    fn view(_props: Self::Props, _cx: Scope<Self::Event>) -> impl IntoElement {
        init();
        let build = CURRENT_BUILDER
            .lock()
            .expect("builder lock")
            .clone()
            .expect("builder set");
        build()
    }
}

/// What a test runs on: a desktop's window under a pointer, or a phone under a finger.
#[derive(Debug, Clone, Copy)]
enum Device {
    Desktop,
    Phone(Os),
}

const PHONES: [Device; 2] = [Device::Phone(Os::Ios), Device::Phone(Os::Android)];

fn mount_on(device: Device, build: impl Fn() -> AnyElement + Send + Sync + 'static) -> Headless {
    start(device, None, build)
}

/// With a clock only the test moves (`run_for`), for what a component does by time.
fn mount_timed(device: Device, build: impl Fn() -> AnyElement + Send + Sync + 'static) -> Headless {
    let clock = nsh_core::time::Clock::manual(std::time::UNIX_EPOCH);
    let mut app = start(device, Some(clock), build);
    app.pause_clock().expect("the clock waits for the test");
    app
}

fn start(
    device: Device,
    clock: Option<nsh_core::time::Clock>,
    build: impl Fn() -> AnyElement + Send + Sync + 'static,
) -> Headless {
    *CURRENT_BUILDER.lock().expect("builder lock") = Some(Arc::new(build));
    // Declared as an app declares its root: in a window on a desktop, where the root alone
    // is the app's invisible host, and as the screen on a phone.
    let root = nsh_testing::windowed_root_with::<Harness>(HarnessProps::default);
    let mut config = EngineConfig::new(App::Rust(root));
    match device {
        Device::Desktop => {
            config.viewport = Size::new(Points(1280.0), Points(800.0));
            config.environment.os = Os::MacOs;
            config.environment.idiom = Idiom::Desktop;
        }
        Device::Phone(os) => {
            config.viewport = Size::new(Points(390.0), Points(844.0));
            config.environment.os = os;
            config.environment.idiom = Idiom::Phone;
        }
    }
    config.ui_sets = vec![nsh_base::registry()];
    if let Some(clock) = clock {
        config.clock = clock;
    }
    let mut app = Headless::start(config).expect("headless engine starts");
    app.settle();
    app
}

/// On a desktop, where most of the contract's components are a pointer's.
fn mount(build: impl Fn() -> AnyElement + Send + Sync + 'static) -> Headless {
    mount_on(Device::Desktop, build)
}

fn fruits() -> Vec<SelectOption> {
    vec![
        SelectOption::new("apple", "Apple"),
        SelectOption::new("banana", "Banana"),
        SelectOption::new("cherry", "Cherry"),
    ]
}

fn places() -> Vec<TabBarItem> {
    vec![
        TabBarItem::new("home", "Home", tokens::Icon::House),
        TabBarItem::new("search", "Search", tokens::Icon::Search),
        TabBarItem::new("profile", "Profile", tokens::Icon::User),
    ]
}

/// What a callback was last given, read back from the test's thread.
fn recorder<T: Clone + Send + 'static>() -> (Arc<Mutex<Option<T>>>, impl Fn(T) + Clone + Send + Sync)
{
    let last = Arc::new(Mutex::new(None));
    let writer = Arc::clone(&last);
    (last, move |value| {
        *writer.lock().expect("recorder lock") = Some(value);
    })
}

fn recorded<T: Clone>(last: &Arc<Mutex<Option<T>>>) -> Option<T> {
    last.lock().expect("recorder lock").clone()
}

#[test]
fn button_press_and_disabled() {
    let _guard = serial();
    let enabled_clicks = Arc::new(AtomicUsize::new(0));
    let disabled_clicks = Arc::new(AtomicUsize::new(0));
    let e_clicks = Arc::clone(&enabled_clicks);
    let d_clicks = Arc::clone(&disabled_clicks);

    let mut app = mount(move || {
        let e = Arc::clone(&e_clicks);
        let d = Arc::clone(&d_clicks);
        view()
            .flex_row()
            .gap(px(8.0))
            .child(button("Submit").on_press(move || {
                e.fetch_add(1, Ordering::SeqCst);
            }))
            .child(button("Locked").disabled(true).on_press(move || {
                d.fetch_add(1, Ordering::SeqCst);
            }))
            .into_element()
    });

    assert!(app.screen().shows("Submit"));
    assert!(app.screen().shows("Locked"));

    app.press("text:Submit").expect("press Submit");
    assert_eq!(enabled_clicks.load(Ordering::SeqCst), 1);

    // Disabled button must not fire callback even if targeted.
    let _ = app.press("text:Locked");
    assert_eq!(disabled_clicks.load(Ordering::SeqCst), 0);
}

#[test]
fn interactive_controls_toggle() {
    let _guard = serial();
    let switch_toggled = Arc::new(AtomicUsize::new(0));
    let check_toggled = Arc::new(AtomicUsize::new(0));
    let sw = Arc::clone(&switch_toggled);
    let ck = Arc::clone(&check_toggled);

    let mut app = mount(move || {
        let sw = Arc::clone(&sw);
        let ck = Arc::clone(&ck);
        view()
            .flex_col()
            .gap(px(12.0))
            .child(switch(false).label("Alerts").on_change(move |_| {
                sw.fetch_add(1, Ordering::SeqCst);
            }))
            .child(checkbox(false).label("Agree").on_change(move |_| {
                ck.fetch_add(1, Ordering::SeqCst);
            }))
            .child(Tabs::new(vec![
                TabItem::new("one", "First Tab", text("Body One")),
                TabItem::new("two", "Second Tab", text("Body Two")),
            ]))
            .child(Accordion::new(vec![AccordionItem::new(
                "item1",
                "Details",
                text("Accordion Body"),
            )]))
            .child(Collapsible::new("More").child(text("Collapsible Body")))
            .into_element()
    });

    assert!(app.screen().shows("First Tab"));
    assert!(app.screen().shows("Body One"));
    app.press("text:Second Tab").expect("switch tab");
    assert!(app.screen().shows("Body Two"));

    app.press("text:Details").expect("toggle accordion");
    assert!(app.screen().shows("Accordion Body"));

    app.press("text:More").expect("toggle collapsible");
    assert!(app.screen().shows("Collapsible Body"));
}

#[test]
fn reactive_theme_direction_and_labels() {
    let _guard = serial();
    let mut app = mount(|| {
        set_mode(tokens::Mode::Dark);
        set_contrast(tokens::Contrast::More);
        set_density(tokens::Density::Compact);
        set_direction(Direction::Rtl);
        assert_eq!(direction(), Direction::Rtl);

        set_locale(tokens::LabelLocale::Ko, true);
        assert_eq!(direction(), Direction::Ltr);
        let custom = Labels {
            close: SharedString::from("Dismiss now"),
            ..Labels::default()
        };
        set_labels(custom);
        assert_eq!(labels().close.as_str(), "Dismiss now");

        follow_system_mode();
        view().child(text("Theme OK")).into_element()
    });

    assert!(app.screen().shows("Theme OK"));

    // Native OS appearance switch via Environment (AdaptiveColor resolves inside platform).
    app.set_environment("dark", |env| env.color_scheme = ColorScheme::Dark)
        .expect("switch to dark");
    assert!(app.screen().shows("Theme OK"));
}

#[test]
fn parts_are_named_in_the_apps_language_and_nothing_is_said_for_the_app() {
    let _guard = serial();
    let app = mount(|| {
        set_locale(tokens::LabelLocale::Ko, false);
        view()
            .child(
                DateTimePicker::new()
                    .label("출시")
                    .value("2026-03-12T14:00")
                    .use24_hour(true),
            )
            .child(StatCard::new("방문", "120").sparkline([1.0, 3.0, 2.0]))
            .child(Select::new([SelectOption::new("a", "가")]))
            .child(Table::new([TableColumn::new("name", "이름")], []))
            .into_element()
    });
    let screen = app.screen();
    for (name, value) in [("출시 날짜", "Mar 12, 2026"), ("출시 시간", "14:00")] {
        let node = screen.accessibility(Some(&format!("role:button[{name}]")));
        let node = node.expect("one").expect("in sight");
        assert_eq!(node.value.as_deref(), Some(value), "{name}");
    }
    assert_eq!(screen.count("label:방문 추이"), Ok(1));
    assert!(screen.shows("선택…"));
    assert!(!screen.shows("No rows"));
}

#[test]
fn a_calendars_days_are_under_their_day_of_the_week() {
    let _guard = serial();
    let app = mount(|| {
        Calendar::new("Release date")
            .value(NaiveDate::from_ymd_opt(2026, 6, 15))
            .into_element()
    });
    let screen = app.screen();
    let left = |text: &str| {
        let id = screen.id(&format!("text:{text}")).expect("the text");
        let node = screen.layout_nodes().into_iter().find(|node| node.id == id);
        let bounds = node.expect("its place").bounds;
        bounds.origin.x.0 + bounds.size.width.0 / 2.0
    };
    // The 15th of June 2026 is a Monday, and the 21st a Sunday.
    for (name, day) in [("Mon", "15"), ("Wed", "17"), ("Sun", "21")] {
        assert!((left(name) - left(day)).abs() < 1.0, "{name} over {day}");
    }
}

#[test]
fn virtualized_table_bounds_mounted_nodes() {
    let _guard = serial();
    let app = mount(|| {
        let rows: Vec<TableRow> = (0..1_000)
            .map(|i| {
                TableRow::new(
                    format!("row-{i}"),
                    vec![
                        SharedString::from(format!("Item {i}")),
                        SharedString::from(format!("Group {}", i % 10)),
                    ],
                )
            })
            .collect();
        Table::new(
            vec![
                TableColumn::new("name", "Name"),
                TableColumn::new("group", "Group"),
            ],
            rows,
        )
        .into_element()
    });

    let mounted = app.screen().layout_nodes().len();
    assert!(
        mounted < 400,
        "expected virtualized Table with 1,000 rows to mount << 1,000 nodes, got {mounted}"
    );
}

#[test]
fn design_preview_mounts_in_light_and_dark() {
    let _guard = serial();
    let mut app = mount(|| DesignPreview::new().into_element());
    assert!(app.screen().shows("Acme Design Preview (NSH)"));

    app.set_environment("dark", |env| env.color_scheme = ColorScheme::Dark)
        .expect("switch preview to dark");
    assert!(app.screen().shows("Acme Design Preview (NSH)"));
}

#[test]
fn the_input_follows_the_platform_and_the_sizes_follow_the_input() {
    let _guard = serial();
    let probe = || {
        let report = format!("{:?} control={}", input(), sizes().control_md);
        view().child(text(report)).into_element()
    };
    let theme = &tokens::DEFAULT_THEME;

    let app = mount_on(Device::Desktop, probe);
    assert!(
        app.screen()
            .shows(&format!("Pointer control={}", theme.pointer.control_md)),
        "{:?}",
        app.screen().texts()
    );
    drop(app);

    for phone in PHONES {
        let app = mount_on(phone, probe);
        assert!(
            app.screen()
                .shows(&format!("Touch control={}", theme.touch.control_md)),
            "{phone:?}: {:?}",
            app.screen().texts()
        );
    }

    // An app pins the input whatever the platform: a kiosk's touch screen on a desktop OS.
    let app = mount_on(Device::Desktop, || {
        set_input(Input::Touch);
        view().child(text(format!("{:?}", input()))).into_element()
    });
    assert!(app.screen().shows("Touch"));
}

#[test]
fn design_preview_takes_the_form_of_the_device() {
    let _guard = serial();
    let mut app = mount(|| DesignPreview::new().into_element());
    assert!(app.screen().shows("Pointer · 70 components"));
    assert!(app.screen().shows("Open Drawer"));
    assert!(!app.screen().shows("Touch navigation"));
    // The switch makes the sections again in the other form, on the same machine.
    app.press("text:Pointer / Touch").expect("switch the input");
    assert!(app.screen().shows("Touch · 66 components"));
    assert!(app.screen().shows("Touch navigation"));
    assert!(!app.screen().shows("Open Drawer"));
    drop(app);

    for phone in PHONES {
        let mut app = mount_on(phone, || DesignPreview::new().into_element());
        assert!(app.screen().shows("Touch · 66 components"), "{phone:?}");
        assert!(app.screen().shows("Touch navigation"), "{phone:?}");
        assert!(!app.screen().shows("Open Drawer"), "{phone:?}");

        // The pointer form on a phone's width: its switches wrap inside the screen.
        app.press("text:Pointer / Touch").expect("switch the input");
        assert!(app.screen().shows("Pointer · 70 components"), "{phone:?}");
        let screen = app.screen();
        let id = screen.id("text:Reset Theme").expect("the last switch");
        let node = screen.layout_nodes().into_iter().find(|node| node.id == id);
        let bounds = node.expect("its place").bounds;
        let right = bounds.origin.x.0 + bounds.size.width.0;
        assert!(right <= 390.0, "{phone:?}: the switches end at {right}");
    }
}

#[test]
fn top_bar_names_the_place_and_goes_back() {
    let _guard = serial();
    let backs = Arc::new(AtomicUsize::new(0));
    let counted = Arc::clone(&backs);
    let mut app = mount_on(Device::Phone(Os::Ios), move || {
        let counted = Arc::clone(&counted);
        view()
            .child(
                TopBar::new("Inbox")
                    .trailing(text("Edit"))
                    .on_back(move || {
                        counted.fetch_add(1, Ordering::SeqCst);
                    }),
            )
            .child(TopBar::new("Glass").surface(Surface::Glass))
            .into_element()
    });
    assert!(app.screen().shows("Inbox"));
    assert!(app.screen().shows("Edit"));
    // The back button has no text: the labels name it.
    app.press("label:Back").expect("press back");
    assert_eq!(backs.load(Ordering::SeqCst), 1);
}

#[test]
fn tab_bar_and_rail_switch_between_places() {
    let _guard = serial();
    let (bar_value, on_bar) = recorder::<String>();
    let (rail_value, on_rail) = recorder::<String>();
    let mut app = mount_on(Device::Phone(Os::Android), move || {
        let on_bar = on_bar.clone();
        let on_rail = on_rail.clone();
        view()
            .flex_col()
            .child(
                TabBar::new(places(), "home")
                    .label("Main places")
                    .on_change(move |value| on_bar(value.to_string())),
            )
            .child(
                view().h(px(480.0)).child(
                    NavigationRail::new(places(), "home")
                        .label("Sections")
                        .header(text("Brand"))
                        .footer(text("Account"))
                        .on_change(move |value| on_rail(value.to_string())),
                ),
            )
            .into_element()
    });
    assert!(app.screen().shows("Brand"));
    assert!(app.screen().shows("Account"));

    app.press("role:tablist[Main places] >> text:Search")
        .expect("press a tab");
    assert_eq!(recorded(&bar_value).as_deref(), Some("search"));
    // The place it is on already is not a change.
    *bar_value.lock().expect("recorder lock") = None;
    app.press("role:tablist[Main places] >> text:Search")
        .expect("press the tab again");
    assert_eq!(recorded(&bar_value), None);

    app.press("role:tablist[Sections] >> text:Profile")
        .expect("press a destination");
    assert_eq!(recorded(&rail_value).as_deref(), Some("profile"));
}

#[test]
fn bottom_sheet_opens_and_closes_with_its_signal() {
    let _guard = serial();
    let closes = Arc::new(AtomicUsize::new(0));
    let counted = Arc::clone(&closes);
    let mut app = mount_on(Device::Phone(Os::Ios), move || {
        let counted = Arc::clone(&counted);
        let open = signal(false);
        view()
            .child(button("Share").on_press(move || open.set(true)))
            .child(
                BottomSheet::new()
                    .open(move || open.get())
                    .title("Share with")
                    .close_label("Close sharing")
                    .on_close(move || {
                        counted.fetch_add(1, Ordering::SeqCst);
                        open.set(false);
                    })
                    .child(text("Copy link")),
            )
            .into_element()
    });
    assert!(!app.screen().shows("Copy link"));

    app.press("text:Share").expect("open the sheet");
    app.wait_for("text:Copy link").expect("the sheet shows");
    assert!(app.screen().shows("Share with"));

    // The handle is the control a screen reader closes it with.
    app.press("label:Close sharing").expect("press the handle");
    app.wait_for_gone("text:Copy link", std::time::Duration::from_secs(2))
        .expect("the sheet goes");
    assert_eq!(closes.load(Ordering::SeqCst), 1);

    // It opens again with what it held, and Back closes it as the handle does.
    app.press("text:Share").expect("open it again");
    app.wait_for("text:Copy link")
        .expect("the sheet shows again");
    app.back().expect("back closes the sheet");
    app.wait_for_gone("text:Copy link", std::time::Duration::from_secs(2))
        .expect("the sheet goes again");
    assert_eq!(closes.load(Ordering::SeqCst), 2);
}

#[test]
fn select_opens_under_its_field_for_a_pointer_and_in_a_sheet_for_a_finger() {
    let _guard = serial();
    for device in [
        Device::Desktop,
        Device::Phone(Os::Ios),
        Device::Phone(Os::Android),
    ] {
        let (chosen, on_change) = recorder::<String>();
        let mut app = mount_on(device, move || {
            let on_change = on_change.clone();
            Select::new(fruits())
                .label("Fruit")
                .placeholder("Pick one")
                .on_change(move |value| on_change(value.to_string()))
                .into_element()
        });
        assert!(app.screen().shows("Pick one"), "{device:?}");
        assert!(!app.screen().shows("Banana"), "{device:?}");

        app.press("text:Pick one").expect("open the options");
        app.wait_for("text:Banana").expect("the options show");
        // The sheet is titled with the label, which the field already shows above itself.
        let titles = app
            .screen()
            .texts()
            .iter()
            .filter(|shown| **shown == "Fruit")
            .count();
        assert_eq!(
            titles,
            if matches!(device, Device::Desktop) {
                1
            } else {
                2
            },
            "{device:?}"
        );

        app.press("text:Banana").expect("choose an option");
        assert_eq!(recorded(&chosen).as_deref(), Some("banana"), "{device:?}");
        app.wait_for_gone("text:Cherry", std::time::Duration::from_secs(2))
            .expect("a single choice closes it");
        assert!(
            app.screen().shows("Banana"),
            "{device:?}: the field shows the choice"
        );
    }
}

#[test]
fn time_picker_lists_its_times_in_a_sheet_on_touch() {
    let _guard = serial();
    let (chosen, on_change) = recorder::<String>();
    let mut app = mount_on(Device::Phone(Os::Ios), move || {
        let on_change = on_change.clone();
        TimePicker::new()
            .label("Starts")
            .min("09:00")
            .max("10:00")
            .step(30)
            .on_change(move |value| on_change(value.to_string()))
            .into_element()
    });
    app.press("text:HH:MM").expect("open the times");
    app.wait_for("text:9:30 AM").expect("the times show");
    app.press("text:9:30 AM").expect("choose a time");
    assert_eq!(recorded(&chosen).as_deref(), Some("09:30"));
}

#[test]
fn date_time_picker_keeps_room_for_its_date_beside_its_time() {
    let _guard = serial();
    for device in [Device::Desktop, Device::Phone(Os::Ios)] {
        let app = mount_on(device, || {
            DateTimePicker::new()
                .label("Release slot")
                .value("2026-06-15T14:00")
                .into_element()
        });
        let screen = app.screen();
        let left = |text: &str| {
            let id = screen.id(&format!("text:{text}")).expect("the text");
            let node = screen.layout_nodes().into_iter().find(|node| node.id == id);
            node.expect("its place").bounds.origin.x.0
        };
        let date = screen
            .texts()
            .into_iter()
            .find(|text| text.contains("2026"))
            .expect("the date in its field")
            .to_owned();
        // The date's field takes the row the time's leaves: on a phone's width it was once
        // squeezed to nothing, with the time's field over the whole row.
        let room = left("2:00 PM") - left(&date);
        assert!(room > 150.0, "{device:?}: {room} points for the date");
    }
}

#[test]
fn combobox_narrows_its_options_as_text_is_typed() {
    let _guard = serial();
    for device in [Device::Desktop, Device::Phone(Os::Ios)] {
        let (chosen, on_change) = recorder::<String>();
        let touch = matches!(device, Device::Phone(_));
        let mut app = mount_on(device, move || {
            let on_change = on_change.clone();
            Combobox::new(fruits())
                .label("Fruit")
                .placeholder("Search fruit")
                .on_change(move |value| on_change(value.to_string()))
                .into_element()
        });
        if touch {
            // Closed, it looks like a Select: a press opens the sheet and its search field.
            app.press("text:Search fruit").expect("open the sheet");
            app.wait_for("text:Cherry").expect("the options show");
        }
        app.type_text("text:Search fruit", "an")
            .expect("type in the search field");
        app.wait_for_gone("text:Cherry", std::time::Duration::from_secs(2))
            .expect("what does not match goes");
        assert!(app.screen().shows("Banana"), "{device:?}");

        app.press("text:Banana").expect("choose what is left");
        assert_eq!(recorded(&chosen).as_deref(), Some("banana"), "{device:?}");
    }
}

#[test]
fn menu_is_a_sheet_of_full_rows_on_touch() {
    let _guard = serial();
    let renames = Arc::new(AtomicUsize::new(0));
    let counted = Arc::clone(&renames);
    let mut app = mount_on(Device::Phone(Os::Android), move || {
        let counted = Arc::clone(&counted);
        view()
            .flex_col()
            .child(
                Menu::new(button("Actions"))
                    .label("File actions")
                    .item(MenuItem::new("Rename").shortcut("F2").on_select(move || {
                        counted.fetch_add(1, Ordering::SeqCst);
                    }))
                    .separator()
                    .item(MenuItem::new("Delete").danger(true)),
            )
            .child(
                Menu::new(text("Row"))
                    .trigger_mode(MenuTriggerMode::Context)
                    .item(MenuItem::new("Archive")),
            )
            .into_element()
    });
    assert!(!app.screen().shows("Rename"));

    app.press("text:Actions").expect("open the menu");
    app.wait_for("text:Rename").expect("the menu shows");
    assert!(
        app.screen().shows("File actions"),
        "the sheet is titled with the label"
    );
    assert!(!app.screen().shows("F2"), "a shortcut is a keyboard's");
    app.press("text:Rename").expect("choose an item");
    assert_eq!(renames.load(Ordering::SeqCst), 1);
    app.wait_for_gone("text:Delete", std::time::Duration::from_secs(2))
        .expect("choosing closes the sheet");

    // A context menu opens on a long press: a press finds nothing there that takes one.
    assert!(app.press("text:Row").is_err());
    assert!(!app.screen().shows("Archive"));
    app.long_press("text:Row").expect("hold the row");
    app.wait_for("text:Archive")
        .expect("the context menu shows");
}

#[test]
fn popover_is_a_sheet_on_touch_and_tells_the_app_as_it_opens() {
    let _guard = serial();
    let (state, on_open_change) = recorder::<bool>();
    let mut app = mount_on(Device::Phone(Os::Ios), move || {
        let on_open_change = on_open_change.clone();
        Popover::new(button("Details"))
            .title("About this file")
            .on_open_change(on_open_change)
            .child(text("Edited yesterday"))
            .into_element()
    });
    assert!(!app.screen().shows("Edited yesterday"));
    app.press("text:Details").expect("open the popover");
    app.wait_for("text:Edited yesterday")
        .expect("its content shows");
    assert!(app.screen().shows("About this file"));
    assert_eq!(recorded(&state), Some(true));

    app.back().expect("back closes it");
    app.wait_for_gone("text:Edited yesterday", std::time::Duration::from_secs(2))
        .expect("the sheet goes");
    assert_eq!(recorded(&state), Some(false));
}

#[test]
fn date_range_sheet_keeps_a_range_and_drops_a_start_without_an_end() {
    let _guard = serial();
    let day = |day| NaiveDate::from_ymd_opt(2026, 3, day).expect("a day of March");
    let (range, on_change) = recorder::<Option<(NaiveDate, NaiveDate)>>();
    let mut app = mount_on(Device::Phone(Os::Ios), move || {
        let on_change = on_change.clone();
        DateRangePicker::new()
            .label("Stay")
            .value(Some(DateRange {
                start: day(3),
                end: day(5),
            }))
            .min(day(1))
            .max(day(31))
            .max_length(7)
            .done_label("Apply")
            .on_change(move |range| on_change(range.map(|range| (range.start, range.end))))
            .into_element()
    });
    assert!(app.screen().shows("Mar 3, 2026 – Mar 5, 2026"));

    app.press("text:Mar 3, 2026 – Mar 5, 2026")
        .expect("open the sheet");
    app.wait_for("text:Apply").expect("the sheet shows");
    assert!(
        app.screen().shows("March 2026"),
        "the month of the range is in view"
    );

    // A press starts a range, and the second ends it: the sheet stays to show it.
    app.press("text:10").expect("press the start");
    assert_eq!(recorded(&range), None, "a start alone is not a range");
    app.press("text:12").expect("press the end");
    assert_eq!(recorded(&range), Some(Some((day(10), day(12)))));
    assert!(app.screen().shows("Apply"));

    // A start without an end goes with the sheet, and the field keeps the last range.
    app.press("text:20").expect("start another range");
    app.press("text:Apply").expect("close with Done");
    app.wait_for_gone("text:Apply", std::time::Duration::from_secs(2))
        .expect("the sheet goes");
    assert!(app.screen().shows("Mar 10, 2026 – Mar 12, 2026"));
}

#[test]
fn color_picker_keeps_its_controls_in_a_sheet_on_touch() {
    let _guard = serial();
    let (color, on_change) = recorder::<String>();
    let mut app = mount_on(Device::Phone(Os::Android), move || {
        let on_change = on_change.clone();
        ColorPicker::new("#4f46e5")
            .label("Accent")
            .swatches(["#0ea5e9", "#22c55e"])
            .on_change(move |value| on_change(value.to_string()))
            .into_element()
    });
    // The field shows the value; its swatches are in the sheet.
    assert!(app.screen().shows("#4f46e5"));
    assert!(
        app.press("label:#22c55e").is_err(),
        "no swatch before the sheet opens"
    );

    app.press("text:#4f46e5").expect("open the sheet");
    app.wait_for("label:#22c55e").expect("the swatches show");
    app.press("label:#22c55e").expect("press a swatch");
    assert_eq!(recorded(&color).as_deref(), Some("#22c55e"));
}

#[test]
fn file_upload_lists_what_its_picker_gives() {
    let _guard = serial();
    for device in [Device::Desktop, Device::Phone(Os::Ios)] {
        let (files, on_files_change) = recorder::<Vec<String>>();
        let mut app = mount_on(device, move || {
            let on_files_change = on_files_change.clone();
            FileUpload::new()
                .label("Attachments")
                .multiple(true)
                .max_file_size(1_000)
                .on_pick(|add| {
                    add(vec![
                        UploadFile::new("notes.txt", 120),
                        UploadFile::new("video.mov", 5_000),
                    ]);
                })
                .on_files_change(move |files| {
                    on_files_change(files.iter().map(|file| file.name.to_string()).collect());
                })
                .into_element()
        });
        // A zone to drop files on is a pointer's; a finger gets the picker's button alone.
        assert_eq!(
            app.screen().shows("Drop files here"),
            matches!(device, Device::Desktop),
            "{device:?}"
        );

        app.press("text:Choose files")
            .expect("press the picker's button");
        app.wait_for("text:notes.txt")
            .expect("the picked file is listed");
        assert!(
            !app.screen().shows("video.mov"),
            "a file over the size limit is left out"
        );
        assert_eq!(
            recorded(&files),
            Some(vec!["notes.txt".to_owned()]),
            "{device:?}"
        );
    }
}

#[test]
fn file_upload_asks_the_system_picker_without_one_of_its_own() {
    let _guard = serial();
    let mut app = mount_on(Device::Phone(Os::Ios), || {
        FileUpload::new().accept(".pdf").into_element()
    });
    app.answer_picks_myself();
    app.press("text:Choose files")
        .expect("press the picker's button");
    let pick = app.pending_pick().expect("the system's picker was asked");
    assert!(
        matches!(pick, nsh_core::picker::Pick::Files(ref request) if request.limit == 1),
        "{pick:?}"
    );
}

#[test]
fn menu_and_popover_open_from_a_button_under_a_pointer() {
    let _guard = serial();
    let renames = Arc::new(AtomicUsize::new(0));
    let counted = Arc::clone(&renames);
    let mut app = mount(move || {
        let counted = Arc::clone(&counted);
        view()
            .flex_col()
            .child(Menu::new(button("Actions")).item(
                MenuItem::new("Rename").shortcut("F2").on_select(move || {
                    counted.fetch_add(1, Ordering::SeqCst);
                }),
            ))
            .child(Popover::new(button("Details")).child(text("Edited yesterday")))
            .into_element()
    });
    // A button hears its own presses and passes none on, so the trigger takes them itself.
    app.press("text:Actions").expect("press the menu's button");
    app.wait_for("text:Rename").expect("the menu shows");
    assert!(
        app.screen().shows("F2"),
        "a popup's rows show their shortcuts"
    );
    app.press("text:Rename").expect("choose an item");
    assert_eq!(renames.load(Ordering::SeqCst), 1);

    app.press("text:Details")
        .expect("press the popover's button");
    app.wait_for("text:Edited yesterday")
        .expect("the popover shows");
}

#[test]
fn app_style_overrides_component_defaults() {
    let _guard = serial();
    let app = mount(|| {
        view()
            .flex_col()
            .items_start()
            .gap(px(8.0))
            .child(
                view()
                    .test_id("custom-select")
                    .child(Select::new(fruits()).label("Fruit").w(px(220.0))),
            )
            .child(
                view()
                    .test_id("custom-date")
                    .child(DatePicker::new().w(px(200.0))),
            )
            .child(
                view()
                    .test_id("custom-button")
                    .child(button("Save").w(px(260.0))),
            )
            .child(text("Default tone"))
            .child(text("Accent override").text_color(token_color(|c| c.text_accent)))
            .into_element()
    });

    let select_w = app
        .screen()
        .layout("id:custom-select")
        .expect("select layout")
        .expect("select bounds")
        .bounds
        .size
        .width
        .0;
    assert!(
        (select_w - 220.0).abs() < 1.0,
        "Select width should follow app style (220), got {select_w}"
    );

    let date_w = app
        .screen()
        .layout("id:custom-date")
        .expect("date layout")
        .expect("date bounds")
        .bounds
        .size
        .width
        .0;
    assert!(
        (date_w - 200.0).abs() < 1.0,
        "DatePicker width should follow app style (200), got {date_w}"
    );

    let button_w = app
        .screen()
        .layout("id:custom-button")
        .expect("button layout")
        .expect("button bounds")
        .bounds
        .size
        .width
        .0;
    assert!(
        (button_w - 260.0).abs() < 1.0,
        "Button width should follow app style (260), got {button_w}"
    );

    let default_color = app
        .screen()
        .span_style("text:Default tone")
        .expect("default text style")
        .color;
    let accent_color = app
        .screen()
        .span_style("text:Accent override")
        .expect("accent text style")
        .color;
    assert_ne!(
        default_color, accent_color,
        "Text::text_color must override the default tone color"
    );
}

#[test]
fn icon_uses_adaptive_primary_color_and_supports_override_and_all_sizes() {
    let _guard = serial();
    let mut app = mount(|| {
        // Standalone icons with no ancestor text_color, plus explicit overrides and xs/xl sizes.
        view()
            .flex_row()
            .gap(px(8.0))
            .child(icon(tokens::Icon::Sparkles).label("Standalone"))
            .child(
                icon(tokens::Icon::Sparkles)
                    .icon_size(IconSize::Xs)
                    .label("Tiny"),
            )
            .child(
                icon(tokens::Icon::Sparkles)
                    .icon_size(IconSize::Xl)
                    .label("Huge"),
            )
            .child(
                icon_filled(tokens::Icon::Heart)
                    .color(token_color(|c| c.text_accent))
                    .label("Colored"),
            )
            .child(
                icon(tokens::Icon::Check)
                    .text_color(token_color(|c| c.status_success))
                    .label("Styled"),
            )
            .into_element()
    });

    let xs_w = app
        .screen()
        .layout("label:Tiny")
        .expect("xs icon layout")
        .expect("xs icon bounds")
        .bounds
        .size
        .width
        .0;
    let xl_w = app
        .screen()
        .layout("label:Huge")
        .expect("xl icon layout")
        .expect("xl icon bounds")
        .bounds
        .size
        .width
        .0;
    assert!(
        (xs_w - 12.0).abs() < 0.5,
        "IconSize::Xs expected 12, got {xs_w}"
    );
    assert!(
        (xl_w - 32.0).abs() < 0.5,
        "IconSize::Xl expected 32, got {xl_w}"
    );

    let strokes: Arc<Mutex<Vec<nsh_core::Color>>> = Arc::new(Mutex::new(Vec::new()));
    let captured = Arc::clone(&strokes);
    app.observe(move |_, batch| {
        for item in &batch.items {
            if let MountItem::Canvas { drawing, .. } = item {
                for op in &drawing.ops {
                    if let nsh_core::canvas::CanvasOp::StrokeStyle(
                        nsh_core::canvas::Paint::Color(c),
                    ) = *op
                    {
                        captured.lock().expect("stroke lock").push(c);
                    }
                }
            }
        }
    });

    // Switching OS appearance to dark must repaint the standalone icon in dark text_primary
    // (a light color, never Color::BLACK).
    app.set_environment("dark", |env| env.color_scheme = ColorScheme::Dark)
        .expect("switch to dark mode");

    let dark_primary = tokens::DEFAULT_THEME.dark.text_primary;
    let dark_primary_packed = Rgba {
        r: f32::from(dark_primary.r) / 255.0,
        g: f32::from(dark_primary.g) / 255.0,
        b: f32::from(dark_primary.b) / 255.0,
        a: dark_primary.a,
    }
    .to_packed();
    let seen = strokes.lock().expect("stroke lock");
    assert!(
        seen.contains(&dark_primary_packed),
        "standalone Icon must repaint in dark text_primary ({dark_primary_packed:?}), saw {seen:?}"
    );
}

#[test]
fn banner_and_toast_use_semantic_status_and_alert_roles() {
    let _guard = serial();
    let app = mount(|| {
        view()
            .flex_col()
            .gap(px(8.0))
            .child(Banner::new("Heads up").tone(BannerTone::Info))
            .child(Banner::new("Saved").tone(BannerTone::Success))
            .child(Banner::new("Check input").tone(BannerTone::Warning))
            .child(Banner::new("Failed").tone(BannerTone::Danger))
            .child(Toast::new("Copied link"))
            .into_element()
    });

    // Info banner, Success banner, and Toast expose `status`; Warning and Danger stay `alert`.
    assert_eq!(app.screen().count("role:status").expect("status count"), 3);
    assert_eq!(app.screen().count("role:alert").expect("alert count"), 2);
}

#[test]
fn glass_surface_uses_native_glass_effect_and_falls_back_at_more_contrast() {
    let _guard = serial();
    let mut app = mount(|| {
        set_contrast(tokens::Contrast::Standard);
        view()
            .flex_col()
            .gap(px(8.0))
            .child(button("Toggle Contrast").on_press(|| {
                let next = match acme_ui_nsh::contrast() {
                    tokens::Contrast::Standard => tokens::Contrast::More,
                    tokens::Contrast::More => tokens::Contrast::Standard,
                };
                set_contrast(next);
            }))
            .child(dynamic(|| {
                // Rebuild when contrast changes, as DesignPreview does.
                let _ = acme_ui_nsh::contrast();
                TopBar::new("Glass").surface(Surface::Glass).into_element()
            }))
            .into_element()
    });

    let glass_effects: Arc<Mutex<Vec<nsh_core::GlassEffect>>> = Arc::new(Mutex::new(Vec::new()));
    let captured = Arc::clone(&glass_effects);
    app.observe(move |_, batch| {
        for item in &batch.items {
            if let MountItem::ViewStyle { style, .. } = item {
                captured
                    .lock()
                    .expect("glass lock")
                    .push(style.glass_effect);
            }
        }
    });

    app.press("text:Toggle Contrast")
        .expect("switch to more contrast");
    let more_effects = glass_effects.lock().expect("glass lock").clone();
    assert!(
        !more_effects.contains(&nsh_core::GlassEffect::Regular),
        "more contrast must fall back to opaque surface without GlassEffect::Regular, saw {more_effects:?}"
    );

    glass_effects.lock().expect("glass lock").clear();
    app.press("text:Toggle Contrast")
        .expect("switch back to standard contrast");
    let standard_effects = glass_effects.lock().expect("glass lock").clone();
    assert!(
        standard_effects.contains(&nsh_core::GlassEffect::Regular),
        "standard contrast glass surface must emit GlassEffect::Regular, saw {standard_effects:?}"
    );
}

#[test]
fn rtl_direction_flips_layout_and_logical_insets() {
    let _guard = serial();
    let mut app = mount(|| {
        set_direction(Direction::Ltr);
        view()
            .w(px(320.0))
            .flex_col()
            .gap(px(12.0))
            .direction(move || direction().layout_direction())
            .child(button("Flip Dir").on_press(|| {
                let next = match direction() {
                    Direction::Ltr => Direction::Rtl,
                    Direction::Rtl => Direction::Ltr,
                };
                set_direction(next);
            }))
            .child(
                view().w(px(200.0)).flex_row().child(
                    CountBadge::new(3)
                        .label("Unread")
                        .child(view().w(px(40.0)).h(px(40.0)).label("Anchor")),
                ),
            )
            .into_element()
    });

    let ltr_anchor_x = app
        .screen()
        .layout("label:Anchor")
        .expect("ltr anchor")
        .expect("ltr anchor bounds")
        .bounds
        .origin
        .x
        .0;
    let ltr_badge_x = app
        .screen()
        .layout("label:Unread")
        .expect("ltr badge")
        .expect("ltr badge bounds")
        .bounds
        .origin
        .x
        .0;
    assert!(
        ltr_badge_x > ltr_anchor_x,
        "in LTR the trailing CountBadge ({ltr_badge_x}) should sit past the anchor origin ({ltr_anchor_x})"
    );

    app.press("text:Flip Dir").expect("switch to RTL");
    let rtl_anchor_x = app
        .screen()
        .layout("label:Anchor")
        .expect("rtl anchor")
        .expect("rtl anchor bounds")
        .bounds
        .origin
        .x
        .0;
    let rtl_badge_x = app
        .screen()
        .layout("label:Unread")
        .expect("rtl badge")
        .expect("rtl badge bounds")
        .bounds
        .origin
        .x
        .0;
    assert!(
        rtl_badge_x < rtl_anchor_x,
        "in RTL the logical end CountBadge ({rtl_badge_x}) should sit before the anchor origin ({rtl_anchor_x})"
    );
}

/// The background each view was last drawn with, from here on.
fn backgrounds(app: &mut Headless) -> Arc<Mutex<HashMap<NodeId, nsh_core::Color>>> {
    let drawn = Arc::new(Mutex::new(HashMap::new()));
    let into = Arc::clone(&drawn);
    app.observe(move |_, batch| {
        let mut drawn = into.lock().expect("backgrounds lock");
        for item in &batch.items {
            if let MountItem::ViewStyle { id, style } = item {
                drawn.insert(*id, style.background_color);
            }
        }
    });
    drawn
}

/// A mode the app pins shows on what is mounted, whether or not the view that read the color
/// is made again: the preview's own background, and a branch of `when`, which is made once.
#[test]
fn a_pinned_mode_repaints_views_that_are_not_made_again() {
    let _guard = serial();
    let mut app = mount(|| {
        view()
            .flex_1()
            .child(when(
                || true,
                || {
                    view()
                        .bg(token_color(|c| c.background_base))
                        .child(text("In a branch"))
                },
            ))
            .child(DesignPreview::new().section(PreviewSection::Touch))
            .into_element()
    });
    let drawn = backgrounds(&mut app);
    let packed = |token| nsh_core::Color::from(color(token));
    let (light, dark) = (&tokens::DEFAULT_THEME.light, &tokens::DEFAULT_THEME.dark);
    let branch = app.screen().id("text:In a branch").expect("the branch");
    let toolbar = app.screen().id("text:Reset Theme").expect("the toolbar");
    for (press, colors) in [
        ("text:Light / Dark", dark),
        ("text:Light / Dark", light),
        ("text:Light / Dark", dark),
        ("text:System", light),
    ] {
        app.press(press).expect("press a switch");
        let base = packed(colors.background_base);
        let count = drawn
            .lock()
            .expect("backgrounds lock")
            .values()
            .filter(|&&background| background == base)
            .count();
        assert_eq!(count, 2, "the branch and the preview after {press}");
        let shown = app.screen().span_style("text:In a branch");
        assert_eq!(
            shown.expect("the branch's text").color,
            packed(colors.text_primary),
            "after {press}"
        );
        assert_eq!(app.screen().id("text:In a branch"), Ok(branch));
        // The sections read the contrast, the density and the direction, and not the mode.
        assert_eq!(app.screen().id("text:Reset Theme"), Ok(toolbar));
    }
}

fn ids(values: &[&'static str]) -> Vec<SharedString> {
    values.iter().copied().map(SharedString::from).collect()
}

/// Seven ids, so that a set's own order would hardly ever be theirs.
const SEVEN: [&str; 7] = ["zeta", "alpha", "mu", "beta", "kappa", "eta", "iota"];

#[test]
fn a_table_reports_its_ids_in_the_order_they_were_added() {
    let _guard = serial();
    let (selected, on_selected) = recorder::<Vec<SharedString>>();
    let (expanded, on_expanded) = recorder::<Vec<SharedString>>();
    let (hidden, on_hidden) = recorder::<Vec<SharedString>>();
    let mut app = mount(move || {
        let (on_selected, on_expanded, on_hidden) =
            (on_selected.clone(), on_expanded.clone(), on_hidden.clone());
        let columns = SEVEN.map(|id| TableColumn::new(id, format!("Column {id}")).hideable(true));
        let rows = SEVEN.map(|id| {
            TableRow::new(id, SEVEN.map(SharedString::from).to_vec()).details(format!("About {id}"))
        });
        Table::new(columns.to_vec(), rows.to_vec())
            .selectable(true)
            // One the app keeps from another page.
            .selected_rows(["other", "mu"])
            .expandable(true)
            .expanded_rows(["iota", "zeta"])
            .column_toggle(true)
            .hidden_columns(["kappa", "eta"])
            .on_selected_rows_change(on_selected)
            .on_expanded_rows_change(on_expanded)
            .on_hidden_columns_change(on_hidden)
            .into_element()
    });

    for (press, reported) in [
        ("text:Column beta", &["kappa", "eta", "beta"][..]),
        ("text:Column alpha", &["kappa", "eta", "beta", "alpha"]),
        ("text:Column eta", &["kappa", "beta", "alpha"]),
        ("text:Column zeta", &["kappa", "beta", "alpha", "zeta"]),
    ] {
        app.press(press).expect("press a column's switch");
        assert_eq!(recorded(&hidden), Some(ids(reported)), "after {press}");
    }

    // The rows whose details are closed, from the top: alpha, mu, beta, kappa, eta.
    for reported in [
        &["iota", "zeta", "alpha"][..],
        &["iota", "zeta", "alpha", "mu"],
        &["iota", "zeta", "alpha", "mu", "beta"],
    ] {
        app.press("label:Expand row >> nth=0").expect("open a row");
        assert_eq!(recorded(&expanded), Some(ids(reported)));
    }

    // The box over the rows adds those that are not chosen yet, and lets go of these only.
    let all = "label:Select all";
    app.press(all).expect("choose every row");
    let every = [
        "other", "mu", "zeta", "alpha", "beta", "kappa", "eta", "iota",
    ];
    assert_eq!(recorded(&selected), Some(ids(&every)));
    app.press(all).expect("let go of every row");
    assert_eq!(recorded(&selected), Some(ids(&["other"])));
}

#[test]
fn a_tree_reports_its_ids_in_the_order_they_were_added() {
    let _guard = serial();
    let (selected, on_selected) = recorder::<Vec<SharedString>>();
    let mut app = mount(move || {
        let nodes = SEVEN.map(|id| TreeNode::new(id, format!("Node {id}")));
        TreeView::new(nodes)
            .multiple(true)
            .selected(["iota", "beta"])
            .on_selected_change(on_selected.clone())
            .into_element()
    });
    for (press, reported) in [
        ("text:Node zeta", &["iota", "beta", "zeta"][..]),
        ("text:Node alpha", &["iota", "beta", "zeta", "alpha"]),
        ("text:Node beta", &["iota", "zeta", "alpha"]),
        ("text:Node mu", &["iota", "zeta", "alpha", "mu"]),
    ] {
        app.press(press).expect("press a row");
        assert_eq!(recorded(&selected), Some(ids(reported)), "after {press}");
    }
}

/// What a TSX app does with an event, hand its value back as the prop, leaves the component
/// and what it holds mounted; a value of the app's own is shown.
#[test]
fn a_value_given_back_keeps_what_a_tsx_component_has_mounted() {
    use acme_ui_nsh::native::data_nav as nav;
    use acme_ui_nsh::native::surfaces;
    use acme_ui_nsh::native::{SidebarItem, SidebarSection};

    fn panel(name: &SharedString) -> AnyElement {
        text(format!("Panel {name}")).into_element()
    }

    let _guard = serial();
    let mut app = mount(|| {
        let tab = signal(Some(SharedString::from("one")));
        let open = signal(Some(ids(&["one"])));
        let shown = signal(Some(false));
        let step = signal(Some(0_usize));
        let place = signal(Some(SharedString::from("inbox")));
        let items = || ["one", "two"].map(SharedString::from).into_iter();
        view()
            .flex_row()
            .child(
                view()
                    .w(px(400.0))
                    .child(
                        nav::tabs()
                            .items(
                                items()
                                    .map(|value| nav::TabItem {
                                        label: format!("Tab {value}").into(),
                                        value,
                                        ..nav::TabItem::default()
                                    })
                                    .collect::<Vec<_>>(),
                            )
                            .render_item(panel)
                            .value(tab)
                            .on_change(move |value: &SharedString| tab.set(Some(value.clone()))),
                    )
                    .child(
                        surfaces::accordion()
                            .items(
                                items()
                                    .map(|value| surfaces::AccordionItem {
                                        title: format!("Item {value}").into(),
                                        value,
                                        ..surfaces::AccordionItem::default()
                                    })
                                    .collect::<Vec<_>>(),
                            )
                            .multiple(true)
                            .expanded(open)
                            .on_change(move |value: &Vec<SharedString>| {
                                open.set(Some(value.clone()));
                            }),
                    )
                    .child(
                        surfaces::collapsible()
                            .title("Details")
                            .open(shown)
                            .on_open_change(move |value: &bool| shown.set(Some(*value))),
                    )
                    .child(
                        nav::steps()
                            .steps(vec![StepItem::new("Step one"), StepItem::new("Step two")])
                            .value(step)
                            .on_change(move |value: &usize| step.set(Some(*value))),
                    )
                    .child(button("Start again").on_press(move || {
                        tab.set(Some("one".into()));
                        place.set(Some("inbox".into()));
                    })),
            )
            .child(
                nav::sidebar()
                    .sections(vec![SidebarSection {
                        title: None,
                        items: ["inbox", "sent"]
                            .map(|value| SidebarItem {
                                value: value.into(),
                                label: format!("Place {value}").into(),
                                ..SidebarItem::default()
                            })
                            .to_vec(),
                    }])
                    .value(place)
                    .on_change(move |value: &SharedString| place.set(Some(value.clone()))),
            )
            .into_element()
    });

    for (press, beside) in [
        ("text:Tab two", "text:Tab one"),
        ("text:Item two", "text:Item one"),
        ("text:Details", "text:Details"),
        ("text:Step two", "text:Step one"),
        ("text:Place sent", "text:Place inbox"),
    ] {
        let kept = app.screen().id(beside).expect("a part of the component");
        app.press(press).expect("change the component");
        assert_eq!(
            app.screen().id(beside),
            Ok(kept),
            "{press} made the component again"
        );
    }
    // The chosen tab and the chosen place are written in the accent.
    let chosen = |app: &Headless, selector: &str| {
        let style = app.screen().span_style(selector).expect("a label");
        style.color == nsh_core::Color::from(color(tokens::DEFAULT_THEME.light.text_accent))
    };
    assert!(chosen(&app, "text:Tab two"));
    assert!(chosen(&app, "text:Place sent"));
    assert!(app.screen().shows("Panel two"));

    app.press("text:Start again").expect("the app's own change");
    assert!(chosen(&app, "text:Tab one"));
    assert!(chosen(&app, "text:Place inbox"));
}

/// A row's box follows the box over the rows, and that one follows the rows', in the table that
/// draws only the rows in view and in the one with details.
#[test]
fn select_all_ticks_the_rows_on_screen() {
    let _guard = serial();
    for expandable in [false, true] {
        let mut app = mount(move || {
            let rows = ["one", "two"].map(|id| TableRow::new(id, vec![SharedString::from(id)]));
            Table::new(vec![TableColumn::new("name", "Name")], rows.to_vec())
                .selectable(true)
                .expandable(expandable)
                .into_element()
        });
        // The box over the rows first, then a box for each row.
        let ticks = |app: &Headless| {
            [0, 1, 2].map(|nth| {
                let state = app
                    .screen()
                    .accessibility_state(&format!("role:checkbox >> nth={nth}"));
                state.expect("a checkbox").checked == Some(nsh_core::Checked::True)
            })
        };
        assert_eq!(ticks(&app), [false; 3], "expandable: {expandable}");
        let all = "label:Select all";
        app.press(all).expect("choose every row");
        assert_eq!(ticks(&app), [true; 3], "expandable: {expandable}");
        app.press("role:checkbox >> nth=1")
            .expect("let go of a row");
        assert_eq!(
            ticks(&app),
            [false, false, true],
            "expandable: {expandable}"
        );
        app.press("role:checkbox >> nth=1")
            .expect("choose it again");
        assert_eq!(ticks(&app), [true; 3], "expandable: {expandable}");
        app.press(all).expect("let go of every row");
        assert_eq!(ticks(&app), [false; 3], "expandable: {expandable}");
    }
}
