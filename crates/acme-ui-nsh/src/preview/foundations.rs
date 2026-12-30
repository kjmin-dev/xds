//! Foundations preview section: tokens, typography, and structural display primitives.

use acme_tokens as tokens;
use nsh_core::prelude::*;

use super::{for_pointer, section_card};
use crate::components::buttons::{ButtonVariant, button};
use crate::components::media::{IconSize, icon, icon_filled};
use crate::components::typography::{
    CodeBlock, EmptyState, Kbd, Link, TextTone, TextVariant, divider, text as acme_text,
};
use crate::theme::{theme, token_color};

pub(super) fn render() -> AnyElement {
    let tok = theme();

    let swatches = view()
        .flex_row()
        .flex_wrap()
        .gap(px(tok.space.s2))
        .child(swatch("Accent", token_color(|c| c.accent_default)))
        .child(swatch("Success", token_color(|c| c.status_success)))
        .child(swatch("Warning", token_color(|c| c.status_warning)))
        .child(swatch("Danger", token_color(|c| c.status_danger)))
        .child(swatch("Surface", token_color(|c| c.background_surface)));

    let typography = view()
        .flex_col()
        .gap(px(tok.space.s1))
        .child(acme_text("Display").variant(TextVariant::Display))
        .child(acme_text("Title").variant(TextVariant::Title))
        .child(acme_text("Heading").variant(TextVariant::Heading))
        .child(acme_text("Body strong").variant(TextVariant::BodyStrong))
        .child(acme_text("Body text").variant(TextVariant::Body))
        .child(
            acme_text("Secondary detail")
                .variant(TextVariant::Detail)
                .tone(TextTone::Secondary),
        )
        .child(
            acme_text("Footnote")
                .variant(TextVariant::Footnote)
                .tone(TextTone::Tertiary),
        );

    let mut inline_row = view().flex_row().items_center().gap(px(tok.space.s3));
    // A key is a keyboard's, which the contract keeps for the pointer clients.
    if for_pointer() {
        inline_row = inline_row.child(Kbd::new("Cmd+K"));
    }
    let inline_row = inline_row
        .child(Link::new("Documentation").href("https://example.com"))
        .child(icon(tokens::Icon::Sparkles).icon_size(IconSize::Md))
        .child(
            icon_filled(tokens::Icon::Heart)
                .icon_size(IconSize::Md)
                .color(token_color(|c| c.text_accent)),
        );

    let code = CodeBlock::new("// What the cart comes to.\nfunction total(prices: number[]) {\n  if (prices.length === 0) return \"0.00\";\n  return sum(prices).toFixed(2);\n}")
        .title("total.ts")
        .language("ts")
        .show_line_numbers(true);

    let empty = EmptyState::new("No items yet")
        .description("Create your first item to get started.")
        .icon(tokens::Icon::Bell)
        .action(button("Create").variant(ButtonVariant::Primary));

    section_card(
        "Foundations & Typography",
        if for_pointer() {
            "Color tokens, typography scale, Kbd, Link, CodeBlock, Divider, and EmptyState."
        } else {
            "Color tokens, typography scale, Link, CodeBlock, Divider, and EmptyState."
        },
        view()
            .flex_col()
            .gap(px(tok.space.s3))
            .child(swatches)
            .child(divider())
            .child(typography)
            .child(inline_row)
            .child(code)
            .child(empty),
    )
}

fn swatch(name: &'static str, fill: AdaptiveColor) -> AnyElement {
    let tok = theme();
    view()
        .flex_row()
        .items_center()
        .gap(px(tok.space.s2))
        .px(px(tok.space.s2))
        .py(px(tok.space.s1))
        .rounded(px(tok.radius.sm))
        .border_1()
        .border_color(token_color(|c| c.border_default))
        .child(view().size(px(16.0)).rounded(px(tok.radius.sm)).bg(fill))
        .child(acme_text(name).variant(TextVariant::Detail))
        .into_element()
}
