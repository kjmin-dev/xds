//! How far something is and how it went: a bar without a value, a file on its way, the tone of a
//! toast.

use acme_ui_nsh::{ProgressBar, QueuedToast, ToastQueue, ToastTone, UploadStatus};
use nsh_core::AccessibilityValue;
use nsh_core::animation::{AnimationOp, Composite, Output};
use nsh_core::canvas::{CanvasOp, Paint};

use super::*;

/// A button that shows what is looked at: a test is told what is drawn from then on alone.
fn shown_by_a_press(
    build: impl Fn() -> AnyElement + Clone + Send + Sync + 'static,
) -> impl Fn() -> AnyElement + Send + Sync + 'static {
    move || {
        let shown = signal(false);
        let build = build.clone();
        view()
            .w(px(400.0))
            .child(button("Show").on_press(move || shown.set(true)))
            .child(button("To the left").on_press(|| set_direction(Direction::Rtl)))
            .child(button("To the right").on_press(|| set_direction(Direction::Ltr)))
            .child(when(move || shown.get(), build))
            .into_element()
    }
}

/// What the platform was told of the things these tests look at: the screen of a test keeps no
/// animation, no color of a drawing and no value of a progress bar.
#[derive(Default)]
struct Told {
    /// The values of the progress bars.
    values: Vec<AccessibilityValue>,
    /// How many animations go on without end.
    loops: usize,
    /// Where a moved part goes from and to.
    ways: Vec<Vec<f32>>,
    /// The fills of the progress bars, and how opaque each is.
    fills: Vec<(NodeId, f32)>,
    /// The colors the icons are stroked with.
    marks: Vec<nsh_core::Color>,
}

impl Told {
    fn add(&mut self, item: &MountItem) {
        match item {
            MountItem::ViewProps { props, .. }
                if props.accessibility.role == AccessibilityRole::Progressbar =>
            {
                self.values.extend(props.accessibility.value.clone());
            }
            MountItem::ViewStyle { id, style }
                if [tokens::DEFAULT_THEME.light, tokens::DEFAULT_THEME.dark]
                    .iter()
                    .any(|theme| packed(theme.progress_fill) == style.background_color) =>
            {
                self.fills.push((*id, style.opacity));
            }
            MountItem::Canvas { drawing, .. } => {
                self.marks
                    .extend(drawing.ops.iter().find_map(|op| match *op {
                        CanvasOp::StrokeStyle(Paint::Color(color)) => Some(color),
                        _ => None,
                    }));
            }
            MountItem::Animation(AnimationOp::CreateInterpolate {
                output: Output::Numbers(places),
                ..
            }) => self.ways.push(places.clone()),
            MountItem::Animation(AnimationOp::StartComposite {
                spec: Composite::Loop {
                    iterations: None, ..
                },
                ..
            }) => self.loops += 1,
            _ => {}
        }
    }
}

fn told(app: &mut Headless) -> Arc<Mutex<Told>> {
    let seen = Arc::new(Mutex::new(Told::default()));
    let writer = Arc::clone(&seen);
    app.observe(move |_, batch| {
        let mut seen = writer.lock().expect("recorder lock");
        for item in &batch.items {
            seen.add(item);
        }
    });
    seen
}

/// How far the progress bar told last is, for assistive technology.
fn now(seen: &Arc<Mutex<Told>>) -> Option<f32> {
    let seen = seen.lock().expect("recorder lock");
    seen.values.last().expect("a progress bar").now
}

fn packed(color: tokens::Color) -> nsh_core::Color {
    Rgba {
        r: f32::from(color.r) / 255.0,
        g: f32::from(color.g) / 255.0,
        b: f32::from(color.b) / 255.0,
        a: color.a,
    }
    .to_packed()
}

#[test]
fn a_progress_bar_says_the_percentage_that_is_done() {
    let _guard = serial();
    let mut app = mount(shown_by_a_press(|| {
        ProgressBar::new(Some(0.68)).label("Upload").into_element()
    }));
    let seen = told(&mut app);
    app.press("text:Show").expect("it shows");
    assert_eq!(now(&seen), Some(68.0));
}

#[test]
fn a_progress_bar_without_a_value_goes_on_and_says_no_percentage() {
    // behavior: ProgressBar.showsUnknownLength
    let _guard = serial();
    for (reduced, rtl) in [(false, false), (false, true), (true, false)] {
        let mut app = mount(shown_by_a_press(|| {
            ProgressBar::new(None).label("Search").into_element()
        }));
        app.set_environment("motion", |env| env.reduce_motion = reduced)
            .expect("the user's setting");
        app.press(if rtl {
            "text:To the left"
        } else {
            "text:To the right"
        })
        .expect("the app's direction");
        let seen = told(&mut app);
        app.press("text:Show").expect("it shows");

        assert_eq!(now(&seen), None);
        let seen = seen.lock().expect("recorder lock");
        let (part, opacity) = *seen.fills.last().expect("a fill");
        let place = app.screen().layout(&format!("view:{part}"));
        let width = place
            .expect("one fill")
            .expect("laid out")
            .bounds
            .size
            .width
            .0;
        assert_eq!(seen.loops, usize::from(!reduced), "less motion: {reduced}");
        if reduced {
            // Nothing goes across: the whole bar has a paler fill.
            assert!((width - 400.0).abs() < 0.5, "the fill is {width} wide");
            assert!((opacity - 0.5).abs() < 0.01, "the fill is {opacity} opaque");
        } else {
            assert!((width - 160.0).abs() < 0.5, "the part is {width} wide");
            // In at the start and out at the end, whichever side that is.
            let way = if rtl { [1.0, -0.4] } else { [-0.4, 1.0] };
            assert_eq!(seen.ways, [way.to_vec()], "right to left: {rtl}");
        }
    }
}

