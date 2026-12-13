//! Touch preview section: `TopBar`, `TabBar`, `NavigationRail` and `BottomSheet`, the bars and
//! the sheet of a touch screen, each on its solid surface and on glass.

use acme_tokens as tokens;
use nsh_core::prelude::*;

use super::section_card;
use crate::components::buttons::{ButtonVariant, button, icon_button};
use crate::components::glass::Surface;
use crate::components::navigation::{NavigationRail, TabBar, TabBarItem, TopBar};
use crate::components::sheet::BottomSheet;
use crate::components::typography::{TextTone, TextVariant, text as acme_text};
use crate::theme::{sizes, theme, token_color};

fn places() -> Vec<TabBarItem> {
    vec![
        TabBarItem::new("home", "Home", tokens::Icon::House),
        TabBarItem::new("search", "Search", tokens::Icon::Search),
        TabBarItem::new("alerts", "Alerts", tokens::Icon::Bell),
        TabBarItem::new("profile", "Profile", tokens::Icon::User),
    ]
}

/// What glass shows through: a page with color in it, which a plain background would not tell
/// from a solid surface.
fn page(over: impl IntoElement) -> View {
    let tok = theme();
    view()
        .p(px(tok.space.s3))
        .rounded(px(tok.radius.lg))
        .bg(token_color(|c| c.accent_subtle))
        .child(over)
}

pub(super) fn render() -> AnyElement {
    let tok = theme();
    let sz = sizes();
    let show_sheet = signal(false);
    let show_glass_sheet = signal(false);

    let top_bars = view()
        .flex_col()
        .gap(px(tok.space.s2))
        .w_full()
        .child(
            TopBar::new("Inbox")
                .on_back(|| {})
                .trailing(icon_button(tokens::Icon::Search, "Search")),
        )
        .child(page(TopBar::new("Glass").surface(Surface::Glass).on_back(|| {})).w_full());

    let tab_bars = view()
        .flex_col()
        .gap(px(tok.space.s2))
        .w_full()
        .child(TabBar::new(places(), "home").label("Main places"))
        .child(
            page(
                TabBar::new(places(), "search")
                    .surface(Surface::Glass)
                    .label("Main places on glass"),
            )
            .w_full(),
        );

    // A rail is as tall as its screen: here, as five destinations and its two ends.
    let rail_height = sz.target_min * 7.0;
    let rails = view()
        .flex_row()
        .gap(px(tok.space.s3))
        .h(px(rail_height))
        .child(
            NavigationRail::new(places(), "home")
                .label("Sections")
                .header(icon_button(tokens::Icon::Plus, "New"))
                .footer(icon_button(tokens::Icon::Settings, "Settings")),
        )
        .child(
            page(
                NavigationRail::new(places(), "alerts")
                    .surface(Surface::Glass)
                    .label("Sections on glass"),
            )
            .h_full(),
        );

    let sheets = view()
        .flex_row()
        .flex_wrap()
        .gap(px(tok.space.s2))
        .child(
            button("Open Sheet")
                .variant(ButtonVariant::Secondary)
                .on_press(move || show_sheet.set(true)),
        )
        .child(
            button("Open Glass Sheet")
                .variant(ButtonVariant::Ghost)
                .on_press(move || show_glass_sheet.set(true)),
        )
        .child(
            BottomSheet::new()
                .open(move || show_sheet.get())
                .title("Share")
                .on_close(move || show_sheet.set(false))
                .child(
                    acme_text("A drag down, a tap outside or Back closes the sheet.")
                        .variant(TextVariant::Body)
                        .tone(TextTone::Secondary),
                )
                .child(
                    button("Done")
                        .variant(ButtonVariant::Primary)
                        .w_full()
                        .on_press(move || show_sheet.set(false)),
                ),
        )
        .child(
            BottomSheet::new()
                .open(move || show_glass_sheet.get())
                .title("Glass sheet")
                .surface(Surface::Glass)
                .on_close(move || show_glass_sheet.set(false))
                .child(
                    button("Done")
                        .variant(ButtonVariant::Primary)
                        .w_full()
                        .on_press(move || show_glass_sheet.set(false)),
                ),
        );

    section_card(
        "Touch navigation",
        "TopBar, TabBar, NavigationRail, and BottomSheet, on a solid surface and on glass.",
        view()
            .flex_col()
            .gap(px(tok.space.s4))
            .child(top_bars)
            .child(tab_bars)
            .child(rails)
            .child(sheets),
    )
}
