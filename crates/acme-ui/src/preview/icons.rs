//! Icons: every icon, the icon sizes, and the filled drawing beside the outlined one.

use acme_tokens as tokens;
use gpui_kit::{Div, ParentElement as _, Styled as _, div, px};

use crate::DirectionalExt as _;
use crate::IconSize;
use crate::icon;
use crate::icon_filled;

use super::Look;
use super::labelled;
use super::section;

pub(super) fn render(look: Look) -> Div {
    let Look {
        t, dir, secondary, ..
    } = look;
    section("Icons", t)
        .child(
            div()
                .flex()
                .flex_row_in(dir)
                .flex_wrap()
                .gap(px(t.space.s4))
                .children(tokens::Icon::ALL.map(|name| icon(name).icon_size(IconSize::Md))),
        )
        .child(
            labelled("sizes", secondary, t, dir).child(
                div()
                    .flex()
                    .flex_row_in(dir)
                    .items_end()
                    .gap(px(t.space.s3))
                    .children(
                        [
                            IconSize::Xs,
                            IconSize::Sm,
                            IconSize::Md,
                            IconSize::Lg,
                            IconSize::Xl,
                        ]
                        .map(|size| icon(tokens::Icon::House).icon_size(size)),
                    ),
            ),
        )
        .child(
            labelled("filled", secondary, t, dir).child(
                // Icons made of closed shapes, which is what the filled drawing is for.
                div()
                    .flex()
                    .flex_row_in(dir)
                    .items_center()
                    .gap(px(t.space.s3))
                    .children(
                        [
                            tokens::Icon::Heart,
                            tokens::Icon::Star,
                            tokens::Icon::Bookmark,
                            tokens::Icon::ThumbsUp,
                            tokens::Icon::Bell,
                        ]
                        .map(|name| {
                            div()
                                .flex()
                                .flex_row_in(dir)
                                .gap(px(t.space.s1))
                                .child(icon(name).icon_size(IconSize::Md))
                                .child(icon_filled(name).icon_size(IconSize::Md))
                        }),
                    ),
            ),
        )
}
