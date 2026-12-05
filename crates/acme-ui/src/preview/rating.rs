use super::{Look, section};
use crate::{ControlSize, Rating};
use gpui_kit::{Div, ParentElement as _};
pub(super) fn render(look: Look) -> Div {
    section("Rating", look.t)
        .child(Rating::new("review", "Review").allow_half(true))
        .child(
            Rating::new("average", "Average")
                .value(3.5)
                .allow_half(true)
                .read_only(true)
                .control_size(ControlSize::Sm),
        )
        .child(
            Rating::new("inactive-rating", "Unavailable")
                .value(2.)
                .disabled(true)
                .control_size(ControlSize::Lg),
        )
}
