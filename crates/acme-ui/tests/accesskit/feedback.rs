//! What says how far something is, or what it reports: a progress bar, the files of an upload and
//! a toast.

use std::cell::RefCell;
use std::collections::BTreeSet;
use std::rc::Rc;
use std::time::Duration;

use acme_ui::tokens::MotionPreference;
use acme_ui::{
    Defaults, FileUpload, ProgressBar, QueuedToast, Toast, ToastDefaults, ToastQueue, ToastTone,
    UploadFile, UploadStatus, palette, set_defaults,
};
use gpui_kit::accesskit::{Live, Role};
use gpui_kit::{AnyWindowHandle, ParentElement as _, Styled as _, div, px};

use super::fields::{named, press};
use super::layout::{Rect, drawn, enter, focused, rtl, stage};
use super::{Harness, all_nodes};

/// The number a progress bar says, if any.
fn said(harness: &Harness, window: AnyWindowHandle, label: &str) -> Option<f64> {
    all_nodes(&harness.tree(window))
        .into_iter()
        .find(|node| {
            node.role() == Role::ProgressIndicator && node.label().as_deref() == Some(label)
        })
        .unwrap_or_else(|| panic!("{label} is there"))
        .data()
        .numeric_value()
}

/// The points of a part of the window that are of a color, from its top left corner.
fn points(
    harness: &mut Harness,
    window: AnyWindowHandle,
    part: Rect,
    color: acme_ui::tokens::Color,
) -> BTreeSet<(u32, u32)> {
    let scale = harness
        .cx
        .update_window(window, |_, window, _| f64::from(window.scale_factor()))
        .expect("window is open");
    let image = harness
        .cx
        .capture_screenshot(window)
        .expect("the window is drawn");
    let near = |own: u8, other: u8| own.abs_diff(other) < 6;
    let mut found = BTreeSet::new();
    for y in (part.top * scale) as u32..(part.bottom * scale) as u32 {
        for x in (part.left * scale) as u32..(part.right * scale) as u32 {
            let pixel = image.get_pixel(x, y);
            if near(pixel[0], color.r) && near(pixel[1], color.g) && near(pixel[2], color.b) {
                found.insert((
                    x - (part.left * scale) as u32,
                    y - (part.top * scale) as u32,
                ));
            }
        }
    }
    found
}

fn check_progress_bar(harness: &mut Harness) {
    // behavior: ProgressBar.showsUnknownLength
    let open = |harness: &mut Harness| {
        stage(harness, |_, _| {
            div()
                .w(px(200.0))
                .flex()
                .flex_col()
                .gap(px(20.0))
                .child(ProgressBar::new(0.6).label("Upload"))
                .child(ProgressBar::new(None).label("Search"))
        })
    };
    let fill = harness.cx.update(|cx| palette(cx).progress_fill);
    // The columns of the bar that are filled, frame by frame.
    let filled = |harness: &mut Harness, window| {
        harness.settle(window, 1);
        let bar = drawn(harness, window, Role::ProgressIndicator, "Search");
        let columns: BTreeSet<u32> = points(harness, window, bar, fill)
            .into_iter()
            .map(|(x, _)| x)
            .collect();
        (
            columns.first().copied(),
            columns.last().copied(),
            columns.len(),
        )
    };

    // Under reduced motion nothing moves, and the whole bar is of one paler color.
    let window = open(harness);
    assert_eq!(said(harness, window, "Upload"), Some(60.0));
    assert_eq!(said(harness, window, "Search"), None);
    let bar = drawn(harness, window, Role::ProgressIndicator, "Search");
    let track = harness.cx.update(|cx| palette(cx).progress_track);
    assert!(points(harness, window, bar, fill).is_empty());
    assert!(points(harness, window, bar, track).is_empty());
    harness.close(window);

    harness.cx.update(|cx| {
        acme_ui::set_motion(MotionPreference::Standard, cx);
        cx.set_reduce_motion(false);
    });
    for right_to_left in [false, true] {
        rtl(harness, right_to_left);
        let window = open(harness);
        let whole = drawn(harness, window, Role::ProgressIndicator, "Search");
        // Through more than one beat of `motion.duration.pulse`.
        let looks: Vec<_> = (0..12).map(|_| filled(harness, window)).collect();
        let starts: Vec<u32> = looks.iter().filter_map(|look| look.0).collect();
        let back = starts.array_windows().filter(|[a, b]| b < a).count();
        let on = starts.array_windows().filter(|[a, b]| b > a).count();
        assert!(
            if right_to_left { back > on } else { on > back },
            "the part goes one way: {looks:?}"
        );
        let scale = harness
            .cx
            .update_window(window, |_, window, _| f64::from(window.scale_factor()))
            .expect("window is open");
        let widest = looks.iter().map(|look| look.2).max().unwrap_or_default() as f64 / scale;
        let part = (whole.right - whole.left) * 2.0 / 5.0;
        assert!((widest - part).abs() <= 2.0, "{widest} of {part}");
        harness.close(window);
    }
    rtl(harness, false);
    harness.cx.update(|cx| cx.set_reduce_motion(true));
}

