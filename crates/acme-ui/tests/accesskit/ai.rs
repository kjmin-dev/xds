//! Drives the components of an agent's conversation: the feed that follows its end, the composer
//! that takes text, the count of the seconds, the cursor and the preview of a citation.

use std::cell::RefCell;
use std::rc::Rc;
use std::time::Duration;

use acme_ui::tokens::MotionPreference;
use acme_ui::{
    AgentApproval, AgentApprovalStatus, CodeBlock, Conversation, Message, MessageRole,
    PromptAttachment, PromptInput, PromptOption, Reasoning, ReasoningStep, ReasoningStepStatus,
    SourceItem, Sources, SourcesVariant, ToolCall, ToolCallStatus,
};
use gpui_kit::accesskit::{Live, Role, Toggled};
use gpui_kit::base::TextSelection;
use gpui_kit::{
    AnyWindowHandle, AppContext as _, Context, Entity, InteractiveElement as _, IntoElement,
    Modifiers, ParentElement as _, PlatformInput, Render, ScrollDelta, ScrollEvent, ScrollHandle,
    SharedString, StatefulInteractiveElement as _, Styled as _, TouchPhase, Window, div, point, px,
};

use super::{Harness, WIDTH, all_nodes, focused_label, has_button, middle, middle_of};

type Log<T> = Rc<RefCell<Vec<T>>>;

const LOREM: &str = "The index is built concurrently, so writes go on while it is. Each batch is \
                     checked before the next one starts. ";
/// The height of the feeds, in points.
const FEED: f64 = 400.0;

struct FeedView {
    windowed: bool,
    first: usize,
    count: usize,
    /// How many times the text of the last message is written.
    grown: usize,
    at_bottom: Option<bool>,
    drawn: Rc<RefCell<Vec<usize>>>,
    changes: Log<bool>,
    jumps: Log<()>,
}

impl FeedView {
    fn new(windowed: bool, count: usize) -> Self {
        Self {
            windowed,
            first: 1000,
            count,
            grown: 1,
            at_bottom: None,
            drawn: Rc::default(),
            changes: Rc::default(),
            jumps: Rc::default(),
        }
    }
}

/// A message that is found by its author, `m` and its number.
fn message(number: usize, times: usize) -> Message {
    Message::new("message", MessageRole::Assistant, LOREM.repeat(times))
        .author(format!("m{number}"))
}

impl FeedView {
    fn feed(&self) -> Conversation {
        let (first, count, grown) = (self.first, self.count, self.grown);
        let draw = move |index: usize| {
            let last = index + 1 == count;
            message(
                first + index,
                if last { grown } else { (first + index) % 4 + 1 },
            )
        };
        let (changes, jumps) = (self.changes.clone(), self.jumps.clone());
        let mut feed = Conversation::new("feed", "Agent")
            .h(px(FEED as f32))
            .on_at_bottom_change(move |at_bottom, _, _| changes.borrow_mut().push(at_bottom))
            .on_jump_to_latest(move |_, _| jumps.borrow_mut().push(()));
        if let Some(at_bottom) = self.at_bottom {
            feed = feed.at_bottom(at_bottom);
        }
        if self.windowed {
            let drawn = self.drawn.clone();
            feed.count(count)
                .item_key(move |index| (first + index).to_string())
                .render_item(move |index, _, _| {
                    drawn.borrow_mut().push(first + index);
                    draw(index)
                })
        } else {
            feed.children((0..count).map(draw))
        }
    }
}

impl Render for FeedView {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        div().size_full().child(self.feed())
    }
}

/// From where to where a message is drawn, down the window, in points.
fn edges(harness: &mut Harness, window: AnyWindowHandle, number: usize) -> Option<(f64, f64)> {
    let scale = harness
        .cx
        .update_window(window, |_, window, _| f64::from(window.scale_factor()))
        .expect("window is open");
    let name = format!("m{number}");
    let tree = harness.tree(window);
    all_nodes(&tree)
        .into_iter()
        .find(|node| node.role() == Role::Article && node.label().as_deref() == Some(&name))
        .and_then(|node| node.bounding_box())
        .map(|bounds| (bounds.y0 / scale, bounds.y1 / scale))
}

fn wheel(harness: &mut Harness, window: AnyWindowHandle, delta: f32) {
    harness.dispatch_input(
        window,
        PlatformInput::Scroll(ScrollEvent {
            position: point(px(200.0), px(200.0)),
            delta: ScrollDelta::Pixels(point(px(0.0), px(delta))),
            modifiers: Modifiers::default(),
            touch_phase: TouchPhase::Moved,
            ..ScrollEvent::default()
        }),
    );
    harness.settle(window, 2);
}

fn change<V: 'static>(
    harness: &mut Harness,
    window: AnyWindowHandle,
    view: &Entity<V>,
    change: impl FnOnce(&mut V),
) {
    harness.cx.update(|cx| {
        view.update(cx, |view, cx| {
            change(view);
            cx.notify();
        });
    });
    // One frame shows the change, and one more what the feed says of it.
    harness.settle(window, 2);
}

/// Whether the end of the message is where the feed ends, but for the feed's inset.
fn ends_the_feed(harness: &mut Harness, window: AnyWindowHandle, number: usize) -> bool {
    edges(harness, window, number).is_some_and(|(_, bottom)| bottom <= FEED && bottom > FEED - 24.0)
}

const JUMP: &str = "Jump to latest";

