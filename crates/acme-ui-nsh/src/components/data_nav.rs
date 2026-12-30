//! Navigation, layout, and virtualized data display components:
//! [`Tabs`], [`Breadcrumb`], [`Pagination`], [`Steps`], [`Sidebar`], [`Splitter`],
//! [`Table`], [`TreeView`].
//!
//! `Table` and `TreeView` virtualize large datasets through `nsh_core::prelude::list` so
//! 10,000+ rows/nodes mount only the visible viewport (`O(viewport)`).

use std::cell::RefCell;
use std::collections::{BTreeMap, HashMap, HashSet};
use std::rc::Rc;

use acme_tokens as tokens;
use nsh_core::element::StyleRefinement;
use nsh_core::keymap::When;
use nsh_core::prelude::*;

use crate::a11y::{apply_style, styled_root};
use crate::components::controls::Checkbox;
use crate::components::media::{IconSize, icon};
use crate::components::pickers::fold_search;
use crate::components::table_columns::{Columns, LEADING_WIDTH};
use crate::components::table_order::{
    Grips, KeptOrder, grip_width, move_table_column, visible_table_columns,
};
use crate::defaults::defaults;
use crate::labels::labels;
use crate::rows::rows_of;
use crate::theme::{Input, TypographyExt as _, input, sizes, theme, token_color};

/// One tab item inside [`Tabs`].
pub struct TabItem {
    pub value: SharedString,
    pub label: SharedString,
    pub icon: Option<tokens::Icon>,
    pub disabled: bool,
    pub content: AnyElement,
}

impl TabItem {
    pub fn new(
        value: impl Into<SharedString>,
        label: impl Into<SharedString>,
        content: impl IntoElement,
    ) -> Self {
        Self {
            value: value.into(),
            label: label.into(),
            icon: None,
            disabled: false,
            content: content.into_element(),
        }
    }

    /// Drawn before the label.
    pub const fn icon(mut self, icon: tokens::Icon) -> Self {
        self.icon = Some(icon);
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }
}

/// Tab bar with roving keyboard focus built on `nsh_base::tabs` and `nsh_base::tab`.
pub struct Tabs {
    items: Vec<TabItem>,
    value: Option<SharedString>,
    label: Option<SharedString>,
    full_width: bool,
    on_change: Option<Rc<dyn Fn(SharedString)>>,
    style: StyleRefinement,
}

