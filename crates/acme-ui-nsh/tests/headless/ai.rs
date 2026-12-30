use std::time::Duration;

use acme_ui_nsh::{
    AgentApproval, AgentApprovalStatus, AgentApprovalTone, CodeBlock, Conversation, Message,
    MessageRole, PromptAttachment, PromptInput, PromptOption, Reasoning, ReasoningStep,
    ReasoningStepStatus, SourceItem, Sources, ToolCall, ToolCallStatus,
};
use nsh_core::{Command, PayloadValue};

use super::*;

const SECOND: Duration = Duration::from_secs(1);

/// Both forms of a component: under a pointer, and under a finger on each kind of phone.
const DEVICES: [Device; 3] = [Device::Desktop, PHONES[0], PHONES[1]];

/// Messages of one, two or three lines.
fn message(index: usize) -> Message {
    let lines = vec![format!("Message {index}"); index % 3 + 1].join("\n");
    Message::new(MessageRole::Assistant, lines)
}

/// Every text on screen and where it is laid out, from the top.
fn placed(app: &Headless) -> Vec<(String, Bounds<Points>)> {
    let nodes = app.screen().layout_nodes();
    let mut texts: Vec<_> = nodes
        .into_iter()
        .filter_map(|node| Some((node.text?.text.text.clone(), node.bounds)))
        .collect();
    texts.sort_by(|a, b| a.1.origin.y.0.total_cmp(&b.1.origin.y.0));
    texts
}

fn chat_bounds(app: &Headless) -> Bounds<Points> {
    let feed = app.screen().layout("label:Chat").expect("one feed");
    feed.expect("laid out").bounds
}

/// How far the last message's text ends above the end of the feed's window: a message's own
/// padding while the feed is at its end.
fn tail(app: &Headless) -> f32 {
    let feed = chat_bounds(app);
    let last = placed(app)
        .into_iter()
        .rfind(|(text, _)| text.starts_with("Message") || text.starts_with("Word"));
    feed.bottom().0 - last.expect("a message").1.bottom().0
}

/// Whether the feed is at its end.
fn at_end(app: &Headless) -> bool {
    (0.0..40.0).contains(&tail(app))
}

/// Where the first message is, which scrolling and what arrives above it move.
fn first_top(app: &Headless) -> f32 {
    let first = placed(app)
        .into_iter()
        .find(|(text, _)| text.starts_with("Message"));
    first.expect("a message").1.origin.y.0
}

pub(super) fn announced(app: &Headless) -> Vec<String> {
    app.screen()
        .commands()
        .iter()
        .filter_map(|(_, command)| match command {
            Command::Announce(text) => Some(text.clone()),
            _ => None,
        })
        .collect()
}

/// A feed of twelve messages in a window of 300 points, with buttons that change it.
fn chat(
    on_at_bottom: impl Fn(bool) + Clone + 'static,
    on_jump: impl Fn(()) + Clone + 'static,
) -> AnyElement {
    let count = signal(12_usize);
    let growing = signal(String::from("Word"));
    view()
        .flex_col()
        .child(
            Conversation::new("Chat")
                .h(px(300.0))
                .child(view().flex_col().child(each(
                    move || (0..count.get()).collect::<Vec<_>>(),
                    |index: &usize| *index,
                    |_, index| message(index.get()),
                )))
                .child(Message::new(MessageRole::Assistant, move || growing.get()))
                .on_at_bottom_change(on_at_bottom)
                .on_jump_to_latest(move || on_jump(())),
        )
        .child(button("Add").on_press(move || count.set(count.get_untracked() + 1)))
        .child(button("Grow").on_press(move || {
            growing.set(format!("{}\nand more", growing.get_untracked()));
        }))
        .into_element()
}

