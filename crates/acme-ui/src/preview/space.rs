//! Space, radius, size: the spacing scale, the corner radii and the control heights.

use acme_tokens as tokens;
use gpui_kit::{Div, ParentElement as _, Styled as _, div, px};

use crate::TextVariant;
use crate::TypographyExt as _;
use crate::color;
use crate::text;

use super::Look;
use super::labelled;
use super::section;

const fn spaces(t: &tokens::Theme) -> [(&'static str, f32); 13] {
    [
        ("0.5", t.space.s0_5),
        ("1", t.space.s1),
        ("1.5", t.space.s1_5),
        ("2", t.space.s2),
        ("2.5", t.space.s2_5),
        ("3", t.space.s3),
        ("4", t.space.s4),
        ("5", t.space.s5),
        ("6", t.space.s6),
        ("8", t.space.s8),
        ("10", t.space.s10),
        ("12", t.space.s12),
        ("16", t.space.s16),
    ]
}

const fn radii(t: &tokens::Theme) -> [(&'static str, f32); 5] {
    [
        ("sm", t.radius.sm),
        ("md", t.radius.md),
        ("lg", t.radius.lg),
        ("xl", t.radius.xl),
        ("full", t.radius.full),
    ]
}

pub(super) fn render(look: Look) -> Div {
    let Look {
        t,
        dir,
        colors,
        secondary,
    } = look;
    let spaces = spaces(t).map(|(name, value)| {
        div()
            .flex()
            .flex_col()
            .items_center()
            .gap(px(t.space.s1))
            .child(div().size(px(value)).bg(color(colors.accent_default)))
            .child(
                text(name)
                    .variant(TextVariant::Footnote)
                    .text_color(color(secondary)),
            )
    });
    let radii = radii(t).map(|(name, value)| {
        div()
            .flex()
            .items_center()
            .justify_center()
            .size(px(48.0))
            .rounded(px(value))
            .border(px(t.border.width_thin))
            .border_color(color(colors.border_strong))
            .typography(t.typography.footnote)
            .text_color(color(secondary))
            .child(name)
    });
    let sizes = format!(
        "Pointer {}/{}/{}, touch {}/{}/{}. The desktop app uses the pointer sizes.",
        t.pointer.control_sm,
        t.pointer.control_md,
        t.pointer.control_lg,
        t.touch.control_sm,
        t.touch.control_md,
        t.touch.control_lg,
    );

    section("Space, radius, size", t)
        .child(labelled("space", secondary, t, dir).children(spaces))
        .child(labelled("radius", secondary, t, dir).children(radii))
        .child(
            labelled("control", secondary, t, dir).child(text(sizes).variant(TextVariant::Detail)),
        )
}
