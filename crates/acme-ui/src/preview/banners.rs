//! Banners: every tone, and one with an action that can be dismissed.

use gpui_kit::{Context, Div, IntoElement as _, ParentElement as _};

use crate::Banner;
use crate::BannerTone;
use crate::ButtonVariant;
use crate::ControlSize;
use crate::button;

use super::DesignPreview;
use super::Look;
use super::row;
use super::section;

/// Whether the banner that can be dismissed is shown.
pub(super) struct State {
    open: bool,
}

impl Default for State {
    fn default() -> Self {
        Self { open: true }
    }
}

pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    let Look { t, dir, .. } = look;
    // The banner does not hide itself: the preview does, and offers it back.
    let closable_banner = if preview.banners.open {
        Banner::new("Storage is almost full. Remove files you no longer need, or add room.")
            .tone(BannerTone::Warning)
            .id("banner-storage")
            .title("action and dismiss")
            .action("Manage storage", |_, _, _| {})
            .on_dismiss(cx.listener(|this, _, _, cx| {
                this.banners.open = false;
                cx.notify();
            }))
            .dismiss_label("Dismiss the storage warning")
            .into_any_element()
    } else {
        row(t, dir)
            .child(
                button("banner-restore", "Show the dismissed banner")
                    .variant(ButtonVariant::Ghost)
                    .control_size(ControlSize::Sm)
                    .on_click(cx.listener(|this, _, _, cx| {
                        this.banners.open = true;
                        cx.notify();
                    })),
            )
            .into_any_element()
    };

    let banners = [
        (BannerTone::Info, "info"),
        (BannerTone::Success, "success"),
        (BannerTone::Warning, "warning"),
        (BannerTone::Danger, "danger"),
    ]
    .map(|(tone, name)| {
        Banner::new("Your changes are saved on this device. They sync when you are back online.")
            .tone(tone)
            .title(name)
    });

    section("Banners", t)
        .children(banners)
        .child(closable_banner)
}
