//! `ToggleGroup`: single and multiple groups, sizes, icon-only items, and disabled states.

use acme_tokens as tokens;
use gpui_kit::{Context, Div, ParentElement as _, SharedString};

use crate::ControlSize;
use crate::ToggleGroup;
use crate::ToggleGroupOption;

use super::DesignPreview;
use super::Look;
use super::labelled;
use super::section;

pub(super) struct State {
    layout: Vec<SharedString>,
    filters: Vec<SharedString>,
    quick: Vec<SharedString>,
}

impl Default for State {
    fn default() -> Self {
        Self {
            layout: vec!["grid".into()],
            filters: vec!["starred".into(), "pinned".into()],
            quick: vec!["bookmark".into()],
        }
    }
}

fn layout_options() -> Vec<ToggleGroupOption> {
    vec![
        ToggleGroupOption::new("grid", "Grid").icon(tokens::Icon::LayoutGrid),
        ToggleGroupOption::new("list", "List").icon(tokens::Icon::List),
        ToggleGroupOption::new("compact", "Compact").icon(tokens::Icon::SlidersHorizontal),
    ]
}

fn filter_options() -> Vec<ToggleGroupOption> {
    vec![
        ToggleGroupOption::new("starred", "Starred").icon(tokens::Icon::Star),
        ToggleGroupOption::new("pinned", "Pinned").icon(tokens::Icon::Pin),
        ToggleGroupOption::new("archived", "Archived").disabled(true),
    ]
}

fn icon_only_options() -> Vec<ToggleGroupOption> {
    vec![
        ToggleGroupOption::new("bookmark", "Bookmark")
            .icon(tokens::Icon::Bookmark)
            .icon_only(true),
        ToggleGroupOption::new("heart", "Favorite")
            .icon(tokens::Icon::Heart)
            .icon_only(true),
        ToggleGroupOption::new("bell", "Alerts")
            .icon(tokens::Icon::Bell)
            .icon_only(true),
    ]
}

pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    let Look {
        t, dir, secondary, ..
    } = look;
    let state = &preview.toggle_group;
    section("ToggleGroup", t)
        .child(
            labelled("single", secondary, t, dir).child(
                ToggleGroup::new("toggle-layout", "Layout", layout_options())
                    .values(state.layout.clone())
                    .on_values_change(cx.listener(|this, values: &[SharedString], _, cx| {
                        this.toggle_group.layout = values.to_vec();
                        cx.notify();
                    })),
            ),
        )
        .child(
            labelled("multiple", secondary, t, dir).child(
                ToggleGroup::new("toggle-filters", "Filters", filter_options())
                    .multiple(true)
                    .values(state.filters.clone())
                    .on_values_change(cx.listener(|this, values: &[SharedString], _, cx| {
                        this.toggle_group.filters = values.to_vec();
                        cx.notify();
                    })),
            ),
        )
        .child(
            labelled("size", secondary, t, dir)
                .child(
                    ToggleGroup::new("toggle-sm", "Quick actions (small)", icon_only_options())
                        .control_size(ControlSize::Sm)
                        .values(state.quick.clone())
                        .on_values_change(cx.listener(|this, values: &[SharedString], _, cx| {
                            this.toggle_group.quick = values.to_vec();
                            cx.notify();
                        })),
                )
                .child(
                    ToggleGroup::new("toggle-md", "Quick actions (medium)", icon_only_options())
                        .control_size(ControlSize::Md)
                        .values(state.quick.clone())
                        .on_values_change(cx.listener(|this, values: &[SharedString], _, cx| {
                            this.toggle_group.quick = values.to_vec();
                            cx.notify();
                        })),
                )
                .child(
                    ToggleGroup::new("toggle-lg", "Quick actions (large)", icon_only_options())
                        .control_size(ControlSize::Lg)
                        .values(state.quick.clone())
                        .on_values_change(cx.listener(|this, values: &[SharedString], _, cx| {
                            this.toggle_group.quick = values.to_vec();
                            cx.notify();
                        })),
                ),
        )
        .child(
            labelled("disabled", secondary, t, dir).child(
                ToggleGroup::new("toggle-locked", "Locked options", layout_options())
                    .values(["list"])
                    .disabled(true),
            ),
        )
}
