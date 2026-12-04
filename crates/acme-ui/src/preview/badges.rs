//! Badges: every tone, with a dot or an icon, over a picture, and count badges.

use acme_tokens as tokens;
use gpui_kit::{Div, ParentElement as _, Styled as _, div, px};

use crate::Avatar;
use crate::Badge;
use crate::BadgeTone;
use crate::CountBadge;
use crate::DirectionalExt as _;
use crate::IconSize;
use crate::color;
use crate::icon;

use super::Look;
use super::labelled;
use super::section;

pub(super) fn render(look: Look) -> Div {
    let Look {
        t,
        dir,
        colors,
        secondary,
    } = look;
    // Stand-ins for a dark and a light picture, the same in both modes.
    let on_picture = |mode: tokens::Mode, badge: Badge| {
        div()
            .flex()
            .flex_row_in(dir)
            .items_end()
            .justify_end()
            .w(px(140.0))
            .h(px(80.0))
            .p(px(t.space.s2))
            .rounded(px(t.radius.md))
            .border(px(t.border.width_thin))
            .border_color(color(colors.border_default))
            .bg(color(t.colors(mode).background_base))
            .child(badge)
    };

    section("Badges", t)
        .child(
            labelled("tone", secondary, t, dir)
                .child(Badge::new("neutral"))
                .child(Badge::new("accent").tone(BadgeTone::Accent))
                .child(Badge::new("success").tone(BadgeTone::Success))
                .child(Badge::new("warning").tone(BadgeTone::Warning))
                .child(Badge::new("danger").tone(BadgeTone::Danger)),
        )
        .child(
            labelled("dot", secondary, t, dir)
                .child(Badge::new("Online").tone(BadgeTone::Success).dot())
                .child(Badge::new("Connecting").tone(BadgeTone::Warning).dot())
                .child(Badge::new("Offline").tone(BadgeTone::Danger).dot()),
        )
        .child(
            labelled("icon", secondary, t, dir)
                .child(
                    Badge::new("Verified")
                        .tone(BadgeTone::Success)
                        .icon(tokens::Icon::CircleCheck),
                )
                .child(Badge::new("4.8").icon(tokens::Icon::Star))
                .child(
                    Badge::new("Private")
                        .tone(BadgeTone::Accent)
                        .icon(tokens::Icon::Lock),
                ),
        )
        .child(
            labelled("overlay", secondary, t, dir)
                .child(on_picture(
                    tokens::Mode::Dark,
                    Badge::new("12:04").tone(BadgeTone::Overlay),
                ))
                .child(on_picture(
                    tokens::Mode::Light,
                    Badge::new("Live")
                        .tone(BadgeTone::Overlay)
                        .icon(tokens::Icon::Play),
                )),
        )
        .child(
            labelled("count", secondary, t, dir)
                .gap(px(t.space.s5))
                .child(CountBadge::new("count-3", 3))
                .child(CountBadge::new("count-120", 120))
                .child(
                    CountBadge::new("count-bell", 3)
                        .label("3 unread notifications")
                        .child(icon(tokens::Icon::Bell).icon_size(IconSize::Lg)),
                )
                .child(CountBadge::new("count-avatar", 120).child(Avatar::new("Ada Lovelace")))
                .child(
                    // Nothing to count: only what it would sit on is drawn.
                    CountBadge::new("count-none", 0)
                        .child(icon(tokens::Icon::Mail).icon_size(IconSize::Lg)),
                ),
        )
}