fn check_feed(harness: &mut Harness, windowed: bool) {
    let (window, view) = harness.open(|_, cx| cx.new(|_| FeedView::new(windowed, 20)));
    harness.settle(window, 3);
    let (changes, jumps) = harness.cx.update(|cx| {
        let view = view.read(cx);
        (view.changes.clone(), view.jumps.clone())
    });

    // behavior: Conversation.sticksToBottom
    assert!(
        ends_the_feed(harness, window, 1019),
        "a feed opens at its end"
    );
    assert!(!has_button(harness, window, JUMP));
    change(harness, window, &view, |view| view.grown = 4);
    assert!(
        ends_the_feed(harness, window, 1019),
        "a message that grows keeps its end in view"
    );
    change(harness, window, &view, |view| view.count = 23);
    assert!(
        ends_the_feed(harness, window, 1022),
        "new messages keep the end in view"
    );
    assert!(changes.borrow().is_empty(), "the feed never left its end");

    // behavior: Conversation.releasesOnScrollUp
    let (before, _) = edges(harness, window, 1022).expect("the last message is drawn");
    wheel(harness, window, 6.0);
    assert_eq!(*changes.borrow(), [false], "a short scroll up lets go");
    assert!(has_button(harness, window, JUMP));
    let (after, _) = edges(harness, window, 1022).expect("the last message is drawn");
    assert!((after - before - 6.0).abs() < 1.0, "it moved by the scroll");
    change(harness, window, &view, |view| {
        view.grown = 9;
        view.count = 30;
    });
    let read = edges(harness, window, 1021).expect("the message that was read is drawn");
    wheel(harness, window, 1.0);
    change(harness, window, &view, |view| view.count = 40);
    let (top, _) = edges(harness, window, 1021).expect("the message that was read is drawn");
    assert!(
        (top - read.0 - 1.0).abs() < 1.0,
        "what is read stays where it is, from {} to {top}",
        read.0
    );
    assert_eq!(*changes.borrow(), [false]);

    // behavior: Conversation.jumpsToLatest
    let jump = middle_of(harness, window, Role::Button, JUMP);
    harness.click(window, jump, 1);
    harness.settle(window, 3);
    assert_eq!(jumps.borrow().len(), 1);
    assert_eq!(*changes.borrow(), [false, true]);
    assert!(ends_the_feed(harness, window, 1039));
    assert!(!has_button(harness, window, JUMP));
    change(harness, window, &view, |view| view.count = 42);
    assert!(
        ends_the_feed(harness, window, 1041),
        "after a jump the feed follows again"
    );

    // So does a scroll back to the end.
    wheel(harness, window, 300.0);
    assert!(has_button(harness, window, JUMP));
    wheel(harness, window, -600.0);
    assert!(!has_button(harness, window, JUMP));
    change(harness, window, &view, |view| view.count = 43);
    assert!(ends_the_feed(harness, window, 1042));

    // The app's word: the control shows, and the feed stays where it is.
    changes.borrow_mut().clear();
    change(harness, window, &view, |view| view.at_bottom = Some(false));
    assert!(has_button(harness, window, JUMP));
    change(harness, window, &view, |view| view.count = 46);
    assert!(!ends_the_feed(harness, window, 1045));
    assert_eq!(*changes.borrow(), [false], "the scroll says that it is not");
    change(harness, window, &view, |view| view.at_bottom = Some(true));
    assert!(ends_the_feed(harness, window, 1045));
    assert_eq!(*changes.borrow(), [false, true]);
    change(harness, window, &view, |view| view.count = 47);
    assert!(ends_the_feed(harness, window, 1046), "and follows again");
    harness.close(window);
}

/// The keys scroll the feed, and a press of the jump control by the keyboard leaves the focus
/// there.
fn check_feed_keys(harness: &mut Harness) {
    for windowed in [false, true] {
        let (window, _) = harness.open(|_, cx| cx.new(|_| FeedView::new(windowed, 20)));
        harness.settle(window, 3);
        harness
            .cx
            .update_window(window, |_, window, cx| window.focus_next(cx))
            .expect("window is open");
        harness.settle(window, 1);
        assert_eq!(focused_label(harness, window).as_deref(), Some("Agent"));
        harness.dispatch_key(window, "pageup");
        assert!(has_button(harness, window, JUMP));
        harness.dispatch_key(window, "end");
        assert!(ends_the_feed(harness, window, 1019));
        harness.dispatch_key(window, "home");
        harness.settle(window, 2);
        assert!(edges(harness, window, 1000).is_some_and(|(top, _)| top > 0.0));
        harness.dispatch_key(window, "tab");
        assert_eq!(focused_label(harness, window).as_deref(), Some(JUMP));
        harness.dispatch_key_press(window, "enter");
        harness.settle(window, 2);
        assert!(ends_the_feed(harness, window, 1019));
        assert_eq!(focused_label(harness, window).as_deref(), Some("Agent"));
        harness.close(window);
    }
}

/// A feed in a page that scrolls too.
struct PageView(FeedView, ScrollHandle);
impl Render for PageView {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        div()
            .id("page")
            .size_full()
            .overflow_y_scroll()
            .track_scroll(&self.1)
            .child(self.0.feed())
            .child(div().h(px(2000.0)))
    }
}

/// The wheel scrolls the page only where the feed has no further to go.
fn check_feed_in_page(harness: &mut Harness) {
    for windowed in [false, true] {
        let page = ScrollHandle::new();
        let handle = page.clone();
        let (window, _) =
            harness.open(|_, cx| cx.new(|_| PageView(FeedView::new(windowed, 20), handle)));
        harness.settle(window, 3);
        wheel(harness, window, -100.0);
        assert_eq!(page.offset().y, px(-100.0), "the feed is at its end");
        wheel(harness, window, 60.0);
        assert_eq!(page.offset().y, px(-100.0), "the feed scrolled");
        assert!(has_button(harness, window, JUMP));
        harness.close(window);
    }
}

