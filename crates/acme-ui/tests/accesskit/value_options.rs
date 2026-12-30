//! What a field can be told beside its value: that its text is only to be read, to say when a
//! change is over, and that it is neither checked nor unchecked.

use std::cell::{Cell, OnceCell, RefCell};
use std::rc::Rc;

use acme_ui::{SearchField, Slider, TextField, checkbox};
use gpui_kit::accesskit::{Action, Role, Toggled};
use gpui_kit::component::input::{InputState, TextareaState};
use gpui_kit::{
    AnyWindowHandle, AppContext as _, ClipboardItem, ParentElement as _, Styled as _, div, point,
    px,
};

use super::fields::{named, press, type_text};
use super::layout::{enter, focused, stage, walk};
use super::{Harness, all_nodes, middle_of};

fn check_read_only(harness: &mut Harness) {
    // behavior: TextField.keepsReadOnlyText
    // behavior: SearchField.keepsReadOnlyText
    let read_only = Rc::new(Cell::new(true));
    let window = {
        let read_only = read_only.clone();
        let states = OnceCell::new();
        stage(harness, move |window, cx| {
            let (id, query, notes) = states.get_or_init(|| {
                (
                    cx.new(|cx| InputState::new(window, cx).default_value("ws-7")),
                    cx.new(|cx| InputState::new(window, cx).default_value("Ada")),
                    cx.new(|cx| TextareaState::new(window, cx).default_value("Long")),
                )
            });
            let read_only = read_only.get();
            div()
                .w(px(320.0))
                .child(TextField::new("Id", id).read_only(read_only))
                .child(SearchField::new("query", "Query", query).read_only(read_only))
                .child(TextField::multiline("Notes", notes).read_only(read_only))
        })
    };
    let texts = |harness: &Harness| -> Vec<String> {
        let tree = harness.tree(window);
        let fields = all_nodes(&tree)
            .into_iter()
            .filter(|node| node.is_text_input());
        fields.filter_map(|node| node.value()).collect()
    };
    let kept = texts(harness);
    assert_eq!(kept, ["ws-7", "Ada", "Long"]);
    // Nothing to empty it with, by a press or by Escape.
    assert_eq!(named(harness, window, Role::Button), Vec::<String>::new());
    let (all, copy) = if cfg!(target_os = "macos") {
        ("cmd-a", "cmd-c")
    } else {
        ("ctrl-a", "ctrl-c")
    };
    for (role, label, text) in [
        (Role::TextInput, "Id", "ws-7"),
        (Role::SearchInput, "Query", "Ada"),
        (Role::MultilineTextInput, "Notes", "Long"),
    ] {
        press(harness, window, role, label);
        assert_eq!(focused(harness, window), label);
        harness.dispatch_key(window, all);
        harness
            .cx
            .update(|cx| cx.write_to_clipboard(ClipboardItem::new_string(String::new())));
        harness.dispatch_key(window, copy);
        let copied = harness.cx.update(|cx| cx.read_from_clipboard());
        assert_eq!(copied.and_then(|item| item.text()).as_deref(), Some(text));
        type_text(harness, window, "x");
        walk(harness, window, &["backspace", "escape"]);
    }
    assert_eq!(texts(harness), kept);

    read_only.set(false);
    harness.settle(window, 2);
    assert_eq!(named(harness, window, Role::Button), ["Clear"]);
    press(harness, window, Role::TextInput, "Id");
    harness.dispatch_key(window, all);
    type_text(harness, window, "x");
    assert_eq!(texts(harness)[0], "x");
    harness.close(window);
}

/// What an app is told by a slider, and what it gives it.
struct Told {
    volume: f32,
    price: (f32, f32),
    /// Whether the app takes what it is told.
    follows: bool,
    disabled: bool,
    heard: Vec<String>,
}

