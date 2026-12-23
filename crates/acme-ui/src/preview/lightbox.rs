use gpui_kit::{Context, Div, ParentElement as _};

use crate::ButtonVariant;
use crate::Lightbox;
use crate::LightboxItem;
use crate::button;

use super::{DesignPreview, Look, row};

#[derive(Default)]
pub(super) struct State {
    open: bool,
    index: usize,
}

pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    let state = &preview.lightbox;
    let index = cx.processor(|this, index: usize, _, cx| {
        this.lightbox.index = index;
        cx.notify();
    });
    let open = cx.processor(|this, open: bool, _, cx| {
        this.lightbox.open = open;
        cx.notify();
    });
    row(look.t, look.dir)
        .child(
            button("preview-tier4-lightbox-open", "Open the lightbox")
                .variant(ButtonVariant::Secondary)
                .on_click(cx.listener(|this, _, _, cx| {
                    this.lightbox = State {
                        open: true,
                        index: 0,
                    };
                    cx.notify();
                })),
        )
        .child(
            Lightbox::new(
                "preview-tier4-lightbox",
                state.open,
                [
                    LightboxItem::new("img-1", "Token architecture diagram")
                        .caption("Single DTCG token source compiled for every client."),
                    LightboxItem::new("img-2", "Contrast matrix"),
                    LightboxItem::new("img-3", "The preview in dark mode")
                        .caption("The same components in the dark theme."),
                ],
            )
            .index(state.index)
            .on_index_change(index)
            .on_open_change(open),
        )
}
