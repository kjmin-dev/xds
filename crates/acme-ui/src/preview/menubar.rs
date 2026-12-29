use gpui_kit::{Context, Div, ParentElement as _, SharedString};

use crate::Menubar;
use crate::MenubarItem;
use crate::MenubarMenu;
use crate::TextTone;
use crate::TextVariant;
use crate::text;

use super::{DesignPreview, Look, column};

#[derive(Default)]
pub(super) struct State {
    chosen: Option<SharedString>,
}

pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    let chosen = &preview.menubar.chosen;
    column(look.t)
        .child(
            Menubar::new(
                "preview-tier4-menubar",
                "Application menu",
                [
                    MenubarMenu::new(
                        "file",
                        "File",
                        [
                            MenubarItem::new("new", "New File").shortcut("⌘N"),
                            MenubarItem::new("recent", "Open recent").items([
                                MenubarItem::new("weekly", "Weekly report"),
                                MenubarItem::new("roadmap", "Roadmap"),
                            ]),
                            MenubarItem::new("save", "Save").shortcut("⌘S"),
                            MenubarItem::new("export", "Export").disabled(true),
                            MenubarItem::new("file-line", "").separator(true),
                            MenubarItem::new("delete", "Delete File").danger(true),
                        ],
                    ),
                    MenubarMenu::new(
                        "edit",
                        "Edit",
                        [
                            MenubarItem::new("undo", "Undo").shortcut("⌘Z"),
                            MenubarItem::new("redo", "Redo").shortcut("⇧⌘Z"),
                        ],
                    ),
                    MenubarMenu::new(
                        "view",
                        "View",
                        [
                            MenubarItem::new("sidebar", "Toggle Sidebar"),
                            MenubarItem::new("zoom", "Zoom In").shortcut("⌘+"),
                        ],
                    ),
                ],
            )
            .on_select(cx.listener(|this, id: &SharedString, _, cx| {
                this.menubar.chosen = Some(id.clone());
                cx.notify();
            })),
        )
        .child(
            text(chosen.as_ref().map_or_else(
                || "Nothing chosen yet".to_owned(),
                |id| format!("Chosen: {id}"),
            ))
            .variant(TextVariant::Detail)
            .tone(TextTone::Secondary),
        )
}