impl Tabs {
    pub fn new(items: impl IntoIterator<Item = TabItem>) -> Self {
        Self {
            items: items.into_iter().collect(),
            value: None,
            label: None,
            full_width: false,
            on_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn value(mut self, value: impl Into<SharedString>) -> Self {
        self.value = Some(value.into());
        self
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub const fn full_width(mut self, full_width: bool) -> Self {
        self.full_width = full_width;
        self
    }

    pub fn on_change(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }
}

styled_root!(Tabs);

impl IntoElement for Tabs {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let s = sizes();
        let initial = self
            .value
            .or_else(|| self.items.first().map(|i| i.value.clone()))
            .unwrap_or_default();
        let active = signal(initial);
        let on_change = self.on_change;
        let full_width = self.full_width;

        let mut bar = nsh_base::tabs()
            .flex_row()
            .items_center()
            .gap(px(t.space.s1))
            .border_b_1()
            .border_color(token_color(|c| c.border_default));

        if let Some(lbl) = self.label {
            bar = bar.accessibility_label(Some(lbl));
        }

        let mut panels = Vec::with_capacity(self.items.len());
        for item in self.items {
            let val_sel = item.value.clone();
            let val_border = item.value.clone();
            let val_fg = item.value.clone();
            let val_press = item.value.clone();
            let val_panel = item.value;
            let on_cb = on_change.clone();
            let disabled = item.disabled;
            let ever_active = signal(active.with_untracked(|cur| cur == &val_panel));

            let color = move || {
                if disabled {
                    token_color(|c| c.text_disabled)
                } else if active.get() == val_fg {
                    token_color(|c| c.text_accent)
                } else {
                    token_color(|c| c.text_secondary)
                }
            };
            let glyph = item.icon.map(|glyph| {
                icon(glyph)
                    .icon_size(IconSize::Sm)
                    .text_color(color.clone())
            });
            let mut tab_el = nsh_base::tab()
                .selected(move || active.get() == val_sel)
                .disabled(disabled)
                .flex_row()
                .gap(px(t.space.s2))
                .h(px(s.control_md))
                .px(px(t.space.s3))
                .items_center()
                .justify_center()
                .border_b(px(t.border.width_thick))
                .border_color(move || {
                    if active.get() == val_border {
                        token_color(|c| c.accent_default)
                    } else {
                        AdaptiveColor::TRANSPARENT
                    }
                })
                .hover(|st| st.bg(token_color(|c| c.control_hover)))
                .on_press(move |(): &()| {
                    if !disabled {
                        if !ever_active.get_untracked() {
                            ever_active.set(true);
                        }
                        active.set(val_press.clone());
                        if let Some(cb) = &on_cb {
                            cb(val_press.clone());
                        }
                    }
                })
                .children(glyph)
                .child(
                    text(item.label)
                        .typography(t.typography.label)
                        .text_color(color),
                );
            if full_width {
                tab_el = tab_el.flex_1();
            }
            bar = bar.child(tab_el);
            panels.push((val_panel, ever_active, item.content));
        }

        let mut col = view().flex_col().w_full().gap(px(t.space.s3)).child(bar);
        for (val_panel, ever_active, content) in panels {
            let content = Rc::new(RefCell::new(Some(content)));
            col = col.child(when(
                move || ever_active.get(),
                move || {
                    let val_panel = val_panel.clone();
                    view()
                        .w_full()
                        .style_when(move || active.get() != val_panel, |st| st.hidden())
                        .children(content.borrow_mut().take())
                },
            ));
        }
        apply_style(col, self.style).into_element()
    }
}

/// One crumb inside a [`Breadcrumb`].
pub struct BreadcrumbItem {
    pub label: SharedString,
    pub on_press: Option<Rc<dyn Fn()>>,
}

impl BreadcrumbItem {
    pub fn new(label: impl Into<SharedString>) -> Self {
        Self {
            label: label.into(),
            on_press: None,
        }
    }

    pub fn on_press(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_press = Some(Rc::new(handler));
        self
    }
}

/// Hierarchical breadcrumb trail.
pub struct Breadcrumb {
    items: Vec<BreadcrumbItem>,
    label: Option<SharedString>,
    style: StyleRefinement,
}

impl Breadcrumb {
    pub fn new(items: impl IntoIterator<Item = BreadcrumbItem>) -> Self {
        Self {
            items: items.into_iter().collect(),
            label: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }
}

styled_root!(Breadcrumb);

impl IntoElement for Breadcrumb {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let l = labels();
        let len = self.items.len();
        let mut row = view()
            .flex_row()
            .items_center()
            .gap(px(t.space.s1))
            .role(AccessibilityRole::Navigation)
            .label(self.label.unwrap_or(l.breadcrumb));

        for (idx, item) in self.items.into_iter().enumerate() {
            if idx > 0 {
                row = row.child(
                    icon(tokens::Icon::ChevronRight)
                        .icon_size(IconSize::Sm)
                        .directional(true)
                        .text_color(token_color(|c| c.text_tertiary)),
                );
            }
            let is_last = idx + 1 == len;
            if is_last || item.on_press.is_none() {
                row = row.child(text(item.label).typography(t.typography.detail).text_color(
                    if is_last {
                        token_color(|c| c.text_primary)
                    } else {
                        token_color(|c| c.text_secondary)
                    },
                ));
            } else if let Some(cb) = item.on_press {
                row = row.child(
                    nsh_base::button()
                        .px(px(t.space.s1))
                        .rounded(px(t.radius.sm))
                        .hover(|st| st.bg(token_color(|c| c.control_hover)))
                        .on_press(move |(): &()| cb())
                        .child(
                            text(item.label)
                                .typography(t.typography.detail)
                                .text_color(token_color(|c| c.text_secondary)),
                        ),
                );
            }
        }

        apply_style(row, self.style).into_element()
    }
}

/// Page navigation bar (`Pagination`).
pub struct Pagination {
    count: usize,
    value: usize,
    label: Option<SharedString>,
    previous_label: Option<SharedString>,
    next_label: Option<SharedString>,
    on_change: Option<Rc<dyn Fn(usize)>>,
    style: StyleRefinement,
}

impl Pagination {
    pub fn new(count: usize) -> Self {
        Self {
            count: count.max(1),
            value: 1,
            label: None,
            previous_label: None,
            next_label: None,
            on_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn value(mut self, page: usize) -> Self {
        self.value = page;
        self
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub fn previous_label(mut self, label: impl Into<SharedString>) -> Self {
        self.previous_label = Some(label.into());
        self
    }

    pub fn next_label(mut self, label: impl Into<SharedString>) -> Self {
        self.next_label = Some(label.into());
        self
    }

    pub fn on_change(mut self, handler: impl Fn(usize) + 'static) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }
}

styled_root!(Pagination);

impl IntoElement for Pagination {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let s = sizes();
        let l = labels();
        let total = self.count;
        let page = signal(self.value.clamp(1, total));
        let on_change = self.on_change;
        let on_prev = on_change.clone();
        let on_next = on_change.clone();

        let mut row = view()
            .flex_row()
            .items_center()
            .gap(px(t.space.s1))
            .role(AccessibilityRole::Navigation)
            .label(self.label.unwrap_or(l.pagination));

        row = row.child(
            nsh_base::button()
                .disabled(move || page.get() <= 1)
                .accessibility_label(Some(self.previous_label.unwrap_or(l.previous_page)))
                .size(px(s.control_sm))
                .items_center()
                .justify_center()
                .rounded(px(t.radius.sm))
                .hover(|st| st.bg(token_color(|c| c.control_hover)))
                .on_press(move |(): &()| {
                    let cur = page.get_untracked();
                    if cur > 1 {
                        page.set(cur - 1);
                        if let Some(cb) = &on_prev {
                            cb(cur - 1);
                        }
                    }
                })
                .child(icon(tokens::Icon::ChevronLeft).icon_size(IconSize::Sm)),
        );

        let visible_max = total.min(7);
        for p in 1..=visible_max {
            let on_p = on_change.clone();
            row = row.child(
                nsh_base::button()
                    .selected(move || page.get() == p)
                    .size(px(s.control_sm))
                    .items_center()
                    .justify_center()
                    .rounded(px(t.radius.sm))
                    .bg(move || {
                        if page.get() == p {
                            token_color(|c| c.accent_default)
                        } else {
                            AdaptiveColor::TRANSPARENT
                        }
                    })
                    .hover(|st| st.bg(token_color(|c| c.control_hover)))
                    .on_press(move |(): &()| {
                        page.set(p);
                        if let Some(cb) = &on_p {
                            cb(p);
                        }
                    })
                    .child(
                        text(SharedString::from(p.to_string()))
                            .typography(t.typography.detail)
                            .text_color(move || {
                                if page.get() == p {
                                    token_color(|c| c.text_on_accent)
                                } else {
                                    token_color(|c| c.text_primary)
                                }
                            }),
                    ),
            );
        }

        row = row.child(
            nsh_base::button()
                .disabled(move || page.get() >= total)
                .accessibility_label(Some(self.next_label.unwrap_or(l.next_page)))
                .size(px(s.control_sm))
                .items_center()
                .justify_center()
                .rounded(px(t.radius.sm))
                .hover(|st| st.bg(token_color(|c| c.control_hover)))
                .on_press(move |(): &()| {
                    let cur = page.get_untracked();
                    if cur < total {
                        page.set(cur + 1);
                        if let Some(cb) = &on_next {
                            cb(cur + 1);
                        }
                    }
                })
                .child(icon(tokens::Icon::ChevronRight).icon_size(IconSize::Sm)),
        );

        apply_style(row, self.style).into_element()
    }
}

/// Layout orientation for [`Steps`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum StepsLayout {
    #[default]
    Horizontal,
    Vertical,
}

/// One step item in [`Steps`].
#[derive(Debug, Clone, PartialEq, Eq, Default, JsObject)]
pub struct StepItem {
    pub title: SharedString,
    pub description: Option<SharedString>,
}

impl StepItem {
    pub fn new(title: impl Into<SharedString>) -> Self {
        Self {
            title: title.into(),
            description: None,
        }
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }
}

/// Multi-step workflow indicator.
pub struct Steps {
    label: Option<SharedString>,
    items: Vec<StepItem>,
    value: usize,
    layout: Option<StepsLayout>,
    completed_label: Option<SharedString>,
    on_change: Option<Rc<dyn Fn(usize)>>,
    style: StyleRefinement,
}

impl Steps {
    pub fn new(steps: impl IntoIterator<Item = StepItem>) -> Self {
        Self {
            label: None,
            items: steps.into_iter().collect(),
            value: 0,
            layout: None,
            completed_label: None,
            on_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub const fn value(mut self, index: usize) -> Self {
        self.value = index;
        self
    }

    pub const fn layout(mut self, layout: StepsLayout) -> Self {
        self.layout = Some(layout);
        self
    }

    pub fn completed_label(mut self, label: impl Into<SharedString>) -> Self {
        self.completed_label = Some(label.into());
        self
    }

    pub fn on_change(mut self, handler: impl Fn(usize) + 'static) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }
}

styled_root!(Steps);

impl IntoElement for Steps {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let l = labels();
        let layout = self
            .layout
            .or_else(|| defaults().steps.layout)
            .unwrap_or_default();
        let active = signal(self.value);
        let on_change = self.on_change;
        let completed_label = self.completed_label.unwrap_or(l.step_completed);

        let mut container = match layout {
            StepsLayout::Horizontal => view().flex_row().items_start().gap(px(t.space.s4)),
            StepsLayout::Vertical => view().flex_col().gap(px(t.space.s3)),
        };
        if let Some(lbl) = self.label {
            container = container.role(AccessibilityRole::List).label(lbl);
        }

        for (idx, step) in self.items.into_iter().enumerate() {
            let on_cb = on_change.clone();
            let circle = view()
                .size(px(24.0))
                .rounded(px(t.radius.full))
                .items_center()
                .justify_center()
                .bg(move || {
                    if idx <= active.get() {
                        token_color(|c| c.accent_default)
                    } else {
                        token_color(|c| c.control_default)
                    }
                })
                .child(
                    when(
                        move || idx < active.get(),
                        move || {
                            icon(tokens::Icon::Check)
                                .icon_size(IconSize::Sm)
                                .text_color(token_color(|c| c.text_on_accent))
                                .into_element()
                        },
                    )
                    .otherwise(move || {
                        text(SharedString::from((idx + 1).to_string()))
                            .typography(t.typography.footnote)
                            .text_color(move || {
                                if idx <= active.get() {
                                    token_color(|c| c.text_on_accent)
                                } else {
                                    token_color(|c| c.text_secondary)
                                }
                            })
                            .into_element()
                    }),
                );

            // The check of a completed step has no words, so its name says it.
            let name = step.description.as_ref().map_or_else(
                || step.title.clone(),
                |description| SharedString::from(format!("{}, {description}", step.title)),
            );
            let completed = SharedString::from(format!("{name}, {completed_label}"));
            let mut text_col = view().flex_col().gap(px(2.0)).child(
                text(step.title)
                    .typography(t.typography.label)
                    .text_color(token_color(|c| c.text_primary)),
            );
            if let Some(desc) = step.description {
                text_col = text_col.child(
                    text(desc)
                        .typography(t.typography.detail)
                        .text_color(token_color(|c| c.text_secondary)),
                );
            }

            let step_btn = nsh_base::button()
                .accessibility_label(move || {
                    Some(if idx < active.get() {
                        completed.clone()
                    } else {
                        name.clone()
                    })
                })
                .flex_row()
                .items_center()
                .gap(px(t.space.s2))
                .on_press(move |(): &()| {
                    active.set(idx);
                    if let Some(cb) = &on_cb {
                        cb(idx);
                    }
                })
                .child(circle)
                .child(text_col);

            container = container.child(step_btn);
        }

        apply_style(container, self.style).into_element()
    }
}

/// One navigation item in a [`SidebarSection`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SidebarItem {
    pub value: SharedString,
    pub label: SharedString,
    pub icon: Option<tokens::Icon>,
    pub badge: Option<SharedString>,
}

impl SidebarItem {
    pub fn new(value: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            value: value.into(),
            label: label.into(),
            icon: None,
            badge: None,
        }
    }

    pub const fn icon(mut self, icon: tokens::Icon) -> Self {
        self.icon = Some(icon);
        self
    }

    pub fn badge(mut self, badge: impl Into<SharedString>) -> Self {
        self.badge = Some(badge.into());
        self
    }
}

/// Grouped section inside a [`Sidebar`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SidebarSection {
    pub title: Option<SharedString>,
    pub items: Vec<SidebarItem>,
}

impl SidebarSection {
    pub fn new(items: impl IntoIterator<Item = SidebarItem>) -> Self {
        Self {
            title: None,
            items: items.into_iter().collect(),
        }
    }

    pub fn title(mut self, title: impl Into<SharedString>) -> Self {
        self.title = Some(title.into());
        self
    }
}

/// The top-level places of an app beside its content, in sections between a header and a footer
/// that stay. Collapsed, it is a rail of icons, each of which keeps its name for a screen reader.
pub struct Sidebar {
    sections: Vec<SidebarSection>,
    value: Option<SharedString>,
    label: Option<SharedString>,
    header: Option<AnyElement>,
    footer: Option<AnyElement>,
    collapsed: bool,
    on_change: Option<Rc<dyn Fn(SharedString)>>,
    style: StyleRefinement,
}

impl Sidebar {
    pub fn new(sections: impl IntoIterator<Item = SidebarSection>) -> Self {
        Self {
            sections: sections.into_iter().collect(),
            value: None,
            label: None,
            header: None,
            footer: None,
            collapsed: false,
            on_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn value(mut self, value: impl Into<SharedString>) -> Self {
        self.value = Some(value.into());
        self
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub fn header(mut self, header: impl IntoElement) -> Self {
        self.header = Some(header.into_element());
        self
    }

    pub fn footer(mut self, footer: impl IntoElement) -> Self {
        self.footer = Some(footer.into_element());
        self
    }

    pub const fn collapsed(mut self, collapsed: bool) -> Self {
        self.collapsed = collapsed;
        self
    }

    pub fn on_change(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }
}

styled_root!(Sidebar);

const SIDEBAR_VIRTUALIZE_FROM: usize = 50;

enum SidebarRow {
    Title(SharedString),
    Item(SidebarItem),
}

impl IntoElement for Sidebar {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let s = sizes();
        let active = signal(self.value.unwrap_or_default());
        let on_change = self.on_change;
        let collapsed = self.collapsed;

        let build_item = move |item: &SidebarItem, on_cb: Option<Rc<dyn Fn(SharedString)>>| {
            let val_sel = item.value.clone();
            let val_bg = item.value.clone();
            let val_fg = item.value.clone();
            let val_click = item.value.clone();
            let mut btn = nsh_base::button()
                .selected(move || active.get() == val_sel)
                .flex_row()
                .items_center()
                .gap(px(t.space.s2))
                .h(px(s.control_md))
                .px(px(t.space.s2))
                .rounded(px(t.radius.md))
                .bg(move || {
                    if active.get() == val_bg {
                        token_color(|c| c.accent_subtle)
                    } else {
                        AdaptiveColor::TRANSPARENT
                    }
                })
                .hover(|st| st.bg(token_color(|c| c.control_hover)))
                .on_press(move |(): &()| {
                    active.set(val_click.clone());
                    if let Some(cb) = &on_cb {
                        cb(val_click.clone());
                    }
                });

            let val_icon = val_fg.clone();
            if let Some(ic) = item.icon {
                btn = btn.child(icon(ic).icon_size(IconSize::Sm).text_color(move || {
                    if active.get() == val_icon {
                        token_color(|c| c.text_accent)
                    } else {
                        token_color(|c| c.text_primary)
                    }
                }));
            }
            if collapsed {
                // Its icon says nothing, so the name the rail has no room for is said for it.
                btn = btn.accessibility_label(Some(item.label.clone()));
            } else {
                btn = btn.child(
                    text(item.label.clone())
                        .flex_1()
                        .typography(t.typography.label)
                        .text_color(move || {
                            if active.get() == val_fg {
                                token_color(|c| c.text_accent)
                            } else {
                                token_color(|c| c.text_primary)
                            }
                        }),
                );
                if let Some(badge) = item.badge.clone() {
                    btn = btn.child(
                        text(badge)
                            .typography(t.typography.footnote)
                            .text_color(token_color(|c| c.text_tertiary)),
                    );
                }
            }
            btn
        };

        let total_items: usize = self.sections.iter().map(|sec| sec.items.len()).sum();
        let body_el = if total_items > SIDEBAR_VIRTUALIZE_FROM {
            let mut rows = Vec::with_capacity(total_items + self.sections.len());
            for section in self.sections {
                if !collapsed && let Some(title) = section.title {
                    rows.push(SidebarRow::Title(title));
                }
                for item in section.items {
                    rows.push(SidebarRow::Item(item));
                }
            }
            let rows: Rc<[SidebarRow]> = Rc::from(rows);
            let row_count = rows.len();
            let row_h = s.control_md;
            let list_h = ((row_count as f32) * row_h).min(360.0).max(row_h);
            rows_of(row_count, move |pos: Position| match &rows[pos.index()] {
                SidebarRow::Title(title) => text(title.clone())
                    .role(AccessibilityRole::Header)
                    .px(px(t.space.s2))
                    .py(px(t.space.s1))
                    .typography(t.typography.footnote)
                    .text_color(token_color(|c| c.text_tertiary))
                    .into_element(),
                SidebarRow::Item(item) => build_item(item, on_change.clone()).into_element(),
            })
            .estimated_item_size(px(row_h))
            .flex_1()
            .w_full()
            .h(px(list_h))
            .into_element()
        } else {
            let mut body = view().flex_col().flex_1().gap(px(t.space.s3));
            for section in self.sections {
                let mut sec_col = view().flex_col().gap(px(2.0));
                if !collapsed && let Some(title) = section.title {
                    sec_col = sec_col.child(
                        text(title)
                            .role(AccessibilityRole::Header)
                            .px(px(t.space.s2))
                            .py(px(t.space.s1))
                            .typography(t.typography.footnote)
                            .text_color(token_color(|c| c.text_tertiary)),
                    );
                }
                for item in &section.items {
                    sec_col = sec_col.child(build_item(item, on_change.clone()));
                }
                body = body.child(sec_col);
            }
            scroll().flex_1().child(body).into_element()
        };

        let mut rail = view()
            .flex_col()
            .w(px(if collapsed { 56.0 } else { 220.0 }))
            .p(px(t.space.s2))
            .gap(px(t.space.s3))
            .bg(token_color(|c| c.background_surface))
            .border_r_1()
            .border_color(token_color(|c| c.border_default))
            .role(AccessibilityRole::Navigation);

        if let Some(lbl) = self.label {
            rail = rail.label(lbl);
        }
        if let Some(header) = self.header {
            rail = rail.child(header);
        }
        rail = rail.child(body_el);
        if let Some(footer) = self.footer {
            rail = rail.child(footer);
        }
        apply_style(rail, self.style).into_element()
    }
}

/// Orientation for [`Splitter`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum SplitterOrientation {
    #[default]
    Horizontal,
    Vertical,
}

/// One pane inside a [`Splitter`].
pub struct SplitterPanel {
    pub min_size: f32,
    pub content: AnyElement,
}

impl SplitterPanel {
    pub fn new(content: impl IntoElement) -> Self {
        Self {
            min_size: 100.0,
            content: content.into_element(),
        }
    }

    /// The least the pane is resized to, in points, as the splitter's `sizes` are: 100 unless
    /// it is given.
    pub const fn min_size(mut self, min_size: f32) -> Self {
        self.min_size = min_size;
        self
    }
}

/// Resizable split-pane container built on `nsh_base::resizable_panel_group`.
pub struct Splitter {
    label: Option<SharedString>,
    panels: Vec<SplitterPanel>,
    sizes: Vec<f32>,
    orientation: SplitterOrientation,
    on_sizes_change: Option<Rc<dyn Fn(Vec<f32>)>>,
    style: StyleRefinement,
}

impl Splitter {
    pub fn new(panels: impl IntoIterator<Item = SplitterPanel>) -> Self {
        Self {
            label: None,
            panels: panels.into_iter().collect(),
            sizes: Vec::new(),
            orientation: SplitterOrientation::Horizontal,
            on_sizes_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub fn sizes(mut self, sizes: impl IntoIterator<Item = f32>) -> Self {
        self.sizes = sizes.into_iter().collect();
        self
    }

    pub const fn orientation(mut self, orientation: SplitterOrientation) -> Self {
        self.orientation = orientation;
        self
    }

    pub fn on_sizes_change(mut self, handler: impl Fn(Vec<f32>) + 'static) -> Self {
        self.on_sizes_change = Some(Rc::new(handler));
        self
    }
}

styled_root!(Splitter);

impl IntoElement for Splitter {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let l = labels();
        let mut group = match self.orientation {
            SplitterOrientation::Horizontal => nsh_base::h_resizable(),
            SplitterOrientation::Vertical => nsh_base::v_resizable(),
        };
        if let Some(cb) = self.on_sizes_change {
            group = group.on_resize(move |sizes: &Vec<Points>| {
                cb(sizes.iter().map(|v| f32::from(*v)).collect());
            });
        }
        let handle_lbl = self.label.unwrap_or(l.resize_pane);
        for (idx, panel) in self.panels.into_iter().enumerate() {
            if idx > 0 {
                group = group.child(
                    nsh_base::resize_handle()
                        .accessibility_label(Some(handle_lbl.clone()))
                        .w(px(if self.orientation == SplitterOrientation::Horizontal {
                            4.0
                        } else {
                            0.0
                        }))
                        .h(px(if self.orientation == SplitterOrientation::Vertical {
                            4.0
                        } else {
                            0.0
                        }))
                        .bg(token_color(|c| c.border_default))
                        .hover(|st| st.bg(token_color(|c| c.accent_default))),
                );
            }
            let init_sz = self.sizes.get(idx).copied().map(px);
            group = group.child(
                nsh_base::resizable_panel()
                    .size(init_sz)
                    .min_size(px(panel.min_size.max(0.0)))
                    .child(panel.content),
            );
        }
        apply_style(
            view()
                .w_full()
                .rounded(px(t.radius.md))
                .border_1()
                .border_color(token_color(|c| c.border_default))
                .overflow_hidden()
                .child(group),
            self.style,
        )
        .into_element()
    }
}

/// Sort direction for [`Table`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum SortDirection {
    #[default]
    Ascending,
    Descending,
}

/// Active sort column and direction for [`Table`].
#[derive(Debug, Clone, PartialEq, Eq, Default, JsObject)]
pub struct TableSort {
    pub column: SharedString,
    pub direction: SortDirection,
}

/// A per-column filter applied to a [`Table`].
#[derive(Debug, Clone, PartialEq, Eq, Default, JsObject)]
pub struct TableFilter {
    /// Identifier of the filtered column.
    pub column: SharedString,
    /// Substring query matched against cell values.
    pub value: SharedString,
}

impl TableFilter {
    pub fn new(column: impl Into<SharedString>, value: impl Into<SharedString>) -> Self {
        Self {
            column: column.into(),
            value: value.into(),
        }
    }
}

/// An inline edit committed on a [`Table`] cell.
#[derive(Debug, Clone, PartialEq, Eq, Default, JsObject)]
pub struct TableCellEdit {
    /// Identifier of the edited row.
    pub row_id: SharedString,
    /// Identifier of the edited column.
    pub column: SharedString,
    /// New cell text committed by the user.
    pub value: SharedString,
}

impl TableCellEdit {
    pub fn new(
        row_id: impl Into<SharedString>,
        column: impl Into<SharedString>,
        value: impl Into<SharedString>,
    ) -> Self {
        Self {
            row_id: row_id.into(),
            column: column.into(),
            value: value.into(),
        }
    }
}

/// What a cell says, at the end of its column where that is of numbers.
fn cell_text(value: SharedString, column: &TableColumn, t: &tokens::Theme) -> impl IntoElement {
    let said = text(value)
        .typography(t.typography.body)
        .text_color(token_color(|c| c.text_primary));
    if column.numeric {
        said.text_end()
    } else {
        said
    }
}

/// Column definition for [`Table`].
#[derive(Debug, Clone, PartialEq, Default, JsObject)]
pub struct TableColumn {
    pub id: SharedString,
    pub label: SharedString,
    pub width: Option<f32>,
    #[prop(default)]
    pub sortable: bool,
    /// Lines the column's texts up at its end, as numbers are read.
    #[prop(default)]
    pub numeric: bool,
    /// Puts a filter over this column, or with `false` leaves it out of a `filterable` table.
    pub filterable: Option<bool>,
    /// Lets a person edit the cells of this column, or with `false` leaves it out of an
    /// `editable` table.
    pub editable: Option<bool>,
    /// With `false` the column cannot be hidden through `columnToggle`.
    pub hideable: Option<bool>,
    /// The app draws its cells, through `renderCell`. The rows still give their text, which the
    /// table filters, names a row by and sizes the column for. The table does not edit such a
    /// cell.
    #[prop(default)]
    pub custom: bool,
    /// The least the column takes, where its texts say too little of what `renderCell` draws.
    pub min_width: Option<f32>,
}

impl TableColumn {
    pub fn new(id: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            width: None,
            sortable: false,
            numeric: false,
            filterable: None,
            editable: None,
            hideable: None,
            custom: false,
            min_width: None,
        }
    }

    pub const fn width(mut self, width: f32) -> Self {
        self.width = Some(width);
        self
    }

    pub const fn sortable(mut self, sortable: bool) -> Self {
        self.sortable = sortable;
        self
    }

    /// Lines the column's texts up at its end, as numbers are read.
    pub const fn numeric(mut self, numeric: bool) -> Self {
        self.numeric = numeric;
        self
    }

    /// Puts a filter over this column, or with `false` leaves it out of a `filterable` table.
    pub const fn filterable(mut self, filterable: bool) -> Self {
        self.filterable = Some(filterable);
        self
    }

    /// Lets a person edit the cells of this column, or with `false` leaves it out of an
    /// `editable` table.
    pub const fn editable(mut self, editable: bool) -> Self {
        self.editable = Some(editable);
        self
    }

    /// With `false` the column cannot be hidden through `column_toggle`.
    pub const fn hideable(mut self, hideable: bool) -> Self {
        self.hideable = Some(hideable);
        self
    }

    /// The app draws its cells, through [`Table::render_cell`]. The rows still give their text,
    /// which the table filters, names a row by and sizes the column for. The table does not edit
    /// such a cell.
    pub const fn custom(mut self, custom: bool) -> Self {
        self.custom = custom;
        self
    }

    /// The least the column takes, where its texts say too little of what `render_cell` draws.
    pub const fn min_width(mut self, width: f32) -> Self {
        self.min_width = Some(width);
        self
    }

    /// Whether it has a filter in a table that is `filterable` or not.
    fn filters(&self, table: bool) -> bool {
        self.filterable.unwrap_or(table)
    }

    /// Whether its cells can be edited in a table that is `editable` or not.
    fn edits(&self, table: bool) -> bool {
        !self.custom && self.editable.unwrap_or(table)
    }
}

/// A cell of a `custom` column, for the app to draw: which one it is, and its text in the row.
#[derive(Debug, Clone, PartialEq, Eq, Default, JsObject)]
pub struct TableCell {
    pub row_id: SharedString,
    pub column: SharedString,
    pub value: SharedString,
}

type RenderCell = Rc<dyn Fn(TableCell) -> AnyElement>;

/// What the rows of a table draw their cells and take their presses with.
#[derive(Clone)]
struct RowParts {
    render_cell: Option<RenderCell>,
    on_press: Option<Rc<dyn Fn(SharedString)>>,
    editable: bool,
}

impl RowParts {
    /// The column whose cells are the button of a row that can be pressed: the first the table
    /// does not edit, and one of text before one the app draws, which may hold a control of its
    /// own. Without such a column a row cannot be pressed.
    fn press_column(&self, shown: &[(usize, &TableColumn)]) -> Option<SharedString> {
        self.on_press.as_ref()?;
        let free = || {
            let shown = shown.iter().map(|(_, column)| column);
            shown.filter(|column| !column.edits(self.editable))
        };
        free()
            .find(|column| !column.custom)
            .or_else(|| free().next())
            .map(|column| column.id.clone())
    }

    /// What a cell that the table does not edit shows, in the button of its row where it is one.
    fn cell(
        &self,
        row: &SharedString,
        column: &TableColumn,
        value: SharedString,
        press_column: Option<&SharedString>,
        t: &tokens::Theme,
    ) -> AnyElement {
        let said = value.clone();
        let content = match self.render_cell.as_ref().filter(|_| column.custom) {
            Some(render) => {
                let cell = TableCell {
                    row_id: row.clone(),
                    column: column.id.clone(),
                    value,
                };
                let drawn = view().flex_row().child(render(cell));
                if column.numeric {
                    drawn.w_full().justify_end().into_element()
                } else {
                    drawn.into_element()
                }
            }
            None => cell_text(value, column, t).into_element(),
        };
        match self
            .on_press
            .as_ref()
            .filter(|_| press_column == Some(&column.id))
        {
            Some(press) => {
                let (press, row) = (press.clone(), row.clone());
                nsh_base::button()
                    .accessibility_label(Some(said))
                    .on_press(move |(): &()| press(row.clone()))
                    .child(content)
                    .into_element()
            }
            None => content,
        }
    }

    /// Makes a line one to press, anywhere but on a control in it, which takes the press.
    fn pressable(
        &self,
        line: View,
        row: &SharedString,
        press_column: Option<&SharedString>,
    ) -> View {
        match self.on_press.clone().filter(|_| press_column.is_some()) {
            Some(press) => {
                let row = row.clone();
                // The keyboard and a screen reader go to the button in it.
                line.focusable(false)
                    .cursor_pointer()
                    .active(|st| st.bg(token_color(|c| c.list_row_background_pressed)))
                    .on_press(move |(): &()| press(row.clone()))
            }
            None => line,
        }
    }
}

/// Row payload for [`Table`].
#[derive(Debug, Clone, PartialEq, Eq, Default, JsObject)]
pub struct TableRow {
    pub id: SharedString,
    pub cells: Vec<SharedString>,
    /// Secondary detail text shown beneath the row when expanded.
    pub details: Option<SharedString>,
}

impl TableRow {
    pub fn new(
        id: impl Into<SharedString>,
        cells: impl IntoIterator<Item = impl Into<SharedString>>,
    ) -> Self {
        Self {
            id: id.into(),
            cells: cells.into_iter().map(Into::into).collect(),
            details: None,
        }
    }

    pub fn details(mut self, details: impl Into<SharedString>) -> Self {
        self.details = Some(details.into());
        self
    }
}

/// Ordered table row storage keyed by row id.
#[derive(Debug, Clone, Default)]
pub struct TableData {
    rows: BTreeMap<String, TableRow>,
}

impl TableData {
    #[must_use]
    pub const fn new() -> Self {
        Self {
            rows: BTreeMap::new(),
        }
    }

    pub fn insert(&mut self, row: TableRow) {
        self.rows.insert(row.id.to_string(), row);
    }

    #[must_use]
    pub fn len(&self) -> usize {
        self.rows.len()
    }

    #[must_use]
    pub fn is_empty(&self) -> bool {
        self.rows.is_empty()
    }

    #[must_use]
    pub fn to_vec(&self) -> Vec<TableRow> {
        self.rows.values().cloned().collect()
    }
}

/// Virtualized data table with sorting, row selection, sticky header, pagination, expandable
/// rows, column filtering, column visibility toggling, row grouping, and inline cell editing.
pub struct Table {
    label: Option<SharedString>,
    columns: Vec<TableColumn>,
    rows: Vec<TableRow>,
    sort: Option<TableSort>,
    empty: Option<SharedString>,
    sticky_header: Option<bool>,
    sticky_first_column: bool,
    resizable_columns: bool,
    resize_column_label: Option<SharedString>,
    selectable: bool,
    selected_rows: Vec<SharedString>,
    select_all_label: Option<SharedString>,
    select_row_label: Option<SharedString>,
    page: usize,
    page_size: Option<usize>,
    total_rows: Option<usize>,
    on_sort_change: Option<Rc<dyn Fn(Option<TableSort>)>>,
    on_selected_rows_change: Option<Rc<dyn Fn(Vec<SharedString>)>>,
    on_page_change: Option<Rc<dyn Fn(usize)>>,
    expandable: bool,
    expanded_rows: Vec<SharedString>,
    on_expanded_rows_change: Option<Rc<dyn Fn(Vec<SharedString>)>>,
    expand_row_label: Option<SharedString>,
    collapse_row_label: Option<SharedString>,
    filterable: bool,
    filters: Vec<TableFilter>,
    on_filters_change: Option<Rc<dyn Fn(Vec<TableFilter>)>>,
    filter_column_label: Option<SharedString>,
    column_toggle: bool,
    hidden_columns: Vec<SharedString>,
    on_hidden_columns_change: Option<Rc<dyn Fn(Vec<SharedString>)>>,
    columns_label: Option<SharedString>,
    reorderable_columns: bool,
    column_order: Option<Vec<SharedString>>,
    on_column_order_change: Option<Rc<dyn Fn(Vec<SharedString>)>>,
    move_column_label: Option<SharedString>,
    group_by: Option<SharedString>,
    editable: bool,
    on_cell_edit: Option<Rc<dyn Fn(TableCellEdit)>>,
    edit_cell_label: Option<SharedString>,
    render_cell: Option<RenderCell>,
    on_row_press: Option<Rc<dyn Fn(SharedString)>>,
    id: Option<SharedString>,
    caller: &'static std::panic::Location<'static>,
    pub(crate) kept: Option<TableKept>,
    style: StyleRefinement,
}

impl Table {
    #[track_caller]
    pub fn new(
        columns: impl IntoIterator<Item = TableColumn>,
        rows: impl IntoIterator<Item = TableRow>,
    ) -> Self {
        Self {
            label: None,
            columns: columns.into_iter().collect(),
            rows: rows.into_iter().collect(),
            sort: None,
            empty: None,
            sticky_header: None,
            sticky_first_column: false,
            resizable_columns: false,
            resize_column_label: None,
            selectable: false,
            selected_rows: Vec::new(),
            select_all_label: None,
            select_row_label: None,
            page: 1,
            page_size: None,
            total_rows: None,
            on_sort_change: None,
            on_selected_rows_change: None,
            on_page_change: None,
            expandable: false,
            expanded_rows: Vec::new(),
            on_expanded_rows_change: None,
            expand_row_label: None,
            collapse_row_label: None,
            filterable: false,
            filters: Vec::new(),
            on_filters_change: None,
            filter_column_label: None,
            column_toggle: false,
            hidden_columns: Vec::new(),
            on_hidden_columns_change: None,
            columns_label: None,
            reorderable_columns: false,
            column_order: None,
            on_column_order_change: None,
            move_column_label: None,
            group_by: None,
            editable: false,
            on_cell_edit: None,
            edit_cell_label: None,
            render_cell: None,
            on_row_press: None,
            id: None,
            caller: std::panic::Location::caller(),
            kept: None,
            style: StyleRefinement::default(),
        }
    }

    /// Stable identifier used to preserve inline cell editing state, and the order of the columns
    /// a person moved, when the table is rebuilt.
    pub fn id(mut self, id: impl Into<SharedString>) -> Self {
        self.id = Some(id.into());
        self
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub fn sort(mut self, sort: Option<TableSort>) -> Self {
        self.sort = sort;
        self
    }

    pub fn empty(mut self, empty: impl Into<SharedString>) -> Self {
        self.empty = Some(empty.into());
        self
    }

    /// Keeps the header in view while the rows scroll. Over a list of rows it does so unless this
    /// is false; a table that expands, filters, groups or edits is drawn whole and scrolls with
    /// its page, at whose top the header stays where this is true.
    pub const fn sticky_header(mut self, sticky: bool) -> Self {
        self.sticky_header = Some(sticky);
        self
    }

    /// Keeps the first column in view while the others scroll sideways, where they do not fit.
    pub const fn sticky_first_column(mut self, sticky: bool) -> Self {
        self.sticky_first_column = sticky;
        self
    }

    /// Lets a pointer drag the columns to other widths by the ends of the header's cells. A
    /// finger has no such handle.
    pub const fn resizable_columns(mut self, resizable: bool) -> Self {
        self.resizable_columns = resizable;
        self
    }

    pub fn resize_column_label(mut self, label: impl Into<SharedString>) -> Self {
        self.resize_column_label = Some(label.into());
        self
    }

    pub const fn selectable(mut self, selectable: bool) -> Self {
        self.selectable = selectable;
        self
    }

    pub fn selected_rows(
        mut self,
        rows: impl IntoIterator<Item = impl Into<SharedString>>,
    ) -> Self {
        self.selected_rows = rows.into_iter().map(Into::into).collect();
        self
    }

    pub fn select_all_label(mut self, label: impl Into<SharedString>) -> Self {
        self.select_all_label = Some(label.into());
        self
    }

    pub fn select_row_label(mut self, label: impl Into<SharedString>) -> Self {
        self.select_row_label = Some(label.into());
        self
    }

    pub const fn page(mut self, page: usize) -> Self {
        self.page = page;
        self
    }

    pub const fn page_size(mut self, page_size: usize) -> Self {
        self.page_size = Some(page_size);
        self
    }

    pub const fn total_rows(mut self, total: usize) -> Self {
        self.total_rows = Some(total);
        self
    }

    pub fn on_sort_change(mut self, handler: impl Fn(Option<TableSort>) + 'static) -> Self {
        self.on_sort_change = Some(Rc::new(handler));
        self
    }

    pub fn on_selected_rows_change(
        mut self,
        handler: impl Fn(Vec<SharedString>) + 'static,
    ) -> Self {
        self.on_selected_rows_change = Some(Rc::new(handler));
        self
    }

    pub fn on_page_change(mut self, handler: impl Fn(usize) + 'static) -> Self {
        self.on_page_change = Some(Rc::new(handler));
        self
    }

    pub const fn expandable(mut self, expandable: bool) -> Self {
        self.expandable = expandable;
        self
    }

    pub fn expanded_rows(
        mut self,
        rows: impl IntoIterator<Item = impl Into<SharedString>>,
    ) -> Self {
        self.expanded_rows = rows.into_iter().map(Into::into).collect();
        self
    }

    pub fn on_expanded_rows_change(
        mut self,
        handler: impl Fn(Vec<SharedString>) + 'static,
    ) -> Self {
        self.on_expanded_rows_change = Some(Rc::new(handler));
        self
    }

    pub fn expand_row_label(mut self, label: impl Into<SharedString>) -> Self {
        self.expand_row_label = Some(label.into());
        self
    }

    pub fn collapse_row_label(mut self, label: impl Into<SharedString>) -> Self {
        self.collapse_row_label = Some(label.into());
        self
    }

    /// Puts a filter over every column that does not say otherwise itself.
    pub const fn filterable(mut self, filterable: bool) -> Self {
        self.filterable = filterable;
        self
    }

    pub fn filters(mut self, filters: impl IntoIterator<Item = TableFilter>) -> Self {
        self.filters = filters.into_iter().collect();
        self
    }

    pub fn on_filters_change(mut self, handler: impl Fn(Vec<TableFilter>) + 'static) -> Self {
        self.on_filters_change = Some(Rc::new(handler));
        self
    }

    pub fn filter_column_label(mut self, label: impl Into<SharedString>) -> Self {
        self.filter_column_label = Some(label.into());
        self
    }

    pub const fn column_toggle(mut self, toggle: bool) -> Self {
        self.column_toggle = toggle;
        self
    }

    pub fn hidden_columns(
        mut self,
        columns: impl IntoIterator<Item = impl Into<SharedString>>,
    ) -> Self {
        self.hidden_columns = columns.into_iter().map(Into::into).collect();
        self
    }

    pub fn on_hidden_columns_change(
        mut self,
        handler: impl Fn(Vec<SharedString>) + 'static,
    ) -> Self {
        self.on_hidden_columns_change = Some(Rc::new(handler));
        self
    }

    pub fn columns_label(mut self, label: impl Into<SharedString>) -> Self {
        self.columns_label = Some(label.into());
        self
    }

    /// Puts a grip in each header that moves its column among the others: it is dragged, or moved
    /// with the arrow keys.
    pub const fn reorderable_columns(mut self, reorderable: bool) -> Self {
        self.reorderable_columns = reorderable;
        self
    }

    /// The columns by id, in the order they are shown. One that it does not name comes after
    /// those it does. The cells of a row stay in the order of the table's columns. Without it the
    /// table keeps the order itself.
    pub fn column_order(
        mut self,
        columns: impl IntoIterator<Item = impl Into<SharedString>>,
    ) -> Self {
        self.column_order = Some(columns.into_iter().map(Into::into).collect());
        self
    }

    /// Called with the ids of all columns in their new order, once for each move.
    pub fn on_column_order_change(mut self, handler: impl Fn(Vec<SharedString>) + 'static) -> Self {
        self.on_column_order_change = Some(Rc::new(handler));
        self
    }

    /// Names the grips, before the label of their column: `move_column` of the labels unless set.
    pub fn move_column_label(mut self, label: impl Into<SharedString>) -> Self {
        self.move_column_label = Some(label.into());
        self
    }

    pub fn group_by(mut self, column: impl Into<SharedString>) -> Self {
        self.group_by = Some(column.into());
        self
    }

    /// Lets a person edit the cells of every column that does not say otherwise itself.
    pub const fn editable(mut self, editable: bool) -> Self {
        self.editable = editable;
        self
    }

    pub fn on_cell_edit(mut self, handler: impl Fn(TableCellEdit) + 'static) -> Self {
        self.on_cell_edit = Some(Rc::new(handler));
        self
    }

    pub fn edit_cell_label(mut self, label: impl Into<SharedString>) -> Self {
        self.edit_cell_label = Some(label.into());
        self
    }

    /// Draws the cells of each column that is `custom`. It may hold controls: a press on one does
    /// not press the row.
    pub fn render_cell<E: IntoElement>(
        mut self,
        render: impl Fn(TableCell) -> E + 'static,
    ) -> Self {
        self.render_cell = Some(Rc::new(move |cell| render(cell).into_element()));
        self
    }

    /// Makes each row one to press, and gets its id, unless the table edits every column.
    pub fn on_row_press(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_row_press = Some(Rc::new(handler));
        self
    }
}

styled_root!(Table);

fn nsh_row_matches_filters(
    row: &TableRow,
    columns: &[TableColumn],
    filters: &[TableFilter],
) -> bool {
    filters.iter().all(|filter| {
        // Compared as a combobox's options are, so "jose" finds "José".
        let query = fold_search(filter.value.trim());
        if query.is_empty() {
            return true;
        }
        let Some(col_index) = columns.iter().position(|col| col.id == filter.column) else {
            return true;
        };
        let cell_text = row.cells.get(col_index).map_or("", SharedString::as_str);
        fold_search(cell_text).contains(&query)
    })
}

fn nsh_upsert_filter(
    filters: &[TableFilter],
    column: &SharedString,
    value: SharedString,
) -> Vec<TableFilter> {
    let mut next: Vec<TableFilter> = filters
        .iter()
        .filter(|filter| &filter.column != column)
        .cloned()
        .collect();
    if !value.is_empty() {
        next.push(TableFilter::new(column.clone(), value));
    }
    next
}

/// What a table says while it has no rows, if the app gave it words for that.
fn no_rows(empty: Option<SharedString>) -> AnyElement {
    let mut place = view().p(px(theme().space.s6)).items_center();
    if let Some(empty) = empty {
        place = place.child(
            text(empty)
                .typography(theme().typography.body)
                .text_color(token_color(|c| c.text_secondary)),
        );
    }
    place.into_element()
}

/// A cell of a [`Table`], by its row's id and its column's.
type CellKey = (SharedString, SharedString);

type CellEditHandler = Rc<dyn Fn(TableCellEdit)>;

/// What identifies a [`Table`] across rebuilds inside `dynamic(...)` when keeping its open cell.
#[derive(Clone, PartialEq, Eq, Hash)]
enum TableKey {
    Id(SharedString),
    Site(&'static std::panic::Location<'static>, Option<SharedString>),
}

type TableSlots = Vec<(Owner, TableKept)>;

/// Engine-scoped table of live [`TableKept`] handles so rebuilding a [`Table`] after an edit or
/// after a column was moved reclaims its handle without leaking across separate engines or tests.
#[derive(Clone, Default)]
struct KeptTables(Rc<RefCell<HashMap<TableKey, TableSlots>>>);

/// What a [`Table`] keeps while a change of its rows or its columns makes it again. A `Copy`
/// handle.
#[derive(Clone, Copy)]
pub(crate) struct TableKept {
    editing: CellEditing,
    order: KeptOrder,
}

impl TableKept {
    pub(crate) fn new() -> Self {
        Self {
            editing: CellEditing::new(),
            order: KeptOrder::new(),
        }
    }

    /// Reuses the handle of a rebuilt [`Table`] whose previous run was just disposed, or creates
    /// a detached one so its signals outlive the per-run owner of `dynamic(...)`.
    fn for_table(key: TableKey) -> Self {
        let Some(store) = try_global::<KeptTables>() else {
            return Self::new();
        };
        let map = store.get_untracked().0;
        let current = Owner::current();
        let mut guard = map.borrow_mut();
        let slots = guard.entry(key).or_default();
        if let Some((mounted, kept)) = slots.iter_mut().find(|(mounted, _)| !mounted.is_live()) {
            *mounted = current;
            return *kept;
        }
        let kept = Owner::detached().run(Self::new);
        slots.push((current, kept));
        kept
    }
}

/// The cell of a [`Table`] whose field is open, and what was typed in it. A `Copy` handle, which
/// a table keeps while a change of its rows makes the table again.
#[derive(Clone, Copy)]
struct CellEditing {
    open: Signal<Option<CellKey>>,
    draft: Stored<SharedString>,
    /// The cell that has the keyboard focus, or has it back once its field is gone.
    focused: Stored<Option<CellKey>>,
}

impl CellEditing {
    fn new() -> Self {
        Self {
            open: signal(None),
            draft: stored(SharedString::from("")),
            focused: stored(None),
        }
    }

    fn is_open(self, cell: &CellKey) -> bool {
        self.open.with(|open| open.as_ref() == Some(cell))
    }

    /// Opens the field of `cell`, after the text of the one that is open is handed over.
    fn open(self, cell: CellKey, text: SharedString, on_edit: Option<&CellEditHandler>) {
        self.commit(on_edit);
        self.draft.replace(text);
        self.open.set(Some(cell));
    }

    /// Closes the field and hands its text to the app. With no field open it does nothing, so
    /// what closes a field and what follows from that hand it over once.
    fn commit(self, on_edit: Option<&CellEditHandler>) {
        let Some((row, column)) = self.open.get_untracked() else {
            return;
        };
        self.open.set(None);
        if let Some(on_edit) = on_edit {
            on_edit(TableCellEdit::new(row, column, self.draft.get()));
        }
    }

    /// Closes the field and leaves the cell as it was.
    fn cancel(self) {
        self.open.set(None);
    }

    /// Has the cell take the focus its field is about to lose.
    fn give_back_focus(self) {
        // A finger moves none.
        if input() == Input::Pointer {
            self.focused.replace(self.open.get_untracked());
        }
    }
}

/// A cell whose text a press turns into a field. Each is made again by itself, so that a field
/// that closes leaves the cell the pointer or the Tab key went to in place.
fn editable_cell(
    editing: CellEditing,
    key: CellKey,
    text: SharedString,
    column: TableColumn,
    edit_cell_label: SharedString,
    on_edit: Option<CellEditHandler>,
) -> impl IntoElement {
    let name = SharedString::from(format!("{edit_cell_label}: {}", column.label));
    let is_open = {
        let key = key.clone();
        computed(move || editing.is_open(&key))
    };
    dynamic(move || {
        if is_open.get() {
            cell_field(
                editing,
                key.clone(),
                name.clone(),
                edit_cell_label.clone(),
                on_edit.clone(),
            )
        } else {
            let button = cell_button(editing, key.clone(), text.clone(), &column, on_edit.clone());
            vec![button.label(name.clone()).into_element()]
        }
    })
}

/// The text of a cell, which a press or the Return key opens the field of.
fn cell_button(
    editing: CellEditing,
    key: CellKey,
    text: SharedString,
    column: &TableColumn,
    on_edit: Option<CellEditHandler>,
) -> View {
    let t = theme();
    let button_ref = element_ref();
    let returns = editing.focused.with(|cell| cell.as_ref() == Some(&key));
    let (back, focused, blurred) = (key.clone(), key.clone(), key.clone());
    let shown = cell_text(text.clone(), column, t);
    let button = view()
        .role(AccessibilityRole::Button)
        .element_ref(&button_ref)
        .w_full()
        .px(px(t.space.s1))
        .py(px(t.space.s0_5))
        .rounded(px(t.radius.sm))
        .hover(|st| st.bg(token_color(|c| c.control_hover)))
        // A press leaves the focus in the field that is open, whose text the press then hands
        // over: an app that draws the table again for it would take the press away.
        .focusable(move || editing.open.with(Option::is_none))
        .on_focus(move || {
            editing.focused.replace(Some(focused.clone()));
        })
        .on_blur(move || {
            editing.focused.with(|cell| {
                cell.take_if(|cell| *cell == blurred);
            });
        })
        .on_press(move |(): &()| editing.open(key.clone(), text.clone(), on_edit.as_ref()))
        .child(shown);
    if returns {
        // The focus goes to a view that is on screen, which this one is once it has a place.
        button.on_layout(move |_: &Bounds<Points>| {
            if editing.focused.with(|cell| cell.as_ref() == Some(&back)) {
                button_ref.focus();
            }
        })
    } else {
        button
    }
}

/// The field of the cell that is open, and the buttons that end the edit.
fn cell_field(
    editing: CellEditing,
    key: CellKey,
    name: SharedString,
    edit_cell_label: SharedString,
    on_edit: Option<CellEditHandler>,
) -> Vec<AnyElement> {
    let t = theme();
    let cancel = move || {
        editing.give_back_focus();
        editing.cancel();
    };
    // Only the edit ends, and not what the table is in.
    on_key_with(
        "escape",
        KeyOptions {
            when: When::Always,
            ..KeyOptions::default()
        },
        move |_| cancel(),
    );
    let (submit, leave) = (on_edit.clone(), on_edit.clone());
    let field = nsh_base::input()
        .label(name)
        .default_value(editing.draft.get().to_string())
        .auto_focus(true)
        .w_full()
        .typography(t.typography.body)
        .text_color(token_color(|c| c.text_primary))
        .on_change(move |text: &str| {
            editing.draft.replace(SharedString::from(text.to_owned()));
        })
        .on_submit(move |_: &str| {
            editing.give_back_focus();
            editing.commit(submit.as_ref());
        })
        .on_blur(move || {
            // Not where another cell is open by now, whose field took the focus.
            if untracked(|| editing.is_open(&key)) {
                editing.commit(leave.as_ref());
            }
        });
    // The focus stays in the field, which hands over its text once it loses it.
    let action = |label: SharedString, shown: tokens::Icon, tint: AdaptiveColor| {
        view()
            .role(AccessibilityRole::Button)
            .label(label)
            .focusable(false)
            .p(px(t.space.s0_5))
            .rounded(px(t.radius.sm))
            .hover(|st| st.bg(token_color(|c| c.control_hover)))
            .child(icon(shown).icon_size(IconSize::Sm).text_color(tint))
    };
    vec![
        view()
            .flex_1()
            .px(px(t.space.s1))
            .py(px(t.space.s0_5))
            .rounded(px(t.radius.sm))
            .bg(token_color(|c| c.background_surface))
            .border_1()
            .border_color(token_color(|c| c.accent_default))
            .child(field)
            .into_element(),
        action(
            edit_cell_label,
            tokens::Icon::Check,
            token_color(|c| c.text_accent),
        )
        .on_press(move |(): &()| {
            editing.give_back_focus();
            editing.commit(on_edit.as_ref());
        })
        .into_element(),
        action(
            labels().cancel,
            tokens::Icon::X,
            token_color(|c| c.text_secondary),
        )
        .on_press(move |(): &()| cancel())
        .into_element(),
    ]
}

impl IntoElement for Table {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let s = sizes();
        let l = labels();
        let columns: Rc<[TableColumn]> = Rc::from(self.columns);
        let rows: Rc<[TableRow]> = Rc::from(self.rows);
        let sort_sig = signal(self.sort);
        let selected: Signal<Rc<Ids>> = signal(Rc::new(self.selected_rows.into_iter().collect()));
        let expanded: Signal<Rc<Ids>> = signal(Rc::new(self.expanded_rows.into_iter().collect()));
        let filters_sig = signal(self.filters);
        let hidden_sig: Signal<Rc<Ids>> =
            signal(Rc::new(self.hidden_columns.into_iter().collect()));
        let TableKept {
            editing,
            order: kept_order,
        } = self.kept.unwrap_or_else(|| {
            let key = match self.id {
                Some(id) => TableKey::Id(id),
                None => TableKey::Site(self.caller, self.label.clone()),
            };
            TableKept::for_table(key)
        });
        let order_sig: Signal<Rc<[SharedString]>> = signal(
            self.column_order
                .unwrap_or_else(|| kept_order.own.get())
                .into(),
        );

        // The rows the filters let through, and of those the ones of the page shown, by their
        // places. With `total_rows` the app gives the rows of one page alone.
        let page_size = self.page_size.filter(|size| *size > 0);
        let total_rows = self.total_rows;
        let page_sig = signal(self.page.max(1));
        let matching: Memo<Rc<[usize]>> = {
            let (rows, columns) = (rows.clone(), columns.clone());
            computed(move || {
                filters_sig.with(|filters| {
                    (0..rows.len())
                        .filter(|&at| {
                            filters.is_empty()
                                || nsh_row_matches_filters(&rows[at], &columns, filters)
                        })
                        .collect()
                })
            })
        };
        let pages = computed(move || {
            let count = total_rows.unwrap_or_else(|| matching.with(|rows| rows.len()));
            page_size.map_or(1, |size| count.div_ceil(size).max(1))
        });
        let shown: Memo<Rc<[usize]>> = computed(move || {
            let rows = matching.get();
            match page_size {
                Some(size) if total_rows.is_none() => {
                    let from = (page_sig.get().min(pages.get()) - 1) * size;
                    rows.iter().copied().skip(from).take(size).collect()
                }
                _ => rows,
            }
        });

        let selectable = self.selectable;
        let expandable = self.expandable;
        let filterable = self.filterable;
        let has_filters = columns.iter().any(|col| col.filters(filterable));
        let column_toggle = self.column_toggle;
        let editable = self.editable;
        let parts = RowParts {
            render_cell: self.render_cell,
            on_press: self.on_row_press,
            editable,
        };
        let has_edits = columns.iter().any(|col| col.edits(editable));
        let group_by = self.group_by;

        let on_sort = self.on_sort_change;
        let on_select = self.on_selected_rows_change;
        let on_expand = self.on_expanded_rows_change;
        let on_filters = self.on_filters_change;
        let on_hidden = self.on_hidden_columns_change;
        let on_cell_edit = self.on_cell_edit;

        let select_all_label = self.select_all_label.unwrap_or(l.select_all);
        let expand_row_label = self.expand_row_label.unwrap_or(l.expand_row);
        let collapse_row_label = self.collapse_row_label.unwrap_or(l.collapse_row);
        let filter_column_label = self.filter_column_label.unwrap_or(l.filter_column);
        let columns_label = self.columns_label.unwrap_or(l.columns);
        let edit_cell_label = self.edit_cell_label.unwrap_or(l.edit_cell);
        let empty = self.empty;

        let select_row_label = self.select_row_label.unwrap_or(l.select_row);
        // The first cell says which row it is.
        let row_name = move |row: &TableRow| {
            SharedString::from(format!(
                "{select_row_label} {}",
                row.cells.first().unwrap_or(&row.id)
            ))
        };

        // A finger has no handle to drag an edge by.
        let resizable = self.resizable_columns && input() == Input::Pointer;
        let reorderable = self.reorderable_columns;
        let resize_column_label = self.resize_column_label.unwrap_or(l.resize_column);
        let sticky_header = self.sticky_header;
        let layout = Columns::new(
            self.sticky_first_column,
            &columns,
            &rows,
            usize::from(expandable) + usize::from(selectable),
            if reorderable { grip_width() } else { 0.0 },
        );
        let grips = reorderable.then(|| {
            let columns = columns.clone();
            let on_order = self.on_column_order_change;
            Grips::new(
                self.move_column_label.unwrap_or(l.move_column),
                layout,
                kept_order,
                move || {
                    hidden_sig.with(|_| ());
                    order_sig.with(|_| ());
                },
                move |from, to| {
                    let next = hidden_sig.with_untracked(|hidden| {
                        order_sig.with_untracked(|order| {
                            move_table_column(&columns, |id| hidden.contains(id), order, from, to)
                        })
                    });
                    kept_order.own.replace(next.clone());
                    order_sig.set(next.clone().into());
                    if let Some(on_order) = &on_order {
                        on_order(next);
                    }
                },
            )
        });
        let shown_columns = {
            let columns = columns.clone();
            move || {
                let hidden_now = hidden_sig.get();
                columns
                    .iter()
                    .filter(|col| !hidden_now.contains(&col.id))
                    .cloned()
                    .collect::<Vec<_>>()
            }
        };

        let use_rich_mode =
            expandable || has_filters || column_toggle || has_edits || group_by.is_some();

        let mut container = view()
            .flex_col()
            .w_full()
            .rounded(px(t.radius.md))
            .border_1()
            .border_color(token_color(|c| c.table_border))
            .bg(token_color(|c| c.background_surface))
            .overflow_hidden()
            .role(AccessibilityRole::Grid);

        if let Some(lbl) = self.label {
            container = container.label(lbl);
        }

        // Column visibility toggle toolbar.
        if column_toggle {
            let cols_for_bar = columns.clone();
            let on_hidden_bar = on_hidden.clone();
            let bar_label = columns_label;
            container = container.child(dynamic(move || {
                let hidden_now = hidden_sig.get();
                let mut bar = view()
                    .flex_row()
                    .flex_wrap()
                    .items_center()
                    .gap(px(t.space.s2))
                    .w_full()
                    .px(px(t.space.s3))
                    .py(px(t.space.s2))
                    .bg(token_color(|c| c.table_header_background))
                    .border_b_1()
                    .border_color(token_color(|c| c.table_border))
                    .child(
                        view()
                            .flex_row()
                            .items_center()
                            .gap(px(t.space.s1))
                            .child(
                                icon(tokens::Icon::SlidersHorizontal)
                                    .icon_size(IconSize::Sm)
                                    .text_color(token_color(|c| c.text_secondary)),
                            )
                            .child(
                                text(bar_label.clone())
                                    .typography(t.typography.label)
                                    .text_color(token_color(|c| c.text_secondary)),
                            ),
                    );
                for col in cols_for_bar.iter() {
                    if col.hideable == Some(false) {
                        continue;
                    }
                    let col_id = col.id.clone();
                    let is_hidden = hidden_now.contains(&col_id);
                    let on_h = on_hidden_bar.clone();
                    let mut chip = nsh_base::button()
                        .flex_row()
                        .items_center()
                        .gap(px(t.space.s1))
                        .px(px(t.space.s2))
                        .py(px(t.space.s0_5))
                        .rounded(px(t.radius.sm))
                        .border_1()
                        .border_color(if is_hidden {
                            token_color(|c| c.border_default)
                        } else {
                            token_color(|c| c.accent_default)
                        })
                        .bg(if is_hidden {
                            token_color(|c| c.background_surface)
                        } else {
                            token_color(|c| c.accent_subtle)
                        })
                        .on_press(move |(): &()| {
                            change_ids(hidden_sig, on_h.as_ref(), |ids| ids.toggle(&col_id));
                        });
                    if !is_hidden {
                        chip = chip.child(
                            icon(tokens::Icon::Check)
                                .icon_size(IconSize::Sm)
                                .text_color(token_color(|c| c.text_accent)),
                        );
                    }
                    chip = chip.child(
                        text(col.label.clone())
                            .typography(t.typography.detail)
                            .text_color(if is_hidden {
                                token_color(|c| c.text_secondary)
                            } else {
                                token_color(|c| c.text_accent)
                            }),
                    );
                    bar = bar.child(chip);
                }
                bar.into_element()
            }));
        }

        // Header row (reactive to hidden_columns when column_toggle is enabled, and to the order
        // of the columns).
        let build_header = {
            let columns = columns.clone();
            let rows = rows.clone();
            let on_sort = on_sort.clone();
            let on_select = on_select.clone();
            move |hidden_now: &Ids, order_now: &[SharedString]| {
                let visible =
                    visible_table_columns(&columns, |id| hidden_now.contains(id), order_now);
                let visible_ids: Rc<[SharedString]> =
                    visible.iter().map(|(_, col)| col.id.clone()).collect();
                let line = view()
                    .flex_row()
                    .items_center()
                    .w_full()
                    .h(px(s.control_md))
                    .bg(token_color(|c| c.table_header_background))
                    .border_b_1()
                    .border_color(token_color(|c| c.table_border));
                let mut leading = Vec::new();
                let mut cells = Vec::new();

                if expandable {
                    leading.push(view().w(px(LEADING_WIDTH)).into_element());
                }

                if selectable {
                    let all_rows = rows.clone();
                    let on_sel_all = on_select.clone();
                    let shown_rows = rows.clone();
                    let all_selected = move || {
                        let shown = shown.get();
                        selected.with(|ids| {
                            !shown.is_empty()
                                && shown.iter().all(|&at| ids.contains(&shown_rows[at].id))
                        })
                    };
                    leading.push(
                        view()
                            .w(px(LEADING_WIDTH))
                            .child(
                                Checkbox::following(all_selected)
                                    .name(select_all_label.clone())
                                    .on_change(move |checked| {
                                        // Only these rows: what is chosen on other pages stays.
                                        let shown = shown.get_untracked();
                                        change_ids(selected, on_sel_all.as_ref(), |ids| {
                                            let these = shown.iter().map(|&at| &all_rows[at].id);
                                            if checked {
                                                ids.add(these.cloned());
                                            } else {
                                                ids.remove(these);
                                            }
                                        });
                                    }),
                            )
                            .into_element(),
                    );
                }

                for (at, (_, col)) in visible.into_iter().enumerate() {
                    let col_id = col.id.clone();
                    let sortable = col.sortable;
                    let on_sort_cb = on_sort.clone();
                    let held = grips.as_ref().map(|grips| grips.holds(at));
                    let mut cell = nsh_base::button()
                        .disabled(!sortable)
                        .flex_row()
                        .items_center()
                        .gap(px(t.space.s1))
                        .child(
                            text(col.label.clone())
                                .typography(t.typography.label)
                                .text_color(move || {
                                    if held.as_ref().is_some_and(|held| held()) {
                                        token_color(|c| c.table_header_text_hover)
                                    } else {
                                        token_color(|c| c.text_secondary)
                                    }
                                }),
                        );
                    if col.numeric {
                        cell = cell.justify_end();
                    }
                    if !resizable && !reorderable {
                        cell = layout.sized(cell, col);
                    }
                    if sortable {
                        cell = cell.on_press(move |(): &()| {
                            let next = sort_sig.with_untracked(|cur| match cur {
                                Some(s)
                                    if s.column == col_id
                                        && s.direction == SortDirection::Ascending =>
                                {
                                    Some(TableSort {
                                        column: col_id.clone(),
                                        direction: SortDirection::Descending,
                                    })
                                }
                                Some(s) if s.column == col_id => None,
                                _ => Some(TableSort {
                                    column: col_id.clone(),
                                    direction: SortDirection::Ascending,
                                }),
                            });
                            sort_sig.set(next.clone());
                            if let Some(cb) = &on_sort_cb {
                                cb(next);
                            }
                        });
                    }
                    let cell = if resizable || reorderable {
                        let around = view().flex_row().items_center();
                        let mut around = layout.measured(layout.sized(around, col), col);
                        around = match &grips {
                            // The grip is beside the text, wherever that is.
                            Some(grips) => {
                                let around = around.justify_end();
                                let cell = if col.numeric { cell } else { cell.flex_1() };
                                grips
                                    .header(around, &visible_ids, at, &col.label)
                                    .child(cell)
                            }
                            None => around.child(cell.flex_1()),
                        };
                        if resizable {
                            let label =
                                SharedString::from(format!("{resize_column_label}: {}", col.label));
                            around = layout.resizable(around, col, label);
                        }
                        around.into_element()
                    } else {
                        cell.into_element()
                    };
                    cells.push((col, cell));
                }
                layout.fill(line, leading, cells).into_element()
            }
        };

        let mut header = view().flex_col().w_full();
        header = if column_toggle || reorderable {
            header.child(dynamic(move || {
                let (hidden_now, order_now) = (hidden_sig.get(), order_sig.get());
                build_header(&hidden_now, &order_now)
            }))
        } else {
            let (hidden_now, order_now) = (hidden_sig.get_untracked(), order_sig.get_untracked());
            header.child(build_header(&hidden_now, &order_now))
        };

        // Per-column filter row.
        if has_filters {
            let cols_for_filter = columns.clone();
            let on_filters_cb = on_filters.clone();
            let filter_lbl = filter_column_label;
            header = header.child(dynamic(move || {
                let (hidden_now, order_now) = (hidden_sig.get(), order_sig.get());
                let visible = visible_table_columns(
                    &cols_for_filter,
                    |id| hidden_now.contains(id),
                    &order_now,
                );
                if !visible.iter().any(|(_, col)| col.filters(filterable)) {
                    return view().into_element();
                }
                let line = view()
                    .flex_row()
                    .items_center()
                    .w_full()
                    .py(px(t.space.s1))
                    .bg(token_color(|c| c.table_header_background))
                    .border_b_1()
                    .border_color(token_color(|c| c.table_border));

                let mut leading = Vec::new();
                let mut cells = Vec::new();
                for _ in 0..usize::from(expandable) + usize::from(selectable) {
                    leading.push(view().w(px(LEADING_WIDTH)).into_element());
                }

                for (_, col) in visible {
                    // The gap to the next field is the cell's own, so the columns stay in line.
                    let mut cell = layout.sized(view(), col).pe(px(t.space.s2));
                    if col.filters(filterable) {
                        let col_id = col.id.clone();
                        let current_val = filters_sig.with_untracked(|fs| {
                            fs.iter()
                                .find(|f| f.column == col_id)
                                .map_or_else(String::new, |f| f.value.to_string())
                        });
                        let on_f = on_filters_cb.clone();
                        let ph = format!("{filter_lbl}: {}", col.label);
                        cell = cell.child(
                            view()
                                .w_full()
                                .px(px(t.space.s2))
                                .py(px(t.space.s0_5))
                                .rounded(px(t.radius.sm))
                                .bg(token_color(|c| c.background_surface))
                                .border_1()
                                .border_color(token_color(|c| c.border_control))
                                .child(
                                    nsh_base::input()
                                        .label(SharedString::from(ph.clone()))
                                        .default_value(current_val)
                                        .placeholder(ph)
                                        .w_full()
                                        .typography(t.typography.detail)
                                        .text_color(token_color(|c| c.text_primary))
                                        .on_change(move |val: &str| {
                                            let next = filters_sig.with_untracked(|cur| {
                                                nsh_upsert_filter(
                                                    cur,
                                                    &col_id,
                                                    SharedString::from(val.to_owned()),
                                                )
                                            });
                                            filters_sig.set(next.clone());
                                            if let Some(cb) = &on_f {
                                                cb(next);
                                            }
                                        }),
                                ),
                        );
                    }
                    cells.push((col, cell.into_element()));
                }
                layout.fill(line, leading, cells).into_element()
            }));
        }
        // Drawn whole, the table scrolls with the page, and its header stays at the page's top.
        // Drawn row by row in a list of its own, it is above that list or its first row.
        let (above, header_row) =
            if use_rich_mode || sticky_header != Some(false) || rows.is_empty() {
                let above = layout.beside(header.into_element(), shown_columns.clone());
                let stays = use_rich_mode && sticky_header == Some(true);
                (
                    Some(if stays { above.sticky().top_0() } else { above }),
                    None,
                )
            } else {
                (None, Some(header))
            };
        container = container.children(above);

        let row_count = rows.len();
        let body = if use_rich_mode {
            let cols = columns;
            let rows_ref = rows;
            let group_col_index = group_by
                .as_ref()
                .and_then(|key| cols.iter().position(|col| &col.id == key));
            dynamic(move || {
                let (hidden_now, order_now) = (hidden_sig.get(), order_sig.get());
                let expanded_now = expanded.get();
                let visible =
                    visible_table_columns(&cols, |id| hidden_now.contains(id), &order_now);
                let press_column = parts.press_column(&visible);

                let shown_now = shown.get();
                let filtered: Vec<&TableRow> = shown_now.iter().map(|&at| &rows_ref[at]).collect();

                if filtered.is_empty() {
                    return no_rows(empty.clone());
                }

                let render_row = |row: &TableRow| -> AnyElement {
                    let row_id = row.id.clone();
                    let is_expanded = expandable && expanded_now.contains(&row_id);
                    let line = view()
                        .flex_row()
                        .items_center()
                        .w_full()
                        .min_h(px(s.list_row))
                        .py(px(t.space.s1))
                        .border_b_1()
                        .border_color(token_color(|c| c.table_border))
                        .hover(|st| st.bg(token_color(|c| c.list_row_background_hover)));
                    let mut leading = Vec::new();
                    let mut cells = Vec::new();

                    if expandable {
                        if row.details.is_some() {
                            let toggle_id = row_id.clone();
                            let on_exp = on_expand.clone();
                            let lbl = if is_expanded {
                                collapse_row_label.clone()
                            } else {
                                expand_row_label.clone()
                            };
                            let chevron = if is_expanded {
                                tokens::Icon::ChevronDown
                            } else {
                                tokens::Icon::ChevronRight
                            };
                            leading.push(
                                view()
                                    .w(px(LEADING_WIDTH))
                                    .items_center()
                                    .justify_center()
                                    .child(
                                        nsh_base::button()
                                            .accessibility_label(Some(lbl))
                                            .size(px(24.0))
                                            .items_center()
                                            .justify_center()
                                            .rounded(px(t.radius.sm))
                                            .hover(|st| st.bg(token_color(|c| c.control_hover)))
                                            .on_press(move |(): &()| {
                                                change_ids(expanded, on_exp.as_ref(), |ids| {
                                                    ids.toggle(&toggle_id);
                                                });
                                            })
                                            .child(
                                                icon(chevron)
                                                    .icon_size(IconSize::Sm)
                                                    .text_color(token_color(|c| c.text_secondary)),
                                            ),
                                    )
                                    .into_element(),
                            );
                        } else {
                            leading.push(view().w(px(LEADING_WIDTH)).into_element());
                        }
                    }

                    if selectable {
                        let sel_id = row_id.clone();
                        let shown_id = row_id.clone();
                        let is_sel = move || selected.with(|ids| ids.contains(&shown_id));
                        let on_sel = on_select.clone();
                        leading.push(
                            view()
                                .w(px(LEADING_WIDTH))
                                .child(Checkbox::following(is_sel).name(row_name(row)).on_change(
                                    move |checked| {
                                        change_ids(selected, on_sel.as_ref(), |ids| {
                                            if checked {
                                                ids.add([sel_id.clone()]);
                                            } else {
                                                ids.remove([&sel_id]);
                                            }
                                        });
                                    },
                                ))
                                .into_element(),
                        );
                    }

                    for &(col_idx, col) in &visible {
                        let val = row
                            .cells
                            .get(col_idx)
                            .cloned()
                            .unwrap_or_else(|| SharedString::from(""));
                        let mut cell =
                            layout.sized(view().flex_row().items_center().gap(px(t.space.s1)), col);
                        if col.edits(editable) {
                            cell = cell.child(editable_cell(
                                editing,
                                (row_id.clone(), col.id.clone()),
                                val,
                                col.clone(),
                                edit_cell_label.clone(),
                                on_cell_edit.clone(),
                            ));
                        } else {
                            cell =
                                cell.child(parts.cell(&row_id, col, val, press_column.as_ref(), t));
                        }
                        cells.push((col, cell.into_element()));
                    }
                    let line = parts.pressable(line, &row_id, press_column.as_ref());
                    let line = layout.fill(line, leading, cells);

                    if is_expanded && let Some(details) = &row.details {
                        view()
                            .flex_col()
                            .w_full()
                            .child(line)
                            .child(
                                view()
                                    .w_full()
                                    .ps(px(LEADING_WIDTH + t.space.s3))
                                    .pe(px(t.space.s3))
                                    .py(px(t.space.s2))
                                    .bg(token_color(|c| c.table_header_background))
                                    .border_b_1()
                                    .border_color(token_color(|c| c.table_border))
                                    .child(
                                        text(details.clone())
                                            .typography(t.typography.detail)
                                            .text_color(token_color(|c| c.text_secondary)),
                                    ),
                            )
                            .into_element()
                    } else {
                        line.into_element()
                    }
                };

                let mut body_col = view().flex_col().w_full();
                if let Some(group_col) = group_col_index {
                    let mut groups: Vec<(SharedString, Vec<&TableRow>)> = Vec::new();
                    for row in filtered {
                        let key = row
                            .cells
                            .get(group_col)
                            .cloned()
                            .unwrap_or_else(|| SharedString::from(""));
                        if let Some((_, members)) =
                            groups.iter_mut().find(|(group_key, _)| *group_key == key)
                        {
                            members.push(row);
                        } else {
                            groups.push((key, vec![row]));
                        }
                    }
                    for (group_val, members) in groups {
                        body_col = body_col.child(
                            view()
                                .w_full()
                                .px(px(t.space.s3))
                                .py(px(t.space.s1))
                                .bg(token_color(|c| c.table_header_background))
                                .border_b_1()
                                .border_color(token_color(|c| c.table_border))
                                .child(
                                    text(SharedString::from(format!(
                                        "{group_val} ({})",
                                        members.len()
                                    )))
                                    .typography(t.typography.label)
                                    .text_color(token_color(|c| c.text_secondary)),
                                ),
                        );
                        for row in members {
                            body_col = body_col.child(render_row(row));
                        }
                    }
                } else {
                    for row in filtered {
                        body_col = body_col.child(render_row(row));
                    }
                }
                body_col.into_element()
            })
            .into_element()
        } else if row_count == 0 {
            no_rows(empty)
        } else {
            let row_h = s.list_row;
            // A header that scrolls with the rows takes the room of one.
            let above_h = if header_row.is_some() {
                s.control_md
            } else {
                0.0
            };
            let list_h = move || {
                let count = shown.with(|rows| rows.len());
                px((count as f32).mul_add(row_h, above_h).min(360.0).max(row_h))
            };
            let cols = columns;
            let rows_ref = rows;
            let hidden_now = hidden_sig.get_untracked();
            let drawn = move || shown.with(|rows| rows.len());
            let listed = rows_of(drawn, move |pos: Position| {
                let Some(row) = shown.with(|rows| rows.get(pos.index()).map(|&at| &rows_ref[at]))
                else {
                    return view();
                };
                // Read by each row, so that the list stays where it is scrolled.
                let order_now = order_sig.get();
                let visible =
                    visible_table_columns(&cols, |id| hidden_now.contains(id), &order_now);
                let press_column = parts.press_column(&visible);
                let row_id = row.id.clone();
                let mut leading = Vec::new();
                let mut cells = Vec::new();
                let line = view()
                    .flex_row()
                    .items_center()
                    .w_full()
                    // Higher where a text takes more than one line.
                    .min_h(px(row_h))
                    .py(px(t.space.s1))
                    .border_b_1()
                    .border_color(token_color(|c| c.table_border))
                    .hover(|st| st.bg(token_color(|c| c.list_row_background_hover)));

                if selectable {
                    let shown_id = row_id.clone();
                    let is_sel = move || selected.with(|ids| ids.contains(&shown_id));
                    let on_sel = on_select.clone();
                    leading.push(
                        view()
                            .w(px(LEADING_WIDTH))
                            .child(Checkbox::following(is_sel).name(row_name(row)).on_change(
                                move |checked| {
                                    change_ids(selected, on_sel.as_ref(), |ids| {
                                        if checked {
                                            ids.add([row_id.clone()]);
                                        } else {
                                            ids.remove([&row_id]);
                                        }
                                    });
                                },
                            ))
                            .into_element(),
                    );
                }

                for (col_idx, col) in visible {
                    let val = row
                        .cells
                        .get(col_idx)
                        .cloned()
                        .unwrap_or_else(|| SharedString::from(""));
                    let content = parts.cell(&row.id, col, val, press_column.as_ref(), t);
                    let cell = layout.sized(view().child(content), col);
                    cells.push((col, cell.into_element()));
                }
                let line = parts.pressable(line, &row.id, press_column.as_ref());
                layout.fill(line, leading, cells)
            })
            .estimated_item_size(px(row_h))
            .w_full()
            .h(list_h);
            match header_row {
                Some(header) => listed.header(header).into_element(),
                None => listed.into_element(),
            }
        };

        let follows = reorderable.then(|| kept_order.scrolled());
        container = container.child(layout.scrolled(body, shown_columns, follows));

        if page_size.is_some() {
            let on_page_change = self.on_page_change;
            container = container.child(dynamic(move || {
                let count = pages.get();
                if count == 1 {
                    return view().into_element();
                }
                let on_page_change = on_page_change.clone();
                view()
                    .flex_row()
                    .justify_end()
                    .p(px(t.space.s2))
                    .child(
                        Pagination::new(count)
                            .value(page_sig.get_untracked().min(count))
                            .on_change(move |page| {
                                page_sig.set(page);
                                if let Some(cb) = &on_page_change {
                                    cb(page);
                                }
                            }),
                    )
                    .into_element()
            }));
        }

        apply_style(container, self.style).into_element()
    }
}

/// The ids a [`Table`] or a [`TreeView`] keeps (the chosen rows, the open ones), as the app
/// gives and hears them: in the order they were added, as on every other client. The set finds
/// one at once, whatever their number, for the rows that ask whether they are among them.
#[derive(Clone, Default, PartialEq)]
struct Ids {
    order: Vec<SharedString>,
    set: HashSet<SharedString>,
}

impl FromIterator<SharedString> for Ids {
    fn from_iter<I: IntoIterator<Item = SharedString>>(ids: I) -> Self {
        let mut kept = Self::default();
        kept.add(ids);
        kept
    }
}

impl Ids {
    fn contains(&self, id: &SharedString) -> bool {
        self.set.contains(id)
    }

    /// Adds those that are not there yet at the end, in the order given.
    fn add(&mut self, ids: impl IntoIterator<Item = SharedString>) {
        for id in ids {
            if self.set.insert(id.clone()) {
                self.order.push(id);
            }
        }
    }

    fn remove<'a>(&mut self, ids: impl IntoIterator<Item = &'a SharedString>) {
        for id in ids {
            self.set.remove(id);
        }
        self.order.retain(|id| self.set.contains(id));
    }

    /// Takes one away, or adds it at the end.
    fn toggle(&mut self, id: &SharedString) {
        if self.contains(id) {
            self.remove([id]);
        } else {
            self.add([id.clone()]);
        }
    }
}

/// Changes the ids of `kept` and reports them all.
fn change_ids(
    kept: Signal<Rc<Ids>>,
    report: Option<&Rc<dyn Fn(Vec<SharedString>)>>,
    change: impl FnOnce(&mut Ids),
) {
    let mut next = kept.with_untracked(|ids| (**ids).clone());
    change(&mut next);
    let ids = next.order.clone();
    kept.set(Rc::new(next));
    if let Some(report) = report {
        report(ids);
    }
}

/// Hierarchical node for [`TreeView`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TreeNode {
    pub id: SharedString,
    pub label: SharedString,
    pub icon: Option<tokens::Icon>,
    pub children: Vec<Self>,
}

impl TreeNode {
    pub fn new(id: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            icon: None,
            children: Vec::new(),
        }
    }

