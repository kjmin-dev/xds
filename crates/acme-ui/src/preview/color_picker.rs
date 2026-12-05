use super::{DesignPreview, Look, PreviewOverlay, section};
use crate::ColorPicker;
use gpui_kit::{Context, Div, ParentElement as _, SharedString};

pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    preview.mark_overlay(
        PreviewOverlay::ColorPicker,
        section("ColorPicker", look.t)
            .child(
                ColorPicker::new("accent-color", "Accent color")
                    .initially_open(preview.overlay == Some(PreviewOverlay::ColorPicker))
                    .value(preview.accent.clone())
                    .swatches(
                        ["#3366CC", "#EB6500", "#FFF", "#000"]
                            .map(SharedString::from)
                            .into(),
                    )
                    .description("Used for report highlights.")
                    .on_change(cx.listener(|view, color: &SharedString, _, cx| {
                        view.accent = color.clone();
                        cx.notify();
                    })),
            )
            .child(
                ColorPicker::new("locked-color", "Locked color")
                    .value("#663399")
                    .disabled(true),
            ),
    )
}
