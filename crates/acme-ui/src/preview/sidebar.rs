//! Sidebar: open, and collapsed to a rail.

use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::{Context, Div, ParentElement as _, SharedString, Styled as _, div, px};

use crate::Avatar;
use crate::AvatarSize;
use crate::DirectionalExt as _;
use crate::IconSize;
use crate::Sidebar;
use crate::SidebarItem;
use crate::SidebarSection;
use crate::TextVariant;
use crate::color;
use crate::icon_filled;
use crate::text;

use super::DesignPreview;
use super::Look;
use super::row;
use super::section;

/// A place of the sidebar: the value, the label, the icon and a count.
type Place = (&'static str, &'static str, tokens::Icon, i64);

/// The places of the sidebar, in sections under an optional title.
const PLACES: [(Option<&str>, &[Place]); 3] = [
    (
        None,
        &[
            ("home", "Home", tokens::Icon::House, 0),
            ("explore", "Explore", tokens::Icon::Compass, 0),
            (
                "subscriptions",
                "Subscriptions",
                tokens::Icon::ListVideo,
                12,
            ),
        ],
    ),
    (
        Some("Library"),
        &[
            ("history", "History", tokens::Icon::History, 0),
            ("later", "Watch later", tokens::Icon::Clock, 4),
            ("liked", "Liked videos", tokens::Icon::ThumbsUp, 128),
        ],
    ),
    (
        Some("More"),
        &[
            ("settings", "Settings", tokens::Icon::Settings, 0),
            ("help", "Help", tokens::Icon::CircleHelp, 0),
        ],
    ),
];

fn places() -> Vec<SidebarSection> {
    PLACES
        .iter()
        .map(|(title, items)| {
            let section = SidebarSection::new(items.iter().map(|(value, label, glyph, count)| {
                SidebarItem::new(*value, *label, *glyph).count(*count)
            }));
            match title {
                Some(title) => section.title(*title),
                None => section,
            }
        })
        .collect()
}

/// The place the sidebars are on.
pub(super) struct State {
    place: SharedString,
}

impl Default for State {
    fn default() -> Self {
        Self {
            place: "home".into(),
        }
    }
}

pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    let Look { t, dir, colors, .. } = look;
    let state = &preview.sidebar;
    let portrait = &preview.pictures.portrait;
    let on_place = Rc::new(cx.listener(|this, value: &SharedString, _, cx| {
        this.sidebar.place = value.clone();
        cx.notify();
    }));
    let brand = || {
        div()
            .flex()
            .flex_none()
            .items_center()
            .justify_center()
            .size(px(t.pointer.avatar_sm))
            .rounded(px(t.radius.sm))
            .bg(color(colors.accent_default))
            .text_color(color(colors.text_on_accent))
            .child(icon_filled(tokens::Icon::Play).icon_size(IconSize::Xs))
    };
    let sidebar = |id: &'static str, collapsed: bool| {
        let on_place = on_place.clone();
        let (header, footer) = if collapsed {
            (
                div().flex().justify_center().w_full().child(brand()),
                div().flex().justify_center().w_full().child(
                    Avatar::new("Ada Lovelace")
                        .avatar_size(AvatarSize::Sm)
                        .src(portrait.clone()),
                ),
            )
        } else {
            (
                div()
                    .flex()
                    .flex_row_in(dir)
                    .items_center()
                    .gap(px(t.space.s2))
                    .px(px(t.space.s2))
                    .child(brand())
                    .child(text("Acme").variant(TextVariant::Label)),
                div()
                    .flex()
                    .flex_row_in(dir)
                    .items_center()
                    .gap(px(t.space.s2))
                    .px(px(t.space.s2))
                    .child(
                        Avatar::new("Ada Lovelace")
                            .avatar_size(AvatarSize::Sm)
                            .src(portrait.clone()),
                    )
                    .child(text("Ada Lovelace").variant(TextVariant::Detail)),
            )
        };
        Sidebar::new(id, "Places", places())
            .value(state.place.clone())
            .collapsed(collapsed)
            .header(header.h(px(t.pointer.list_row_compact)))
            .footer(footer.h(px(t.pointer.list_row_compact)))
            .on_change(move |value, window, cx| on_place(value, window, cx))
    };
    let place = PLACES
        .iter()
        .flat_map(|(_, items)| items.iter())
        .find(|(value, ..)| state.place.as_ref() == *value)
        .map_or("", |(_, label, ..)| label);
    let in_frame = |sidebar: Sidebar, width: f32| {
        div()
            .flex()
            .flex_row_in(dir)
            .h(px(420.0))
            .w(px(width))
            .rounded(px(t.radius.md))
            .border(px(t.border.width_thin))
            .border_color(color(colors.border_default))
            .overflow_hidden()
            .child(sidebar)
            .child(
                div()
                    .flex_1()
                    .p(px(t.space.s4))
                    .child(text(place).variant(TextVariant::Heading)),
            )
    };

    section("Sidebar", t).child(
        row(t, dir)
            .items_start()
            .gap(px(t.space.s4))
            .child(in_frame(sidebar("sidebar-open", false), 460.0))
            .child(in_frame(sidebar("sidebar-rail", true), 280.0)),
    )
}