fn check_uploads(harness: &mut Harness) {
    // behavior: FileUpload.showsUploads
    let files = Rc::new(RefCell::new(vec![
        UploadFile::new("report.pdf").status(UploadStatus::Uploading),
        UploadFile::new("chart.png")
            .size(60)
            .status(UploadStatus::Uploading)
            .progress(0.4),
    ]));
    let window = {
        let files = files.clone();
        stage(harness, move |_, _| {
            let changed = files.clone();
            FileUpload::new("documents", "Documents")
                .multiple(true)
                .files(files.borrow().clone())
                .on_files_change(move |next, _, _| *changed.borrow_mut() = next.to_vec())
        })
    };
    let bars =
        |harness: &Harness| -> Vec<String> { named(harness, window, Role::ProgressIndicator) };
    assert_eq!(bars(harness), ["report.pdf", "chart.png"]);
    assert_eq!(said(harness, window, "report.pdf"), None);
    assert_eq!(said(harness, window, "chart.png"), Some(40.0));

    // The focus stays in the row while its file goes on.
    enter(harness, window);
    harness.dispatch_key_press(window, "tab");
    assert_eq!(focused(harness, window), "Remove report.pdf");
    {
        let mut files = files.borrow_mut();
        files[0].progress = Some(0.25);
        files[1].status = Some(UploadStatus::Failed);
        files[1].error = Some("The server is full.".into());
    }
    harness.settle(window, 2);
    assert_eq!(said(harness, window, "report.pdf"), Some(25.0));
    assert_eq!(bars(harness), ["report.pdf"]);
    assert_eq!(focused(harness, window), "Remove report.pdf");
    let failure = |harness: &Harness| {
        all_nodes(&harness.tree(window))
            .into_iter()
            .find(|node| node.role() == Role::Status)
            .map(|node| (node.label().unwrap_or_default(), node.live()))
    };
    assert_eq!(
        failure(harness),
        Some(("The server is full.".to_owned(), Live::Polite))
    );

    {
        let mut files = files.borrow_mut();
        files[0].status = Some(UploadStatus::Uploaded);
        files[1].error = None;
    }
    harness.settle(window, 2);
    assert_eq!(bars(harness), [] as [String; 0]);
    assert_eq!(focused(harness, window), "Remove report.pdf");
    assert_eq!(named(harness, window, Role::Image), ["Success"]);
    assert_eq!(failure(harness), Some(("Error".to_owned(), Live::Polite)));
    // The person takes the file out as any other.
    press(harness, window, Role::Button, "Remove chart.png");
    harness.settle(window, 1);
    assert_eq!(named(harness, window, Role::ListItem), ["report.pdf"]);
    harness.close(window);
}

/// What the toast that says `message` has of the marks' colors, and the shape of what is in it.
fn mark(
    harness: &mut Harness,
    window: AnyWindowHandle,
    message: &str,
) -> (Vec<ToastTone>, BTreeSet<(u32, u32)>) {
    let toast = drawn(harness, window, Role::Status, message);
    let colors = harness.cx.update(|cx| {
        let c = palette(cx);
        [
            (ToastTone::Info, c.toast_info),
            (ToastTone::Success, c.toast_success),
            (ToastTone::Warning, c.toast_warning),
            (ToastTone::Danger, c.toast_danger),
        ]
    });
    let (mut tones, mut shape) = (Vec::new(), BTreeSet::new());
    for (tone, color) in colors {
        let own = points(harness, window, toast, color);
        if !own.is_empty() {
            tones.push(tone);
            shape.extend(own);
        }
    }
    (tones, shape)
}

fn check_toast(harness: &mut Harness) {
    // behavior: Toast.marksTone
    const MESSAGE: &str = "The draft was deleted.";
    let mut shapes = BTreeSet::new();
    for tone in [
        None,
        Some(ToastTone::Info),
        Some(ToastTone::Success),
        Some(ToastTone::Warning),
        Some(ToastTone::Danger),
    ] {
        let window = stage(harness, move |_, _| {
            let toast = Toast::new("toast", MESSAGE)
                .open(true)
                .duration(Duration::ZERO);
            match tone {
                Some(tone) => toast.tone(tone),
                None => toast,
            }
        });
        let (tones, shape) = mark(harness, window, MESSAGE);
        assert_eq!(tones, tone.into_iter().collect::<Vec<_>>());
        // Assistive technology reads the message alone, which starts after the mark.
        assert_eq!(named(harness, window, Role::Status), [MESSAGE]);
        if tone.is_some() {
            let toast = drawn(harness, window, Role::Status, MESSAGE);
            let text = harness.cx.update(|cx| palette(cx).toast_text);
            let message = points(harness, window, toast, text);
            assert!(shape.iter().map(|at| at.0).max() < message.iter().map(|at| at.0).min());
            shapes.insert(shape);
        }
        harness.close(window);
    }
    assert_eq!(shapes.len(), 4);
}

fn check_queued_tone(harness: &mut Harness) {
    let defaults = Defaults {
        toast: ToastDefaults {
            tone: Some(ToastTone::Info),
        },
        ..Defaults::default()
    };
    harness.cx.update(|cx| set_defaults(defaults, cx));
    for (toast, tones) in [
        (
            QueuedToast::new(1, "Not sent").tone(ToastTone::Danger),
            vec![ToastTone::Danger],
        ),
        // The default is of the app's own toasts, not of a part of the queue.
        (QueuedToast::new(2, "Not sent"), vec![]),
    ] {
        let toast = toast.duration(Duration::ZERO);
        let window = stage(harness, move |_, _| {
            ToastQueue::new("queue", [toast.clone()])
        });
        harness.settle(window, 4);
        assert_eq!(mark(harness, window, "Not sent").0, tones);
        harness.close(window);
    }
    harness
        .cx
        .update(|cx| set_defaults(Defaults::default(), cx));
}

pub fn check(harness: &mut Harness) {
    check_progress_bar(harness);
    check_uploads(harness);
    check_toast(harness);
    check_queued_tone(harness);
}
