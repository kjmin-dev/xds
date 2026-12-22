//! How far a sequence has come: a tour's, a form's, a lightbox's.

use gpui_kit::{
    App, ElementId, InteractiveElement as _, IntoElement, ParentElement as _, Role, SharedString,
    StatefulInteractiveElement as _, Styled as _, accesskit, div,
};

use crate::TypographyExt as _;
use crate::a11y::a11y_live;
use crate::color;
use crate::labels;
use crate::palette;
use crate::theme;

/// Where the step at `index` is among `length`, in words.
pub(crate) fn step_progress(index: usize, length: usize, cx: &App) -> SharedString {
    labels(cx)
        .step_progress
        .replace("{index}", &(index + 1).to_string())
        .replace("{length}", &length.to_string())
        .into()
}

/// `2 / 3`, which assistive technology reads as [`step_progress`] says it, and announces as the
/// step changes.
pub(crate) fn step_count(
    id: (ElementId, &'static str),
    index: usize,
    length: usize,
    cx: &App,
) -> impl IntoElement + use<> {
    let words = step_progress(index, length, cx);
    a11y_live(
        div()
            .id(id)
            .role(Role::Status)
            .aria_label(words.clone())
            // What macOS says of a live region.
            .aria_value(words)
            .flex_none()
            .typography(theme(cx).typography.footnote)
            .text_color(color(palette(cx).text_secondary))
            .child(format!("{} / {length}", index + 1)),
        accesskit::Live::Polite,
    )
}
