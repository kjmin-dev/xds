//! Measures what a frame costs when a component is given a great many items: a table's rows, a
//! list's options, a tree's nodes. The components that take such a list draw only the rows in
//! view from a few hundred on (`src/virtual_rows.rs`), and this is what says whether they do,
//! and what a change to them costs.
//!
//! ```text
//! cargo run --release --package acme-ui --example bench_large_data -- \
//!     [--sizes 50,1000,10000] [--cases table,list,tree,sidebar,select,combobox,files,conversation] [--shots <dir>]
//! ```
//!
//! A frame is `Window::draw` after `Window::refresh`: every view rendered again, laid out and
//! painted into a scene, which is what GPUI does when a view is notified (a hover that changes,
//! a scroll, a key). The scene is not sent to the GPU, so these are the CPU's milliseconds, on
//! the machine that runs it. `--shots` writes a picture of each case, to see that it drew what
//! it measured. The list of `ListRow`s is the one case no component holds: an app lays those
//! rows out itself, and draws every one.

use std::cell::RefCell;
use std::cmp::Ordering;
use std::hint::black_box;
use std::path::PathBuf;
use std::rc::Rc;
use std::sync::Arc;
use std::time::{Duration, Instant};

use acme_ui::tokens::Icon;
use acme_ui::{
    Combobox, Conversation, Direction, FileUpload, ListRow, Message, MessageRole, Select,
    SelectOption, Sidebar, SidebarItem, SidebarSection, SortDirection, Table, TableColumn,
    TableData, TableRow, TableRows, TableSort, TreeNode, TreeView, UploadFile,
};
use gpui_kit::{
    AnyElement, AnyWindowHandle, App, AppContext as _, Bounds, Context, HeadlessAppContext,
    InteractiveElement as _, IntoElement, KeyDownEvent, Keystroke, Modifiers, MouseButton,
    MouseDownEvent, MouseUpEvent, ParentElement as _, Pixels, PlatformInput, Point, Render,
    ScrollHandle, SharedString, StatefulInteractiveElement as _, Styled as _, Window, WindowBounds,
    WindowOptions, div, point, px, size,
};

const WIDTH: f32 = 960.0;
const HEIGHT: f32 = 820.0;
const FRAME: Duration = Duration::from_millis(16);
type Draw = Rc<dyn Fn(&mut Window, &mut App) -> AnyElement>;

/// The window's one view: a page that scrolls, as an app lays a long table or list out.
struct BenchView {
    draw: Draw,
    scroll: ScrollHandle,
}

impl Render for BenchView {
    fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        div()
            .id("bench")
            .size_full()
            .overflow_y_scroll()
            .track_scroll(&self.scroll)
            .p(px(16.0))
            .child((self.draw)(window, cx))
    }
}

struct Bench {
    cx: HeadlessAppContext,
    shots: Option<PathBuf>,
}

/// One measurement: the first frame, which shapes every text for the first time, and the
/// median of those after it.
struct Frames {
    first: f64,
    median: f64,
    count: usize,
}

fn median(times: &mut [f64]) -> f64 {
    times.sort_by(f64::total_cmp);
    times[times.len() / 2]
}

impl Bench {
    fn new(shots: Option<PathBuf>) -> Self {
        let mut cx = HeadlessAppContext::with_platform(
            gpui_kit::platform::current_platform(true).text_system(),
            Arc::new(gpui_kit::assets::Assets),
            gpui_kit::platform::current_headless_renderer,
        );
        cx.update(|cx| {
            acme_ui::init(cx);
            acme_ui::set_direction(Direction::Ltr, cx);
            cx.set_reduce_motion(true);
        });
        Self { cx, shots }
    }

    fn open(&mut self, draw: Draw) -> AnyWindowHandle {
        self.open_scrolling(draw).0
    }

    /// A window, and the handle of its page's scroll.
    fn open_scrolling(&mut self, draw: Draw) -> (AnyWindowHandle, ScrollHandle) {
        let scroll = ScrollHandle::new();
        let page = scroll.clone();
        let options = WindowOptions {
            window_bounds: Some(WindowBounds::Windowed(Bounds {
                origin: point(px(0.0), px(0.0)),
                size: size(px(WIDTH), px(HEIGHT)),
            })),
            focus: false,
            show: false,
            ..Default::default()
        };
        let window = self
            .cx
            .update(|cx| {
                gpui_kit::open_window(options, cx, |_, cx| {
                    cx.new(|_| BenchView { draw, scroll: page })
                })
                .expect("the window could not open")
            })
            .0;
        (window, scroll)
    }

