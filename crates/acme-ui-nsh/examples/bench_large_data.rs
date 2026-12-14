//! Large-data and theme-switch headless performance benchmark for `acme-ui-nsh`.
//!
//! Run with:
//! `cargo run --release --package acme-ui-nsh --example bench_large_data`

use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use acme_tokens as tokens;
use acme_ui_nsh::{
    Combobox, Select, SelectOption, Table, TableColumn, TableRow, TreeNode, TreeView, button,
    follow_system_mode, init, set_mode,
};
use nsh_core::element::Props;
use nsh_core::platform::{ColorScheme, Idiom, Os};
use nsh_core::prelude::*;
use nsh_engine::{App, EngineConfig};
use nsh_testing::Headless;

type BuilderFn = Arc<dyn Fn() -> AnyElement + Send + Sync>;

static BUILDER: Mutex<Option<BuilderFn>> = Mutex::new(None);

#[derive(Clone, PartialEq, Props)]
#[expect(
    clippy::empty_structs_with_brackets,
    reason = "nsh Props derive requires braced struct syntax"
)]
struct BenchProps {}

struct BenchRoot;

impl Component for BenchRoot {
    type Props = BenchProps;
    type Event = NoEvent;

    fn view(_props: Self::Props, _cx: Scope<Self::Event>) -> impl IntoElement {
        init();
        let f = BUILDER.lock().expect("lock").clone().expect("builder");
        f()
    }
}

fn mount_once(build: impl Fn() -> AnyElement + Send + Sync + 'static) -> (Duration, Headless) {
    *BUILDER.lock().expect("lock") = Some(Arc::new(build));
    // In a window, as a desktop app declares its root.
    let root = nsh_testing::windowed_root_with::<BenchRoot>(BenchProps::default);
    let mut config = EngineConfig::new(App::Rust(root));
    config.viewport = Size::new(Points(1280.0), Points(800.0));
    // A desktop's window: the engine's own default is a phone, where the pickers measured here
    // open in a sheet instead.
    config.environment.os = Os::MacOs;
    config.environment.idiom = Idiom::Desktop;
    config.ui_sets = vec![nsh_base::registry()];
    let start = Instant::now();
    let mut app = Headless::start(config).expect("headless start");
    app.settle();
    (start.elapsed(), app)
}

fn median_ms(samples: &mut [Duration]) -> f64 {
    samples.sort();
    let mid = samples[samples.len() / 2];
    mid.as_secs_f64() * 1_000.0
}

fn bench_table(rows_count: usize, runs: usize) -> (f64, usize) {
    let mut samples = Vec::with_capacity(runs);
    let mut nodes = 0;
    for _ in 0..runs {
        let (elapsed, app) = mount_once(move || {
            let rows: Vec<TableRow> = (0..rows_count)
                .map(|i| {
                    TableRow::new(
                        format!("r-{i}"),
                        vec![
                            SharedString::from(format!("Order #{i}")),
                            SharedString::from(format!("${:.2}", (i as f64) * 1.25)),
                            SharedString::from(if i % 2 == 0 { "Filled" } else { "Open" }),
                        ],
                    )
                })
                .collect();
            Table::new(
                vec![
                    TableColumn::new("id", "Order").sortable(true),
                    TableColumn::new("amt", "Amount"),
                    TableColumn::new("status", "Status"),
                ],
                rows,
            )
            .into_element()
        });
        nodes = app.screen().layout_nodes().len();
        samples.push(elapsed);
    }
    (median_ms(&mut samples), nodes)
}

fn bench_select_1k(runs: usize) -> (f64, usize) {
    let mut samples = Vec::with_capacity(runs);
    let mut nodes = 0;
    for _ in 0..runs {
        let (elapsed, app) = mount_once(|| {
            let opts: Vec<SelectOption> = (0..1_000)
                .map(|i| SelectOption::new(format!("opt-{i}"), format!("Option {i}")))
                .collect();
            Select::new(opts).label("Instrument").into_element()
        });
        nodes = app.screen().layout_nodes().len();
        samples.push(elapsed);
    }
    (median_ms(&mut samples), nodes)
}

