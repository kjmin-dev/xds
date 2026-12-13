//! Actions preview section: Button, `IconButton`, `CopyButton`, `ToggleGroup`.

use acme_tokens as tokens;
use nsh_core::prelude::*;

use super::section_card;
use crate::components::buttons::{
    ButtonVariant, ControlSize, CopyButton, ToggleGroup, ToggleGroupOption, button, icon_button,
};
use crate::theme::theme;

pub(super) fn render() -> AnyElement {
    let tok = theme();

    let buttons = view()
        .flex_row()
        .flex_wrap()
        .items_center()
        .gap(px(tok.space.s2))
        .child(button("Primary").variant(ButtonVariant::Primary))
        .child(button("Secondary").variant(ButtonVariant::Secondary))
        .child(button("Ghost").variant(ButtonVariant::Ghost))
        .child(button("Danger").variant(ButtonVariant::Danger))
        .child(button("Loading").loading(true))
        .child(button("Disabled").disabled(true));

    let sizes_row = view()
        .flex_row()
        .items_center()
        .gap(px(tok.space.s2))
        .child(button("Small").control_size(ControlSize::Sm))
        .child(button("Medium").control_size(ControlSize::Md))
        .child(button("Large").control_size(ControlSize::Lg))
        .child(icon_button(tokens::Icon::Plus, "Add item"))
        .child(CopyButton::new("cargo test --package acme-ui-nsh"));

    let toggles = ToggleGroup::new(vec![
        ToggleGroupOption::new("bold", "Bold").icon(tokens::Icon::Check),
        ToggleGroupOption::new("italic", "Italic").icon(tokens::Icon::Star),
        ToggleGroupOption::new("code", "Code").icon(tokens::Icon::Bookmark),
    ])
    .label("Formatting")
    .multiple(true)
    .values(vec![SharedString::from("bold")]);

    section_card(
        "Actions",
        "Buttons, icon buttons, copy buttons, and toggle groups.",
        view()
            .flex_col()
            .gap(px(tok.space.s3))
            .child(buttons)
            .child(sizes_row)
            .child(toggles),
    )
}
