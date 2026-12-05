use super::{Look, section};
use crate::{Carousel, CarouselItem, text};
use gpui_kit::{Div, ParentElement as _};
pub(super) fn render(look: Look) -> Div {
    section("Carousel", look.t).child(
        Carousel::new(
            "reports",
            "Reports",
            vec![
                CarouselItem::new("design", "Design", text("Design review")),
                CarouselItem::new("release", "Release", text("Release notes")),
            ],
        )
        .looping(true),
    )
}