    fn close(&mut self, window: AnyWindowHandle) {
        self.cx
            .update_window(window, |_, window, _| window.remove_window())
            .expect("the window is open");
        self.cx.run_until_parked();
    }

    /// Draws one frame and says how long drawing took, in milliseconds.
    fn frame(&mut self, window: AnyWindowHandle) -> f64 {
        let took = self
            .cx
            .update_window(window, |_, window, cx| {
                window.refresh();
                let start = Instant::now();
                window.draw(cx).clear(cx);
                start.elapsed()
            })
            .expect("the window is open");
        self.cx.advance_clock(FRAME);
        self.cx.run_until_parked();
        took.as_secs_f64() * 1e3
    }

    /// Frames until there are enough to take a median of, `before` run ahead of each.
    fn frames(&mut self, window: AnyWindowHandle, mut before: impl FnMut()) -> Frames {
        let started = Instant::now();
        let mut times = Vec::new();
        loop {
            before();
            times.push(self.frame(window));
            let enough = times.len() >= 40
                || (times.len() >= 6 && started.elapsed() > Duration::from_millis(1500));
            if enough {
                break;
            }
        }
        let first = times[0];
        let count = times.len();
        Frames {
            first,
            median: median(&mut times[1..]),
            count,
        }
    }

    fn key(&mut self, window: AnyWindowHandle, keystroke: &'static str) {
        let keystroke = Keystroke::parse(keystroke).expect("a keystroke");
        self.cx
            .update_window(window, |_, window, cx| {
                let _ = window.dispatch_event(
                    PlatformInput::KeyDown(KeyDownEvent {
                        keystroke,
                        is_held: false,
                        prefer_character_input: false,
                    }),
                    cx,
                );
            })
            .expect("the window is open");
        self.cx.run_until_parked();
    }

    /// Types into the focused field.
    fn enter(&mut self, window: AnyWindowHandle, keys: [&'static str; 2]) {
        for key in keys {
            let keystroke = Keystroke::parse(key).expect("a keystroke");
            self.cx
                .update_window(window, |_, window, cx| {
                    window.dispatch_keystroke(keystroke, cx);
                })
                .expect("the window is open");
        }
        self.cx.run_until_parked();
    }

    fn click(&mut self, window: AnyWindowHandle, position: Point<Pixels>) {
        let (button, modifiers) = (MouseButton::Left, Modifiers::default());
        for input in [
            PlatformInput::MouseDown(MouseDownEvent {
                button,
                position,
                modifiers,
                click_count: 1,
                first_mouse: false,
            }),
            PlatformInput::MouseUp(MouseUpEvent {
                button,
                position,
                modifiers,
                click_count: 1,
            }),
        ] {
            self.cx
                .update_window(window, |_, window, cx| {
                    let _ = window.dispatch_event(input, cx);
                })
                .expect("the window is open");
            self.cx.run_until_parked();
        }
    }

    fn focus_next(&mut self, window: AnyWindowHandle) {
        self.cx
            .update_window(window, |_, window, cx| window.focus_next(cx))
            .expect("the window is open");
        self.cx.run_until_parked();
    }

    fn shot(&mut self, window: AnyWindowHandle, name: &str) {
        let Some(dir) = self.shots.clone() else {
            return;
        };
        match self.cx.capture_screenshot(window) {
            Ok(picture) => picture
                .save(dir.join(format!("{name}.png")))
                .expect("the picture could not be written"),
            Err(error) => eprintln!("no picture of {name}: {error}"),
        }
    }
}

/// The median of `runs` timings of `op`, in microseconds.
fn micros(runs: usize, mut op: impl FnMut()) -> f64 {
    let mut times: Vec<f64> = (0..runs)
        .map(|_| {
            let start = Instant::now();
            op();
            start.elapsed().as_secs_f64() * 1e6
        })
        .collect();
    median(&mut times)
}

fn ms(value: f64) -> String {
    format!("{value:>9.2} ms")
}

fn us(value: f64) -> String {
    if value >= 1000.0 {
        format!("{:>9.2} ms", value / 1000.0)
    } else {
        format!("{value:>9.2} µs")
    }
}

const WORDS: [&str; 12] = [
    "São Paulo",
    "Zürich",
    "New York",
    "Kraków",
    "Seoul",
    "Málaga",
    "Reykjavík",
    "Lyon",
    "San Sebastián",
    "Tōkyō",
    "Saint-Étienne",
    "Buenos Aires",
];
const STATUS: [&str; 4] = ["Paid in full", "Awaiting payment", "Refunded", "On hold"];

// ---------------------------------------------------------------------------------- table

/// A row as an app keeps it: its own record, which it turns into a `TableRow` to draw.
#[derive(Clone)]
struct Order {
    id: u32,
    key: SharedString,
    label: SharedString,
    customer: SharedString,
    city: SharedString,
    amount: i64,
    amount_text: SharedString,
    status: SharedString,
}

impl Order {
    fn with_amount(&self, amount: i64) -> Self {
        Self {
            amount,
            amount_text: format!("{amount}").into(),
            ..self.clone()
        }
    }

