use acme_ui_nsh::{NumberField, PinInput, PinInputType, SearchField, TextField};

use super::*;

/// Everything a callback was given, in order.
type Log<T> = Arc<Mutex<Vec<T>>>;

fn log<T: Clone + Send + 'static>() -> (Log<T>, impl Fn(T) + Clone + Send + Sync) {
    let all = Arc::new(Mutex::new(Vec::new()));
    let writer = Arc::clone(&all);
    (all, move |value| {
        writer.lock().expect("log lock").push(value);
    })
}

/// What was logged since the last look.
fn taken<T>(log: &Log<T>) -> Vec<T> {
    std::mem::take(&mut *log.lock().expect("log lock"))
}

/// The text the field called `label` holds.
fn held(app: &Headless, label: &str) -> String {
    let text = app.screen().input_field_text(label);
    text.expect("one field").expect("a field").to_owned()
}

fn pasted(text: &str) -> PasteEvent {
    let mut event = PasteEvent::default();
    text.clone_into(&mut event.text);
    event
}

/// A mounted code field, what it reported, and what it completed.
fn code_field(
    device: Device,
    build: impl Fn(PinInput) -> PinInput + Send + Sync + 'static,
) -> (Headless, Log<SharedString>, Log<SharedString>) {
    let ((changes, on_change), (completed, on_complete)) = (log(), log());
    let app = mount_on(device, move || {
        build(PinInput::new(4).label("Code"))
            .on_change(on_change.clone())
            .on_complete(on_complete.clone())
            .into_element()
    });
    (app, changes, completed)
}

#[test]
fn a_code_is_typed_straight_through_and_corrected() {
    // behavior: PinInput.entersCode
    let _guard = serial();
    for device in [Device::Desktop, PHONES[0], PHONES[1]] {
        let (mut app, changes, completed) = code_field(device, |code| code);
        app.type_text("label:Code", "1234").expect("type");
        assert_eq!(
            taken(&changes),
            ids(&["1", "12", "123", "1234"]),
            "{device:?}"
        );
        assert_eq!(taken(&completed), ids(&["1234"]), "once, and at the end");
        app.type_text("label:Code", "5").expect("one too many");
        assert_eq!(held(&app, "label:Code"), "1234");
        assert_eq!(taken(&changes), ids(&[]));
        assert_eq!(taken(&completed), ids(&[]));
    }
    let (mut app, changes, completed) = code_field(Device::Desktop, |code| code.value("1234"));
    assert_eq!(
        taken(&completed),
        ids(&[]),
        "the app's own code is not news"
    );
    app.type_text("label:Code", "").expect("focus");
    app.press_key("backspace").expect("take one away");
    assert_eq!(taken(&changes), ids(&["123"]));
    app.type_text("label:Code", "5").expect("type another");
    assert_eq!(held(&app, "label:Code"), "1235");
    assert_eq!(taken(&changes), ids(&["1235"]));
    assert_eq!(taken(&completed), ids(&["1235"]));
}

#[test]
fn a_code_takes_only_the_characters_of_its_type() {
    // behavior: PinInput.entersCode
    let _guard = serial();
    let (mut app, changes, completed) = code_field(Device::Desktop, |code| code);
    app.type_text("label:Code", "1a2").expect("type");
    assert_eq!(
        held(&app, "label:Code"),
        "12",
        "the letter is gone from the field too"
    );
    assert_eq!(taken(&changes), ids(&["1", "12"]));
    app.clear("label:Code").expect("clear");
    assert_eq!(taken(&changes), ids(&[""]));
    app.paste("label:Code", &pasted("0-1 23 45"))
        .expect("paste");
    assert_eq!(
        held(&app, "label:Code"),
        "0123",
        "what groups the digits takes no place"
    );
    assert_eq!(taken(&changes), ids(&["0123"]));
    assert_eq!(taken(&completed), ids(&["0123"]));

    let (mut app, changes, _) = code_field(Device::Desktop, |code| {
        code.input_type(PinInputType::Alphanumeric).mask(true)
    });
    app.type_text("label:Code", "a-1\u{ac00}B").expect("type");
    assert_eq!(taken(&changes), ids(&["a", "a1", "a1B"]));
}

/// A mounted number field, what it reported, and what it committed.
fn number_field(
    value: f64,
    build: impl Fn(NumberField) -> NumberField + Send + Sync + 'static,
) -> (Headless, Log<f64>, Log<f64>) {
    let ((changes, on_change), (commits, on_commit)) = (log(), log());
    let app = mount(move || {
        build(NumberField::new(value).label("Age").locale("en-US"))
            .on_change(on_change.clone())
            .on_commit(on_commit.clone())
            .into_element()
    });
    (app, changes, commits)
}

#[test]
fn a_number_is_bounded_when_it_is_done_and_not_while_it_is_typed() {
    // behavior: NumberField.keepsTyped
    let _guard = serial();
    let (mut app, changes, commits) = number_field(20.0, |field| field.min(10.0).max(99.0));
    app.clear("label:Age").expect("clear");
    app.type_text("label:Age", "2").expect("type");
    assert_eq!(held(&app, "label:Age"), "2", "on the way to 25");
    app.type_text("label:Age", "5").expect("type");
    assert_eq!(held(&app, "label:Age"), "25");
    assert_eq!(taken(&changes), [2.0, 25.0]);
    assert_eq!(taken(&commits), [0.0; 0]);
    app.press_key("tab").expect("leave it");
    assert_eq!(
        (held(&app, "label:Age"), taken(&commits)),
        ("25".to_owned(), vec![25.0])
    );
    assert_eq!(taken(&changes), [0.0; 0]);

    app.type_text("label:Age", "0").expect("type");
    assert_eq!(
        (held(&app, "label:Age"), taken(&changes)),
        ("250".to_owned(), vec![250.0])
    );
    app.press_key("tab").expect("leave it");
    assert_eq!(held(&app, "label:Age"), "99");
    assert_eq!((taken(&changes), taken(&commits)), (vec![99.0], vec![99.0]));

    app.type_text("label:Age", "9").expect("type");
    app.press_key("enter").expect("Return");
    assert_eq!(held(&app, "label:Age"), "99");
    assert_eq!(taken(&changes), [999.0, 99.0]);
    assert_eq!(taken(&commits), [0.0; 0], "it was 99 before");
}