fn step(harness: &mut Harness, window: AnyWindowHandle, label: &str, action: Action) {
    let target = all_nodes(&harness.tree(window))
        .into_iter()
        .find(|node| node.role() == Role::Slider && node.label().as_deref() == Some(label))
        .unwrap_or_else(|| panic!("{label} is a slider"))
        .locate()
        .0;
    harness.dispatch_a11y_action(window, action, target);
}

fn check_slider_end(harness: &mut Harness) {
    // behavior: Slider.reportsEnd
    let told = Rc::new(RefCell::new(Told {
        volume: 50.0,
        price: (20.0, 80.0),
        follows: false,
        disabled: false,
        heard: Vec::new(),
    }));
    let window = {
        let told = told.clone();
        stage(harness, move |_, _| {
            let (moved, ended) = (told.clone(), told.clone());
            let (bounds_moved, bounds_ended) = (told.clone(), told.clone());
            let now = told.borrow();
            div()
                .w(px(320.0))
                .child(
                    Slider::new("volume", "Volume", now.volume)
                        .disabled(now.disabled)
                        .on_change(move |value, _, _| {
                            let mut told = moved.borrow_mut();
                            if told.follows {
                                told.volume = *value;
                            }
                            told.heard.push(format!("to {value}"));
                        })
                        .on_change_end(move |value, _, _| {
                            ended.borrow_mut().heard.push(format!("end {value}"));
                        }),
                )
                .child(
                    Slider::range("price", "Price", now.price)
                        .step(10.0)
                        .on_values_change(move |(start, end), _, _| {
                            let mut told = bounds_moved.borrow_mut();
                            told.price = (*start, *end);
                            told.heard.push(format!("to {start}-{end}"));
                        })
                        .on_values_change_end(move |(start, end), _, _| {
                            let mut told = bounds_ended.borrow_mut();
                            told.heard.push(format!("end {start}-{end}"));
                        }),
                )
        })
    };
    let take = || std::mem::take(&mut told.borrow_mut().heard);
    let ends = |heard: &[String]| {
        heard
            .iter()
            .filter(|event| event.starts_with("end"))
            .count()
    };
    let middle = middle_of(harness, window, Role::Slider, "Volume");
    let at = |by: f32| point(middle.x + px(by), middle.y);

    // The app gives back nothing, so the slider has the old value as the drag ends.
    harness.mouse_down(window, middle);
    harness.mouse_move(window, at(30.0), true);
    harness.mouse_move(window, at(60.0), true);
    assert_eq!(ends(&told.borrow().heard), 0);
    harness.mouse_up(window, at(60.0));
    let heard = take();
    assert_eq!(ends(&heard), 1, "{heard:?}");
    let [.., last, end] = &heard[..] else {
        panic!("{heard:?}");
    };
    assert_eq!(*end, last.replace("to", "end"));
    assert_ne!(end, "end 50");

    // Where the thumb is, a press changes nothing.
    harness.click(window, middle, 1);
    assert_eq!(ends(&take()), 0);

    told.borrow_mut().follows = true;
    told.borrow_mut().volume = 99.0;
    harness.settle(window, 2);
    walk(harness, window, &["right", "right", "down"]);
    assert_eq!(take(), ["to 100", "end 100", "to 99", "end 99"]);
    step(harness, window, "Volume", Action::Increment);
    step(harness, window, "Volume", Action::Increment);
    assert_eq!(take(), ["to 100", "end 100"]);

    // The bounds of a range, by a step, a key and a drag.
    step(harness, window, "Price, Start", Action::Increment);
    assert_eq!(take(), ["to 30-80", "end 30-80"]);
    walk(harness, window, &["tab", "tab", "down"]);
    assert_eq!(take(), ["to 30-70", "end 30-70"]);
    let end_thumb = middle_of(harness, window, Role::Slider, "Price, End");
    let farther = point(end_thumb.x + px(70.0), end_thumb.y);
    harness.mouse_down(window, end_thumb);
    harness.mouse_move(window, farther, true);
    harness.mouse_move(window, farther, true);
    harness.mouse_up(window, farther);
    let heard = take();
    assert_eq!(ends(&heard), 1, "{heard:?}");
    let (start, end) = told.borrow().price;
    assert!(end > 70.0);
    assert_eq!(heard.last(), Some(&format!("end {start}-{end}")));

    // A slider that is disabled in the middle of a drag has no more of it to tell.
    harness.mouse_down(window, middle);
    harness.mouse_move(window, at(40.0), true);
    let value = told.borrow().volume;
    told.borrow_mut().disabled = true;
    harness.settle(window, 2);
    harness.mouse_up(window, at(40.0));
    let heard = take();
    assert_eq!(ends(&heard), 1, "{heard:?}");
    assert_eq!(heard.last(), Some(&format!("end {value}")));
    harness.close(window);
}

