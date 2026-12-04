//! Navigation: breadcrumbs and pagination.

use gpui_kit::{Context, Div, ParentElement as _, Styled as _, div, px};

use crate::Breadcrumb;
use crate::BreadcrumbItem;
use crate::Pagination;

use super::DesignPreview;
use super::Look;
use super::labelled;
use super::section;

/// The page of results the pagination is on.
pub(super) struct State {
    results: usize,
}

impl Default for State {
    fn default() -> Self {
        Self { results: 4 }
    }
}

pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    let Look {
        t, dir, secondary, ..
    } = look;
    let on_results = cx.listener(|this, value: &usize, _, cx| {
        this.navigation.results = *value;
        cx.notify();
    });

    section("Navigation", t)
        .child(
            labelled("breadcrumb", secondary, t, dir).child(Breadcrumb::new(
                "breadcrumb",
                [
                    BreadcrumbItem::new("Home").on_click(|_, _, _| {}),
                    BreadcrumbItem::new("Projects").on_click(|_, _, _| {}),
                    BreadcrumbItem::new("Website redesign"),
                ],
            )),
        )
        .child(labelled("wrapping", secondary, t, dir).child(
            // Narrower than the trail, so it wraps between places.
            div().w(px(224.0)).child(Breadcrumb::new(
                "breadcrumb-wrapping",
                [
                    BreadcrumbItem::new("Home").on_click(|_, _, _| {}),
                    BreadcrumbItem::new("Settings").on_click(|_, _, _| {}),
                    BreadcrumbItem::new("Notifications").on_click(|_, _, _| {}),
                    BreadcrumbItem::new("Email and messages"),
                ],
            )),
        ))
        .child(
            labelled("pagination", secondary, t, dir).child(
                Pagination::new("pagination", 12)
                    .value(preview.navigation.results)
                    .on_change(on_results),
            ),
        )
        .child(
            labelled("near the end", secondary, t, dir)
                .child(Pagination::new("pagination-end", 12).value(11)),
        )
        .child(
            labelled("few pages", secondary, t, dir)
                .child(Pagination::new("pagination-few", 3).value(1)),
        )
}