fn check_long_feed(harness: &mut Harness) {
    // behavior: Conversation.windowsLongFeed
    let (window, view) = harness.open(|_, cx| cx.new(|_| FeedView::new(true, 1000)));
    harness.settle(window, 3);
    let drawn = harness.cx.update(|cx| view.read(cx).drawn.clone());
    let mounted = |drawn: &Log<usize>| {
        let mut rows = std::mem::take(&mut *drawn.borrow_mut());
        rows.sort_unstable();
        rows.dedup();
        rows
    };
    let opened = mounted(&drawn);
    assert!(
        opened.len() < 20 && opened.contains(&1999),
        "a feed of 1,000 opens on its last messages, and drew {opened:?}"
    );
    // Up through messages whose heights nobody knows: each goes as far as the wheel turned.
    let mut number = 1998;
    for _ in 0..40 {
        let (top, _) = edges(harness, window, number).expect("a message in view");
        wheel(harness, window, 90.0);
        let (now, _) = edges(harness, window, number).expect("it is still near the view");
        assert!(
            (now - top - 90.0).abs() < 1.0,
            "message {number} went from {top} to {now}"
        );
        while edges(harness, window, number - 1).is_some_and(|(_, bottom)| bottom > 0.0) {
            number -= 1;
        }
    }
    assert!(number < 1985, "the feed was scrolled past its overdraw");
    let passed = mounted(&drawn);
    assert!(passed.len() < 80, "drew {} messages", passed.len());

    // Earlier messages come in above what is read, which stays.
    let (top, _) = edges(harness, window, number).expect("a message in view");
    change(harness, window, &view, |view| {
        view.first -= 10;
        view.count += 10;
    });
    let (now, _) = edges(harness, window, number).expect("the same message in view");
    assert!((now - top).abs() < 1.0, "it moved from {top} to {now}");
    // At the very start too, where a page of history is asked for.
    harness
        .cx
        .update_window(window, |_, window, cx| window.focus_next(cx))
        .expect("window is open");
    harness.dispatch_key(window, "home");
    harness.settle(window, 2);
    let (top, _) = edges(harness, window, 990).expect("the first message");
    change(harness, window, &view, |view| {
        view.first -= 10;
        view.count += 10;
    });
    let (now, _) = edges(harness, window, 990).expect("the message that was first");
    // The room above the first message is the feed's inset, and between two half of a gap.
    assert!((now - top).abs() < 12.0, "it moved from {top} to {now}");
    let rows = mounted(&drawn);
    assert!(rows.len() < 40, "drew {} messages", rows.len());
    harness.close(window);
}

/// The live region of the feed says new messages when they are whole, and no others.
fn check_feed_says_news(harness: &mut Harness) {
    for windowed in [false, true] {
        let (window, view) = harness.open(|_, cx| cx.new(|_| FeedView::new(windowed, 8)));
        harness.settle(window, 3);
        let said = |harness: &Harness, number: usize| {
            let name = format!("m{number}");
            let tree = harness.tree(window);
            all_nodes(&tree)
                .into_iter()
                .find(|node| node.role() == Role::Article && node.label().as_deref() == Some(&name))
                .map(|node| node.live() == Live::Polite)
        };
        assert_eq!(said(harness, 1007), Some(false), "it was there");
        change(harness, window, &view, |view| view.count = 9);
        assert_eq!(said(harness, 1008), Some(true), "it is new");
        assert_eq!(said(harness, 1007), Some(false));
        let tree = harness.tree(window);
        assert!(
            all_nodes(&tree)
                .iter()
                .any(|node| node.role() == Role::Log && node.label().as_deref() == Some("Agent"))
        );
        harness.close(window);
    }
}

struct AgentView {
    streaming: bool,
    duration: Option<u64>,
    opened: Log<bool>,
    chosen: Log<SharedString>,
    drew: usize,
}

impl Render for AgentView {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        self.drew += 1;
        let (opened, chosen) = (self.opened.clone(), self.chosen.clone());
        let mut reasoning = Reasoning::new(
            "reasoning",
            [
                ReasoningStep::new("plan", "Plan the batches").detail("Four of them"),
                ReasoningStep::new("copy", "Copy them")
                    .status(ReasoningStepStatus::Running)
                    .detail("Two so far"),
                ReasoningStep::new("check", "Check them").status(ReasoningStepStatus::Pending),
            ],
        )
        .streaming(self.streaming)
        .on_open_change(move |open, _, _| opened.borrow_mut().push(open));
        if let Some(duration) = self.duration {
            reasoning = reasoning.duration_ms(duration);
        }
        div()
            .size_full()
            .flex()
            .flex_col()
            .child(
                Message::new("answer", MessageRole::Assistant, "Two of the")
                    .streaming(self.streaming),
            )
            .child(reasoning)
            .child(
                ToolCall::new("tool", "run_tests", ToolCallStatus::Running)
                    .input("--all")
                    .open(false),
            )
            .child(AgentApproval::new("done", "Run it").status(AgentApprovalStatus::Approved))
            .child(
                Sources::new(
                    "cited",
                    "Cited",
                    [
                        SourceItem::new("wcag", "WCAG 2.2")
                            .domain("w3.org")
                            .snippet("Contrast of 4.5:1 for normal text."),
                        SourceItem::new("notes", "Review notes"),
                    ],
                )
                .variant(SourcesVariant::Inline)
                .on_select(move |id, _, _| chosen.borrow_mut().push(id.clone())),
            )
    }
}

fn agent(harness: &mut Harness, streaming: bool) -> (AnyWindowHandle, Entity<AgentView>) {
    let (window, view) = harness.open(|_, cx| {
        cx.new(|_| AgentView {
            streaming,
            duration: None,
            opened: Rc::default(),
            chosen: Rc::default(),
            drew: 0,
        })
    });
    harness.settle(window, 2);
    (window, view)
}

fn text_of(harness: &Harness, window: AnyWindowHandle, text: &str) -> bool {
    let tree = harness.tree(window);
    all_nodes(&tree)
        .iter()
        .any(|node| node.value().as_deref() == Some(text) || node.label().as_deref() == Some(text))
}

/// What the row of a Reasoning says of the time, which is drawn and not a node of its own, is
/// read from the description of its button.
fn elapsed(harness: &Harness, window: AnyWindowHandle) -> Option<String> {
    let tree = harness.tree(window);
    let row = all_nodes(&tree)
        .into_iter()
        .find(|node| node.role() == Role::Button && node.label().as_deref() == Some("Reasoning"))?;
    row.description()
}

/// The steps of the open Reasoning, as they are named.
fn steps(harness: &Harness, window: AnyWindowHandle) -> Vec<String> {
    let tree = harness.tree(window);
    all_nodes(&tree)
        .into_iter()
        .filter(|node| node.role() == Role::ListItem)
        .filter_map(|node| node.label())
        .collect()
}

