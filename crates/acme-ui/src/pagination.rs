//! The pagination: moves through a list split into pages.

use std::rc::Rc;
use std::sync::Arc;

use acme_tokens as tokens;
use gpui_kit::component::ThemeStyled as _;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, Div, ElementId, FontFeatures, InteractiveElement as _, IntoElement, MouseButton,
    ParentElement as _, Refineable as _, RenderOnce, Role, SharedString, Stateful,
    StatefulInteractiveElement as _, StyleRefinement, Styled, Window, accesskit, div, px,
    transparent_black,
};

use crate::a11y::{NodeFlags, a11y_flags};
use crate::controls::{IconSize, focus_handle, icon};
use crate::direction::{DirectionalExt as _, along_line, direction};
use crate::labels::labels;
use crate::theme::{TypographyExt as _, color, palette, theme};

type PageHandler = Rc<dyn Fn(&usize, &mut Window, &mut App)>;

/// A page, by its number from 1, or a gap that stands for the pages left out.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Entry {
    Page(usize),
    Gap,
}

/// The pages a pagination shows between its steps: the first, the last, and the one shown, with
/// a gap for each run of pages left out. Never more than five, so the row keeps its width from
/// page to page. Near either end the three pages there are shown, so a gap never stands for a
/// single page beside the one shown. The same as the web's (`paginationEntries`).
pub(crate) fn entries(value: usize, count: usize) -> Vec<Entry> {
    if count <= 5 {
        return (1..=count).map(Entry::Page).collect();
    }
    let page = clamp_page(value, count);
    if page <= 3 {
        vec![
            Entry::Page(1),
            Entry::Page(2),
            Entry::Page(3),
            Entry::Gap,
            Entry::Page(count),
        ]
    } else if page >= count - 2 {
        vec![
            Entry::Page(1),
            Entry::Gap,
            Entry::Page(count - 2),
            Entry::Page(count - 1),
            Entry::Page(count),
        ]
    } else {
        vec![
            Entry::Page(1),
            Entry::Gap,
            Entry::Page(page),
            Entry::Gap,
            Entry::Page(count),
        ]
    }
}

/// The page shown, kept between the first and the last: an app may give one past the end.
pub(crate) fn clamp_page(value: usize, count: usize) -> usize {
    value.clamp(1, count.max(1))
}

/// Moves through a list split into pages: a step back, the first and the last pages, the page
/// shown with an ellipsis for those left out, and a step on. The app keeps the page and changes
/// it in `.on_change`. The page shown is outlined as well as tinted, so it does not depend on
/// color, and is reported as the current page. A step with no page to go to is unavailable
/// but keeps its focus, so the keyboard is not thrown out of the row at either end.
#[derive(IntoElement)]
pub struct Pagination {
    id: ElementId,
    style: StyleRefinement,
    count: usize,
    value: usize,
    label: Option<SharedString>,
    previous_label: Option<SharedString>,
    next_label: Option<SharedString>,
    on_change: Option<PageHandler>,
}

impl Pagination {
    /// A pagination of `count` pages, on the first.
    pub fn new(id: impl Into<ElementId>, count: usize) -> Self {
        Self {
            id: id.into(),
            style: StyleRefinement::default(),
            count,
            value: 1,
            label: None,
            previous_label: None,
            next_label: None,
            on_change: None,
        }
    }

    /// The page shown, from 1.
    pub const fn value(mut self, value: usize) -> Self {
        self.value = value;
        self
    }

    /// Names the pagination's navigation landmark, in place of `pagination` from the labels.
    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    /// Names the step back a page, in place of `previous_page` from the labels.
    pub fn previous_label(mut self, label: impl Into<SharedString>) -> Self {
        self.previous_label = Some(label.into());
        self
    }

    /// Names the step on a page, in place of `next_page` from the labels.
    pub fn next_label(mut self, label: impl Into<SharedString>) -> Self {
        self.next_label = Some(label.into());
        self
    }

    /// Called with the page to show. Takes a reference, like the handlers of GPUI Component, so
    /// `cx.listener` fits.
    pub fn on_change(mut self, handler: impl Fn(&usize, &mut Window, &mut App) + 'static) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }
}

impl Styled for Pagination {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

/// A cell of the row that can be pressed, a page or a step: a button at least as wide as it is
/// tall. `target` is the page it shows, and `None` for one that goes nowhere: the page shown,
/// or a step at either end.
struct Cell {
    key: String,
    name: SharedString,
    target: Option<usize>,
    current: bool,
}

impl Cell {
    fn draw(
        self,
        id: &ElementId,
        on_change: Option<&PageHandler>,
        window: &mut Window,
        cx: &mut App,
    ) -> Stateful<Div> {
        let t = theme(cx);
        let c = palette(cx);
        let id: ElementId = (id.clone(), self.key).into();
        let focus = focus_handle(&id, window, cx);
        let focused = focus.is_focused(window);
        let current = self.current;
        let enabled = self.target.is_some();
        div()
            .id(id)
            .role(Role::Button)
            .aria_label(self.name)
            // A step that goes nowhere stays in the tab order, so the focus stays on it once
            // the last page is reached.
            .track_focus(&focus.tab_index(0).tab_stop(true))
            .flex()
            .items_center()
            .justify_center()
            .min_w(px(t.pointer.control_sm))
            .h(px(t.pointer.control_sm))
            .px(px(t.space.s2))
            // Present on every cell, and transparent until it is the page shown, so the outline
            // never changes its size.
            .border(px(t.border.width_thin))
            .border_color(transparent_black())
            .rounded(px(t.radius.md))
            .map(|button| {
                if current {
                    button
                        .border_color(color(c.pagination_border_current))
                        .bg(color(c.pagination_background_current))
                        .text_color(color(c.pagination_text_current))
                } else if enabled {
                    button
                        .text_color(color(c.pagination_text))
                        .cursor_pointer()
                        .hover(|button| button.bg(color(c.pagination_background_hover)))
                        .active(|button| button.bg(color(c.pagination_background_pressed)))
                } else {
                    button.text_color(color(c.pagination_text_disabled))
                }
            })
            // A click does not move the focus here, as on a button, so the ring shows only when
            // the keyboard got there.
            .on_mouse_down(MouseButton::Left, |_, window, _| window.prevent_default())
            .when_some(
                self.target.zip(on_change.cloned()),
                |button, (target, on_change)| {
                    button.on_click(move |_, window, cx| on_change(&target, window, cx))
                },
            )
            .when(focused, |button| button.focus_ring_style(window, cx))
    }
}

impl RenderOnce for Pagination {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let dir = direction(cx);
        let c = palette(cx);
        let names = labels(cx);
        let last = self.count.max(1);
        let page = clamp_page(self.value, self.count);
        let id = self.id;
        let on_change = self.on_change.as_ref();