    pub const fn icon(mut self, icon: tokens::Icon) -> Self {
        self.icon = Some(icon);
        self
    }

    pub fn children(mut self, children: impl IntoIterator<Item = Self>) -> Self {
        self.children = children.into_iter().collect();
        self
    }
}

#[derive(Clone, PartialEq, Eq)]
struct FlatTreeRow {
    id: SharedString,
    label: SharedString,
    icon: Option<tokens::Icon>,
    depth: usize,
    has_children: bool,
}

fn flatten_tree(nodes: &[TreeNode], expanded: &Ids, depth: usize, out: &mut Vec<FlatTreeRow>) {
    for node in nodes {
        let has_children = !node.children.is_empty();
        out.push(FlatTreeRow {
            id: node.id.clone(),
            label: node.label.clone(),
            icon: node.icon,
            depth,
            has_children,
        });
        if has_children && expanded.contains(&node.id) {
            flatten_tree(&node.children, expanded, depth + 1, out);
        }
    }
}

/// Virtualized expandable tree view with single or multi-selection.
pub struct TreeView {
    label: Option<SharedString>,
    nodes: Vec<TreeNode>,
    expanded: Vec<SharedString>,
    selected: Vec<SharedString>,
    multiple: bool,
    on_expanded_change: Option<Rc<dyn Fn(Vec<SharedString>)>>,
    on_selected_change: Option<Rc<dyn Fn(Vec<SharedString>)>>,
    style: StyleRefinement,
}

