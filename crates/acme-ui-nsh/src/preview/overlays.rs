//! Overlays preview section: Dialog, `AlertDialog`, Drawer, Popover, `HoverCard`, Menu, Tooltip, `CommandPalette`, Toast, `ToastQueue`.

use acme_tokens as tokens;
use nsh_core::prelude::*;

use super::section_card;
use crate::components::buttons::{ButtonVariant, button};
use crate::components::feedback::{QueuedToast, Toast, ToastQueue};
use crate::components::overlays::{
    AlertDialog, AlertDialogTone, CommandPalette, CommandPaletteItem, Dialog, Drawer, HoverCard,
    Menu, MenuItem, Popover, tooltip,
};
use crate::components::typography::text as acme_text;
use crate::theme::theme;

pub(super) fn render() -> AnyElement {
    let tok = theme();
    let show_dialog = signal(false);
    let show_alert = signal(false);
    let show_drawer = signal(false);
    let show_palette = signal(false);

    let triggers = view()
        .flex_row()
        .flex_wrap()
        .items_center()
        .gap(px(tok.space.s2))
        .child(
            button("Open Dialog")
                .variant(ButtonVariant::Secondary)
                .on_press(move || show_dialog.set(true)),
        )
        .child(
            button("Alert Dialog")
                .variant(ButtonVariant::Danger)
                .on_press(move || show_alert.set(true)),
        )
        .child(
            button("Open Drawer")
                .variant(ButtonVariant::Secondary)
                .on_press(move || show_drawer.set(true)),
        )
        .child(
            button("Command Palette")
                .variant(ButtonVariant::Secondary)
                .on_press(move || show_palette.set(true)),
        )
        .child(
            Popover::new(button("Popover").variant(ButtonVariant::Ghost))
                .title("Details")
                .child(acme_text("Anchored popover content.")),
        )
        .child(
            HoverCard::new(button("HoverCard").variant(ButtonVariant::Ghost))
                .child(acme_text("Hover preview details.")),
        )
        .child(
            Menu::new(button("Menu").variant(ButtonVariant::Secondary))
                .item(MenuItem::new("Rename").icon(tokens::Icon::Pencil))
                .separator()
                .item(
                    MenuItem::new("Delete")
                        .icon(tokens::Icon::Trash)
                        .danger(true),
                ),
        )
        .child(tooltip(
            "Helpful tip",
            button("Tooltip").variant(ButtonVariant::Ghost),
        ));

    let toast_sample = Toast::new("Changes saved");
    let toast_queue = ToastQueue::new(vec![QueuedToast::new("t1", "Build finished")]);

    let modals = view()
        .child(when(
            move || show_dialog.get(),
            move || {
                Dialog::new("Confirm update")
                    .open(true)
                    .description("Review changes before publishing.")
                    .on_close(move || show_dialog.set(false))
                    .action(
                        button("Close")
                            .variant(ButtonVariant::Primary)
                            .on_press(move || show_dialog.set(false)),
                    )
            },
        ))
        .child(when(
            move || show_alert.get(),
            move || {
                AlertDialog::new("Delete workspace")
                    .description("This action cannot be undone.")
                    .open(true)
                    .tone(AlertDialogTone::Danger)
                    .on_cancel(move || show_alert.set(false))
                    .on_confirm(move || show_alert.set(false))
            },
        ))
        .child(when(
            move || show_drawer.get(),
            move || {
                Drawer::new("Inspector")
                    .open(true)
                    .description("Slide-over properties panel.")
                    .on_close(move || show_drawer.set(false))
                    .child(acme_text("Inspector body"))
            },
        ))
        .child(when(
            move || show_palette.get(),
            move || {
                CommandPalette::new(vec![
                    CommandPaletteItem::new("new", "New File").shortcut("Cmd+N"),
                    CommandPaletteItem::new("save", "Save All").shortcut("Cmd+S"),
                ])
                .open(true)
                .on_open_change(move |next| show_palette.set(next))
            },
        ));

    section_card(
        "Overlays & Feedback",
        "Dialog, AlertDialog, Drawer, Popover, HoverCard, Menu, Tooltip, CommandPalette, and Toast.",
        view()
            .flex_col()
            .gap(px(tok.space.s3))
            .child(triggers)
            .child(toast_sample)
            .child(toast_queue)
            .child(modals),
    )
}
