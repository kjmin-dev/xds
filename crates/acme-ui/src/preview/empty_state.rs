//! Empty state: what a view shows when it has nothing to show.

use acme_tokens as tokens;
use gpui_kit::{App, Div, ParentElement as _};

use crate::ButtonVariant;
use crate::ControlSize;
use crate::EmptyState;
use crate::button;
use crate::card;

use super::Look;
use super::section;

pub(super) fn render(look: Look, cx: &App) -> Div {
    let Look { t, .. } = look;
    section("Empty state", t).child(
        card(cx).child(
            EmptyState::new(tokens::Icon::Search, "No results")
                .description(
                    "Nothing matches “night hikes”. Check the spelling, or search for something else.",
                )
                .action(
                    button("empty-clear", "Clear the search")
                        .variant(ButtonVariant::Secondary)
                        .control_size(ControlSize::Md),
                ),
        ),
    )
}