#[test]
fn a_conversation_follows_its_end_until_the_reader_scrolls_up() {
    let _guard = serial();
    for device in DEVICES {
        let (at_bottom, on_at_bottom) = recorder::<bool>();
        let (jumped, on_jump) = recorder::<()>();
        let mut app = mount_on(device, move || chat(on_at_bottom.clone(), on_jump.clone()));

        // behavior: Conversation.sticksToBottom
        assert!(at_end(&app), "it opens at its end, {device:?}");
        for change in ["text:Add", "text:Grow", "text:Grow", "text:Add"] {
            let before = first_top(&app);
            app.press(change).expect("change the feed");
            assert!(at_end(&app), "{change} on {device:?}: {} below", tail(&app));
            assert!(first_top(&app) < before, "the feed grew");
        }
        assert!(!app.screen().shows("Jump to latest"));
        assert_eq!(recorded(&at_bottom), None, "it never left its end");

        // behavior: Conversation.releasesOnScrollUp
        app.scroll("label:Chat", px(-10.0)).expect("scroll up");
        assert_eq!(recorded(&at_bottom), Some(false));
        assert!(app.screen().shows("Jump to latest"));
        app.scroll("label:Chat", px(-80.0)).expect("scroll up");
        let reading = first_top(&app);
        app.press("text:Add").expect("a message arrives");
        app.press("text:Grow").expect("the last one grows");
        assert_eq!(first_top(&app), reading, "what is read stays");

        // behavior: Conversation.jumpsToLatest
        app.press("text:Jump to latest").expect("jump");
        assert_eq!(recorded(&jumped), Some(()));
        assert_eq!(recorded(&at_bottom), Some(true));
        assert!(at_end(&app), "it is at the end, {device:?}");
        assert!(!app.screen().shows("Jump to latest"));
        app.press("text:Grow").expect("the last one grows");
        assert!(at_end(&app), "it follows again");
    }
}

#[test]
fn a_conversation_follows_again_at_the_end_the_reader_scrolls_to() {
    let _guard = serial();
    let (at_bottom, on_at_bottom) = recorder::<bool>();
    let mut app = mount(move || chat(on_at_bottom.clone(), |()| {}));
    app.scroll("label:Chat", px(-200.0)).expect("scroll up");
    assert_eq!(recorded(&at_bottom), Some(false));
    // Not to the last point: near the end is there.
    app.scroll("label:Chat", px(190.0)).expect("scroll down");
    assert_eq!(recorded(&at_bottom), Some(true));
    app.press("text:Add").expect("a message arrives");
    assert!(at_end(&app));
}

#[test]
fn a_conversation_takes_the_apps_word_on_where_it_is() {
    let _guard = serial();
    let (at_bottom, on_at_bottom) = recorder::<bool>();
    let mut app = mount(move || {
        let there = signal(true);
        let count = signal(30_usize);
        view()
            .flex_col()
            .child(
                Conversation::new("Chat")
                    .h(px(300.0))
                    .at_bottom(there)
                    .on_at_bottom_change(on_at_bottom.clone())
                    .count(count)
                    .render_item(message),
            )
            .child(button("Add").on_press(move || count.set(31)))
            .child(button("Leave").on_press(move || there.set(false)))
            .child(button("Return").on_press(move || there.set(true)))
            .into_element()
    });
    app.scroll("label:Chat", px(-200.0)).expect("scroll up");
    assert_eq!(recorded(&at_bottom), Some(false), "it says what it sees");
    assert!(!app.screen().shows("Jump to latest"), "the app decides");
    app.press("text:Leave").expect("the app agrees");
    assert!(app.screen().shows("Jump to latest"));
    app.press("text:Return").expect("the app goes back");
    assert!(at_end(&app), "the feed goes with it");
    app.scroll("label:Chat", px(-200.0)).expect("scroll up");
    app.press("text:Add").expect("a message arrives");
    assert!(at_end(&app), "which holds it there");
}

#[test]
fn a_conversation_that_fits_is_as_tall_as_its_messages_and_at_its_end() {
    let _guard = serial();
    for device in DEVICES {
        for rows in [false, true] {
            let (at_bottom, on_at_bottom) = recorder::<bool>();
            let mut app = mount_on(device, move || {
                let count = signal(2_usize);
                let feed = Conversation::new("Chat").on_at_bottom_change(on_at_bottom.clone());
                // Messages the feed holds itself, or rows it makes.
                let feed = if rows {
                    feed.count(count).render_item(message)
                } else {
                    feed.child(view().flex_col().child(each(
                        move || (0..count.get()).collect::<Vec<_>>(),
                        |index: &usize| *index,
                        |_, index| message(index.get()),
                    )))
                };
                scroll()
                    .child(feed)
                    .child(button("Add").on_press(move || count.set(count.get_untracked() + 1)))
                    .into_element()
            });
            let whole = |app: &Headless, messages: usize| {
                let feed = chat_bounds(app);
                // The first message's author, over its text.
                let first = placed(app).first().expect("a text").1.origin.y.0;
                let above = first - feed.origin.y.0;
                assert!(
                    (0.0..40.0).contains(&above) && at_end(app),
                    "{messages} messages on {device:?}, rows: {rows}: {above} above, {} below",
                    tail(app)
                );
                let newest = format!("Message {}", messages - 1);
                let texts = app.screen().texts();
                assert!(texts.iter().any(|text| text.starts_with(&newest)));
                assert!(!app.screen().shows("Jump to latest"), "all of it shows");
            };
            whole(&app, 2);
            app.press("text:Add").expect("a message arrives");
            whole(&app, 3);
            assert_eq!(recorded(&at_bottom), None, "it never left its end");
        }
    }
}