impl TreeView {
    pub fn new(nodes: impl IntoIterator<Item = TreeNode>) -> Self {
        Self {
            label: None,
            nodes: nodes.into_iter().collect(),
            expanded: Vec::new(),
            selected: Vec::new(),
            multiple: false,
            on_expanded_change: None,
            on_selected_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub fn expanded(mut self, expanded: impl IntoIterator<Item = impl Into<SharedString>>) -> Self {
        self.expanded = expanded.into_iter().map(Into::into).collect();
        self
    }

    pub fn selected(mut self, selected: impl IntoIterator<Item = impl Into<SharedString>>) -> Self {
        self.selected = selected.into_iter().map(Into::into).collect();
        self
    }

    pub const fn multiple(mut self, multiple: bool) -> Self {
        self.multiple = multiple;
        self
    }

    pub fn on_expanded_change(mut self, handler: impl Fn(Vec<SharedString>) + 'static) -> Self {
        self.on_expanded_change = Some(Rc::new(handler));
        self
    }

    pub fn on_selected_change(mut self, handler: impl Fn(Vec<SharedString>) + 'static) -> Self {
        self.on_selected_change = Some(Rc::new(handler));
        self
    }
}

styled_root!(TreeView);

impl IntoElement for TreeView {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let s = sizes();
        let nodes: Rc<[TreeNode]> = Rc::from(self.nodes);
        let expanded: Signal<Rc<Ids>> = signal(Rc::new(self.expanded.into_iter().collect()));
        let selected: Signal<Rc<Ids>> = signal(Rc::new(self.selected.into_iter().collect()));
        let multiple = self.multiple;
        let on_exp = self.on_expanded_change;
        let on_sel = self.on_selected_change;

        let flat = computed(move || {
            let exp = expanded.get();
            let mut rows = Vec::new();
            flatten_tree(&nodes, &exp, 0, &mut rows);
            Rc::new(rows)
        });

        let row_h = s.control_sm;
        let tree_list = rows_of(
            move || flat.get().len(),
            move |pos: Position| {
                let rows = flat.get();
                let Some(row) = rows.get(pos.index()) else {
                    return view().into_element();
                };
                let id_toggle = row.id.clone();
                let id_select = row.id.clone();
                let id_sel_state = row.id.clone();
                let id_bg = row.id.clone();
                let label = row.label.clone();
                let has_children = row.has_children;
                let depth = row.depth;
                let ic = row.icon;
                let on_exp = on_exp.clone();
                let on_sel = on_sel.clone();

                let mut line = nsh_base::button()
                    .selected(move || selected.with(|v| v.contains(&id_sel_state)))
                    .flex_row()
                    .items_center()
                    .gap(px(t.space.s1))
                    .w_full()
                    .h(px(row_h))
                    .ps(px(t.space.s2 + (depth as f32) * 16.0))
                    .pe(px(t.space.s2))
                    .rounded(px(t.radius.sm))
                    .bg(move || {
                        if selected.with(|v| v.contains(&id_bg)) {
                            token_color(|c| c.accent_subtle)
                        } else {
                            AdaptiveColor::TRANSPARENT
                        }
                    })
                    .hover(|st| st.bg(token_color(|c| c.control_hover)))
                    .on_press(move |(): &()| {
                        change_ids(selected, on_sel.as_ref(), |ids| {
                            if multiple {
                                ids.toggle(&id_select);
                            } else {
                                *ids = Ids::from_iter([id_select.clone()]);
                            }
                        });
                    });

                if has_children {
                    line = line.child(
                        nsh_base::button()
                            .size(px(18.0))
                            .items_center()
                            .justify_center()
                            .on_press(move |(): &()| {
                                change_ids(expanded, on_exp.as_ref(), |ids| ids.toggle(&id_toggle));
                            })
                            .child(icon(tokens::Icon::ChevronRight).icon_size(IconSize::Sm)),
                    );
                } else {
                    line = line.child(view().w(px(18.0)));
                }

                if let Some(ic) = ic {
                    line = line.child(icon(ic).icon_size(IconSize::Sm));
                }
                line.child(
                    text(label)
                        .typography(t.typography.body)
                        .text_color(token_color(|c| c.text_primary)),
                )
                .into_element()
            },
        )
        .estimated_item_size(px(row_h))
        .w_full()
        .h(move || {
            let count = flat.get().len();
            px(((count as f32) * row_h).min(360.0).max(row_h))
        });

        let mut host = view()
            .w_full()
            .role(AccessibilityRole::Tree)
            .child(tree_list);
        if let Some(lbl) = self.label {
            host = host.label(lbl);
        }
        apply_style(host, self.style).into_element()
    }
}

/// Visual arrangement of a [`DescriptionList`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum DescriptionListLayout {
    /// Term above description in a single column.
    #[default]
    Stacked,
    /// Term and description side by side per row.
    Horizontal,
    /// Multi-column grid of term/description pairs.
    Grid,
}

