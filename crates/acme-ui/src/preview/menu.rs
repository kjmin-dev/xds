//! Menu: menus of actions and choices, and popovers.

use acme_tokens as tokens;
use gpui_kit::{ClickEvent, Context, Div, ParentElement as _, SharedString, Styled as _};

use crate::ButtonVariant;
use crate::ControlSize;
use crate::Menu;
use crate::MenuAlign;
use crate::MenuItem;
use crate::Popover;
use crate::PopoverPlacement;
use crate::Submenu;
use crate::TextVariant;
use crate::button;
use crate::color;
use crate::icon_button;
use crate::text;

use super::DesignPreview;
use super::Look;
use super::PreviewOverlay;
use super::labelled;
use super::section;

/// What was last chosen from a menu, and which popovers are open.
pub(super) struct State {
    chosen: SharedString,
    density: &'static str,
    /// Open from the start for a script that asks for the popover.
    pub(super) sharing: bool,
    explaining: bool,
}

impl Default for State {
    fn default() -> Self {
        Self {
            chosen: "Nothing chosen yet.".into(),
            density: "comfortable",
            sharing: false,
            explaining: false,
        }
    }
}

pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    let Look {
        t, dir, secondary, ..
    } = look;
    let state = &preview.menu;
    let choose = |label: &'static str| {
        cx.listener(move |this: &mut DesignPreview, _: &ClickEvent, _, cx| {
            this.menu.chosen = format!("Chose {label}.").into();
            cx.notify();
        })
    };
    let density = |value: &'static str| {
        cx.listener(move |this: &mut DesignPreview, _: &ClickEvent, _, cx| {
            this.menu.density = value;
            cx.notify();
        })
    };
    let report_menu = Menu::new("report-menu", "Report actions")
        .trigger(
            button("report-actions", "Actions")
                .variant(ButtonVariant::Secondary)
                .control_size(ControlSize::Md)
                .icon_end(tokens::Icon::ChevronDown),
        )
        .default_open(preview.overlay == Some(PreviewOverlay::Menu))
        .item(
            MenuItem::new("Rename")
                .icon(tokens::Icon::Pencil)
                .on_select(choose("Rename")),
        )
        .item(
            MenuItem::new("Duplicate")
                .icon(tokens::Icon::Copy)
                .on_select(choose("Duplicate")),
        )
        .item(
            MenuItem::new("Archive")
                .icon(tokens::Icon::Folder)
                .disabled(true),
        )
        .item(
            Submenu::new("Share")
                .icon(tokens::Icon::Share2)
                .item(MenuItem::new("Copy the link").on_select(choose("Copy the link")))
                .separator()
                .item(
                    Submenu::new("Send to")
                        .item(MenuItem::new("The team").on_select(choose("The team")))
                        .item(MenuItem::new("Everyone").on_select(choose("Everyone"))),
                ),
        )
        .separator()
        .item(
            MenuItem::new("Comfortable")
                .icon(tokens::Icon::List)
                .selected(state.density == "comfortable")
                .on_select(density("comfortable")),
        )
        .item(
            MenuItem::new("Compact")
                .icon(tokens::Icon::LayoutGrid)
                .selected(state.density == "compact")
                .on_select(density("compact")),
        )
        .separator()
        .item(
            MenuItem::new("Delete")
                .icon(tokens::Icon::Trash)
                .danger(true)
                .on_select(choose("Delete")),
        );
    let more_menu = Menu::new("more-menu", "More actions")
        .align(MenuAlign::End)
        .trigger(
            icon_button("more-actions", tokens::Icon::Ellipsis, "More actions")
                .variant(ButtonVariant::Secondary),
        )
        .item(MenuItem::new("Copy the link").on_select(choose("Copy the link")))
        .item(MenuItem::new("Open in a new window").on_select(choose("Open in a new window")));

    let popovers = labelled("popover", secondary, t, dir)
        .child(
            Popover::new("share-popover", "Share the report")
                .open(state.sharing)
                .on_open_change(cx.listener(|this, open: &bool, _, cx| {
                    this.menu.sharing = *open;
                    cx.notify();
                }))
                .trigger(
                    button("share-report", "Share")
                        .variant(ButtonVariant::Secondary)
                        .control_size(ControlSize::Md)
                        .icon_start(tokens::Icon::Share2),
                )
                .child(
                    text("Everyone with the link can read the report. No one can change it.")
                        .variant(TextVariant::Detail)
                        .text_color(color(secondary)),
                )
                .child(
                    button("copy-share-link", "Copy the link")
                        .variant(ButtonVariant::Primary)
                        .control_size(ControlSize::Md)
                        .on_click(cx.listener(|this, _, _, cx| {
                            this.menu.sharing = false;
                            this.menu.chosen = "The link is copied.".into();
                            cx.notify();
                        })),
                ),
        )
        .child(
            Popover::new("due-dates-popover", "Due dates")
                .placement(PopoverPlacement::Top)
                .open(state.explaining)
                .on_open_change(cx.listener(|this, open: &bool, _, cx| {
                    this.menu.explaining = *open;
                    cx.notify();
                }))
                .trigger(
                    icon_button("about-due-dates", tokens::Icon::Info, "About due dates")
                        .variant(ButtonVariant::Secondary),
                )
                .child(
                    text("A report is due at the end of the Friday it is for.")
                        .variant(TextVariant::Detail)
                        .text_color(color(secondary)),
                ),
        );

    preview.mark_overlay(
        PreviewOverlay::Menu,
        section("Menu", t)
            .child(
                labelled("menu", secondary, t, dir)
                    .child(report_menu)
                    .child(more_menu)
                    .child(
                        Menu::new("file-actions", "File actions")
                            .trigger_mode(crate::MenuTriggerMode::Context)
                            .trigger(button("file-region", "File actions"))
                            .item(
                                MenuItem::new("Rename")
                                    .shortcut("F2")
                                    .on_select(choose("Rename")),
                            ),
                    )
                    .child(
                        text(format!("{} Density: {}.", state.chosen, state.density))
                            .variant(TextVariant::Detail)
                            .text_color(color(secondary)),
                    ),
            )
            .child(preview.mark_overlay(PreviewOverlay::Popover, popovers)),
    )
}
