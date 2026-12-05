//! `ProgressRing`: every size and progress state, with and without visible percentage.

use gpui_kit::{Div, ParentElement as _};

use crate::ProgressRing;
use crate::ProgressRingSize;

use super::Look;
use super::labelled;
use super::section;

pub(super) fn render(look: Look) -> Div {
    let Look {
        t, dir, secondary, ..
    } = look;
    section("ProgressRing", t)
        .child(
            labelled("size", secondary, t, dir)
                .child(
                    ProgressRing::new("Small upload", 0.65)
                        .ring_size(ProgressRingSize::Sm)
                        .show_value(true),
                )
                .child(
                    ProgressRing::new("Medium upload", 0.65)
                        .ring_size(ProgressRingSize::Md)
                        .show_value(true),
                )
                .child(
                    ProgressRing::new("Large upload", 0.65)
                        .ring_size(ProgressRingSize::Lg)
                        .show_value(true),
                ),
        )
        .child(
            labelled("value", secondary, t, dir)
                .child(ProgressRing::new("Queued", 0.0).show_value(true))
                .child(ProgressRing::new("Syncing", 0.35).show_value(true))
                .child(ProgressRing::new("Uploading", 0.72).show_value(true))
                .child(ProgressRing::new("Complete", 1.0).show_value(true))
                .child(ProgressRing::new("Background task", 0.5)),
        )
}