#[test]
fn a_conversation_scrolls_in_the_height_its_parent_gives_it() {
    let _guard = serial();
    for device in DEVICES {
        for rows in [false, true] {
            let mut app = mount_on(device, move || {
                let feed = Conversation::new("Chat");
                let feed = if rows {
                    feed.count(20_usize).render_item(message)
                } else {
                    (0..20).fold(feed, |feed, index| feed.child(message(index)))
                };
                // As the style of a TSX component does, which is on a view around it.
                view().h(px(300.0)).child(feed).into_element()
            });
            assert_eq!(chat_bounds(&app).size.height.0, 300.0, "{device:?} {rows}");
            assert!(at_end(&app), "{device:?} {rows}");
            app.scroll("label:Chat", px(-100.0)).expect("scroll up");
            assert!(app.screen().shows("Jump to latest"));
        }
    }
}

#[test]
fn a_long_conversation_makes_the_messages_near_the_view_and_keeps_its_place() {
    let _guard = serial();
    for device in DEVICES {
        let mut app = mount_on(device, || {
            let first = signal(1_000_usize);
            view()
                .flex_col()
                .child(
                    Conversation::new("Chat")
                        .h(px(400.0))
                        .count(move || 2_000 - first.get())
                        .item_key(move |index| (first.get() + index).to_string())
                        .render_item(move |index| message(first.get() + index)),
                )
                .child(button("Earlier").on_press(move || first.set(first.get_untracked() - 50)))
                .into_element()
        });

        // behavior: Conversation.windowsLongFeed
        assert!(at_end(&app), "it opens at its end, {device:?}");
        let made = |app: &Headless| {
            let texts = app.screen().texts();
            texts.iter().filter(|text| text.contains("Message")).count()
        };
        assert!(app.screen().shows("Message 1999\nMessage 1999"));
        assert!((3..60).contains(&made(&app)), "{} made", made(&app));

        // Up through rows whose heights are not known yet: each one that shows stays where it is.
        for _ in 0..4 {
            app.scroll("label:Chat", px(-600.0)).expect("scroll up");
        }
        assert!((3..60).contains(&made(&app)), "{} made", made(&app));
        let (reading, top) = shown_message(&app);
        app.press("text:Earlier").expect("earlier messages come in");
        let after = top_of(&app, &reading).expect("the message read is still there");
        assert!(
            (after - top).abs() <= 1.0,
            "{reading:?} moved from {top} to {after}"
        );
    }
}

/// A message in the middle of the feed and where it is.
fn shown_message(app: &Headless) -> (String, f32) {
    let middle = chat_bounds(app).center().y.0;
    placed(app)
        .into_iter()
        .filter(|(text, _)| text.starts_with("Message"))
        .map(|(text, at)| (text, at.origin.y.0))
        .min_by(|a, b| (a.1 - middle).abs().total_cmp(&(b.1 - middle).abs()))
        .expect("a message")
}

fn top_of(app: &Headless, text: &str) -> Option<f32> {
    let texts = placed(app);
    let found = texts.iter().find(|(shown, _)| shown == text);
    found.map(|(_, at)| at.origin.y.0)
}