fn check_mixed(harness: &mut Harness) {
    // behavior: Checkbox.showsMixed
    let some = Rc::new(Cell::new(true));
    let asked = Rc::new(RefCell::new(Vec::new()));
    let window = {
        let (some, asked) = (some.clone(), asked.clone());
        stage(harness, move |_, _| {
            let boxes = [("Some", false), ("All", true), ("Locked", false)];
            div().children(boxes.map(|(label, checked)| {
                let asked = asked.clone();
                checkbox(label, checked)
                    .label(label)
                    .indeterminate(some.get())
                    .disabled(label == "Locked")
                    .on_click(move |checked, _, _| asked.borrow_mut().push((label, *checked)))
            }))
        })
    };
    let state = |harness: &Harness, label: &str| {
        all_nodes(&harness.tree(window))
            .into_iter()
            .find(|node| node.role() == Role::CheckBox && node.label().as_deref() == Some(label))
            .map(|node| (node.toggled(), node.is_disabled()))
    };
    assert_eq!(state(harness, "Some"), Some((Some(Toggled::Mixed), false)));
    assert_eq!(state(harness, "All"), Some((Some(Toggled::Mixed), false)));
    assert_eq!(state(harness, "Locked"), Some((Some(Toggled::Mixed), true)));
    press(harness, window, Role::CheckBox, "Some");
    press(harness, window, Role::CheckBox, "All");
    press(harness, window, Role::CheckBox, "Locked");
    assert_eq!(asked.take(), [("Some", true), ("All", false)]);
    enter(harness, window);
    assert_eq!(focused(harness, window), "Some");
    walk(harness, window, &["space"]);
    assert_eq!(asked.take(), [("Some", true)]);
    // The focus stays in the box as the app clears the mixed state.
    some.set(false);
    harness.settle(window, 2);
    assert_eq!(focused(harness, window), "Some");
    assert_eq!(state(harness, "Some"), Some((Some(Toggled::False), false)));
    assert_eq!(state(harness, "All"), Some((Some(Toggled::True), false)));
    harness.close(window);
}

/// What an app could tell the checkbox while it was GPUI Component's own, in each of its states.
fn check_checkbox_order(harness: &mut Harness) {
    for mixed in [false, true] {
        let window = stage(harness, move |_, _| {
            let orders = [("Second", 2, true), ("First", 1, true), ("Never", 3, false)];
            div().children(orders.map(|(label, index, stop)| {
                checkbox(label, true)
                    .accessibility_label(label)
                    .indeterminate(mixed)
                    .tab_index(index)
                    .tab_stop(stop)
                    .child("More about it")
            }))
        });
        enter(harness, window);
        assert_eq!(focused(harness, window), "First", "mixed: {mixed}");
        walk(harness, window, &["tab"]);
        assert_eq!(focused(harness, window), "Second", "mixed: {mixed}");
        walk(harness, window, &["tab"]);
        assert_ne!(focused(harness, window), "Never", "mixed: {mixed}");
        harness.close(window);
    }
}

pub fn check(harness: &mut Harness) {
    check_read_only(harness);
    check_slider_end(harness);
    check_mixed(harness);
    check_checkbox_order(harness);
}
