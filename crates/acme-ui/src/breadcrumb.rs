//! The breadcrumb: where the current view sits in the app, as a trail of links.

use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, ClickEvent, ElementId, InteractiveElement as _, IntoElement, ParentElement as _,
    Refineable as _, RenderOnce, Role, SharedString, StatefulInteractiveElement as _,
    StyleRefinement, Styled, Window, accesskit, div, px,
};

use crate::a11y::{NodeFlags, a11y_flags};
use crate::controls::{ClickHandler, IconSize, icon};
use crate::direction::{DirectionalExt as _, along_line, direction};
use crate::labels::labels;
use crate::link::Link;
use crate::theme::{TypographyExt as _, color, palette, theme};

/// One place of a [`Breadcrumb`]'s trail.
pub struct BreadcrumbItem {
    label: SharedString,
    href: Option<SharedString>,
    on_click: Option<ClickHandler>,
}

impl BreadcrumbItem {
    pub fn new(label: impl Into<SharedString>) -> Self {
        Self {
            label: label.into(),
            href: None,
            on_click: None,
        }
    }

    /// The address the place's link opens, in the system's browser or the app registered for
    /// it.
    pub fn href(mut self, href: impl Into<SharedString>) -> Self {
        self.href = Some(href.into());
        self
    }

    /// Called when the place's link is pressed, before it opens its `href`, if it has one.
    pub fn on_click(
        mut self,
        handler: impl Fn(&ClickEvent, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_click = Some(Rc::new(handler));
        self
    }
}

/// Where the current view sits in the app: the places above it, each a [`Link`], then the view
/// itself, which is not a link. A long trail wraps between places, never between a place and
/// the chevron after it. It is a navigation landmark, named by `breadcrumb` from the
/// registered labels unless it is given `.label`.
#[derive(IntoElement)]
pub struct Breadcrumb {
    id: ElementId,
    style: StyleRefinement,
    items: Vec<BreadcrumbItem>,
    label: Option<SharedString>,
}

impl Breadcrumb {
    /// The places from the top of the app down to the current one, which is the last.
    pub fn new(id: impl Into<ElementId>, items: impl IntoIterator<Item = BreadcrumbItem>) -> Self {
        Self {
            id: id.into(),
            style: StyleRefinement::default(),
            items: items.into_iter().collect(),
            label: None,
        }
    }

    /// Names the trail for assistive technology, in place of `breadcrumb` from the labels.
    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }
}

impl Styled for Breadcrumb {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for Breadcrumb {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let dir = direction(cx);
        let c = palette(cx);
        let label = self.label.unwrap_or_else(|| labels(cx).breadcrumb);
        let last = self.items.len().saturating_sub(1);
        let id = self.id;
        let places = self.items.into_iter().enumerate().map(|(index, item)| {
            let place = div()
                .flex()
                .flex_row_in(dir)
                .items_center()
                .gap(px(t.space.s1));
            if index == last {
                return place
                    .child(a11y_flags(
                        div()
                            .id((id.clone(), "current"))
                            .role(Role::Label)
                            .aria_label(item.label.clone())
                            .aria_value(item.label.clone())
                            .text_color(color(c.breadcrumb_current))
                            .child(item.label),
                        NodeFlags {
                            current: Some(accesskit::AriaCurrent::Page),
                            ..NodeFlags::default()
                        },
                    ))
                    .into_any_element();
            }
            let BreadcrumbItem {
                label,
                href,
                on_click,
            } = item;
            let link = Link::new((id.clone(), index.to_string()), label)
                .when_some(href, Link::href)
                .when_some(on_click, |link, on_click| {
                    link.on_click(move |event, window, cx| on_click(event, window, cx))
                });
            place
                .child(link)
                .child(
                    icon(along_line(tokens::Icon::ChevronRight, dir))
                        .icon_size(IconSize::Xs)
                        .text_color(color(c.breadcrumb_separator)),
                )
                .into_any_element()
        });
        let mut trail = div()
            .id(id.clone())
            .role(Role::Navigation)
            .aria_label(label)
            .flex()
            // Right to left the trail starts at the right and wraps onto the next line there.
            .flex_row_in(dir)
            .flex_wrap()
            .items_center()
            .gap_x(px(t.space.s1))
            // The links take the type of the text around them.
            .typography(t.typography.detail)
            .children(places);
        trail.style().refine(&self.style);
        trail
    }
}