#[test]
fn a_conversation_reads_out_what_arrives_and_not_what_was_there() {
    let _guard = serial();
    for long in [false, true] {
        let mut app = mount(move || {
            let messages = signal(vec![String::from("Hello"), String::from("Hi")]);
            let streaming = signal(false);
            let draw = move |index: usize| {
                let last = move || messages.with(|all| index + 1 == all.len());
                Message::new(MessageRole::Assistant, move || {
                    messages.with(|all| all.get(index).cloned().unwrap_or_default())
                })
                .streaming(move || streaming.get() && last())
            };
            let feed = Conversation::new("Chat").streaming(streaming);
            let feed = if long {
                feed.count(move || messages.with(Vec::len))
                    .render_item(draw)
            } else {
                feed.child(view().child(each(
                    move || (0..messages.with(Vec::len)).collect::<Vec<_>>(),
                    |index: &usize| *index,
                    move |_, index| draw(index.get()),
                )))
            };
            view()
                .child(feed)
                .child(button("Start").on_press(move || {
                    streaming.set(true);
                    messages.update(|all| all.push("One".into()));
                }))
                .child(button("Word").on_press(move || {
                    messages.update(|all| all[2].push_str(" two"));
                }))
                .child(button("End").on_press(move || streaming.set(false)))
                .into_element()
        });
        assert_eq!(announced(&app), Vec::<String>::new(), "nothing is news yet");
        app.press("text:Start").expect("a reply begins");
        app.press("text:Word").expect("a word arrives");
        assert_eq!(announced(&app), Vec::<String>::new(), "not word by word");
        let state = app.screen().accessibility_state("role:region[Chat]");
        assert!(state.expect("the feed").busy);
        app.press("text:End").expect("the reply is whole");
        assert_eq!(announced(&app), ["Assistant. One two"], "long: {long}");
    }
}

#[test]
fn an_empty_conversation_says_so() {
    let _guard = serial();
    let mut app = mount(|| {
        let count = signal(0_usize);
        view()
            .child(
                Conversation::new("Chat")
                    .empty("Ask something")
                    .count(count)
                    .render_item(message),
            )
            .child(button("Add").on_press(move || count.set(1)))
            .into_element()
    });
    assert!(app.screen().shows("Ask something"));
    app.press("text:Add").expect("a message arrives");
    assert!(!app.screen().shows("Ask something"));
    assert!(app.screen().shows("Message 0"));
}

/// How the views mounted from now on animate by themselves.
fn animations(app: &mut Headless) -> Arc<Mutex<Vec<Keyframes>>> {
    let seen = Arc::new(Mutex::new(Vec::new()));
    let writer = Arc::clone(&seen);
    app.observe(move |_, batch| {
        let mut seen = writer.lock().expect("recorder lock");
        for item in &batch.items {
            if let MountItem::ViewStyle { style, .. } = item {
                seen.extend(style.animation.as_ref().map(|running| running.keyframes));
            }
        }
    });
    seen
}

#[test]
fn a_streaming_message_pulses_its_cursor_unless_motion_is_reduced() {
    let _guard = serial();
    // behavior: Message.animatesStreaming
    for reduced in [false, true] {
        let mut app = mount(|| {
            let streaming = signal(false);
            view()
                .child(Message::new(MessageRole::Assistant, "Thinking").streaming(streaming))
                .child(button("Toggle").on_press(move || {
                    streaming.set(!streaming.get_untracked());
                }))
                .into_element()
        });
        app.set_environment("motion", |env| env.reduce_motion = reduced)
            .expect("the user's setting");
        let seen = animations(&mut app);
        app.press("text:Toggle").expect("it streams");
        let pulses = seen
            .lock()
            .expect("recorder lock")
            .contains(&Keyframes::Pulse);
        assert_eq!(pulses, !reduced, "reduced motion: {reduced}");
        let state = app.screen().accessibility_state("label:Assistant");
        assert!(state.expect("the message").busy);
    }
}

/// A composer whose app keeps the text, and gives back what it is told.
fn composer(
    keeps: bool,
    on_change: impl Fn(SharedString) + Clone + 'static,
    on_submit: impl Fn(SharedString) + Clone + 'static,
    on_trigger: impl Fn((SharedString, SharedString)) + Clone + 'static,
) -> AnyElement {
    let value = signal(SharedString::from(""));
    PromptInput::new("Message", value)
        .placeholder("Ask")
        .on_change(move |text| {
            if keeps {
                value.set(text.clone());
            }
            on_change(text);
        })
        .on_submit(move |text| {
            on_submit(text);
            value.set("".into());
        })
        .on_trigger(move |trigger, query| on_trigger((trigger, query)))
        .into_element()
}