/// One term/description pair in a [`DescriptionList`].
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct DescriptionItem {
    /// Optional stable key when terms repeat.
    pub id: Option<SharedString>,
    /// The label or key of the pair.
    pub term: SharedString,
    /// The value or explanation of the pair.
    pub description: SharedString,
}

impl DescriptionItem {
    pub fn new(term: impl Into<SharedString>, description: impl Into<SharedString>) -> Self {
        Self {
            id: None,
            term: term.into(),
            description: description.into(),
        }
    }

    pub fn id(mut self, id: impl Into<SharedString>) -> Self {
        self.id = Some(id.into());
        self
    }
}

/// Structured list of term/description pairs for metadata, settings summaries, and detail panels.
pub struct DescriptionList {
    items: Vec<DescriptionItem>,
    layout: Option<DescriptionListLayout>,
    columns: Option<u16>,
    style: StyleRefinement,
}

impl DescriptionList {
    pub fn new(items: impl IntoIterator<Item = DescriptionItem>) -> Self {
        Self {
            items: items.into_iter().collect(),
            layout: None,
            columns: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn layout(mut self, layout: DescriptionListLayout) -> Self {
        self.layout = Some(layout);
        self
    }

    pub const fn columns(mut self, columns: u16) -> Self {
        self.columns = Some(columns);
        self
    }
}

styled_root!(DescriptionList);

impl IntoElement for DescriptionList {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let layout = self
            .layout
            .or_else(|| defaults().description_list.layout)
            .unwrap_or_default();
        let cols = self.columns.unwrap_or(2).clamp(1, 3) as usize;

        let host = match layout {
            DescriptionListLayout::Stacked => {
                let mut col = view().w_full().flex_col().gap(px(t.space.s3));
                for item in self.items {
                    col = col.child(
                        view()
                            .flex_col()
                            .gap(px(t.space.s1))
                            .child(
                                text(item.term)
                                    .typography(t.typography.detail)
                                    .text_color(token_color(|c| c.text_secondary)),
                            )
                            .child(
                                text(item.description)
                                    .typography(t.typography.body)
                                    .text_color(token_color(|c| c.text_primary)),
                            ),
                    );
                }
                col
            }
            DescriptionListLayout::Horizontal => {
                let mut col = view().w_full().flex_col().gap(px(t.space.s2));
                for item in self.items {
                    col = col.child(
                        view()
                            .w_full()
                            .flex_row()
                            .items_baseline()
                            .justify_between()
                            .gap(px(t.space.s4))
                            .pb(px(t.space.s2))
                            .border_b_1()
                            .border_color(token_color(|c| c.border_default))
                            .child(
                                text(item.term)
                                    .typography(t.typography.detail)
                                    .text_color(token_color(|c| c.text_secondary)),
                            )
                            .child(
                                text(item.description)
                                    .typography(t.typography.body)
                                    .text_color(token_color(|c| c.text_primary)),
                            ),
                    );
                }
                col
            }
            DescriptionListLayout::Grid => {
                let mut col = view().w_full().flex_col().gap(px(t.space.s4));
                for chunk in self.items.chunks(cols) {
                    let mut row = view().w_full().flex_row().gap(px(t.space.s4));
                    for item in chunk {
                        row = row.child(
                            view()
                                .flex_1()
                                .flex_col()
                                .gap(px(t.space.s1))
                                .child(
                                    text(item.term.clone())
                                        .typography(t.typography.detail)
                                        .text_color(token_color(|c| c.text_secondary)),
                                )
                                .child(
                                    text(item.description.clone())
                                        .typography(t.typography.body)
                                        .text_color(token_color(|c| c.text_primary)),
                                ),
                        );
                    }
                    col = col.child(row);
                }
                col
            }
        };

        apply_style(host, self.style).into_element()
    }
}

/// Semantic tone of a [`TimelineItem`] marker dot.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum TimelineTone {
    /// Neutral default marker.
    #[default]
    Neutral,
    /// Accent highlight marker.
    Accent,
    /// Positive / completed status marker.
    Success,
    /// Cautionary status marker.
    Warning,
    /// Error or critical status marker.
    Danger,
}

