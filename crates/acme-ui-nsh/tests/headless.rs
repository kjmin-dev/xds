//! Headless integration tests for `acme-ui-nsh` using `nsh_testing::Headless` (zero JS runtime).

use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};

use acme_tokens as tokens;
use acme_ui_nsh::{
    Accordion, AccordionItem, Collapsible, DesignPreview, Direction, Labels, TabItem, Table,
    TableColumn, TableRow, Tabs, button, checkbox, direction, follow_system_mode, init, labels,
    set_contrast, set_density, set_direction, set_labels, set_locale, set_mode, switch, text,
};
use nsh_core::element::{Props, Root};
use nsh_core::platform::ColorScheme;
use nsh_core::prelude::*;
use nsh_engine::{App, EngineConfig};
use nsh_testing::Headless;

type BuilderFn = Arc<dyn Fn() -> AnyElement + Send + Sync>;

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

fn mount(build: impl Fn() -> AnyElement + Send + Sync + 'static) -> Headless {
    *CURRENT_BUILDER.lock().expect("builder lock") = Some(Arc::new(build));
    let root = Root::new::<Harness>(HarnessProps::default);
    let mut config = EngineConfig::new(App::Rust(root));
    config.viewport = Size::new(Points(1280.0), Points(800.0));
    config.ui_sets = vec![nsh_base::registry()];
    let mut app = Headless::start(config).expect("headless engine starts");
    app.settle();
    app
}

#[test]
fn button_press_and_disabled() {
    let _guard = TEST_LOCK.lock().expect("test lock");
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
    let _guard = TEST_LOCK.lock().expect("test lock");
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
    let _guard = TEST_LOCK.lock().expect("test lock");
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
fn virtualized_table_bounds_mounted_nodes() {
    let _guard = TEST_LOCK.lock().expect("test lock");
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
    let _guard = TEST_LOCK.lock().expect("test lock");
    let mut app = mount(|| DesignPreview::new().into_element());
    assert!(app.screen().shows("Acme Design Preview (NSH)"));

    app.set_environment("dark", |env| env.color_scheme = ColorScheme::Dark)
        .expect("switch preview to dark");
    assert!(app.screen().shows("Acme Design Preview (NSH)"));
}
