//! Tabs: with and without icons, full width, and scrolling.

use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::{Context, Div, ParentElement as _, SharedString, Styled as _, div, px};

use crate::TabItem;
use crate::Tabs;

use super::DesignPreview;
use super::Look;
use super::section;

const PAGES: [(&str, &str, tokens::Icon); 5] = [
    ("overview", "Overview", tokens::Icon::House),
    ("activity", "Activity", tokens::Icon::Bell),
    ("members", "Members", tokens::Icon::Users),
    ("billing", "Billing", tokens::Icon::CreditCard),
    ("settings", "Settings", tokens::Icon::Settings),
];

/// The first `count` pages as tabs, with or without their icons.
fn pages(count: usize, icons: bool) -> Vec<TabItem> {
    PAGES
        .into_iter()
        .take(count)
        .map(|(value, label, glyph)| {
            let item = TabItem::new(value, label);
            if icons { item.icon(glyph) } else { item }
        })
        .collect()
}

/// The page every row of tabs shows.
pub(super) struct State {
    page: SharedString,
}

impl Default for State {
    fn default() -> Self {
        Self {
            page: "overview".into(),
        }
    }
}

pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    let Look { t, .. } = look;
    let state = &preview.tabs;
    let on_page = cx.listener(|this, value: &SharedString, _, cx| {
        this.tabs.page = value.clone();
        cx.notify();
    });
    let on_page = Rc::new(on_page);
    let tabs = |id: &'static str, label: &'static str, items: Vec<TabItem>| {
        let on_page = on_page.clone();
        Tabs::new(id, label, items).on_change(move |value, window, cx| on_page(value, window, cx))
    };
    // The full-width row has the first three pages only.
    let short_page = if PAGES[..3]
        .iter()
        .any(|(value, _, _)| state.page.as_ref() == *value)
    {
        state.page.clone()
    } else {
        PAGES[0].0.into()
    };

    section("Tabs", t)
        .child(
            tabs("tabs-icons", "Workspace pages", pages(PAGES.len(), true))
                .value(state.page.clone()),
        )
        .child(
            tabs(
                "tabs-plain",
                "Workspace pages, without icons",
                pages(PAGES.len(), false),
            )
            .value(state.page.clone()),
        )
        .child(
            tabs("tabs-full", "Workspace pages, full width", pages(3, true))
                .value(short_page)
                .full_width(true),
        )
        .child(
            // Narrower than its tabs, so the row has to scroll.
            div().w(px(320.0)).child(
                tabs(
                    "tabs-scrolling",
                    "Workspace pages, scrolling",
                    pages(PAGES.len(), true),
                )
                .value(state.page.clone()),
            ),
        )
}