#[test]
fn a_prompt_reports_its_text_and_keeps_its_caret() {
    let _guard = serial();
    // behavior: PromptInput.entersText
    for device in DEVICES {
        let (text, on_change) = recorder::<SharedString>();
        let mut app = mount_on(device, move || {
            composer(true, on_change.clone(), |_| {}, |_| {})
        });
        app.type_text("text:Ask", "Hello wrld").expect("type");
        assert_eq!(recorded(&text).as_deref(), Some("Hello wrld"));
        // Back into the word: the value the app gives back at each key leaves the caret there.
        let sent = app.screen().commands().len();
        app.type_text("text:Hello wrld", "!").expect("type on");
        assert_eq!(recorded(&text).as_deref(), Some("Hello wrld!"));
        assert_eq!(
            app.screen().commands().len(),
            sent,
            "nothing is written back into the field on {device:?}"
        );
    }
}

#[test]
fn a_prompt_grows_from_two_lines_to_eight_and_then_scrolls() {
    let _guard = serial();
    // behavior: PromptInput.growsWithText
    for device in DEVICES {
        let mut app = mount_on(device, || composer(true, |_| {}, |_| {}, |_| {}));
        let line = tokens::DEFAULT_THEME.typography.body.line_height_px();
        let height = |app: &Headless| {
            let nodes = app.screen().layout_nodes();
            let field = nodes
                .iter()
                .find(|node| node.kind == nsh_core::ViewKind::Input);
            field.expect("the field").bounds.size.height.0
        };
        let whole = |lines: f32| (lines * line).round();
        assert_eq!(height(&app).round(), whole(2.0));
        let mut typed = String::from("text:Ask");
        let mut held = String::new();
        for lines in 1..=12_u8 {
            let more = if lines == 1 {
                "1".to_owned()
            } else {
                format!("\n{lines}")
            };
            app.type_text(&typed, &more).expect("type a line");
            held.push_str(&more);
            typed = format!("text:{held}");
            let shown = whole(f32::from(lines.clamp(2, 8)));
            assert_eq!(height(&app).round(), shown, "{lines} lines on {device:?}");
        }
    }
}

/// An edit that leaves the caret inside the text, told of in the order the platform does: the
/// caret first by `AppKit` and `UIKit`, the text first by Android.
fn edit_at(app: &mut Headless, text_first: bool, field: &str, text: &str, caret: u32) {
    let id = app.screen().id(field).expect("the field");
    let mut events = [
        (
            EventKind::SelectionChange,
            EventPayload::Map(vec![
                ("start", PayloadValue::Number(f64::from(caret))),
                ("end", PayloadValue::Number(f64::from(caret))),
            ]),
        ),
        (
            EventKind::ChangeText,
            EventPayload::Text {
                text: text.to_owned(),
                count: 1_000,
            },
        ),
    ];
    if text_first {
        events.reverse();
    }
    for (kind, payload) in events {
        app.engine().control().dispatch_event(id, kind, payload);
    }
    app.settle();
}

#[test]
fn a_prompt_reports_the_trigger_before_the_caret() {
    let _guard = serial();
    // behavior: PromptInput.reportsTriggers
    for device in DEVICES {
        let (trigger, on_trigger) = recorder::<(SharedString, SharedString)>();
        let mut app = mount_on(device, move || {
            composer(true, |_| {}, |_| {}, on_trigger.clone())
        });
        let last = || recorded(&trigger).map(|(first, rest)| format!("{first} {rest}"));
        app.type_text("text:Ask", "Mail a@b").expect("type");
        assert_eq!(last(), None, "an address is no mention");
        app.type_text("text:Mail a@b", " @")
            .expect("a mention begins");
        assert_eq!(last().as_deref(), Some("@ "));
        app.type_text("text:Mail a@b @", "ada")
            .expect("type its name");
        assert_eq!(last().as_deref(), Some("@ ada"), "{device:?}");
        app.type_text("text:Mail a@b @ada", " or")
            .expect("the word ends");
        assert_eq!(last().as_deref(), Some("@ ada"), "nothing after it");
        app.type_text("text:Mail a@b @ada or", " /sum")
            .expect("a command");
        assert_eq!(last().as_deref(), Some("/ sum"));
        // In the middle of the text: what follows the caret is no part of it.
        let text_first = matches!(device, Device::Phone(Os::Android));
        edit_at(
            &mut app,
            text_first,
            "text:Mail a@b @ada or /sum",
            "Mail a@b @adam or /sum",
            14,
        );
        assert_eq!(last().as_deref(), Some("@ adam"), "{device:?}");
    }
}