fn check_reasoning(harness: &mut Harness) {
    // behavior: Reasoning.countsElapsed
    let (window, view) = agent(harness, true);
    assert_eq!(elapsed(harness, window).as_deref(), Some("0s"));
    let mut drew = harness.cx.update(|cx| view.read(cx).drew);
    for seconds in 1..=3 {
        // The frames above have taken a part of the first second, and no whole one.
        harness.cx.advance_clock(Duration::from_secs(1));
        harness.cx.run_until_parked();
        let now = harness.cx.update(|cx| view.read(cx).drew);
        assert!(now <= drew + 1, "one frame a second");
        harness.settle(window, 0);
        harness
            .cx
            .update_window(window, |_, window, cx| {
                window.draw(cx).clear(cx);
            })
            .expect("window is open");
        assert_eq!(elapsed(harness, window), Some(format!("{seconds}s")));
        drew = harness.cx.update(|cx| view.read(cx).drew);
    }
    change(harness, window, &view, |view| view.streaming = false);
    harness.cx.advance_clock(Duration::from_secs(5));
    harness.cx.run_until_parked();
    harness.settle(window, 1);
    assert_eq!(
        elapsed(harness, window).as_deref(),
        Some("3s"),
        "the last count stays, and nothing counts on"
    );
    change(harness, window, &view, |view| view.duration = Some(1420));
    assert_eq!(elapsed(harness, window).as_deref(), Some("1.4s"));

    // It opens by itself, by the keys and by the pointer.
    assert_eq!(steps(harness, window), [""; 0]);
    let row = middle_of(harness, window, Role::Button, "Reasoning");
    harness.click(window, row, 1);
    // Each step says how it stands, which its icon only shows.
    let labels = harness.cx.update(|cx| acme_ui::labels(cx));
    assert_eq!(
        steps(harness, window),
        [
            format!("Plan the batches, {}, Four of them", labels.status_success),
            format!("Copy them, {}, Two so far", labels.status_running),
            format!("Check them, {}", labels.status_pending),
        ]
    );
    harness
        .cx
        .update_window(window, |_, window, cx| window.focus_next(cx))
        .expect("window is open");
    harness.settle(window, 1);
    assert_eq!(focused_label(harness, window).as_deref(), Some("Reasoning"));
    harness.dispatch_key_press(window, "enter");
    assert_eq!(steps(harness, window), [""; 0]);
    let opened = harness.cx.update(|cx| view.read(cx).opened.clone());
    assert_eq!(*opened.borrow(), [true, false]);
    harness.close(window);
}

/// A tool call and a decision name their parts in the app's language.
fn check_labels(harness: &mut Harness) {
    harness
        .cx
        .update(|cx| acme_ui::set_locale(acme_ui::LabelLocale::Ko, false, cx));
    let (window, _) = agent(harness, false);
    let ko = harness.cx.update(|cx| acme_ui::labels(cx));
    let tool = format!("run_tests ({})", ko.status_running);
    assert!(has_button(harness, window, &tool));
    for text in [&ko.assistant, &ko.approved] {
        assert!(text_of(harness, window, text), "{text} is shown");
    }
    for text in ["Assistant", "Approved", "Low risk", "Running"] {
        assert!(!text_of(harness, window, text), "{text} is not translated");
    }
    harness.close(window);
    harness
        .cx
        .update(|cx| acme_ui::set_labels(acme_ui::Labels::default(), cx));
}

/// The rows of pixels that hold the message of an [`AgentView`], and not the parts under it that
/// move too.
fn message_pixels(harness: &mut Harness, window: AnyWindowHandle) -> Vec<u8> {
    let bottom = {
        let tree = harness.tree(window);
        all_nodes(&tree)
            .into_iter()
            .find(|node| node.role() == Role::Article)
            .and_then(|node| node.bounding_box())
            .expect("the message has bounds")
            .y1
    };
    let image = harness
        .cx
        .capture_screenshot(window)
        .expect("the window is drawn");
    let rows = bottom as u32 * image.width() * 4;
    image.as_raw()[..rows as usize].to_vec()
}

fn check_cursor(harness: &mut Harness) {
    // behavior: Message.animatesStreaming
    // The first frame, and whether any differs from it through more than one beat. The clock is
    // the test's own, however long a frame takes to draw.
    let frames = |harness: &mut Harness, streaming: bool| {
        let (window, _) = agent(harness, streaming);
        let first = message_pixels(harness, window);
        let moves = (0..12).any(|_| {
            harness.settle(window, 1);
            message_pixels(harness, window) != first
        });
        harness.close(window);
        (first, moves)
    };
    let (still, moves) = frames(harness, true);
    assert!(!moves, "the cursor is still under reduced motion");
    let (whole, _) = frames(harness, false);
    assert!(still != whole, "a message being written has a cursor");
    harness
        .cx
        .update(|cx| acme_ui::set_motion(MotionPreference::Standard, cx));
    let (_, moves) = frames(harness, true);
    assert!(moves, "the cursor pulses");
    let (_, moves) = frames(harness, false);
    assert!(!moves, "a whole message does not move");
    // The app's own word on motion, where the system has none.
    harness
        .cx
        .update(|cx| acme_ui::set_motion(MotionPreference::Reduced, cx));
    let (_, moves) = frames(harness, true);
    assert!(!moves, "the cursor is still in reduced motion");
    harness.cx.update(|cx| {
        acme_ui::set_motion(MotionPreference::Standard, cx);
        cx.set_reduce_motion(true);
    });

    let (window, _) = agent(harness, true);
    let tree = harness.tree(window);
    let nodes = all_nodes(&tree);
    let article = nodes
        .iter()
        .find(|node| node.role() == Role::Article)
        .expect("a message is an article");
    assert!(article.data().is_busy());
    assert!(text_of(harness, window, "Two of the"), "without the cursor");
    harness.close(window);
}