#[test]
fn a_number_keeps_the_mark_its_decimals_follow() {
    // behavior: NumberField.keepsTyped
    let _guard = serial();
    let (mut app, changes, commits) = number_field(1.5, |field| field);
    app.type_text("label:Age", "").expect("focus");
    app.press_key("backspace").expect("take the 5 away");
    assert_eq!(held(&app, "label:Age"), "1.");
    app.type_text("label:Age", "25").expect("type");
    assert_eq!(held(&app, "label:Age"), "1.25");
    assert_eq!(taken(&changes), [1.0, 1.2, 1.25]);
    app.type_text("label:Age", "x").expect("type");
    assert_eq!(held(&app, "label:Age"), "1.25x");
    app.press_key("tab").expect("leave it");
    assert_eq!(held(&app, "label:Age"), "1.25", "what is no number goes");
    assert_eq!(taken(&changes), [0.0; 0]);
    assert_eq!(taken(&commits), [1.25]);
    // Emptied, it stays empty: an `f64` cannot say so to the app.
    app.clear("label:Age").expect("clear");
    app.press_key("tab").expect("leave it");
    assert_eq!(held(&app, "label:Age"), "");
    assert_eq!(taken(&changes), [0.0; 0]);
    assert_eq!(taken(&commits), [0.0; 0]);
    app.press("label:Increase").expect("a step");
    assert_eq!(held(&app, "label:Age"), "0", "a step from nothing");
}

/// `1,5` is no number in English: its comma groups no thousands. It is not 15.
#[test]
fn a_comma_between_other_than_thousands_is_no_number() {
    // behavior: NumberField.readsSeparators
    let _guard = serial();
    let (mut app, changes, commits) = number_field(7.0, |field| field);
    app.clear("label:Age").expect("clear");
    app.type_text("label:Age", "1,5").expect("type");
    assert_eq!(taken(&changes), [1.0]);
    app.press_key("tab").expect("leave it");
    assert_eq!(held(&app, "label:Age"), "1", "the last number there was");
    assert_eq!(taken(&commits), [1.0]);
    app.clear("label:Age").expect("clear");
    app.type_text("label:Age", "1,234.5").expect("type");
    app.press_key("tab").expect("leave it");
    assert_eq!(held(&app, "label:Age"), "1234.5");
    assert_eq!(taken(&commits), [1234.5]);
}

#[test]
fn a_number_steps_without_the_dust_of_binary_fractions() {
    // behavior: NumberField.stepsInDecimals
    let _guard = serial();
    let (mut app, changes, commits) = number_field(0.1, |field| field.step(0.1).max(0.4));
    for _ in 0..4 {
        app.press("label:Increase").expect("a step");
    }
    assert_eq!(held(&app, "label:Age"), "0.4");
    assert_eq!(taken(&changes), [0.2, 0.3, 0.4], "none past the largest");
    assert_eq!(taken(&commits), [0.2, 0.3, 0.4]);
    app.type_text("label:Age", "5").expect("type");
    app.press("label:Decrease").expect("a step");
    assert_eq!(held(&app, "label:Age"), "0.3", "from the bounded number");
}

#[test]
fn a_read_only_field_takes_the_focus_and_keeps_its_text() {
    // behavior: TextField.keepsReadOnlyText
    // behavior: SearchField.keepsReadOnlyText
    let _guard = serial();
    for device in [Device::Desktop, PHONES[0], PHONES[1]] {
        let (changes, change) = log::<String>();
        let (submitted, submit) = log::<String>();
        let mut app = mount_on(device, move || {
            let told = || {
                let change = change.clone();
                move |text: SharedString| change(text.to_string())
            };
            let entered = || {
                let submit = submit.clone();
                move |text: SharedString| submit(text.to_string())
            };
            view()
                .child(
                    TextField::new()
                        .label("Id")
                        .value("ws-7")
                        .read_only(true)
                        .on_submit(entered())
                        .on_change(told()),
                )
                .child(
                    TextField::new()
                        .label("Notes")
                        .value("Long")
                        .multiline(true)
                        .read_only(true)
                        .on_change(told()),
                )
                .child(
                    SearchField::new()
                        .label("Query")
                        .value("Ada")
                        .read_only(true)
                        .on_submit(entered())
                        .on_change(told()),
                )
                .into_element()
        });
        // Nothing to empty it with.
        assert_eq!(app.screen().count("label:Clear"), Ok(0), "{device:?}");
        let fields = [("Id", "ws-7"), ("Notes", "Long"), ("Query", "Ada")];
        for (label, text) in fields {
            let refused = app.type_text(&format!("label:{label}"), "x");
            assert!(refused.is_err(), "{device:?} {label}");
            assert_eq!(held(&app, label), text, "{device:?}");
        }
        if matches!(device, Device::Desktop) {
            // They are stops of the Tab key, and take the Enter that submits them.
            for key in ["tab", "tab", "tab", "enter", "tab", "enter"] {
                app.press_key(key).expect("a key");
            }
            assert_eq!(taken(&submitted), ["Ada", "ws-7"]);
        }
        assert_eq!(taken(&changes), Vec::<String>::new(), "{device:?}");
    }
}
