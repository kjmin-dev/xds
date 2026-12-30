//! Overlays preview section: Dialog, `AlertDialog`, Popover, Menu, Toast, `ToastQueue`, and for a
//! pointer Drawer, `HoverCard`, Tooltip and `CommandPalette`. Where a finger presses them,
//! Popover and Menu open as a `BottomSheet`.

use acme_tokens as tokens;
use nsh_core::prelude::*;

use super::{for_pointer, section_card};
use crate::components::buttons::{ButtonVariant, button};
use crate::components::feedback::{QueuedToast, Toast, ToastQueue, ToastTone};
use crate::components::overlays::{
    AlertDialog, AlertDialogTone, CommandPalette, CommandPaletteItem, Dialog, Drawer, HoverCard,
    Menu, MenuItem, Popover, Submenu, tooltip,
};
use crate::components::typography::text as acme_text;
use crate::theme::theme;

pub(super) fn render() -> AnyElement {
    let tok = theme();
    let show_dialog = signal(false);
    let show_alert = signal(false);
    let show_drawer = signal(false);
    let show_palette = signal(false);

    let pointer = for_pointer();
    let mut triggers = view()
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
        );
    if pointer {
        triggers = triggers
            .child(
                button("Open Drawer")
                    .variant(ButtonVariant::Secondary)
                    .on_press(move || show_drawer.set(true)),
            )
            .child(
                button("Command Palette")
                    .variant(ButtonVariant::Secondary)
                    .on_press(move || show_palette.set(true)),
            );
    }
    triggers = triggers.child(
        Popover::new(button("Popover").variant(ButtonVariant::Ghost))
            .title("Details")
            .child(acme_text("Anchored popover content.")),
    );
    if pointer {
        triggers = triggers.child(
            HoverCard::new(button("HoverCard").variant(ButtonVariant::Ghost))
                .child(acme_text("Hover preview details.")),
        );
    }
    triggers = triggers.child(
        Menu::new(button("Menu").variant(ButtonVariant::Secondary))
            .label("Actions")
            .item(MenuItem::new("Rename").icon(tokens::Icon::Pencil))
            .item(MenuItem::new("Duplicate").icon(tokens::Icon::Copy))
            .item(
                MenuItem::new("Archive")
                    .icon(tokens::Icon::Folder)
                    .disabled(true),
            )
            .item(
                Submenu::new("Share")
                    .icon(tokens::Icon::Share2)
                    .item(MenuItem::new("Copy the link"))
                    .separator()
                    .item(
                        Submenu::new("Send to")
                            .item(MenuItem::new("The team"))
                            .item(MenuItem::new("Everyone")),
                    ),
            )
            .separator()
            .item(
                MenuItem::new("Delete")
                    .icon(tokens::Icon::Trash)
                    .danger(true),
            ),
    );
    if pointer {
        triggers = triggers.child(tooltip(
            "Helpful tip",
            button("Tooltip").variant(ButtonVariant::Ghost),
        ));
    }

    // Kept, to be looked at: a toast leaves by itself.
    let toast_sample = Toast::new("Changes saved").duration(0);
    let toned = [
        ("The report is on its way", ToastTone::Info),
        ("The report was sent", ToastTone::Success),
        ("The report has no title", ToastTone::Warning),
        ("The report was not sent", ToastTone::Danger),
    ]
    .map(|(message, tone)| Toast::new(message).tone(tone).duration(0));
    let toast_queue = ToastQueue::new(vec![
        QueuedToast::new("t1", "Build finished").tone(ToastTone::Success),
    ]);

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
        // Mounted while it is closed, to hear its shortcut.
        .child(when(
            move || pointer,
            move || {
                dynamic(move || {
                    CommandPalette::new(vec![
                        CommandPaletteItem::new("new", "New File")
                            .group("Files")
                            .shortcut("Cmd+N"),
                        CommandPaletteItem::new("save", "Save All")
                            .group("Files")
                            .shortcut("Cmd+S"),
                        CommandPaletteItem::new("theme", "Toggle Theme").group("Preferences"),
                    ])
                    .open(show_palette.get())
                    .on_open_change(move |next| show_palette.set(next))
                })
            },
        ));

    section_card(
        "Overlays & Feedback",
        if pointer {
            "Dialog, AlertDialog, Drawer, Popover, HoverCard, Menu, Tooltip, CommandPalette, and Toast."
        } else {
            "Dialog, AlertDialog, Popover and Menu as bottom sheets, and Toast."
        },
        view()
            .flex_col()
            .gap(px(tok.space.s3))
            .child(triggers)
            .child(toast_sample)
            .children(toned)
            .child(toast_queue)
            .child(modals),
    )
}