#[test]
fn return_sends_a_prompt_from_a_keyboard() {
    let _guard = serial();
    // behavior: PromptInput.submitsOnEnter
    let (sent, on_submit) = recorder::<SharedString>();
    let (text, on_change) = recorder::<SharedString>();
    let mut app = mount(move || composer(true, on_change.clone(), on_submit.clone(), |_| {}));
    app.type_text("text:Ask", " ").expect("type a space");
    app.press_key("enter").expect("Return");
    assert_eq!(recorded(&sent), None, "there is nothing to send");
    app.type_text("text: ", "One").expect("type");
    app.press_key("shift+enter").expect("Shift and Return");
    assert_eq!(recorded(&sent), None);
    assert_eq!(recorded(&text).as_deref(), Some(" One\n"), "a line begins");
    app.compose("text: One\n", "は")
        .expect("an input method composes");
    app.press_key("enter")
        .expect("Return takes the composition");
    assert_eq!(recorded(&sent), None, "and sends nothing");
    app.press_key("enter").expect("Return");
    assert_eq!(recorded(&sent).as_deref(), Some(" One\nは"));
    assert_eq!(app.screen().count("text:Ask"), Ok(1), "the app emptied it");

    // An on-screen keyboard's only Return starts a line, and the button sends.
    for phone in PHONES {
        let (sent, on_submit) = recorder::<SharedString>();
        let mut app = mount_on(phone, move || {
            composer(true, |_| {}, on_submit.clone(), |_| {})
        });
        app.type_text("text:Ask", "One").expect("type");
        app.submit("text:One").expect("Return");
        assert_eq!(recorded(&sent), None);
        app.press("text:Send").expect("send it");
        assert_eq!(recorded(&sent).as_deref(), Some("One\n"));
    }
}

#[test]
fn a_prompt_names_its_models_and_stops_a_reply() {
    let _guard = serial();
    let (model, on_model) = recorder::<SharedString>();
    let (stopped, on_stop) = recorder::<()>();
    let (removed, on_remove) = recorder::<SharedString>();
    let mut app = mount(move || {
        let model = signal(SharedString::from("fast"));
        let streaming = signal(false);
        let (on_model, on_stop) = (on_model.clone(), on_stop.clone());
        PromptInput::new("Message", "Hi")
            .models([
                PromptOption::new("fast", "Fast"),
                PromptOption::new("pro", "Pro"),
            ])
            .model(model)
            .attachments([PromptAttachment::new("a", "notes.md")])
            .streaming(streaming)
            .on_model_change(move |next| {
                model.set(next.clone());
                on_model(next);
            })
            .on_submit(move |_| streaming.set(true))
            .on_stop(move || on_stop(()))
            .on_remove_attachment(on_remove.clone())
            .into_element()
    });
    assert_eq!(app.screen().count("role:radiogroup[Model]"), Ok(1));
    app.press("role:radio[Pro]").expect("choose a model");
    assert_eq!(recorded(&model).as_deref(), Some("pro"));
    let state = app.screen().accessibility_state("role:radio[Pro]");
    assert_eq!(
        state.expect("the model").checked,
        Some(nsh_core::Checked::True)
    );
    app.press("label:Remove notes.md").expect("take it away");
    assert_eq!(recorded(&removed).as_deref(), Some("a"));
    app.press("text:Send").expect("send");
    app.press("text:Stop").expect("stop the reply");
    assert_eq!(recorded(&stopped), Some(()));
}

