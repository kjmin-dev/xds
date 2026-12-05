use super::{DesignPreview, Look, PreviewOverlay, section};
use crate::{HoverCard, button, text};
use gpui_kit::{Div, ParentElement as _};

pub(super) fn render(preview: &DesignPreview, look: Look) -> Div {
    preview.mark_overlay(
        PreviewOverlay::HoverCard,
        section("HoverCard", look.t).child(
            HoverCard::new("project-owner-card")
                .default_open(preview.overlay == Some(PreviewOverlay::HoverCard))
                .trigger(button("project-owner", "Project owner"))
                .child(text("Design systems team")),
        ),
    )
}
