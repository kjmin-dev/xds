//! Chips: every state of a chip, and a bar of filters that scrolls.

use acme_tokens as tokens;
use gpui_kit::{Context, Div, ParentElement as _, Styled as _, div, px};

use crate::Chip;
use crate::ChipBar;

use super::DesignPreview;
use super::Look;
use super::labelled;
use super::row;
use super::section;

const FILTERS: [(&str, &str, tokens::Icon); 7] = [
    ("open", "Open", tokens::Icon::Flag),
    ("mine", "Assigned to me", tokens::Icon::User),
    ("mentions", "Mentions", tokens::Icon::MessageSquare),
    ("review", "Needs review", tokens::Icon::Eye),
    ("blocked", "Blocked", tokens::Icon::Ban),
    ("done", "Done this week", tokens::Icon::CheckCheck),
    ("archived", "Archived", tokens::Icon::History),
];

/// The filters that are on.
pub(super) struct State {
    filters: Vec<&'static str>,
}

impl Default for State {
    fn default() -> Self {
        Self {
            filters: vec!["open", "review"],
        }
    }
}

pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    let Look {
        t, dir, secondary, ..
    } = look;
    let state = &preview.chips;
    let state_chips = labelled("state", secondary, t, dir).child(
        // A row of its own, so the chips that wrap line up with the first ones.
        row(t, dir)
            .flex_1()
            .child(Chip::new("chip-unselected", "Unselected"))
            .child(Chip::new("chip-selected", "Selected").selected(true))
            .child(Chip::new("chip-icon", "With an icon").icon_start(tokens::Icon::Tag))
            .child(
                Chip::new("chip-icon-selected", "Selected, with an icon")
                    .icon_start(tokens::Icon::Tag)
                    .selected(true),
            )
            .child(Chip::new("chip-disabled", "Disabled").disabled(true))
            .child(
                Chip::new("chip-selected-disabled", "Selected, disabled")
                    .selected(true)
                    .disabled(true),
            ),
    );
    let filter_chips = FILTERS
        .into_iter()
        .enumerate()
        .map(|(index, (value, label, glyph))| {
            Chip::new(("filter", index), label)
                .icon_start(glyph)
                .selected(state.filters.contains(&value))
                .on_click(cx.listener(move |this, _, _, cx| {
                    let filters = &mut this.chips.filters;
                    match filters.iter().position(|filter| *filter == value) {
                        Some(at) => {
                            filters.remove(at);
                        }
                        None => filters.push(value),
                    }
                    cx.notify();
                }))
        })
        .collect::<Vec<_>>();

    section("Chips", t).child(state_chips).child(
        labelled("bar", secondary, t, dir).child(
            // Narrower than its chips, so the row has to scroll.
            div()
                .flex_1()
                .min_w_0()
                .max_w(px(448.0))
                .child(ChipBar::new("filters", "Filter the tasks").children(filter_chips)),
        ),
    )
}