#[test]
fn reasoning_counts_its_seconds_while_it_streams() {
    let _guard = serial();
    // behavior: Reasoning.countsElapsed
    for device in DEVICES {
        let mut app = mount_timed(device, || {
            let streaming = signal(true);
            let steps = signal(vec![ReasoningStep::new("one", "Read").detail("the file")]);
            view()
                .child(
                    Reasoning::new(steps)
                        .streaming(streaming)
                        .default_open(true),
                )
                .child(button("Step").on_press(move || {
                    steps.update(|all| all.push(ReasoningStep::new("two", "Write")));
                }))
                .child(button("End").on_press(move || streaming.set(false)))
                .into_element()
        });
        assert!(app.screen().shows("0s"));
        // The status is in words, not in the dot's color alone.
        assert_eq!(
            app.screen().count("label:Read, Success, the file"),
            Ok(1),
            "{device:?}"
        );
        app.run_for(SECOND * 3).expect("time passes");
        assert!(app.screen().shows("3s"), "{:?}", app.screen().texts());
        app.press("text:Step").expect("a step arrives");
        assert!(app.screen().shows("Write") && app.screen().shows("the file"));
        app.run_for(SECOND).expect("time passes");
        assert!(
            app.screen().shows("4s"),
            "a new step does not start it again"
        );
        app.press("text:End").expect("it ends");
        app.run_for(SECOND * 5).expect("time passes");
        assert!(app.screen().shows("4s"), "it keeps the last value");
    }

    // The app's own duration wins, and nothing counts beside it.
    let mut app = mount_timed(Device::Desktop, || {
        Reasoning::new([
            ReasoningStep::new("one", "Read").status(ReasoningStepStatus::Running),
            ReasoningStep::new("two", "Write").status(ReasoningStepStatus::Pending),
        ])
        .streaming(true)
        .default_open(true)
        .duration_ms(1500_u32)
        .into_element()
    });
    app.run_for(SECOND * 2).expect("time passes");
    assert!(app.screen().shows("1.5s") && !app.screen().shows("2s"));
    for said in ["Read, Running", "Write, Pending"] {
        assert_eq!(
            app.screen().count(&format!("label:{said}")),
            Ok(1),
            "{said}"
        );
    }
}

fn citations(on_select: impl Fn(SharedString) + 'static) -> AnyElement {
    Sources::new(
        "References",
        [
            SourceItem::new("spec", "Token format")
                .domain("designtokens.org")
                .snippet("How tokens are exchanged."),
            SourceItem::new("bare", "Notes"),
        ],
    )
    .on_select(on_select)
    .into_element()
}

#[test]
fn a_citation_previews_its_source() {
    let _guard = serial();
    // behavior: Sources.previewsCitation
    let snippet = "text:How tokens are exchanged.";
    let shows = |app: &Headless| app.screen().shows("How tokens are exchanged.");
    let pill = "label:[1] Token format (designtokens.org)";
    let (selected, on_select) = recorder::<SharedString>();
    let mut app = mount(move || citations(on_select.clone()));
    assert!(!shows(&app));
    app.hover(pill).expect("rest on it");
    app.wait_for(snippet).expect("its preview shows");
    app.press_key("escape").expect("Escape");
    app.wait_for_gone(snippet, SECOND * 2).expect("it closes");
    app.press_key("tab").expect("focus the citation");
    app.wait_for(snippet).expect("the focus opens it too");
    app.press_key("escape").expect("Escape");
    app.wait_for_gone(snippet, SECOND * 2).expect("it closes");
    app.press(pill).expect("press it");
    assert_eq!(recorded(&selected).as_deref(), Some("spec"));

    for phone in PHONES {
        let (selected, on_select) = recorder::<SharedString>();
        let mut app = mount_on(phone, move || citations(on_select.clone()));
        app.press(pill).expect("tap it");
        assert_eq!(recorded(&selected).as_deref(), Some("spec"));
        assert!(!shows(&app), "a tap only selects");
        app.long_press(pill).expect("hold it");
        app.wait_for(snippet).expect("a sheet shows its preview");
        assert!(app.screen().shows("Preview"));
        app.press("label:Close").expect("close the sheet");
        app.wait_for_gone(snippet, SECOND * 2).expect("it closes");
        app.long_press("label:[2] Notes").expect("hold the other");
        assert!(!app.screen().shows("Preview"), "it has nothing more to say");
    }
}

#[test]
fn an_approval_says_its_risk_and_then_the_decision() {
    let _guard = serial();
    let mut app = mount(|| {
        let status = signal(AgentApprovalStatus::Pending);
        AgentApproval::new("Run migration")
            .tone(AgentApprovalTone::High)
            .status(status)
            .on_approve(move || status.set(AgentApprovalStatus::Approved))
            .on_reject(move || status.set(AgentApprovalStatus::Rejected))
            .into_element()
    });
    assert!(
        app.screen().shows("High risk"),
        "{:?}",
        app.screen().texts()
    );
    assert!(!app.screen().shows("Edit"), "the app answers to no edit");
    app.press("text:Reject").expect("decide");
    assert!(app.screen().shows("Rejected") && !app.screen().shows("Approve"));
    assert_eq!(announced(&app), ["Run migration. Rejected"]);
}