fn bench_combobox_1k(runs: usize) -> (f64, usize) {
    let mut samples = Vec::with_capacity(runs);
    let mut nodes = 0;
    for _ in 0..runs {
        let (elapsed, app) = mount_once(|| {
            let opts: Vec<SelectOption> = (0..1_000)
                .map(|i| SelectOption::new(format!("sym-{i}"), format!("Ticker {i}")))
                .collect();
            Combobox::new(opts).label("Symbol").into_element()
        });
        nodes = app.screen().layout_nodes().len();
        samples.push(elapsed);
    }
    (median_ms(&mut samples), nodes)
}

fn bench_tree_1k(runs: usize) -> (f64, usize) {
    let mut samples = Vec::with_capacity(runs);
    let mut nodes = 0;
    for _ in 0..runs {
        let (elapsed, app) = mount_once(|| {
            let groups: Vec<TreeNode> = (0..20)
                .map(|g| {
                    let children: Vec<TreeNode> = (0..49)
                        .map(|c| TreeNode::new(format!("n-{g}-{c}"), format!("File {g}/{c}")))
                        .collect();
                    TreeNode::new(format!("g-{g}"), format!("Folder {g}")).children(children)
                })
                .collect();
            let expanded: Vec<SharedString> = (0..20)
                .map(|g| SharedString::from(format!("g-{g}")))
                .collect();
            TreeView::new(groups).expanded(expanded).into_element()
        });
        nodes = app.screen().layout_nodes().len();
        samples.push(elapsed);
    }
    (median_ms(&mut samples), nodes)
}

fn bench_buttons_and_appearance(runs: usize) -> (f64, f64, usize) {
    let mut mount_samples = Vec::with_capacity(runs);
    let mut switch_samples = Vec::with_capacity(runs);
    let mut nodes = 0;

    for _ in 0..runs {
        let (elapsed, mut app) = mount_once(|| {
            follow_system_mode();
            let mut col = view().flex_col().gap(px(4.0));
            for i in 0..1_000 {
                col = col.child(button(format!("Action {i}")));
            }
            col.into_element()
        });
        nodes = app.screen().layout_nodes().len();
        mount_samples.push(elapsed);

        let t0 = Instant::now();
        app.set_environment("dark", |env| env.color_scheme = ColorScheme::Dark)
            .expect("appearance switch");
        switch_samples.push(t0.elapsed());
    }

    // Also ensure explicit mode toggle compiles & works cleanly.
    let (_elapsed, _app) = mount_once(|| {
        set_mode(tokens::Mode::Dark);
        button("Explicit").into_element()
    });

    (
        median_ms(&mut mount_samples),
        median_ms(&mut switch_samples),
        nodes,
    )
}

fn main() {
    let runs = 5;
    let (t50_ms, t50_nodes) = bench_table(50, runs);
    let (t1k_ms, t1k_nodes) = bench_table(1_000, runs);
    let (t10k_ms, t10k_nodes) = bench_table(10_000, runs);
    let (sel_ms, sel_nodes) = bench_select_1k(runs);
    let (cb_ms, cb_nodes) = bench_combobox_1k(runs);
    let (tree_ms, tree_nodes) = bench_tree_1k(runs);
    let (btn_ms, appear_ms, btn_nodes) = bench_buttons_and_appearance(runs);

    println!("| Scenario | Median (ms) | Mounted layout nodes |");
    println!("| --- | ---: | ---: |");
    println!("| Table (50 rows, virtualized) | {t50_ms:.2} | {t50_nodes} |");
    println!("| Table (1,000 rows, virtualized) | {t1k_ms:.2} | {t1k_nodes} |");
    println!("| Table (10,000 rows, virtualized) | {t10k_ms:.2} | {t10k_nodes} |");
    println!("| Select (1,000 options) | {sel_ms:.2} | {sel_nodes} |");
    println!("| Combobox (1,000 options) | {cb_ms:.2} | {cb_nodes} |");
    println!("| TreeView (1,000 expanded nodes, virtualized) | {tree_ms:.2} | {tree_nodes} |");
    println!("| 1,000 Buttons mount | {btn_ms:.2} | {btn_nodes} |");
    println!("| 1,000 Buttons OS Light→Dark (`AdaptiveColor`) | {appear_ms:.2} | {btn_nodes} |");
}