fn check_citation(harness: &mut Harness) {
    // behavior: Sources.previewsCitation
    let (window, view) = agent(harness, false);
    let chosen = harness.cx.update(|cx| view.read(cx).chosen.clone());
    let (cited, plain) = ("[1] WCAG 2.2, w3.org", "[2] Review notes");
    let parts = ["WCAG 2.2", "w3.org", "Contrast of 4.5:1 for normal text."];
    let shown = |harness: &Harness| parts.map(|part| text_of(harness, window, part));
    assert_eq!(shown(harness), [false; 3]);

    let citation = middle_of(harness, window, Role::Button, cited);
    harness.mouse_move(window, citation, false);
    harness.settle(window, 8);
    assert_eq!(shown(harness), [true; 3], "hover opens the preview");
    harness.click(window, citation, 1);
    assert_eq!(*chosen.borrow(), ["wcag"], "a press still chooses");
    harness.mouse_move(window, point(px(WIDTH - 20.0), px(700.0)), false);
    harness.settle(window, 8);
    assert_eq!(shown(harness), [false; 3]);

    // By the keys, past the rows of the reasoning and the tool call.
    for _ in 0..3 {
        harness
            .cx
            .update_window(window, |_, window, cx| window.focus_next(cx))
            .expect("window is open");
    }
    harness.settle(window, 8);
    assert_eq!(focused_label(harness, window).as_deref(), Some(cited));
    assert_eq!(shown(harness), [true; 3], "focus opens the preview");
    harness.dispatch_key(window, "escape");
    assert_eq!(shown(harness), [false; 3], "Escape closes it");
    assert_eq!(focused_label(harness, window).as_deref(), Some(cited));

    // The other source has nothing more to show than its title.
    let other = middle_of(harness, window, Role::Button, plain);
    harness.mouse_move(window, other, false);
    harness.settle(window, 8);
    assert!(!text_of(harness, window, "Review notes"));
    harness.close(window);
}

struct ComposerView {
    value: SharedString,
    streaming: bool,
    /// Writes the text in capitals, as an app may that changes what it is given.
    loud: bool,
    changes: Log<SharedString>,
    sent: Log<SharedString>,
    triggers: Log<(SharedString, SharedString)>,
    models: Log<SharedString>,
    removed: Log<SharedString>,
}

impl Render for ComposerView {
    fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let (triggers, models, removed) = (
            self.triggers.clone(),
            self.models.clone(),
            self.removed.clone(),
        );
        div().size_full().child(
            PromptInput::new("composer", "Ask", self.value.clone())
                .placeholder("Ask anything")
                .streaming(self.streaming)
                .models([
                    PromptOption::new("fast", "Fast"),
                    PromptOption::new("pro", "Pro"),
                ])
                .model("pro")
                .attachments([PromptAttachment::new("a", "notes.md")])
                .on_change(cx.listener(|this, value: &SharedString, _, cx| {
                    this.changes.borrow_mut().push(value.clone());
                    this.value = if this.loud {
                        value.to_uppercase().into()
                    } else {
                        value.clone()
                    };
                    cx.notify();
                }))
                .on_submit(cx.listener(|this, value: &SharedString, _, cx| {
                    this.sent.borrow_mut().push(value.clone());
                    this.value = SharedString::default();
                    cx.notify();
                }))
                .on_trigger(move |trigger, query, _, _| {
                    triggers.borrow_mut().push((trigger.clone(), query.clone()));
                })
                .on_model_change(move |model, _, _| models.borrow_mut().push(model.clone()))
                .on_attach(|_, _| {})
                .on_remove_attachment(move |id, _, _| removed.borrow_mut().push(id.clone())),
        )
    }
}

fn composer(harness: &mut Harness) -> (AnyWindowHandle, Entity<ComposerView>) {
    let (window, view) = harness.open(|_, cx| {
        cx.new(|_| ComposerView {
            value: SharedString::default(),
            streaming: false,
            loud: false,
            changes: Rc::default(),
            sent: Rc::default(),
            triggers: Rc::default(),
            models: Rc::default(),
            removed: Rc::default(),
        })
    });
    harness.settle(window, 2);
    // A press anywhere in the composer reaches its text.
    harness.click(window, point(px(400.0), px(70.0)), 1);
    assert_eq!(focused_label(harness, window).as_deref(), Some("Ask"));
    (window, view)
}

/// Types into the focused field as the platform does.
fn type_text(harness: &mut Harness, window: AnyWindowHandle, text: &str) {
    for typed in text.chars() {
        let typed = typed.to_string();
        harness.with_input(window, |field| field.replace_text_in_range(None, &typed));
    }
}

fn field_text(harness: &Harness, window: AnyWindowHandle) -> String {
    let tree = harness.tree(window);
    all_nodes(&tree)
        .into_iter()
        .find(|node| node.role() == Role::MultilineTextInput)
        .and_then(|node| node.value())
        .unwrap_or_default()
}

/// How high the field is, in lines.
fn field_lines(harness: &mut Harness, window: AnyWindowHandle) -> f64 {
    let scale = harness
        .cx
        .update_window(window, |_, window, _| f64::from(window.scale_factor()))
        .expect("window is open");
    let line = harness
        .cx
        .update(|cx| f64::from(acme_ui::theme(cx).typography.body.line_height_px()));
    let tree = harness.tree(window);
    let bounds = all_nodes(&tree)
        .into_iter()
        .find(|node| node.role() == Role::MultilineTextInput)
        .and_then(|node| node.bounding_box())
        .expect("the field has bounds");
    (bounds.height() / scale / line).floor()
}

