//! Display preview section: Avatar, `AvatarStack`, Badge, `CountBadge`, Banner, Card, Chip, `ChipBar`, `ListRow`, Accordion, Collapsible, `MediaCard`, Thumbnail, Skeleton, Spinner, `ProgressBar`, `ProgressRing`, Carousel.

use nsh_core::prelude::*;

use super::section_card;
use crate::components::feedback::{
    Badge, BadgeTone, Banner, BannerTone, CountBadge, ProgressBar, ProgressRing, SpinnerSize,
    spinner,
};
use crate::components::media::{
    Avatar, AvatarSize, AvatarStack, Carousel, CarouselItem, MediaCard, Person, Skeleton,
    SkeletonShape, Thumbnail, ThumbnailRatio,
};
use crate::components::surfaces::{
    Accordion, AccordionItem, Chip, ChipBar, Collapsible, ListRow, card,
};
use crate::components::typography::text as acme_text;
use crate::theme::theme;

pub(super) fn render() -> AnyElement {
    let tok = theme();

    let badges = view()
        .flex_row()
        .flex_wrap()
        .items_center()
        .gap(px(tok.space.s2))
        .child(Badge::new("Neutral").tone(BadgeTone::Neutral))
        .child(Badge::new("Accent").tone(BadgeTone::Accent))
        .child(Badge::new("Success").tone(BadgeTone::Success))
        .child(Badge::new("Warning").tone(BadgeTone::Warning))
        .child(Badge::new("Danger").tone(BadgeTone::Danger))
        .child(CountBadge::new(12));

    let avatars = view()
        .flex_row()
        .items_center()
        .gap(px(tok.space.s3))
        .child(Avatar::new("Ada Lovelace").avatar_size(AvatarSize::Md))
        .child(AvatarStack::new(vec![
            Person::new("Ada Lovelace"),
            Person::new("Grace Hopper"),
            Person::new("Alan Turing"),
            Person::new("Linus Torvalds"),
        ]));

    let progress = view()
        .flex_row()
        .items_center()
        .gap(px(tok.space.s4))
        .child(spinner().spinner_size(SpinnerSize::Md))
        .child(ProgressRing::new(0.68).show_value(true))
        .child(ProgressBar::new(Some(0.68)).label("Syncing").w(px(180.0)))
        .child(ProgressBar::new(None).label("Search").w(px(180.0)));

    let banner = Banner::new("All systems operational")
        .title("Status")
        .tone(BannerTone::Success);

    let chips = ChipBar::new()
        .child(Chip::new("Rust").selected(true))
        .child(Chip::new("Native"))
        .child(Chip::new("Zero-JS"));

    let row_card = card().child(
        ListRow::new("Design Tokens")
            .description("Single DTCG source of truth")
            .chevron(true),
    );

    let accordion = Accordion::new(vec![
        AccordionItem::new("a1", "Zero-overhead bridge", acme_text("Typed Styled API.")),
        AccordionItem::new(
            "a2",
            "Native AdaptiveColor",
            acme_text("OS switches light/dark."),
        ),
    ]);

    let collapsible = Collapsible::new("Advanced options")
        .default_open(false)
        .child(acme_text("Fine-grained reactive bindings."));

    let media_row = view()
        .flex_row()
        .flex_wrap()
        .gap(px(tok.space.s3))
        .child(
            Thumbnail::new("Preview")
                .ratio(ThumbnailRatio::Square)
                .w(px(96.0)),
        )
        .child(
            MediaCard::new("Release Notes", "NSH Full Rust target")
                .meta("Zero JS runtime")
                .w(px(220.0)),
        )
        .child(
            Skeleton::new()
                .shape(SkeletonShape::Rect)
                .w(px(140.0))
                .h(px(48.0)),
        );

    let carousel = Carousel::new(
        "Highlights",
        vec![
            CarouselItem::new("Native", acme_text("Slide 1: Native AppKit / GTK4 / WinUI")),
            CarouselItem::new("Virtualized", acme_text("Slide 2: Virtualized large lists")),
        ],
    );

    section_card(
        "Display & Surfaces",
        "Avatars, badges, banners, progress, chips, list rows, accordion, collapsible, media cards, skeleton, and carousel.",
        view()
            .flex_col()
            .gap(px(tok.space.s3))
            .child(badges)
            .child(avatars)
            .child(progress)
            .child(banner)
            .child(chips)
            .child(row_card)
            .child(accordion)
            .child(collapsible)
            .child(media_row)
            .child(carousel),
    )
}