    fn row(&self) -> TableRow {
        TableRow::new(
            self.key.clone(),
            [
                self.label.clone(),
                self.customer.clone(),
                self.city.clone(),
                self.amount_text.clone(),
                self.status.clone(),
            ],
        )
    }
}

fn orders(n: usize) -> Vec<Order> {
    let mut seed = 0x9E37_79B9_u32;
    (0..n as u32)
        .map(|id| {
            seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            let amount = i64::from(seed >> 12);
            Order {
                id,
                key: format!("o{id}").into(),
                label: format!("Order {id}").into(),
                customer: format!("Customer {}", seed % 9973).into(),
                city: WORDS[id as usize % WORDS.len()].into(),
                amount,
                amount_text: format!("{amount}").into(),
                status: STATUS[(seed >> 3) as usize % STATUS.len()].into(),
            }
        })
        .collect()
}

fn by_amount(a: &Order, b: &Order) -> Ordering {
    b.amount.cmp(&a.amount).then(a.id.cmp(&b.id))
}

fn by_customer(a: &Order, b: &Order) -> Ordering {
    a.customer.cmp(&b.customer).then(a.id.cmp(&b.id))
}

fn columns() -> [TableColumn; 5] {
    [
        TableColumn::new("order", "Order"),
        TableColumn::new("customer", "Customer").sortable(),
        TableColumn::new("city", "City"),
        TableColumn::new("amount", "Amount").align_end().sortable(),
        TableColumn::new("status", "Status"),
    ]
}

fn table(rows: impl Into<TableRows>) -> Table {
    Table::new("orders", "Orders", columns())
        .rows(rows)
        .sort(TableSort::new("amount", SortDirection::Descending))
        .on_sort_change(|_, _, _| {})
}

fn kept(orders: &[Order]) -> TableData<Order> {
    let data = TableData::new(
        |order: &Order| order.key.clone(),
        |order: &Order| {
            [
                order.label.clone(),
                order.customer.clone(),
                order.city.clone(),
                order.amount_text.clone(),
                order.status.clone(),
            ]
        },
    );
    data.extend(orders.iter().cloned());
    data.sort_by(by_amount);
    data
}

fn bench_table(bench: &mut Bench, n: usize) {
    println!("\n== Table, {n} rows (5 columns, sorted by amount)");
    let mut sorted = orders(n);
    sorted.sort_by(by_amount);
    // Halfway down the rows, where a table that draws every row has as many before the view
    // as after it.
    let halfway = px(n as f32 * 20.0);

    // The rows given: the app keeps them sorted and makes a `TableRow` of each in every frame.
    let today = Rc::new(RefCell::new(sorted.clone()));
    let (window, scroll) = bench.open_scrolling({
        let today = today.clone();
        Rc::new(move |_, _| table(today.borrow().iter().map(Order::row)).into_any_element())
    });
    let given = bench.frames(window, || {});
    if n <= 100 || n == 10_000 {
        bench.shot(window, &format!("table-given-{n}"));
    }
    scroll.set_offset(point(px(0.0), -halfway));
    for _ in 0..3 {
        bench.frame(window);
    }
    let given_down = bench.frames(window, || {});
    if n == 10_000 {
        bench.shot(window, &format!("table-given-halfway-{n}"));
    }
    bench.close(window);
    println!(
        "  rows given:       first {}   then {}   halfway down {}   ({} frames)",
        ms(given.first),
        ms(given.median),
        ms(given_down.median),
        given.count
    );

    // The rows kept: a `TableData` the table reads the rows in view of.
    let build = Instant::now();
    let data = kept(&sorted);
    let build = build.elapsed().as_secs_f64() * 1e6;
    let (window, scroll) = bench.open_scrolling({
        let data = data.clone();
        Rc::new(move |_, _| table(&data).into_any_element())
    });
    let kept_top = bench.frames(window, || {});
    scroll.set_offset(point(px(0.0), -halfway));
    for _ in 0..3 {
        bench.frame(window);
    }
    let kept_down = bench.frames(window, || {});
    if n == 10_000 {
        bench.shot(window, &format!("table-kept-halfway-{n}"));
    }
    println!(
        "  rows in TableData: first {}   then {}   halfway down {}",
        ms(kept_top.first),
        ms(kept_top.median),
        ms(kept_down.median)
    );
    scroll.set_offset(point(px(0.0), px(0.0)));
    for _ in 0..3 {
        bench.frame(window);
    }

    // A live feed: a frame is drawn only when a change reached the rows the table drew.
    for burst in [1_usize, 20] {
        let ticks = 100;
        let (mut redrawn, mut spent, mut changing) = (0, 0.0, 0.0);
        let mut tick = 0x51ED_u32;
        for _ in 0..ticks {
            let start = Instant::now();
            for _ in 0..burst {
                tick = tick.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
                let key: SharedString = format!("o{}", (tick >> 8) % n as u32).into();
                // A step up or down from where it was, as a price moves.
                let step = i64::from(tick % 2001) - 1000;
                let next = data
                    .with(&key, |order| order.with_amount(order.amount + step))
                    .expect("the order");
                data.upsert(next);
            }
            let stale = data.stale();
            changing += start.elapsed().as_secs_f64() * 1e3;
            if stale {
                redrawn += 1;
                spent += bench.frame(window);
            }
        }
        println!(
            "  live feed, {burst:>2} rows a tick: drawn again on {redrawn}/{ticks} ticks; a tick costs {} of drawing and {} of data on average",
            ms(spent / f64::from(ticks)),
            us(changing * 1e3 / f64::from(ticks)),
        );
    }
    bench.close(window);

    // What the data costs, apart from drawing it.
    let runs = if n >= 10_000 { 60 } else { 400 };
    let map_all = micros(runs.min(40), || {
        black_box(today.borrow().iter().map(Order::row).collect::<Vec<_>>());
    });
    let mut tick = 0_u32;
    let sort_one = micros(runs, || {
        tick = tick.wrapping_add(7919);
        let mut rows = today.borrow_mut();
        let at = tick as usize % n;
        let next = rows[at].with_amount(i64::from(tick >> 4));
        rows[at] = next;
        rows.sort_by(by_amount);
    });
    let mut tick = 0_u32;
    let upsert_one = micros(runs.max(400), || {
        tick = tick.wrapping_add(7919);
        let key: SharedString = format!("o{}", tick % n as u32).into();
        let next = data
            .with(&key, |order| order.with_amount(i64::from(tick >> 4)))
            .expect("the order");
        data.upsert(next);
    });
    let mut flip = false;
    let resort_vec = micros(runs.min(40), || {
        flip = !flip;
        today
            .borrow_mut()
            .sort_by(if flip { by_customer } else { by_amount });
    });
    let mut flip = false;
    let resort_data = micros(runs.min(40), || {
        flip = !flip;
        data.sort_by(if flip { by_customer } else { by_amount });
    });
    println!("  data only:");
    println!(
        "    a TableRow of every row (each frame, rows given)      {}",
        us(map_all)
    );
    println!(
        "    one row changes:  Vec sort_by again                   {}",
        us(sort_one)
    );
    println!(
        "                      TableData upsert                    {}",
        us(upsert_one)
    );
    println!(
        "    sort by another column:  Vec sort_by                  {}",
        us(resort_vec)
    );
    println!(
        "                             TableData sort_by            {}",
        us(resort_data)
    );
    println!(
        "    filling the TableData once                            {}",
        us(build)
    );
}

// ----------------------------------------------------------------------------------- list

fn bench_list(bench: &mut Bench, n: usize) {
    println!("\n== ListRow × {n} (title, description, chevron)");
    let rows: Rc<[(SharedString, SharedString)]> = (0..n)
        .map(|i| {
            (
                format!("{} {i}", WORDS[i % WORDS.len()]).into(),
                format!(
                    "{} · updated {} minutes ago",
                    STATUS[i % STATUS.len()],
                    i % 59
                )
                .into(),
            )
        })
        .collect();
    let window = bench.open({
        Rc::new(move |_, _| {
            div()
                .flex()
                .flex_col()
                .children(rows.iter().enumerate().map(|(i, (title, description))| {
                    ListRow::new(("row", i), title.clone())
                        .description(description.clone())
                        .chevron()
                        .on_click(|_, _, _| {})
                }))
                .into_any_element()
        })
    });
    let all = bench.frames(window, || {});
    if n <= 100 {
        bench.shot(window, &format!("list-{n}"));
    }
    bench.close(window);
    println!(
        "  every row drawn:   first {}   then {}   ({} frames)",
        ms(all.first),
        ms(all.median),
        all.count
    );
}

// ----------------------------------------------------------------------------------- tree

/// A tree three levels deep with about `n` nodes, and the ids of its branches.
fn tree(n: usize) -> (Vec<TreeNode>, Vec<SharedString>) {
    let per = 9; // children of a folder, and files of a child
    let roots = (n / (1 + per + per * per)).max(1);
    let mut left = n;
    let mut branches = Vec::new();
    let mut nodes = Vec::new();
    for r in 0..roots {
        if left == 0 {
            break;
        }
        let mut root = TreeNode::new(format!("r{r}"), format!("{} {r}", WORDS[r % WORDS.len()]));
        left -= 1;
        for c in 0..per {
            if left == 0 {
                break;
            }
            let mut child = TreeNode::new(format!("r{r}c{c}"), format!("Folder {r}.{c}"));
            left -= 1;
            for g in 0..per {
                if left == 0 {
                    break;
                }
                child.children.push(TreeNode::new(
                    format!("r{r}c{c}g{g}"),
                    format!("Document {r}.{c}.{g}"),
                ));
                left -= 1;
            }
            if !child.children.is_empty() {
                branches.push(child.id.clone());
            }
            root.children.push(child);
        }
        if !root.children.is_empty() {
            branches.push(root.id.clone());
        }
        nodes.push(root);
    }
    (nodes, branches)
}

fn count(nodes: &[TreeNode]) -> usize {
    nodes.iter().map(|node| 1 + count(&node.children)).sum()
}

fn bench_tree(bench: &mut Bench, n: usize) {
    let (nodes, branches) = tree(n);
    let total = count(&nodes);
    println!(
        "\n== TreeView, {total} nodes, every branch open ({} branches)",
        branches.len()
    );
    let nodes = Rc::new(nodes);
    let window = bench.open({
        let (nodes, branches) = (nodes.clone(), branches);
        Rc::new(move |_, _| {
            TreeView::new("tree", "Files", (*nodes).clone())
                .expanded(branches.clone())
                .on_expanded_change(|_, _, _| {})
                .into_any_element()
        })
    });
    let all = bench.frames(window, || {});
    if n <= 100 || n == 10_000 {
        bench.shot(window, &format!("tree-{n}"));
    }
    bench.close(window);
    println!(
        "  every visible row drawn:   first {}   then {}   ({} frames)",
        ms(all.first),
        ms(all.median),
        all.count
    );

    // Collapsed, the same tree draws its roots alone: what the rows cost, not the data.
    let window = bench.open({
        let nodes = nodes.clone();
        Rc::new(move |_, _| {
            TreeView::new("tree", "Files", (*nodes).clone())
                .expanded(Vec::new())
                .on_expanded_change(|_, _, _| {})
                .into_any_element()
        })
    });
    let shut = bench.frames(window, || {});
    bench.close(window);
    println!(
        "  same tree, every branch shut ({} rows): then {}",
        nodes.len(),
        ms(shut.median)
    );
}

// -------------------------------------------------------------------------------- sidebar

fn bench_sidebar(bench: &mut Bench, n: usize) {
    println!("\n== Sidebar, {n} items in sections of 20");
    // An app keeps its places; a frame makes the sidebar's items of them.
    let places: Rc<[(SharedString, SharedString)]> = (0..n)
        .map(|i| {
            (
                format!("item-{i}").into(),
                format!("{} {i}", WORDS[i % WORDS.len()]).into(),
            )
        })
        .collect();
    let titles: Rc<[SharedString]> = (0..n.div_ceil(20))
        .map(|s| format!("Section {s}").into())
        .collect();
    let window = bench.open(Rc::new(move |_, _| {
        let sections = titles.iter().enumerate().map(|(s, title)| {
            SidebarSection::new((s * 20..((s + 1) * 20).min(n)).map(|i| {
                let (value, label) = &places[i];
                SidebarItem::new(value.clone(), label.clone(), Icon::House).count((i % 7) as i64)
            }))
            .title(title.clone())
        });
        div()
            .h(px(HEIGHT - 32.0))
            .child(
                Sidebar::new("sidebar", "Places", sections)
                    .value("item-3")
                    .on_change(|_, _, _| {}),
            )
            .into_any_element()
    }));
    let all = bench.frames(window, || {});
    if n <= 100 || n == 10_000 {
        bench.shot(window, &format!("sidebar-{n}"));
    }
    bench.close(window);
    println!(
        "  every item drawn:   first {}   then {}   ({} frames)",
        ms(all.first),
        ms(all.median),
        all.count
    );
}

// ------------------------------------------------------------------------ select, combobox

fn options(n: usize) -> Rc<[(SharedString, SharedString)]> {
    (0..n)
        .map(|i| {
            (
                format!("v{i}").into(),
                format!("{} {i}", WORDS[i % WORDS.len()]).into(),
            )
        })
        .collect()
}

fn bench_select(bench: &mut Bench, n: usize) {
    println!("\n== Select, {n} options");
    let options = options(n);
    let window = bench.open({
        Rc::new(move |_, _| {
            Select::new(
                "select",
                "City",
                options
                    .iter()
                    .map(|(value, label)| SelectOption::new(value.clone(), label.clone())),
            )
            .value("v3")
            .on_change(|_, _, _| {})
            .into_any_element()
        })
    });
    let shut = bench.frames(window, || {});
    // The field is the first thing on the page, under its label.
    bench.click(window, point(px(120.0), px(58.0)));
    for _ in 0..4 {
        bench.frame(window);
    }
    let open = bench.frames(window, || {});
    if n <= 100 || n == 10_000 {
        bench.shot(window, &format!("select-open-{n}"));
    }
    bench.close(window);
    println!("  list shut:   then {}", ms(shut.median));
    println!(
        "  list open:   then {}   ({} frames)",
        ms(open.median),
        open.count
    );
}

fn bench_combobox(bench: &mut Bench, n: usize) {
    println!("\n== Combobox, {n} options");
    let options = options(n);
    let window = bench.open({
        Rc::new(move |_, _| {
            Combobox::new(
                "combobox",
                "City",
                options
                    .iter()
                    .map(|(value, label)| SelectOption::new(value.clone(), label.clone())),
            )
            .on_change(|_, _, _| {})
            .into_any_element()
        })
    });
    let shut = bench.frames(window, || {});
    println!(
        "  list shut:                         then {}",
        ms(shut.median)
    );

    bench.focus_next(window);
    bench.frame(window);
    bench.key(window, "down");
    for _ in 0..3 {
        bench.frame(window);
    }
    let open = bench.frames(window, || {});
    if n <= 100 || n == 10_000 {
        bench.shot(window, &format!("combobox-open-{n}"));
    }
    println!(
        "  open, nothing typed (every option): then {}   ({} frames)",
        ms(open.median),
        open.count
    );

    // The arrow keys: the handler matches the options, then the frame matches them again.
    let (mut handled, mut drawn) = (Vec::new(), Vec::new());
    for _ in 0..8 {
        let start = Instant::now();
        bench.key(window, "down");
        handled.push(start.elapsed().as_secs_f64() * 1e3);
        drawn.push(bench.frame(window));
    }
    println!(
        "  an arrow key: handling it           then {}",
        ms(median(&mut handled))
    );
    println!(
        "                the frame after       then {}",
        ms(median(&mut drawn))
    );

    bench.enter(window, ["s", "a"]);
    for _ in 0..3 {
        bench.frame(window);
    }
    let typed = bench.frames(window, || {});
    if n <= 100 || n == 10_000 {
        bench.shot(window, &format!("combobox-typed-{n}"));
    }
    bench.close(window);
    println!(
        "  \"sa\" typed (a quarter match):       then {}   ({} frames)",
        ms(typed.median),
        typed.count
    );
}

// ------------------------------------------------------------------------------ file list

fn bench_files(bench: &mut Bench, n: usize) {
    println!("\n== FileUpload, {n} files");
    let files: Rc<[UploadFile]> = (0..n)
        .map(|i| {
            UploadFile::new(format!("{}-{i}.pdf", WORDS[i % WORDS.len()]))
                .size(10_000 + (i as u64) * 37)
                .file_type("application/pdf")
        })
        .collect();
    let window = bench.open({
        Rc::new(move |_, _| {
            FileUpload::new("files", "Attachments")
                .files(files.iter().cloned())
                .on_files_change(|_, _, _| {})
                .into_any_element()
        })
    });
    let all = bench.frames(window, || {});
    if n <= 100 || n == 10_000 {
        bench.shot(window, &format!("files-{n}"));
    }
    bench.close(window);
    println!(
        "  every file drawn:   first {}   then {}   ({} frames)",
        ms(all.first),
        ms(all.median),
        all.count
    );
}

// ------------------------------------------------------------------------ conversation

fn bench_conversation(bench: &mut Bench, n: usize) {
    println!("\n== Conversation, {n} messages of one to four paragraphs");
    let window = bench.open(Rc::new(move |_, _| {
        Conversation::new("conversation", "Agent")
            .h(px(HEIGHT - 32.0))
            .count(n)
            .item_key(|index| index.to_string())
            .render_item(|index, _, _| {
                let text = format!("{index} {}", WORDS.join(" ")).repeat(index % 4 + 1);
                Message::new("message", MessageRole::Assistant, text)
            })
            .into_any_element()
    }));
    let all = bench.frames(window, || {});
    if n <= 100 || n == 10_000 {
        bench.shot(window, &format!("conversation-{n}"));
    }
    bench.close(window);
    println!(
        "  the end in view:    first {}   then {}   ({} frames)",
        ms(all.first),
        ms(all.median),
        all.count
    );
}

fn main() {
    let mut sizes = vec![50, 1_000, 10_000];
    let mut cases: Vec<String> = [
        "table",
        "list",
        "tree",
        "sidebar",
        "select",
        "combobox",
        "files",
        "conversation",
    ]
    .map(String::from)
    .to_vec();
    let mut shots = None;
    let mut args = std::env::args().skip(1);
    while let Some(arg) = args.next() {
        let value = args.next().expect("a value");
        match arg.as_str() {
            "--sizes" => {
                sizes = value
                    .split(',')
                    .map(|size| size.parse().expect("a number"))
                    .collect();
            }
            "--cases" => cases = value.split(',').map(String::from).collect(),
            "--shots" => {
                std::fs::create_dir_all(&value).expect("the directory could not be made");
                shots = Some(PathBuf::from(value));
            }
            _ => panic!("unknown option {arg}"),
        }
    }
    let mut bench = Bench::new(shots);
    for case in &cases {
        for &n in &sizes {
            match case.as_str() {
                "table" => bench_table(&mut bench, n),
                "list" => bench_list(&mut bench, n),
                "tree" => bench_tree(&mut bench, n),
                "sidebar" => bench_sidebar(&mut bench, n),
                "select" => bench_select(&mut bench, n),
                "combobox" => bench_combobox(&mut bench, n),
                "files" => bench_files(&mut bench, n),
                "conversation" => bench_conversation(&mut bench, n),
                other => panic!("unknown case {other}"),
            }
        }
    }
}