fn check_composer(harness: &mut Harness) {
    // behavior: PromptInput.entersText
    let (window, view) = composer(harness);
    let (changes, sent, triggers) = harness.cx.update(|cx| {
        let view = view.read(cx);
        (
            view.changes.clone(),
            view.sent.clone(),
            view.triggers.clone(),
        )
    });
    type_text(harness, window, "ab");
    assert_eq!(*changes.borrow(), ["a", "ab"]);
    harness.dispatch_key(window, "left");
    type_text(harness, window, "xy");
    assert_eq!(
        *changes.borrow(),
        ["a", "ab", "axb", "axyb"],
        "the caret stays where it was typed"
    );
    assert_eq!(field_text(harness, window), "axyb");
    // An app that changes the text it is given leaves the caret in its place too.
    change(harness, window, &view, |view| view.loud = true);
    type_text(harness, window, "zz");
    assert_eq!(field_text(harness, window), "AXYZZB");
    change(harness, window, &view, |view| {
        view.loud = false;
        view.value = SharedString::default();
    });
    assert_eq!(field_text(harness, window), "");

    // behavior: PromptInput.submitsOnEnter
    harness.dispatch_key(window, "enter");
    assert!(sent.borrow().is_empty(), "there is nothing to send");
    type_text(harness, window, "one");
    harness.dispatch_key(window, "shift-enter");
    type_text(harness, window, "two");
    assert_eq!(field_text(harness, window), "one\ntwo");
    assert_eq!(changes.borrow().last().map(AsRef::as_ref), Some("one\ntwo"));
    assert!(sent.borrow().is_empty(), "Shift+Enter starts a line");
    harness.dispatch_key(window, "enter");
    assert_eq!(*sent.borrow(), ["one\ntwo"]);
    assert_eq!(
        field_text(harness, window),
        "",
        "the app took the text away"
    );
    for keys in ["enter", "shift-enter"] {
        harness.with_input(window, |field| {
            field.replace_and_mark_text_in_range(None, "ni", None);
        });
        harness.dispatch_key(window, keys);
        assert_eq!(
            sent.borrow().len(),
            1,
            "Enter chose a word, and sent nothing"
        );
        assert_eq!(field_text(harness, window), "ni", "nor started a line");
        harness.with_input(window, |field| field.replace_text_in_range(None, "你"));
        assert_eq!(field_text(harness, window), "你");
        change(harness, window, &view, |view| {
            view.value = SharedString::default();
        });
    }
    type_text(harness, window, "wait");
    change(harness, window, &view, |view| view.streaming = true);
    harness.dispatch_key(window, "enter");
    assert_eq!(sent.borrow().len(), 1, "an answer is still being written");
    assert!(has_button(harness, window, "Stop"));
    change(harness, window, &view, |view| view.streaming = false);
    let send = middle_of(harness, window, Role::Button, "Send");
    harness.click(window, send, 1);
    assert_eq!(*sent.borrow(), ["one\ntwo", "wait"]);

    // behavior: PromptInput.reportsTriggers
    triggers.borrow_mut().clear();
    type_text(harness, window, "ask later");
    for _ in 0.." later".len() {
        harness.dispatch_key(window, "left");
    }
    type_text(harness, window, " @ad");
    assert_eq!(field_text(harness, window), "ask @ad later");
    let seen: Vec<_> = triggers
        .borrow()
        .iter()
        .map(|(trigger, query)| format!("{trigger}|{query}"))
        .collect();
    assert_eq!(seen, ["@|", "@|a", "@|ad"], "what is before the caret");
    // The app completes the mention, and the caret goes with the text after it.
    change(harness, window, &view, |view| {
        view.value = "ask @ada later".into();
    });
    type_text(harness, window, "!");
    assert_eq!(field_text(harness, window), "ask @ada! later");
    harness.close(window);
}

/// Whether the send button can be pressed.
fn can_send(harness: &Harness, window: AnyWindowHandle) -> bool {
    let tree = harness.tree(window);
    all_nodes(&tree)
        .into_iter()
        .find(|node| node.role() == Role::Button && node.label().as_deref() == Some("Send"))
        .is_some_and(|node| !node.is_disabled())
}

fn check_composer_sends_composition(harness: &mut Harness) {
    // behavior: PromptInput.sendsComposition
    let (window, view) = composer(harness);
    let (changes, sent) = harness.cx.update(|cx| {
        let view = view.read(cx);
        (view.changes.clone(), view.sent.clone())
    });
    assert!(!can_send(harness, window), "there is nothing to send");
    for (typed, composed, whole) in [
        ("안녕하세", "요", "안녕하세요"),
        // The first syllable, of which the app has heard nothing.
        ("", "네", "네"),
    ] {
        type_text(harness, window, typed);
        harness.with_input(window, |field| {
            field.replace_and_mark_text_in_range(None, composed, None);
        });
        harness.settle(window, 2);
        assert_eq!(field_text(harness, window), whole);
        assert!(can_send(harness, window), "{whole}");
        let send = middle_of(harness, window, Role::Button, "Send");
        harness.click(window, send, 1);
        harness.settle(window, 2);
        assert_eq!(std::mem::take(&mut *sent.borrow_mut()), [whole]);
        assert_eq!(changes.borrow().last().map(AsRef::as_ref), Some(whole));
        assert_eq!(field_text(harness, window), "", "the app took it away");
        assert!(!can_send(harness, window));
        assert_eq!(focused_label(harness, window).as_deref(), Some("Ask"));
        type_text(harness, window, "ok");
        assert_eq!(field_text(harness, window), "ok", "it takes the next one");
        harness.dispatch_key(window, "enter");
        assert_eq!(std::mem::take(&mut *sent.borrow_mut()), ["ok"]);
    }
    harness.close(window);
}

fn check_composer_height(harness: &mut Harness) {
    // behavior: PromptInput.growsWithText
    let (window, view) = composer(harness);
    let lines = |harness: &mut Harness, count: usize| {
        change(harness, window, &view, |view| {
            view.value = vec!["line"; count].join("\n").into();
        });
        harness.settle(window, 2);
        field_lines(harness, window)
    };
    let two = lines(harness, 1);
    assert!((2.0..3.0).contains(&two), "{two} lines with one");
    assert_eq!(lines(harness, 2), two);
    assert_eq!(lines(harness, 5), two + 3.0);
    assert_eq!(lines(harness, 8), two + 6.0);
    assert_eq!(lines(harness, 20), two + 6.0, "from there on it scrolls");
    assert_eq!(lines(harness, 1), two);
    harness.close(window);
}