/// One chronological entry in a [`Timeline`].
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct TimelineItem {
    /// Stable unique identifier.
    pub id: SharedString,
    /// Primary event title.
    pub title: SharedString,
    /// Optional supporting details.
    pub description: Option<SharedString>,
    /// Optional formatted timestamp.
    pub timestamp: Option<SharedString>,
    /// Optional semantic tone for the marker dot.
    pub tone: Option<TimelineTone>,
}

impl TimelineItem {
    pub fn new(id: impl Into<SharedString>, title: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            title: title.into(),
            description: None,
            timestamp: None,
            tone: None,
        }
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    pub fn timestamp(mut self, timestamp: impl Into<SharedString>) -> Self {
        self.timestamp = Some(timestamp.into());
        self
    }

    pub const fn tone(mut self, tone: TimelineTone) -> Self {
        self.tone = Some(tone);
        self
    }
}

/// Displays a chronological vertical list of events with status markers, connecting rails,
/// timestamps, and descriptions.
pub struct Timeline {
    items: Vec<TimelineItem>,
    style: StyleRefinement,
}

impl Timeline {
    pub fn new(items: impl IntoIterator<Item = TimelineItem>) -> Self {
        Self {
            items: items.into_iter().collect(),
            style: StyleRefinement::default(),
        }
    }
}

