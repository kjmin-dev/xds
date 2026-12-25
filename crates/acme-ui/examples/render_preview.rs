//! Draws the design preview off screen into PNG files: every page of it, one window height at a
//! time, and the preview with each overlay open, in both color modes.
//!
//! ```text
//! cargo run --package acme-ui --example render_preview -- <directory> [--pages <n>] [--smoke] [--more-contrast] [--rtl]
//! ```
//!
//! The pictures are `page-<n>-<mode>.png` and `<overlay>-<mode>.png`. `--pages <n>` draws the
//! first `n` pages of each mode, and every overlay. They are at the standard contrast, whatever
//! the machine is set to, or at more contrast with `--more-contrast`, and left to right whatever
//! its language, or right to left with `--rtl`. GPUI lays them out with the system's fonts and
//! draws them with the renderer its windows use, Metal on macOS and Vulkan on Linux, but into no
//! window: so it needs no display, and draws two pixels to a point whatever the display has. The
//! clock only moves when this program moves it. So two builds of the components that draw the
//! same pixels give the same files on the same machine, which is what the library's consumer
//! check compares (`crates-io/consumer.ts` in the xds repository).
//!
//! The scrollbars are the exception: GPUI Component shows and hides them on the real clock. The
//! pictures keep them in view, so that a scrollbar is in a picture or not by what the components
//! draw, never by how long the picture took.

use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;

use acme_tokens::Mode;
use acme_ui::{DesignPreview, Direction, PreviewOverlay};
use gpui_kit::component::Theme;
use gpui_kit::component::scroll::ScrollbarMode;
use gpui_kit::{
    AnyWindowHandle, AppContext as _, Bounds, Entity, HeadlessAppContext, WindowBounds,
    WindowOptions, point, px, size,
};

/// The size the desktop app opens the preview at.
const WIDTH: f32 = 960.0;
const HEIGHT: f32 = 820.0;

/// How far the clock moves between two frames, and how many frames a picture waits. A second
/// is enough for the page to be laid out and scrolled, its pictures to be decoded and an
/// overlay's entrance to finish. What repeats, a spinner or a skeleton's pulse, is caught at the
/// same moment of its cycle on every run. The clock takes that second in a few long steps rather
/// than a frame's worth at a time: an animation reads the clock when a frame is drawn, so it ends
/// where it would, and drawing the whole window takes most of the time a picture costs.
const FRAME: Duration = Duration::from_millis(128);
const FRAMES: usize = 8;

fn usage() -> ! {
    eprintln!(
        "usage: render_preview <directory> [--pages <n>] [--smoke] [--more-contrast] [--rtl] [--locale <tag>]"
    );
    std::process::exit(2);
}