        let mut step = |key: &str, name: SharedString, target: Option<usize>, glyph| {
            let cell = Cell {
                key: key.to_owned(),
                name,
                target,
                current: false,
            };
            a11y_flags(
                cell.draw(&id, on_change, window, cx)
                    .child(icon(glyph).icon_size(IconSize::Sm)),
                NodeFlags {
                    disabled: target.is_none(),
                    ..NodeFlags::default()
                },
            )
            .into_any_element()
        };
        let previous = step(
            "previous",
            self.previous_label
                .unwrap_or_else(|| names.previous_page.clone()),
            (page > 1).then(|| page - 1),
            along_line(tokens::Icon::ChevronLeft, dir),
        );
        let next = step(
            "next",
            self.next_label.unwrap_or_else(|| names.next_page.clone()),
            (page < last).then(|| page + 1),
            along_line(tokens::Icon::ChevronRight, dir),
        );
        let pages = entries(page, self.count)
            .into_iter()
            .enumerate()
            .map(|(index, entry)| match entry {
                Entry::Gap => div()
                    .flex()
                    .items_center()
                    .justify_center()
                    .min_w(px(t.pointer.control_sm))
                    .h(px(t.pointer.control_sm))
                    .text_color(color(c.pagination_gap))
                    .child(SharedString::new_static("…"))
                    .into_any_element(),
                Entry::Page(number) => {
                    let current = number == page;
                    // Known by its place in the row, as on the web, so the focus stays on the
                    // place pressed while the pages around it change.
                    let cell = Cell {
                        key: format!("page-{index}"),
                        name: number.to_string().into(),
                        target: (!current).then_some(number),
                        current,
                    };
                    a11y_flags(
                        cell.draw(&id, on_change, window, cx)
                            .child(number.to_string()),
                        NodeFlags {
                            current: current.then_some(accesskit::AriaCurrent::Page),
                            ..NodeFlags::default()
                        },
                    )
                    .into_any_element()
                }
            })
            .collect::<Vec<_>>();

        let mut pagination = div()
            .id(id.clone())
            .role(Role::Navigation)
            .aria_label(self.label.unwrap_or_else(|| names.pagination.clone()))
            .flex()
            // Right to left the first page and the step back are on the right.
            .flex_row_in(dir)
            .items_center()
            .gap(px(t.space.s1))
            .typography(t.typography.label)
            // Every number as wide as the others, so the row does not shift between pages.
            .font_features(FontFeatures(Arc::new(vec![("tnum".into(), 1)])))
            .child(previous)
            .children(pages)
            .child(next);
        pagination.style().refine(&self.style);
        pagination
    }
}

#[cfg(test)]
mod tests {
    use super::{Entry, clamp_page, entries};

    const fn page(number: usize) -> Entry {
        Entry::Page(number)
    }

    #[test]
    fn every_page_shows_when_there_are_five_or_fewer() {
        assert_eq!(entries(1, 0), vec![]);
        assert_eq!(entries(3, 5), (1..=5).map(page).collect::<Vec<_>>());
    }

    #[test]
    fn the_pages_follow_the_web() {
        assert_eq!(
            entries(3, 12),
            vec![page(1), page(2), page(3), Entry::Gap, page(12)]
        );
        assert_eq!(
            entries(4, 12),
            vec![page(1), Entry::Gap, page(4), Entry::Gap, page(12)]
        );
        assert_eq!(
            entries(10, 12),
            vec![page(1), Entry::Gap, page(10), page(11), page(12)]
        );
        assert_eq!(
            entries(40, 12),
            vec![page(1), Entry::Gap, page(10), page(11), page(12)]
        );
    }

    #[test]
    fn no_gap_stands_for_a_single_page() {
        for count in 1..=30 {
            for value in 1..=count {
                let shown = entries(value, count);
                assert!(shown.len() <= 5);
                assert!(shown.contains(&page(value)));
                for window in shown.windows(3) {
                    if let [Entry::Page(before), Entry::Gap, Entry::Page(after)] = window {
                        assert!(after - before > 2, "{value} of {count}: {shown:?}");
                    }
                }
            }
        }
    }

    #[test]
    fn a_page_past_either_end_is_kept_on_the_row() {
        assert_eq!(clamp_page(0, 12), 1);
        assert_eq!(clamp_page(40, 12), 12);
        assert_eq!(clamp_page(3, 0), 1);
    }
}
