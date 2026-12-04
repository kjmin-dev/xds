//! Typography: every text variant, and links on their own and in a sentence.

use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{Div, ParentElement as _, Styled as _, div};

use crate::Link;
use crate::TextVariant;
use crate::TypographyExt as _;
use crate::color;
use crate::text;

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
    let texts = TextVariant::ALL.map(|variant| {
        labelled(
            format!("{} {}", variant.name(), variant.typography(t).size),
            secondary,
            t,
            dir,
        )
        .child(text("다람쥐 헌 쳇바퀴에 타고파. The quick brown fox 123").variant(variant))
    });
    let links = labelled("link", secondary, t, dir)
        .typography(t.typography.body)
        .child(Link::new("link-plain", "Forgot your password?").on_click(|_, _, _| {}))
        .child(
            Link::new("link-external", "Visit example.com")
                .href("https://example.com")
                .external(true),
        )
        .child(Link::new("link-disabled", "Download the report").disabled(true));
    // GPUI cannot lay an element out inside a run of text, so the sentence is laid out as
    // a row of its pieces, which wraps between them and not inside them.
    let link_in_text = labelled("link in text", secondary, t, dir).child(
        div()
            .flex()
            .flex_wrap()
            // The sentence is English, whose words keep their order right to left; it lines
            // up with the right edge, as the other samples do.
            .when(dir.is_rtl(), |sentence| sentence.justify_end())
            .typography(t.typography.body)
            .text_color(color(colors.text_primary))
            .child("Read the ")
            .child(Link::new("link-in-text", "terms of service").on_click(|_, _, _| {}))
            .child(" before you sign up."),
    );

    section("Typography", t)
        .children(texts)
        .child(links)
        .child(link_in_text)
}