fn check_composer_controls(harness: &mut Harness) {
    let (window, view) = composer(harness);
    let (models, removed) = harness.cx.update(|cx| {
        let view = view.read(cx);
        (view.models.clone(), view.removed.clone())
    });
    let tree = harness.tree(window);
    let model = all_nodes(&tree)
        .into_iter()
        .find(|node| node.role() == Role::Button && node.label().as_deref() == Some("Model"))
        .expect("the model choice has a name");
    assert_eq!(model.value().as_deref(), Some("Pro"));
    let model = middle_of(harness, window, Role::Button, "Model");
    harness.click(window, model, 1);
    harness.settle(window, 2);
    let fast = middle_of(harness, window, Role::MenuItem, "Fast");
    harness.click(window, fast, 1);
    assert_eq!(*models.borrow(), ["fast"]);
    let remove = middle_of(harness, window, Role::Button, "Remove notes.md");
    harness.click(window, remove, 1);
    assert_eq!(*removed.borrow(), ["a"]);
    assert!(has_button(harness, window, "Attach"));
    harness.close(window);
}

/// A vote is a toggle, which says that it is on.
struct VoteView;
impl Render for VoteView {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        div().size_full().child(
            Message::new("voted", MessageRole::Assistant, "Done.")
                .feedback(acme_ui::MessageFeedback::Up)
                .on_feedback(|_, _, _| {}),
        )
    }
}

fn check_vote(harness: &mut Harness) {
    let (window, _) = harness.open(|_, cx| cx.new(|_| VoteView));
    harness.settle(window, 2);
    let labels = harness.cx.update(|cx| acme_ui::labels(cx));
    let tree = harness.tree(window);
    let toggled = |label: &SharedString| {
        all_nodes(&tree)
            .iter()
            .find(|node| node.label().as_deref() == Some(label.as_ref()))
            .and_then(|node| node.toggled())
    };
    assert_eq!(toggled(&labels.helpful), Some(Toggled::True));
    assert_eq!(toggled(&labels.not_helpful), Some(Toggled::False));
    drop(tree);
    harness.close(window);
}

const MARKDOWN: &str = "## What failed

Two checks **failed** in [the *web* suite](https://xds.dev/runs/1):

3. `build`, on ~~Tuesday~~ today
4. `test`
   - in Safari

> Try it again.

```sh
pnpm test
```

| Check | Time |
| --- | --: |
| build | 12 |

---

<img src=x> ![A chart](https://xds.dev/chart.png) [no](javascript:alert(1))";

/// A message in Markdown, whose links the app opens where it asks for it.
struct MarkdownView {
    content: SharedString,
    streaming: bool,
    asks: bool,
    pressed: Log<SharedString>,
}

impl Render for MarkdownView {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        let pressed = self.pressed.clone();
        let mut message = Message::new("answer", MessageRole::Assistant, self.content.clone())
            .markdown(true)
            .streaming(self.streaming);
        if self.asks {
            message =
                message.on_link_press(move |href, _, _| pressed.borrow_mut().push(href.clone()));
        }
        div().size_full().child(message)
    }
}

fn markdown(
    harness: &mut Harness,
    content: &'static str,
    streaming: bool,
) -> (AnyWindowHandle, Entity<MarkdownView>) {
    let (window, view) = harness.open(|_, cx| {
        cx.new(|_| MarkdownView {
            content: content.into(),
            streaming,
            asks: true,
            pressed: Rc::default(),
        })
    });
    harness.settle(window, 2);
    (window, view)
}

/// What the nodes of a role are named, in order.
fn named(harness: &Harness, window: AnyWindowHandle, role: Role) -> Vec<String> {
    let tree = harness.tree(window);
    all_nodes(&tree)
        .into_iter()
        .filter(|node| node.role() == role)
        .map(|node| node.label().unwrap_or_default())
        .collect()
}

fn check_markdown(harness: &mut Harness) {
    let (window, _) = markdown(harness, MARKDOWN, false);
    // behavior: Message.drawsMarkdown
    assert_eq!(
        named(harness, window, Role::Heading),
        ["Assistant", "What failed"]
    );
    for text in [
        "Two checks failed in the web suite:",
        "3.",
        "build, on Tuesday today",
        "4.",
        "test",
        "in Safari",
        "Try it again.",
        "<img src=x> A chart no",
    ] {
        assert!(
            named(harness, window, Role::Label).contains(&text.to_owned()),
            "{text} is read"
        );
    }
    assert_eq!(named(harness, window, Role::List).len(), 2);
    assert_eq!(named(harness, window, Role::ListItem).len(), 3);
    assert_eq!(named(harness, window, Role::Blockquote).len(), 1);
    assert_eq!(named(harness, window, Role::Table), ["Check, Time"]);
    let labels = harness.cx.update(|cx| acme_ui::labels(cx));
    assert!(has_button(harness, window, &labels.copy), "the code's own");
    // What is new of it is said once, as a whole and without its marks.
    let tree = harness.tree(window);
    let said: Vec<_> = all_nodes(&tree)
        .into_iter()
        .filter(|node| node.role() == Role::Group && node.value().is_some())
        .map(|node| node.value().unwrap_or_default())
        .collect();
    assert_eq!(said.len(), 1);
    assert!(said[0].starts_with("What failed\nTwo checks failed in the web suite:\nbuild"));
    drop(tree);
    harness.close(window);

    // behavior: Message.opensSafeLinks
    let content = "[no](javascript:alert) in [the *web* suite](https://xds.dev/runs/1)";
    let (window, view) = markdown(harness, content, false);
    assert_eq!(named(harness, window, Role::Link), ["the web suite"]);
    let link = middle_of(harness, window, Role::Link, "the web suite");
    harness.click(window, link, 1);
    let pressed = harness.cx.update(|cx| view.read(cx).pressed.clone());
    assert_eq!(*pressed.borrow(), ["https://xds.dev/runs/1"]);
    assert_eq!(*harness.opened.borrow(), [""; 0]);
    // By the keys, and by the system where the app does not ask for it.
    change(harness, window, &view, |view| view.asks = false);
    harness
        .cx
        .update_window(window, |_, window, cx| window.focus_next(cx))
        .expect("window is open");
    harness.settle(window, 1);
    assert_eq!(
        focused_label(harness, window).as_deref(),
        Some("the web suite")
    );
    harness.dispatch_key_press(window, "enter");
    assert_eq!(*pressed.borrow(), ["https://xds.dev/runs/1"]);
    assert_eq!(harness.opened.take(), ["https://xds.dev/runs/1"]);

    // The text is one, which is selected across the link, and the drag presses nothing.
    let y = f32::from(link.y);
    assert_eq!(
        dragged(harness, window, (0.0, y), (WIDTH - 1.0, y)),
        "no in the web suite"
    );
    assert_eq!(harness.opened.take(), [""; 0]);

    // A selection goes on over the blocks, without the marks of a list.
    // behavior: Message.selectsText
    let content = "# Plan\n\nRead **it**.\n\n1. Then\n2. Done";
    change(harness, window, &view, |view| view.content = content.into());
    let from = middle_of(harness, window, Role::Heading, "Plan");
    let to = middle_of(harness, window, Role::Label, "Done");
    let (from, to) = ((20.0, f32::from(from.y)), (WIDTH - 1.0, f32::from(to.y)));
    assert_eq!(
        dragged(harness, window, from, to),
        "Plan\nRead it.\nThen\nDone"
    );
    // The texts around the selected ones stay out of it.
    let end = middle_of(harness, window, Role::Label, "Then");
    assert_eq!(
        dragged(harness, window, from, (WIDTH - 1.0, f32::from(end.y))),
        "Plan\nRead it.\nThen"
    );

    // A link is pressed where its words are, also at the start of a line that wraps.
    let mut lines = Vec::new();
    for words in 12..32 {
        let content = format!("{}[link](https://xds.dev)", "words ".repeat(words));
        change(harness, window, &view, |view| view.content = content.into());
        let link = middle_of(harness, window, Role::Link, "link");
        harness.click(window, link, 1);
        assert_eq!(harness.opened.take(), ["https://xds.dev"], "{words}");
        lines.push(f32::from(link.y));
    }
    assert!(lines.last() > lines.first(), "it wrapped");
    harness.close(window);
}

fn check_markdown_cursor(harness: &mut Harness) {
    // behavior: Message.drawsMarkdown
    // The height of a message that streams in, and of one that has come.
    let height = |harness: &mut Harness, content: &'static str, streaming: bool| {
        let (window, _) = markdown(harness, content, streaming);
        let tree = harness.tree(window);
        let bounds = all_nodes(&tree)
            .into_iter()
            .find(|node| node.role() == Role::Article)
            .and_then(|node| node.bounding_box())
            .expect("the message is drawn");
        drop(tree);
        harness.close(window);
        bounds.height()
    };
    // At the end of a text the cursor takes no line of its own, and after code it does.
    let text = "# Plan\n\n- Read the **first";
    assert_eq!(height(harness, text, true), height(harness, text, false));
    let code = "# Plan\n\n```ts\nconst";
    assert!(height(harness, code, true) > height(harness, code, false) + 20.0);
}