fn main() {
    let mut args = std::env::args().skip(1);
    let Some(out) = args.next().map(PathBuf::from) else {
        usage();
    };
    let mut most_pages = usize::MAX;
    let mut smoke = false;
    let mut contrast = acme_tokens::Contrast::Standard;
    // Left to right unless asked, whatever the language of the machine that draws it, so that
    // two machines draw the same pictures.
    let mut direction = Direction::Ltr;
    let mut explicit_direction = false;
    let mut locale: Option<String> = None;
    while let Some(arg) = args.next() {
        match arg.as_str() {
            "--pages" => {
                most_pages = args
                    .next()
                    .and_then(|pages| pages.parse().ok())
                    .unwrap_or_else(|| usage());
            }
            "--smoke" => {
                smoke = true;
                most_pages = 1;
            }
            "--more-contrast" => contrast = acme_tokens::Contrast::More,
            "--rtl" => {
                direction = Direction::Rtl;
                explicit_direction = true;
            }
            "--locale" => {
                locale = Some(args.next().unwrap_or_else(|| usage()));
            }
            _ => usage(),
        }
    }
    std::fs::create_dir_all(&out).expect("the output directory could not be made");

    let mut cx = HeadlessAppContext::with_platform(
        gpui_kit::platform::current_platform(true).text_system(),
        Arc::new(gpui_kit::assets::Assets),
        gpui_kit::platform::current_headless_renderer,
    );
    cx.update(|cx| {
        acme_ui::init(cx);
        acme_ui::set_contrast(contrast, cx);
        if let Some(tag) = locale.as_deref() {
            acme_ui::set_locale_tag(tag, !explicit_direction, cx);
        }
        if explicit_direction || locale.is_none() {
            acme_ui::set_direction(direction, cx);
        }
        // Freeze repeating animations (spinners, skeletons) and snap oneshot entrances to their
        // end state so two runs never differ by a frame of animation jitter.
        cx.set_reduce_motion(true);
        Theme::set_scrollbar_mode(ScrollbarMode::Always, cx);
    });

    let mut written = 0;
    for (mode, name) in [(Mode::Light, "light"), (Mode::Dark, "dark")] {
        cx.update(|cx| acme_ui::set_mode(mode, cx));

        let (window, preview) = open(&mut cx, 0.0, None);
        settle(&mut cx, window);
        let height = cx.update(|cx| f32::from(preview.read(cx).scroll_height()));
        let pages = ((height / HEIGHT).ceil() as usize + 1).min(most_pages);
        for page in 0..pages {
            // The last page stops where the page does.
            let offset = (page as f32 * HEIGHT).min(height);
            cx.update(|cx| preview.update(cx, |preview, cx| preview.scroll_to(offset, cx)));
            settle(&mut cx, window);
            save(
                &mut cx,
                window,
                &out,
                &format!("page-{:02}-{name}", page + 1),
            );
            written += 1;
        }
        close(&mut cx, window);

        let overlays: &[PreviewOverlay] = if smoke {
            &[PreviewOverlay::Dialog, PreviewOverlay::Select]
        } else {
            &PreviewOverlay::ALL
        };
        for &overlay in overlays {
            let (window, _) = open(&mut cx, 0.0, Some(overlay));
            settle(&mut cx, window);
            save(&mut cx, window, &out, &format!("{}-{name}", overlay.name()));
            written += 1;
            close(&mut cx, window);
        }
    }
    println!("Drew {written} pictures into {}", out.display());
}

/// A window off screen, at the size the app opens the preview at, with the preview as a script
/// asks for it.
fn open(
    cx: &mut HeadlessAppContext,
    offset: f32,
    overlay: Option<PreviewOverlay>,
) -> (AnyWindowHandle, Entity<DesignPreview>) {
    let options = WindowOptions {
        window_bounds: Some(WindowBounds::Windowed(Bounds {
            origin: point(px(0.0), px(0.0)),
            size: size(px(WIDTH), px(HEIGHT)),
        })),
        focus: false,
        show: false,
        ..Default::default()
    };
    cx.update(|cx| {
        gpui_kit::open_window(options, cx, |window, cx| {
            cx.new(|cx| DesignPreview::scripted(offset, overlay, window, cx))
        })
        .expect("the preview window could not open")
    })
}

/// Draws frame after frame on the program's clock.
fn settle(cx: &mut HeadlessAppContext, window: AnyWindowHandle) {
    for _ in 0..FRAMES {
        cx.update_window(window, |_, window, cx| {
            window.refresh();
            window.draw(cx).clear(cx);
        })
        .expect("the preview window is open");
        cx.advance_clock(FRAME);
        cx.run_until_parked();
    }
}

fn save(cx: &mut HeadlessAppContext, window: AnyWindowHandle, out: &Path, name: &str) {
    let picture = cx
        .capture_screenshot(window)
        .expect("the window could not be drawn into a picture");
    picture
        .save(out.join(format!("{name}.png")))
        .expect("the picture could not be written");
}

fn close(cx: &mut HeadlessAppContext, window: AnyWindowHandle) {
    cx.update_window(window, |_, window, _| window.remove_window())
        .expect("the preview window is open");
    cx.run_until_parked();
}
