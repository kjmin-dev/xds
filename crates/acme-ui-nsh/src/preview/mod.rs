//! Interactive design preview showcasing every token and all 70 pointer components.
//!
//! Split into one module per section to keep parallel PRs conflict-free.

mod actions;
mod controls;
mod display;
mod foundations;
mod inputs;
mod navigation;
mod overlays;
mod pickers;

use acme_tokens as tokens;
use nsh_core::prelude::*;

use crate::a11y::styled_root;
use crate::components::buttons::{ButtonVariant, ControlSize, button};
use crate::components::surfaces::card;
use crate::components::typography::{SectionHeader, TextTone, TextVariant, text as acme_text};
use crate::direction::{Direction, direction, set_direction};
use crate::theme::{
    TypographyExt as _, contrast, density, follow_system_mode, mode, set_contrast, set_density,
    set_mode, set_theme, theme, token_color,
};

/// Section selector for [`DesignPreview`].
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum PreviewSection {
    All,
    Foundations,
    Actions,
    Controls,
    Inputs,
    Pickers,
    Overlays,
    Display,
    Navigation,
}

/// Interactive design preview screen for `acme-ui-nsh`.
pub struct DesignPreview {
    section: PreviewSection,
    root: View,
}

impl DesignPreview {
    #[must_use]
    pub fn new() -> Self {
        Self {
            section: PreviewSection::All,
            root: view(),
        }
    }

    #[must_use]
    pub const fn section(mut self, section: PreviewSection) -> Self {
        self.section = section;
        self
    }
}

impl Default for DesignPreview {
    fn default() -> Self {
        Self::new()
    }
}

styled_root!(DesignPreview);

pub(crate) fn section_card(
    title: &'static str,
    description: &'static str,
    body: impl IntoElement,
) -> AnyElement {
    let tok = theme();
    card()
        .w_full()
        .child(
            view()
                .flex_col()
                .gap(px(tok.space.s3))
                .child(SectionHeader::new(title).description(description))
                .child(body),
        )
        .into_element()
}

fn toolbar() -> AnyElement {
    let tok = theme();
    view()
        .flex_row()
        .flex_wrap()
        .items_center()
        .justify_between()
        .gap(px(tok.space.s2))
        .p(px(tok.space.s3))
        .rounded(px(tok.radius.md))
        .bg(token_color(|c| c.background_surface))
        .border_1()
        .border_color(token_color(|c| c.border_default))
        .child(
            view()
                .flex_row()
                .items_center()
                .gap(px(tok.space.s2))
                .child(
                    acme_text("Acme Design Preview (NSH)")
                        .variant(TextVariant::Heading)
                        .tone(TextTone::Primary),
                )
                .child(
                    text("70 pointer components")
                        .typography(tok.typography.detail)
                        .text_color(token_color(|c| c.text_secondary)),
                ),
        )
        .child(
            view()
                .flex_row()
                .flex_wrap()
                .items_center()
                .gap(px(tok.space.s2))
                .child(
                    button("System")
                        .variant(ButtonVariant::Ghost)
                        .control_size(ControlSize::Sm)
                        .on_press(follow_system_mode),
                )
                .child(
                    button("Light / Dark")
                        .variant(ButtonVariant::Secondary)
                        .control_size(ControlSize::Sm)
                        .on_press(|| {
                            let next = match mode() {
                                tokens::Mode::Dark => tokens::Mode::Light,
                                tokens::Mode::Light => tokens::Mode::Dark,
                            };
                            set_mode(next);
                        }),
                )
                .child(
                    button("Contrast")
                        .variant(ButtonVariant::Secondary)
                        .control_size(ControlSize::Sm)
                        .on_press(|| {
                            let next = match contrast() {
                                tokens::Contrast::Standard => tokens::Contrast::More,
                                tokens::Contrast::More => tokens::Contrast::Standard,
                            };
                            set_contrast(next);
                        }),
                )
                .child(
                    button("Density")
                        .variant(ButtonVariant::Secondary)
                        .control_size(ControlSize::Sm)
                        .on_press(|| {
                            let next = match density() {
                                tokens::Density::Comfortable => tokens::Density::Compact,
                                tokens::Density::Compact => tokens::Density::Comfortable,
                            };
                            set_density(next);
                        }),
                )
                .child(
                    button("LTR / RTL")
                        .variant(ButtonVariant::Secondary)
                        .control_size(ControlSize::Sm)
                        .on_press(|| {
                            let next = match direction() {
                                Direction::Ltr => Direction::Rtl,
                                Direction::Rtl => Direction::Ltr,
                            };
                            set_direction(next);
                        }),
                )
                .child(
                    button("Reset Theme")
                        .variant(ButtonVariant::Ghost)
                        .control_size(ControlSize::Sm)
                        .on_press(|| {
                            set_theme(&tokens::DEFAULT_THEME);
                            follow_system_mode();
                            set_contrast(tokens::Contrast::Standard);
                            set_density(tokens::Density::Comfortable);
                            set_direction(Direction::Ltr);
                        }),
                ),
        )
        .into_element()
}

impl IntoElement for DesignPreview {
    fn into_element(self) -> AnyElement {
        let tok = theme();
        let mut content = view()
            .flex_col()
            .w_full()
            .gap(px(tok.space.s4))
            .p(px(tok.space.s4))
            .child(toolbar());

        let show =
            |target: PreviewSection| self.section == PreviewSection::All || self.section == target;

        if show(PreviewSection::Foundations) {
            content = content.child(foundations::render());
        }
        if show(PreviewSection::Actions) {
            content = content.child(actions::render());
        }
        if show(PreviewSection::Controls) {
            content = content.child(controls::render());
        }
        if show(PreviewSection::Inputs) {
            content = content.child(inputs::render());
        }
        if show(PreviewSection::Pickers) {
            content = content.child(pickers::render());
        }
        if show(PreviewSection::Overlays) {
            content = content.child(overlays::render());
        }
        if show(PreviewSection::Display) {
            content = content.child(display::render());
        }
        if show(PreviewSection::Navigation) {
            content = content.child(navigation::render());
        }

        self.root
            .flex_1()
            .w_full()
            .bg(token_color(|c| c.background_base))
            .child(scroll().flex_1().w_full().child(content))
            .into_element()
    }
}
