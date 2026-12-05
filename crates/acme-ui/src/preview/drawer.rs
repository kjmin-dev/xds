use super::DesignPreview;
use super::Look;
use super::section;
use crate::ButtonVariant;
use crate::ControlSize;
use crate::Drawer;
use crate::DrawerSide;
use crate::TextTone;
use crate::TextVariant;
use crate::button;
use crate::text;
use gpui_kit::Context;
use gpui_kit::Div;
use gpui_kit::ParentElement as _;
#[derive(Default)]
pub(super) struct State {
    pub(super) open: bool,
    side: DrawerSide,
}
pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    section("Drawer", look.t)
        .child(
            button("drawer-open-start", "Open from start")
                .variant(ButtonVariant::Secondary)
                .control_size(ControlSize::Md)
                .on_click(cx.listener(|this, _, _, cx| {
                    this.drawer.side = DrawerSide::Start;
                    this.drawer.open = true;
                    cx.notify();
                })),
        )
        .child(
            button("drawer-open-end", "Open from end")
                .variant(ButtonVariant::Secondary)
                .control_size(ControlSize::Md)
                .on_click(cx.listener(|this, _, _, cx| {
                    this.drawer.side = DrawerSide::End;
                    this.drawer.open = true;
                    cx.notify();
                })),
        )
        .child(
            Drawer::new("details", "Project details")
                .open(preview.drawer.open)
                .side(preview.drawer.side)
                .description("Review details without leaving the page.")
                .on_close(cx.listener(|this, (): &(), _, cx| {
                    this.drawer.open = false;
                    cx.notify();
                }))
                .child(
                    text("The weekly report is ready to review.")
                        .variant(TextVariant::Body)
                        .tone(TextTone::Primary),
                )
                .action(
                    button("drawer-done", "Done")
                        .variant(ButtonVariant::Primary)
                        .control_size(ControlSize::Md)
                        .on_click(cx.listener(|this, _, _, cx| {
                            this.drawer.open = false;
                            cx.notify();
                        })),
                ),
        )
}
