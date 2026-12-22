use gpui_kit::{Context, Div, ParentElement as _};

use crate::ButtonVariant;
use crate::Tour;
use crate::TourStep;
use crate::button;

use super::{DesignPreview, Look, row};

/// The names the section gives the parts the tour points at.
pub(super) const TOOLBAR: &str = "preview-tour-toolbar";
pub(super) const NOTES: &str = "preview-tour-notes";
pub(super) const ORDER: &str = "preview-tour-order";

#[derive(Default)]
pub(super) struct State {
    open: bool,
    step: usize,
}

pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    let state = &preview.tour;
    let step = cx.processor(|this, step: usize, _, cx| {
        this.tour.step = step;
        cx.notify();
    });
    let open = cx.processor(|this, open: bool, _, cx| {
        this.tour.open = open;
        cx.notify();
    });
    row(look.t, look.dir)
        .child(
            button("preview-tier4-tour-open", "Start the tour")
                .variant(ButtonVariant::Secondary)
                .on_click(cx.listener(|this, _, _, cx| {
                    this.tour = State {
                        open: true,
                        step: 0,
                    };
                    cx.notify();
                })),
        )
        .child(
            Tour::new(
                "preview-tier4-tour",
                state.open,
                [
                    TourStep::new(
                        "welcome",
                        "Welcome to Acme",
                        "Explore components across light, dark, and high-contrast modes.",
                    ),
                    TourStep::new(
                        "toolbar",
                        "One stop for the Tab key",
                        "The arrow keys move between the controls of a toolbar.",
                    )
                    .target(TOOLBAR),
                    TourStep::new(
                        "notes",
                        "Scrolled into view",
                        "This note is at the end of a scroll area.",
                    )
                    .target(NOTES),
                    TourStep::new(
                        "order",
                        "Drag a row by its handle",
                        "The others make room for it.",
                    )
                    .target(ORDER),
                ],
            )
            .current_step(state.step)
            .on_step_change(step)
            .on_open_change(open),
        )
}
