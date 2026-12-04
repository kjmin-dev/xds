//! Media: thumbnails at every ratio and state, media cards, and section headers.

use std::path::PathBuf;

use acme_tokens as tokens;
use gpui_kit::{ClickEvent, Context, Div, ParentElement as _, SharedString, Styled as _, div, px};

use crate::Avatar;
use crate::ControlSize;
use crate::MediaCard;
use crate::MediaCardLayout;
use crate::Menu;
use crate::MenuAlign;
use crate::MenuItem;
use crate::SectionHeader;
use crate::TextVariant;
use crate::Thumbnail;
use crate::ThumbnailRatio;
use crate::color;
use crate::icon_button;
use crate::text;

use super::DesignPreview;
use super::Look;
use super::labelled;
use super::row;
use super::section;

/// What the last card pressed opened.
pub(super) struct State {
    opened: SharedString,
}

impl Default for State {
    fn default() -> Self {
        Self {
            opened: "Press a card.".into(),
        }
    }
}

pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    let Look {
        t, dir, secondary, ..
    } = look;
    let picture = preview.pictures.landscape.clone();
    let portrait = &preview.pictures.portrait;
    let shot = |width: f32, caption: &'static str, thumbnail: Thumbnail| {
        div()
            .flex()
            .flex_col()
            .gap(px(t.space.s1))
            .w(px(width))
            .child(thumbnail)
            .child(
                text(caption)
                    .variant(TextVariant::Footnote)
                    .text_color(color(secondary)),
            )
    };
    let ratios = labelled("ratio", secondary, t, dir)
        .items_start()
        .child(shot(
            176.0,
            "16:9",
            Thumbnail::new("thumb-16x9")
                .src(picture.clone())
                .alt("Hills under a morning sun"),
        ))
        .child(shot(
            132.0,
            "4:3",
            Thumbnail::new("thumb-4x3")
                .src(picture.clone())
                .ratio(ThumbnailRatio::Ratio4x3),
        ))
        .child(shot(
            100.0,
            "1:1",
            Thumbnail::new("thumb-1x1")
                .src(portrait.clone())
                .ratio(ThumbnailRatio::Ratio1x1),
        ))
        .child(shot(
            90.0,
            "9:16",
            Thumbnail::new("thumb-9x16")
                .src(picture.clone())
                .ratio(ThumbnailRatio::Ratio9x16),
        ));
    let thumbnail_states = labelled("state", secondary, t, dir)
        .items_start()
        .child(shot(
            176.0,
            "a picture that fails",
            // No such file: the place and its mark stay.
            Thumbnail::new("thumb-missing").src(PathBuf::from("/acme/missing/thumbnail.png")),
        ))
        .child(shot(
            176.0,
            "badge",
            Thumbnail::new("thumb-badge")
                .src(picture.clone())
                .badge("12:04"),
        ))
        .child(shot(
            176.0,
            "progress",
            Thumbnail::new("thumb-progress")
                .src(picture.clone())
                .progress(0.35),
        ))
        .child(shot(
            176.0,
            "badge and progress",
            Thumbnail::new("thumb-both")
                .src(picture.clone())
                .badge("1:02:45")
                .progress(0.8),
        ));
    let card_menu = |id: &'static str, title: &'static str| {
        Menu::new(id, format!("More actions for {title}"))
            .align(MenuAlign::End)
            .trigger(
                icon_button(
                    format!("{id}-trigger"),
                    tokens::Icon::EllipsisVertical,
                    "More actions",
                )
                .control_size(ControlSize::Sm),
            )
            .item(MenuItem::new("Save to Watch later").icon(tokens::Icon::Clock))
            .item(MenuItem::new("Share").icon(tokens::Icon::Share2))
            .separator()
            .item(MenuItem::new("Not interested").icon(tokens::Icon::Ban))
    };
    let open_card = |title: &'static str| {
        cx.listener(move |this: &mut DesignPreview, _: &ClickEvent, _, cx| {
            this.media.opened = format!("Opened “{title}”.").into();
            cx.notify();
        })
    };
    let media_cards = row(t, dir)
        .items_start()
        .gap(px(t.space.s4))
        .child(
            div().w(px(280.0)).child(
                MediaCard::new(
                    "card-hike",
                    "A night hike to the summit: what to pack, and where to stop for the view",
                )
                .src(picture.clone())
                .badge("12:04")
                .progress(0.35)
                .meta(["Acme Outdoors", "48K views · 3 days ago"])
                .leading(Avatar::new("Acme Outdoors").src(portrait.clone()))
                .action(card_menu("card-hike-menu", "the night hike"))
                .on_press(open_card("A night hike to the summit")),
            ),
        )
        .child(
            div().w(px(460.0)).child(
                MediaCard::new("card-bread", "Bread at home, in four steps")
                    .layout(MediaCardLayout::Horizontal)
                    .src(picture)
                    .badge("8:30")
                    .meta(["Grace Bakes", "2 weeks ago"])
                    .action(card_menu("card-bread-menu", "bread at home"))
                    .on_press(open_card("Bread at home")),
            ),
        );

    section("Media", t)
        .child(
            SectionHeader::new("media-header", "Continue watching").action("See all", |_, _, _| {}),
        )
        .child(ratios)
        .child(thumbnail_states)
        .child(media_cards)
        .child(
            text(preview.media.opened.clone())
                .variant(TextVariant::Detail)
                .text_color(color(secondary)),
        )
        .child(
            labelled("header", secondary, t, dir).child(
                div().flex_1().child(
                    SectionHeader::new("header-recommended", "Recommended for you")
                        .icon(tokens::Icon::Sparkles)
                        .description("Picked from what you watched this week.")
                        .action("See all", |_, _, _| {})
                        .level(3),
                ),
            ),
        )
}