#[test]
fn a_toast_marks_its_tone_and_says_only_its_message() {
    // behavior: Toast.marksTone
    let _guard = serial();
    let light = tokens::DEFAULT_THEME.light;
    for (tone, color) in [
        (ToastTone::Neutral, None),
        (ToastTone::Info, Some(light.toast_info)),
        (ToastTone::Success, Some(light.toast_success)),
        (ToastTone::Warning, Some(light.toast_warning)),
        (ToastTone::Danger, Some(light.toast_danger)),
    ] {
        for queued in [false, true] {
            let mut app = mount(shown_by_a_press(move || {
                if queued {
                    let toast = QueuedToast::new("sent", "The report").tone(tone);
                    ToastQueue::new(vec![toast]).into_element()
                } else {
                    Toast::new("The report")
                        .tone(tone)
                        .duration(0)
                        .into_element()
                }
            }));
            let seen = told(&mut app);
            app.press("text:Show").expect("it shows");
            // A queued one has a control that closes it, drawn in the color of the text.
            let mut marks = seen.lock().expect("recorder lock").marks.clone();
            marks.retain(|mark| *mark != packed(light.toast_text));
            let expected: Vec<_> = color.map(packed).into_iter().collect();
            assert_eq!(marks, expected, "{tone:?}, queued: {queued}");

            let status = app.screen().accessibility(Some("role:status"));
            let status = status.expect("one toast").expect("the toast");
            let mut said = status.children.iter().map(|part| part.name.as_str());
            assert!(said.all(|name| name == "Close"), "{tone:?}: {status:?}");
        }
    }
}

#[test]
fn a_file_upload_shows_how_far_each_file_is_and_keeps_its_row() {
    // behavior: FileUpload.showsUploads
    let _guard = serial();
    let (left, on_files_change) = recorder::<Vec<String>>();
    let mut app = mount(move || {
        let on_files_change = on_files_change.clone();
        let step = signal(0_usize);
        // By a key, since a press takes the focus with it.
        on_key("n", move |_| step.set(step.get_untracked() + 1));
        let files = move || {
            let file = UploadFile::new("notes.txt", 120);
            let file = match step.get() {
                0 => file,
                1 => file.status(UploadStatus::Uploading).progress(0.25),
                2 => file.status(UploadStatus::Uploading),
                3 => file.status(UploadStatus::Failed),
                4 => file
                    .status(UploadStatus::Failed)
                    .error("The connection was lost."),
                _ => file.status(UploadStatus::Uploaded),
            };
            vec![file, UploadFile::new("photo.png", 240)]
        };
        view()
            .w(px(400.0))
            .child(
                FileUpload::new()
                    .label("Attachments")
                    .files(files)
                    .on_files_change(move |files| {
                        on_files_change(files.iter().map(|file| file.name.to_string()).collect());
                    }),
            )
            .into_element()
    });
    let remove = "role:button[Remove notes.txt]";
    let control = app.screen().id(remove).expect("the first file's control");
    // The picker's button, and then the row's.
    app.press_key("tab").expect("to the picker");
    app.press_key("tab").expect("to the control");
    let seen = told(&mut app);
    let bar = "role:progressbar[notes.txt]";
    let count = |app: &Headless, what: &str| app.screen().count(what).expect("a selector");
    assert_eq!(count(&app, bar), 0, "a file that is only chosen has no bar");

    app.press_key("n").expect("it is sent");
    assert_eq!(count(&app, bar), 1);
    assert_eq!(now(&seen), Some(25.0));

    app.press_key("n").expect("nobody knows how far it is");
    assert_eq!(now(&seen), None);

    app.press_key("n").expect("it was not sent");
    assert_eq!(count(&app, bar), 0);
    assert!(app.screen().shows("Error"), "the word for an error");
    app.press_key("n").expect("and why");
    assert!(app.screen().shows("The connection was lost."));

    app.press_key("n").expect("it is there");
    assert!(!app.screen().shows("The connection was lost."));
    assert_eq!(count(&app, "label:Success"), 1);
    let still = app.screen().id(remove).expect("the control");
    assert_eq!(still, control, "the row was made again");
    app.press_key("enter").expect("with the focus it had");
    assert_eq!(recorded(&left), Some(vec!["photo.png".to_owned()]));
}

#[test]
fn a_row_is_as_high_as_what_it_says() {
    let _guard = serial();
    let app = mount(|| {
        view()
            .w(px(400.0))
            .child(
                FileUpload::new().files([
                    UploadFile::new("notes.txt", 120)
                        .status(UploadStatus::Failed)
                        .error("The connection was lost."),
                    UploadFile::new("photo.png", 240).status(UploadStatus::Uploading),
                    UploadFile::new("last.png", 240),
                ]),
            )
            .child(text("After"))
            .into_element()
    });
    let place = |what: &str| {
        let place = app.screen().layout(what).expect("one view");
        let bounds = place.expect("laid out").bounds;
        (bounds.origin.y.0, bounds.origin.y.0 + bounds.size.height.0)
    };
    assert!(place("text:The connection was lost.").1 < place("text:photo.png").0);
    assert!(place("role:progressbar").1 < place("text:last.png").0);
    assert!(place("text:last.png").1 < place("text:After").0);
}