pub fn check(harness: &mut Harness) {
    check_markdown(harness);
    check_markdown_cursor(harness);
    code_and_the_text_of_a_message_are_selected(harness);
    check_feed(harness, false);
    check_feed(harness, true);
    check_feed_keys(harness);
    check_feed_in_page(harness);
    check_long_feed(harness);
    check_feed_says_news(harness);
    check_reasoning(harness);
    check_labels(harness);
    check_cursor(harness);
    check_citation(harness);
    check_composer(harness);
    check_composer_sends_composition(harness);
    check_composer_height(harness);
    check_composer_controls(harness);
    check_vote(harness);
}

/// What the messages under the code say. So many that the order they are copied in is not the right
/// one by chance.
const SAID: [&str; 6] = [
    "Two of the checks failed.",
    "The server was full.",
    "Try it again.",
    "It passed.",
    "Shall I merge it?",
    "Done.",
];

/// Code with its lines numbered at the top of the window, over the messages.
struct Selectable;

impl Render for Selectable {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        div()
            .size_full()
            .flex()
            .flex_col()
            .child(
                CodeBlock::new("code", "let a = 1\r\nlet b = 2")
                    .copyable(false)
                    .show_line_numbers(true)
                    .h(px(200.0)),
            )
            .children(SAID.iter().enumerate().map(|(index, &text)| {
                Message::new(format!("message-{index}"), MessageRole::Assistant, text)
            }))
    }
}

/// What is selected after the pointer is dragged between two points.
fn dragged(cx: &mut Harness, window: AnyWindowHandle, from: (f32, f32), to: (f32, f32)) -> String {
    cx.mouse_down(window, point(px(from.0), px(from.1)));
    let middle = (from.0.midpoint(to.0), from.1.midpoint(to.1));
    cx.mouse_move(window, point(px(middle.0), px(middle.1)), true);
    cx.mouse_move(window, point(px(to.0), px(to.1)), true);
    cx.mouse_up(window, point(px(to.0), px(to.1)));
    cx.cx
        .update_window(window, |_, window, cx| {
            TextSelection::selected_text(window, cx)
        })
        .expect("window is open")
}

fn code_and_the_text_of_a_message_are_selected(cx: &mut Harness) {
    let (window, _) = cx.open(|_, cx| cx.new(|_| Selectable));
    let edge = WIDTH - 1.0;
    // behavior: CodeBlock.selectsText
    // From the start of the code, past the numbers, down to under its last line.
    assert_eq!(
        dragged(cx, window, (50.0, 25.0), (edge, 100.0)),
        "let a = 1\nlet b = 2"
    );
    // behavior: Message.selectsText
    cx.settle(window, 2);
    let tree = cx.tree(window);
    let texts: Vec<_> = all_nodes(&tree)
        .into_iter()
        .filter(|node| node.role() == Role::Paragraph)
        .map(|node| f32::from(middle(cx, window, &node).y))
        .collect();
    assert_eq!(texts.len(), SAID.len());
    assert_eq!(
        dragged(cx, window, (16.0, texts[0]), (edge, texts[0])),
        SAID[0]
    );
    // On to the next ones, in the order they are read, and without the others of the window.
    assert_eq!(
        dragged(cx, window, (20.0, texts[0]), (edge, texts[5])),
        SAID.join("\n")
    );
    assert_eq!(
        dragged(cx, window, (20.0, texts[1]), (edge, texts[3])),
        SAID[1..=3].join("\n")
    );
}