#[test]
fn a_tool_call_stays_open_as_its_result_arrives() {
    let _guard = serial();
    let mut app = mount(|| {
        let status = signal(ToolCallStatus::Running);
        view()
            .child(
                ToolCall::new("search", status)
                    .input("{}")
                    .output("3 matches"),
            )
            .child(button("End").on_press(move || status.set(ToolCallStatus::Success)))
            .into_element()
    });
    app.press("role:button[search (Running)]").expect("open it");
    let state = |app: &Headless, name: &str| {
        let state = app
            .screen()
            .accessibility_state(&format!("role:button[{name}]"));
        state.expect("its button").expanded
    };
    assert_eq!(state(&app, "search (Running)"), Some(true));
    assert!(app.screen().shows("Input") && app.screen().shows("Output"));
    app.press("text:End").expect("it ends");
    assert_eq!(state(&app, "search (Success)"), Some(true));
}

#[test]
fn the_ai_components_take_their_words_from_the_labels() {
    let _guard = serial();
    let app = mount(|| {
        set_labels(Labels {
            assistant: "비서".into(),
            risk_medium: "중간 위험".into(),
            status_error: "오류".into(),
            tool_input: "입력".into(),
            ..Labels::default()
        });
        view()
            .child(Message::new(MessageRole::Assistant, "…"))
            .child(AgentApproval::new("Run").tone(AgentApprovalTone::Medium))
            .child(
                ToolCall::new("search", ToolCallStatus::Error)
                    .input("{}")
                    .default_open(true),
            )
            .into_element()
    });
    for word in ["비서", "중간 위험", "오류", "입력"] {
        assert!(app.screen().shows(word), "{word}");
    }
}

#[test]
fn the_parts_of_code_are_in_their_colors() {
    let _guard = serial();
    // behavior: CodeBlock.highlightsCode
    let file = concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/../../design/language-cases.json"
    );
    let file: serde_json::Value =
        serde_json::from_str(&std::fs::read_to_string(file).expect("the cases are there"))
            .expect("the cases are JSON");
    let c = acme_tokens::DEFAULT_THEME.colors(acme_tokens::Mode::Light);
    for case in file["cases"].as_array().expect("a list") {
        let text = |key: &str| case[key].as_str().expect("a text").to_owned();
        let (code, language) = (text("code"), text("language"));
        let shown = code.clone();
        let app = mount(move || {
            CodeBlock::new(shown.clone())
                .language(language.clone())
                .copyable(false)
                .into_element()
        });
        let drawn = app
            .screen()
            .layout_nodes()
            .into_iter()
            .filter_map(|node| node.text)
            .map(|node| node.text)
            .find(|text| *text.text == *code.replace("\r\n", "\n"))
            .expect("the code is one text");
        let found: Vec<_> = drawn
            .spans
            .iter()
            .filter_map(|span| {
                let kind = [
                    ("comment", c.code_block_comment),
                    ("keyword", c.code_block_keyword),
                    ("number", c.code_block_number),
                    ("string", c.code_block_string),
                ]
                .into_iter()
                .find(|(_, color)| span.style.color == acme_ui_nsh::color(*color).into())?;
                let part = drawn.text.encode_utf16().skip(span.start as usize);
                let part: Vec<u16> = part.take((span.end - span.start) as usize).collect();
                Some((kind.0.to_owned(), String::from_utf16(&part).expect("text")))
            })
            .collect();
        let expected: Vec<_> = case["tokens"]
            .as_array()
            .expect("a list")
            .iter()
            .map(|token| {
                let part = |at: usize| token[at].as_str().expect("a text").to_owned();
                (part(0), part(1))
            })
            .collect();
        assert_eq!(found, expected, "{code}");
    }
}

#[test]
fn code_and_the_text_of_a_message_are_selected() {
    let _guard = serial();
    let app = mount(|| {
        view()
            .child(
                CodeBlock::new("let a = 1\nlet b = 2")
                    .show_line_numbers(true)
                    .copyable(false),
            )
            .child(Message::new(
                MessageRole::Assistant,
                "Two of the checks failed.",
            ))
            .into_element()
    });
    let selectable = |shown: &str| {
        app.screen()
            .layout_nodes()
            .into_iter()
            .filter_map(|node| node.text)
            .find(|node| *node.text.text == *shown)
            .expect("the text is on screen")
            .text
            .is_selectable()
    };
    // behavior: CodeBlock.selectsText
    assert!(selectable("let a = 1\nlet b = 2"));
    assert!(!selectable("1\n2"));
    // behavior: Message.selectsText
    assert!(selectable("Two of the checks failed."));
}