styled_root!(Timeline);

impl IntoElement for Timeline {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let len = self.items.len();
        let mut host = view().w_full().flex_col();

        for (index, item) in self.items.into_iter().enumerate() {
            let is_last = index + 1 == len;
            let dot_color = match item.tone.unwrap_or_default() {
                TimelineTone::Neutral => token_color(|c| c.text_tertiary),
                TimelineTone::Accent => token_color(|c| c.accent_default),
                TimelineTone::Success => token_color(|c| c.status_success),
                TimelineTone::Warning => token_color(|c| c.status_warning),
                TimelineTone::Danger => token_color(|c| c.status_danger),
            };

            let mut rail = view().w(px(16.0)).flex_col().items_center().child(
                view()
                    .mt(px(5.0))
                    .size(px(8.0))
                    .rounded(px(t.radius.full))
                    .bg(dot_color),
            );
            if !is_last {
                rail = rail.child(
                    view()
                        .flex_1()
                        .w(px(1.5))
                        .mt(px(t.space.s1))
                        .bg(token_color(|c| c.border_default)),
                );
            }

            let mut header = view()
                .w_full()
                .flex_row()
                .items_baseline()
                .justify_between()
                .gap(px(t.space.s2))
                .child(
                    text(item.title)
                        .typography(t.typography.body_strong)
                        .text_color(token_color(|c| c.text_primary)),
                );
            if let Some(ts) = item.timestamp {
                header = header.child(
                    text(ts)
                        .typography(t.typography.detail)
                        .text_color(token_color(|c| c.text_tertiary)),
                );
            }

            let mut content = view().flex_1().flex_col().gap(px(t.space.s1)).child(header);
            if !is_last {
                content = content.pb(px(t.space.s4));
            }
            if let Some(desc) = item.description {
                content = content.child(
                    text(desc)
                        .typography(t.typography.detail)
                        .text_color(token_color(|c| c.text_secondary)),
                );
            }

            host = host.child(
                view()
                    .w_full()
                    .flex_row()
                    .items_stretch()
                    .gap(px(t.space.s3))
                    .child(rail)
                    .child(content),
            );
        }

        apply_style(host, self.style).into_element()
    }
}

#[cfg(test)]
mod tests {
    use super::{TableColumn, TableFilter, TableRow, nsh_row_matches_filters};

    // behavior: Table.filtersWithoutAccents
    #[test]
    fn a_filter_finds_a_cell_without_its_accents() {
        let columns = [TableColumn::new("name", "Name")];
        let rows = ["José", "Müller"].map(|name| TableRow::new(name, [name]));
        let found = |typed: &'static str| {
            let filters = [TableFilter::new("name", typed)];
            rows.each_ref()
                .map(|row| nsh_row_matches_filters(row, &columns, &filters))
        };
        assert_eq!(found("jose"), [true, false]);
        assert_eq!(found("MULLER"), [false, true]);
        assert_eq!(found(" müller "), [false, true]);
        assert_eq!(found("zoe"), [false, false]);
    }
}
