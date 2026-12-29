//! Interactive design preview showcasing every token and every component, in the form the
//! input in effect gives them: the pointer's on a desktop, the finger's on a phone, and either
//! on any machine with the toolbar's switch.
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
mod tier1;
mod tier2;
mod tier3;
mod tier4;
mod touch;

use acme_tokens as tokens;
use nsh_core::element::StyleRefinement;
use nsh_core::prelude::*;

use crate::a11y::{apply_style, styled_root};
use crate::components::buttons::{ButtonVariant, ControlSize, button};
use crate::components::surfaces::card;
use crate::components::typography::{SectionHeader, TextTone, TextVariant, text as acme_text};
use crate::direction::{Direction, direction, set_direction};
use crate::theme::{
    Input, TypographyExt as _, contrast, density, follow_system_input, follow_system_mode, input,
    mode, set_contrast, set_density, set_input, set_mode, set_theme, theme, token_color,
};

/// Whether the components the contract keeps for a pointer show: [`Kbd`](crate::Kbd), the
/// hover overlays, [`Splitter`](crate::Splitter) and the other parts of a desktop's window.
pub(crate) fn for_pointer() -> bool {
    input() == Input::Pointer
}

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
    Tier1,
    Tier2,
    Tier3,
    Tier4,
    /// The bars and the sheet of a touch screen, shown while the input is a finger.
    Touch,
}

/// Interactive design preview screen for `acme-ui-nsh`.
pub struct DesignPreview {
    section: PreviewSection,
    style: StyleRefinement,
}

impl DesignPreview {
    #[must_use]
    pub fn new() -> Self {
        Self {
            section: PreviewSection::All,
            style: StyleRefinement::default(),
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
    let touch = input() == Input::Touch;
    let bar = view()
        .gap(px(tok.space.s2))
        .p(px(tok.space.s3))
        .rounded(px(tok.radius.md))
        .bg(token_color(|c| c.background_surface))
        .border_1()
        .border_color(token_color(|c| c.border_default));
    // A window has the room for the title beside the switches; a phone stacks them, so the
    // switches wrap inside its width.
    let bar = if touch {
        bar.flex_col()
    } else {
        bar.flex_row().flex_wrap().items_center().justify_between()
    };
    bar.child(
        view()
            .flex_row()
            .flex_wrap()
            .items_center()
            .gap(px(tok.space.s2))
            .child(
                acme_text("Acme Design Preview (NSH)")
                    .variant(TextVariant::Heading)
                    .tone(TextTone::Primary),
            )
            .child(
                // What the contract has for the input: all but the other input's own.
                text(if touch {
                    "Touch · 66 components"
                } else {
                    "Pointer · 70 components"
                })
                .typography(tok.typography.detail)
                .text_color(token_color(|c| c.text_secondary)),
            ),
    )
    .child(
        view()
            .flex_row()
            .flex_wrap()
            // No wider than the bar, so the switches wrap in a window as narrow as a phone.
            .flex_shrink(1.0)
            .min_w(px(0.0))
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
                button("Pointer / Touch")
                    .variant(ButtonVariant::Secondary)
                    .control_size(ControlSize::Sm)
                    .on_press(|| {
                        set_input(match input() {
                            Input::Pointer => Input::Touch,
                            Input::Touch => Input::Pointer,
                        });
                    }),
            )
            .child(
                button("Reset Theme")
                    .variant(ButtonVariant::Ghost)
                    .control_size(ControlSize::Sm)
                    .on_press(|| {
                        set_theme(&tokens::DEFAULT_THEME);
                        follow_system_mode();
                        follow_system_input();
                        set_contrast(tokens::Contrast::Standard);
                        set_density(tokens::Density::Comfortable);
                        set_direction(Direction::Ltr);
                    }),
            ),
    )
    .into_element()
}

/// The sections `section` asks for, in the form the theme in effect gives them.
fn sections(section: PreviewSection) -> AnyElement {
    let tok = theme();
    // Subscribe so directional icons rebuild when the toolbar flips LTR / RTL.
    let _ = direction();
    let mut content = view()
        .flex_col()
        .w_full()
        .gap(px(tok.space.s4))
        .px(px(tok.space.s4))
        // The end of the page stays clear of a phone's home indicator; a window has none. The
        // top is the screen's to clear, under the bar the app puts above the preview.
        .pt(px(tok.space.s4))
        .pb_safe_area_plus(px(tok.space.s4))
        .child(toolbar());

    let show = |target: PreviewSection| section == PreviewSection::All || section == target;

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
    if show(PreviewSection::Tier1) {
        content = content.child(tier1::render());
    }
    if show(PreviewSection::Tier2) {
        content = content.child(tier2::render());
    }
    if show(PreviewSection::Tier3) {
        content = content.child(tier3::render());
    }
    if show(PreviewSection::Tier4) {
        content = content.child(tier4::render());
    }
    if show(PreviewSection::Touch) && input() == Input::Touch {
        content = content.child(touch::render());
    }
    content.into_element()
}

impl IntoElement for DesignPreview {
    fn into_element(self) -> AnyElement {
        let section = self.section;
        apply_style(
            view()
                .flex_1()
                .w_full()
                .direction(move || direction().layout_direction())
                // Read in a binding: this view is not made again with the sections.
                .bg(|| token_color(|c| c.background_base))
                // A component reads the theme once, as it is made, so the sections are made again
                // when one of the toolbar's switches changes it: the contrast, the density, the
                // direction or the input. The scroll view stays, and its place.
                .child(
                    scroll()
                        .flex_1()
                        .w_full()
                        .child(dynamic(move || sections(section))),
                ),
            self.style,
        )
        .into_element()
    }
}
