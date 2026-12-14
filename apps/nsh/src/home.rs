//! Starter screen of the Native Shell (NSH) app, on a desktop and on a phone.

use acme_tokens as tokens;
use acme_ui_nsh::{
    Badge, BadgeTone, ButtonVariant, TextTone, TextVariant, button, card, follow_system_mode, mode,
    set_mode, text, theme, token_color,
};
use nsh_core::prelude::*;

/// The widest the home screen's card grows, in points.
const CARD_WIDTH: f32 = 520.0;

/// Renders the starter home screen with a shortcut into [`acme_ui_nsh::DesignPreview`].
pub fn home_screen(on_open_design: impl Fn() + 'static) -> AnyElement {
    let tok = theme();

    view()
        .flex_1()
        .w_full()
        .items_center()
        .justify_center()
        .p(px(tok.space.s6))
        .bg(token_color(|c| c.background_base))
        .child(
            // As wide as a window's column of text, and as a phone's screen where that is
            // narrower.
            card().w_full().max_w(px(CARD_WIDTH)).child(
                view()
                    .flex_col()
                    .gap(px(tok.space.s4))
                    .child(
                        view()
                            .flex_row()
                            .items_center()
                            .gap(px(tok.space.s2))
                            .child(Badge::new("Full Rust").tone(BadgeTone::Accent))
                            .child(Badge::new("Zero-JS NSH").tone(BadgeTone::Success)),
                    )
                    .child(
                        text("Acme (Native Shell)")
                            .variant(TextVariant::Title)
                            .tone(TextTone::Primary),
                    )
                    .child(
                        text("One Rust app for the desktop, iOS and Android: native views drawn from acme-tokens by acme-ui-nsh, with no JS runtime.")
                            .variant(TextVariant::Body)
                            .tone(TextTone::Secondary),
                    )
                    .child(
                        view()
                            .flex_row()
                            .flex_wrap()
                            .items_center()
                            .gap(px(tok.space.s2))
                            .child(
                                button("Open Design Preview")
                                    .variant(ButtonVariant::Primary)
                                    .on_press(on_open_design),
                            )
                            .child(
                                button("Toggle Light / Dark")
                                    .variant(ButtonVariant::Secondary)
                                    .on_press(|| {
                                        let next = match mode() {
                                            tokens::Mode::Dark => tokens::Mode::Light,
                                            tokens::Mode::Light => tokens::Mode::Dark,
                                        };
                                        set_mode(next);
                                    }),
                            )
                            .child(
                                button("Follow System")
                                    .variant(ButtonVariant::Ghost)
                                    .on_press(follow_system_mode),
                            ),
                    ),
            ),
        )
        .into_element()
}
