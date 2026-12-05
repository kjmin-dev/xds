//! Buttons: every variant and size, with icons, selected, as icon buttons, and with tooltips.

use acme_tokens as tokens;
use gpui_kit::{Context, Div, ParentElement as _, Styled as _};

use crate::ButtonVariant;
use crate::ControlSize;
use crate::TextVariant;
use crate::TooltipPlacement;
use crate::button;
use crate::color;
use crate::icon_button;
use crate::text;
use crate::tooltip;

use super::DesignPreview;
use super::Look;
use super::PreviewOverlay;
use super::labelled;
use super::section;

const VARIANTS: [(&str, ButtonVariant); 4] = [
    ("primary", ButtonVariant::Primary),
    ("secondary", ButtonVariant::Secondary),
    ("ghost", ButtonVariant::Ghost),
    ("danger", ButtonVariant::Danger),
];

/// The buttons that turn on and off.
pub(super) struct State {
    liked: bool,
    saved: bool,
    pinned: bool,
}

impl Default for State {
    fn default() -> Self {
        Self {
            liked: true,
            saved: true,
            pinned: true,
        }
    }
}

pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    let Look {
        t, dir, secondary, ..
    } = look;
    let state = &preview.buttons;
    let buttons = VARIANTS.map(|(name, variant)| {
        labelled(name, secondary, t, dir)
            .child(
                button((name, 0usize), "Save")
                    .variant(variant)
                    .control_size(ControlSize::Sm),
            )
            .child(
                button((name, 1usize), "Save")
                    .variant(variant)
                    .control_size(ControlSize::Md),
            )
            .child(
                button((name, 2usize), "Save")
                    .variant(variant)
                    .control_size(ControlSize::Lg),
            )
            .child(
                button((name, 3usize), "Disabled")
                    .variant(variant)
                    .control_size(ControlSize::Md)
                    .disabled(true),
            )
            .child(
                button((name, 4usize), "Saving")
                    .variant(variant)
                    .control_size(ControlSize::Md)
                    .loading(true),
            )
    });
    let icon_buttons = labelled("icons", secondary, t, dir)
        .child(
            button("icon-sm", "New")
                .variant(ButtonVariant::Primary)
                .control_size(ControlSize::Sm)
                .icon_start(tokens::Icon::Plus),
        )
        .child(
            button("icon-md", "Filter")
                .variant(ButtonVariant::Secondary)
                .control_size(ControlSize::Md)
                .icon_start(tokens::Icon::ListFilter),
        )
        .child(
            button("icon-lg", "Continue")
                .variant(ButtonVariant::Primary)
                .control_size(ControlSize::Lg)
                .icon_end(tokens::Icon::ArrowRight),
        )
        .child(
            button("icon-both", "Search")
                .variant(ButtonVariant::Ghost)
                .control_size(ControlSize::Md)
                .icon_start(tokens::Icon::Search)
                .icon_end(tokens::Icon::ChevronRight),
        )
        .child(
            button("icon-disabled", "Filter")
                .variant(ButtonVariant::Secondary)
                .control_size(ControlSize::Md)
                .icon_start(tokens::Icon::ListFilter)
                .disabled(true),
        )
        .child(
            // The spinner stands where the icon was, so this one is as wide as "Filter".
            button("icon-loading", "Filter")
                .variant(ButtonVariant::Secondary)
                .control_size(ControlSize::Md)
                .icon_start(tokens::Icon::ListFilter)
                .loading(true),
        );
    let toggles = labelled("selected", secondary, t, dir)
        .child(
            button("like", "Like")
                .variant(ButtonVariant::Secondary)
                .control_size(ControlSize::Md)
                .icon_start(tokens::Icon::Heart)
                .selected(state.liked)
                .on_click(cx.listener(|this, _, _, cx| {
                    this.buttons.liked = !this.buttons.liked;
                    cx.notify();
                })),
        )
        .child(
            button("like-off", "Like")
                .variant(ButtonVariant::Secondary)
                .control_size(ControlSize::Md)
                .icon_start(tokens::Icon::Heart)
                .selected(false),
        )
        .child(
            button("save", "Save")
                .variant(ButtonVariant::Ghost)
                .control_size(ControlSize::Md)
                .icon_start(tokens::Icon::Bookmark)
                .selected(state.saved)
                .on_click(cx.listener(|this, _, _, cx| {
                    this.buttons.saved = !this.buttons.saved;
                    cx.notify();
                })),
        )
        .child(
            button("save-off", "Save")
                .variant(ButtonVariant::Ghost)
                .control_size(ControlSize::Md)
                .icon_start(tokens::Icon::Bookmark)
                .selected(false),
        )
        .child(
            button("like-disabled", "Like")
                .variant(ButtonVariant::Secondary)
                .control_size(ControlSize::Md)
                .icon_start(tokens::Icon::Heart)
                .selected(true)
                .disabled(true),
        )
        .child(
            // Primary and danger buttons keep their look and only report the state.
            button("follow", "Following")
                .variant(ButtonVariant::Primary)
                .control_size(ControlSize::Md)
                .icon_start(tokens::Icon::UserCheck)
                .selected(true),
        );

    let icon_button_rows = VARIANTS.map(|(name, variant)| {
        let settings = |index: usize, label: &'static str| {
            icon_button((name, index), tokens::Icon::Settings, label).variant(variant)
        };
        labelled(format!("icon, {name}"), secondary, t, dir)
            .child(settings(10, "Settings, sm").control_size(ControlSize::Sm))
            .child(settings(11, "Settings, md"))
            .child(settings(12, "Settings, lg").control_size(ControlSize::Lg))
            .child(settings(13, "Disabled").disabled(true))
            .child(settings(14, "Loading").loading(true))
    });
    let icon_toggles = labelled("icon, selected", secondary, t, dir)
        .child(
            icon_button("icon-pin", tokens::Icon::Pin, "Pin")
                .selected(state.pinned)
                .on_click(cx.listener(|this, _, _, cx| {
                    this.buttons.pinned = !this.buttons.pinned;
                    cx.notify();
                })),
        )
        .child(icon_button("icon-pin-off", tokens::Icon::Pin, "Pin").selected(false))
        .child(
            icon_button("icon-star", tokens::Icon::Star, "Star")
                .variant(ButtonVariant::Secondary)
                .selected(true),
        )
        .child(
            icon_button("icon-star-off", tokens::Icon::Star, "Star")
                .variant(ButtonVariant::Secondary)
                .selected(false),
        )
        .child(
            icon_button("icon-like-sm", tokens::Icon::Heart, "Like")
                .control_size(ControlSize::Sm)
                .selected(true),
        )
        .child(
            icon_button("icon-like-lg", tokens::Icon::Heart, "Like")
                .control_size(ControlSize::Lg)
                .selected(true),
        )
        .child(
            icon_button("icon-save-disabled", tokens::Icon::Bookmark, "Save")
                .selected(true)
                .disabled(true),
        )
        .child(
            // Primary and danger buttons keep their look and only report the state.
            icon_button("icon-notify", tokens::Icon::Bell, "Notify")
                .variant(ButtonVariant::Primary)
                .selected(true),
        );
    let tooltips = preview.mark_overlay(
        PreviewOverlay::Tooltip,
        labelled("tooltip", secondary, t, dir)
            .child(
                tooltip(
                    "tooltip-search",
                    "Search",
                    icon_button("tooltip-search-button", tokens::Icon::Search, "Search"),
                )
                .shortcut("⌘K")
                .pinned(preview.overlay == Some(PreviewOverlay::Tooltip)),
            )
            .child(
                tooltip(
                    "tooltip-share",
                    "Share",
                    icon_button("tooltip-share-button", tokens::Icon::Share2, "Share")
                        .variant(ButtonVariant::Secondary),
                )
                .placement(TooltipPlacement::Bottom),
            )
            .child(tooltip(
                "tooltip-export",
                "Export as a spreadsheet",
                button("tooltip-export-button", "Export")
                    .variant(ButtonVariant::Secondary)
                    .control_size(ControlSize::Md)
                    .icon_start(tokens::Icon::Download),
            ))
            .child(
                text("Rest the pointer on a control, or focus it with the keyboard.")
                    .variant(TextVariant::Detail)
                    .text_color(color(secondary)),
            ),
    );

    let extra_buttons = preview.extra_button_variants.iter().map(|&variant| {
        let name = variant.name;
        labelled(name, secondary, t, dir)
            .child(
                button((name, 0usize), "Save")
                    .variant(variant)
                    .control_size(ControlSize::Sm),
            )
            .child(
                button((name, 1usize), "Save")
                    .variant(variant)
                    .control_size(ControlSize::Md),
            )
            .child(
                button((name, 2usize), "Save")
                    .variant(variant)
                    .control_size(ControlSize::Lg),
            )
            .child(
                button((name, 3usize), "Disabled")
                    .variant(variant)
                    .control_size(ControlSize::Md)
                    .disabled(true),
            )
            .child(
                button((name, 4usize), "Saving")
                    .variant(variant)
                    .control_size(ControlSize::Md)
                    .loading(true),
            )
    });
    let extra_icon_rows = preview.extra_button_variants.iter().map(|&variant| {
        let name = variant.name;
        let settings = |index: usize, label: &'static str| {
            icon_button((name, index), tokens::Icon::Settings, label).variant(variant)
        };
        labelled(format!("icon, {name}"), secondary, t, dir)
            .child(settings(10, "Settings, sm").control_size(ControlSize::Sm))
            .child(settings(11, "Settings, md"))
            .child(settings(12, "Settings, lg").control_size(ControlSize::Lg))
            .child(settings(13, "Disabled").disabled(true))
            .child(settings(14, "Loading").loading(true))
    });

    section("Buttons", t)
        .children(buttons)
        .children(extra_buttons)
        .child(icon_buttons)
        .child(toggles)
        .children(icon_button_rows)
        .children(extra_icon_rows)
        .child(icon_toggles)
        .child(tooltips)
}
