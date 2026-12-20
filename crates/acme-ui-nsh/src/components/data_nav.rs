//! Navigation, layout, and virtualized data display components:
//! [`Tabs`], [`Breadcrumb`], [`Pagination`], [`Steps`], [`Sidebar`], [`Splitter`],
//! [`Table`], [`TreeView`].
//!
//! `Table` and `TreeView` virtualize large datasets through `nsh_core::prelude::list` so
//! 10,000+ rows/nodes mount only the visible viewport (`O(viewport)`).

use std::collections::BTreeMap;
use std::rc::Rc;

use acme_tokens as tokens;
use nsh_core::element::StyleRefinement;
use nsh_core::prelude::*;

use crate::a11y::{apply_style, styled_root};
use crate::components::controls::checkbox;
use crate::components::media::{IconSize, icon};
use crate::defaults::defaults;
use crate::labels::labels;
use crate::theme::{TypographyExt as _, sizes, theme, token_color};

/// One tab item inside [`Tabs`].
pub struct TabItem {
    pub value: SharedString,
    pub label: SharedString,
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
            disabled: false,
            content: content.into_element(),
        }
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

            let mut tab_el = nsh_base::tab()
                .selected(move || active.get() == val_sel)
                .disabled(disabled)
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
                        active.set(val_press.clone());
                        if let Some(cb) = &on_cb {
                            cb(val_press.clone());
                        }
                    }
                })
                .child(
                    text(item.label)
                        .typography(t.typography.label)
                        .text_color(move || {
                            if disabled {
                                token_color(|c| c.text_disabled)
                            } else if active.get() == val_fg {
                                token_color(|c| c.text_accent)
                            } else {
                                token_color(|c| c.text_secondary)
                            }
                        }),
                );
            if full_width {
                tab_el = tab_el.flex_1();
            }
            bar = bar.child(tab_el);
            panels.push((val_panel, item.content));
        }

        let mut col = view().flex_col().w_full().gap(px(t.space.s3)).child(bar);
        for (val_panel, content) in panels {
            col = col.child(
                view()
                    .w_full()
                    .style_when(move || active.get() != val_panel, |st| st.hidden())
                    .child(content),
            );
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
        let _done_lbl = self.completed_label.unwrap_or(l.step_completed);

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

/// Desktop navigation sidebar with collapsible rail mode, sections, header, and footer.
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

impl IntoElement for Sidebar {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let s = sizes();
        let active = signal(self.value.unwrap_or_default());
        let on_change = self.on_change;
        let collapsed = self.collapsed;

        let mut body = view().flex_col().flex_1().gap(px(t.space.s3));
        for section in self.sections {
            let mut sec_col = view().flex_col().gap(px(2.0));
            if !collapsed && let Some(title) = section.title {
                sec_col = sec_col.child(
                    text(title)
                        .px(px(t.space.s2))
                        .py(px(t.space.s1))
                        .typography(t.typography.footnote)
                        .text_color(token_color(|c| c.text_tertiary)),
                );
            }
            for item in section.items {
                let val_sel = item.value.clone();
                let val_bg = item.value.clone();
                let val_fg = item.value.clone();
                let val_click = item.value;
                let on_cb = on_change.clone();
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
                if !collapsed {
                    btn = btn.child(
                        text(item.label)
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
                    if let Some(badge) = item.badge {
                        btn = btn.child(
                            text(badge)
                                .typography(t.typography.footnote)
                                .text_color(token_color(|c| c.text_tertiary)),
                        );
                    }
                }
                sec_col = sec_col.child(btn);
            }
            body = body.child(sec_col);
        }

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
        rail = rail.child(scroll().flex_1().child(body));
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

/// Column definition for [`Table`].
#[derive(Debug, Clone, PartialEq, Default, JsObject)]
pub struct TableColumn {
    pub id: SharedString,
    pub label: SharedString,
    pub width: Option<f32>,
    #[prop(default)]
    pub sortable: bool,
    #[prop(default)]
    pub numeric: bool,
}

impl TableColumn {
    pub fn new(id: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            width: None,
            sortable: false,
            numeric: false,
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

    pub const fn numeric(mut self, numeric: bool) -> Self {
        self.numeric = numeric;
        self
    }
}

/// Row payload for [`Table`].
#[derive(Debug, Clone, PartialEq, Eq, Default, JsObject)]
pub struct TableRow {
    pub id: SharedString,
    pub cells: Vec<SharedString>,
}

impl TableRow {
    pub fn new(
        id: impl Into<SharedString>,
        cells: impl IntoIterator<Item = impl Into<SharedString>>,
    ) -> Self {
        Self {
            id: id.into(),
            cells: cells.into_iter().map(Into::into).collect(),
        }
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

/// Virtualized data table with sorting, row selection, sticky header, and pagination.
pub struct Table {
    label: Option<SharedString>,
    columns: Vec<TableColumn>,
    rows: Vec<TableRow>,
    sort: Option<TableSort>,
    empty: Option<SharedString>,
    sticky_header: bool,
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
    style: StyleRefinement,
}

impl Table {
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
            sticky_header: true,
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
            style: StyleRefinement::default(),
        }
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

    pub const fn sticky_header(mut self, sticky: bool) -> Self {
        self.sticky_header = sticky;
        self
    }

    pub const fn sticky_first_column(mut self, sticky: bool) -> Self {
        self.sticky_first_column = sticky;
        self
    }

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
}

styled_root!(Table);

impl IntoElement for Table {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let s = sizes();
        let l = labels();
        let columns: Rc<[TableColumn]> = Rc::from(self.columns);
        let rows: Rc<[TableRow]> = Rc::from(self.rows);
        let sort_sig = signal(self.sort);
        let selected = signal(self.selected_rows);
        let selectable = self.selectable;
        let on_sort = self.on_sort_change;
        let on_select = self.on_selected_rows_change;
        let _extra = (
            self.sticky_header,
            self.sticky_first_column,
            self.resizable_columns,
            self.resize_column_label,
            self.select_row_label,
        );

        let mut header = view()
            .flex_row()
            .items_center()
            .w_full()
            .h(px(s.control_md))
            .px(px(t.space.s3))
            .bg(token_color(|c| c.table_header_background))
            .border_b_1()
            .border_color(token_color(|c| c.table_border));

        if selectable {
            let all_rows = rows.clone();
            let on_sel_all = on_select.clone();
            let all_selected =
                selected.with_untracked(|v| !all_rows.is_empty() && v.len() == all_rows.len());
            header = header.child(
                view().w(px(32.0)).child(
                    checkbox(all_selected)
                        .label(self.select_all_label.unwrap_or(l.select_all))
                        .on_change(move |checked| {
                            let next = if checked {
                                all_rows.iter().map(|r| r.id.clone()).collect()
                            } else {
                                Vec::new()
                            };
                            selected.set(next.clone());
                            if let Some(cb) = &on_sel_all {
                                cb(next);
                            }
                        }),
                ),
            );
        }

        for col in columns.iter() {
            let col_id = col.id.clone();
            let sortable = col.sortable;
            let on_sort_cb = on_sort.clone();
            let mut cell = nsh_base::button()
                .disabled(!sortable)
                .flex_row()
                .items_center()
                .gap(px(t.space.s1))
                .child(
                    text(col.label.clone())
                        .typography(t.typography.label)
                        .text_color(token_color(|c| c.text_secondary)),
                );
            if let Some(w) = col.width {
                cell = cell.w(px(w));
            } else {
                cell = cell.flex_1();
            }
            if sortable {
                cell = cell.on_press(move |(): &()| {
                    let next = sort_sig.with_untracked(|cur| match cur {
                        Some(s)
                            if s.column == col_id && s.direction == SortDirection::Ascending =>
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
            header = header.child(cell);
        }

        let row_count = rows.len();
        let body = if row_count == 0 {
            view()
                .p(px(t.space.s6))
                .items_center()
                .child(
                    text(self.empty.unwrap_or_else(|| SharedString::from("No rows")))
                        .typography(t.typography.body)
                        .text_color(token_color(|c| c.text_secondary)),
                )
                .into_element()
        } else {
            let row_h = s.list_row;
            let list_h = ((row_count as f32) * row_h).min(360.0).max(row_h);
            let cols = columns;
            let rows_ref = rows;
            list(row_count, move |pos: Position| {
                let row = &rows_ref[pos.index()];
                let row_id = row.id.clone();
                let mut line = view()
                    .flex_row()
                    .items_center()
                    .w_full()
                    .h(px(row_h))
                    .px(px(t.space.s3))
                    .border_b_1()
                    .border_color(token_color(|c| c.table_border))
                    .hover(|st| st.bg(token_color(|c| c.list_row_background_hover)));

                if selectable {
                    let is_sel = selected.with_untracked(|v| v.contains(&row_id));
                    let on_sel = on_select.clone();
                    line = line.child(view().w(px(32.0)).child(checkbox(is_sel).on_change(
                        move |checked| {
                            let next = selected.with_untracked(|cur| {
                                let mut v = cur.clone();
                                if checked {
                                    if !v.contains(&row_id) {
                                        v.push(row_id.clone());
                                    }
                                } else {
                                    v.retain(|x| x != &row_id);
                                }
                                v
                            });
                            selected.set(next.clone());
                            if let Some(cb) = &on_sel {
                                cb(next);
                            }
                        },
                    )));
                }

                for (col_idx, col) in cols.iter().enumerate() {
                    let val = row
                        .cells
                        .get(col_idx)
                        .cloned()
                        .unwrap_or_else(|| SharedString::from(""));
                    let mut cell = view().child(
                        text(val)
                            .typography(t.typography.body)
                            .text_color(token_color(|c| c.text_primary)),
                    );
                    if let Some(w) = col.width {
                        cell = cell.w(px(w));
                    } else {
                        cell = cell.flex_1();
                    }
                    line = line.child(cell);
                }
                line
            })
            .estimated_item_size(px(row_h))
            .w_full()
            .h(px(list_h))
            .into_element()
        };

        let mut container = view()
            .flex_col()
            .w_full()
            .rounded(px(t.radius.md))
            .border_1()
            .border_color(token_color(|c| c.table_border))
            .bg(token_color(|c| c.background_surface))
            .overflow_hidden()
            .role(AccessibilityRole::Grid)
            .child(header)
            .child(body);

        if let Some(lbl) = self.label {
            container = container.label(lbl);
        }

        if let Some(page_size) = self.page_size {
            let total = self.total_rows.unwrap_or(row_count);
            let pages = total.div_ceil(page_size.max(1)).max(1);
            let mut pager = Pagination::new(pages).value(self.page);
            if let Some(cb) = self.on_page_change {
                pager = pager.on_change(move |p| cb(p));
            }
            container = container.child(
                view()
                    .flex_row()
                    .justify_end()
                    .p(px(t.space.s2))
                    .child(pager),
            );
        }

        apply_style(container, self.style).into_element()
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

fn flatten_tree(
    nodes: &[TreeNode],
    expanded: &[SharedString],
    depth: usize,
    out: &mut Vec<FlatTreeRow>,
) {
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
        let expanded = signal(self.expanded);
        let selected = signal(self.selected);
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
        let tree_list = list(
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
                        let next_sel = selected.with_untracked(|cur| {
                            if multiple {
                                let mut v = cur.clone();
                                if let Some(pos) = v.iter().position(|x| x == &id_select) {
                                    v.remove(pos);
                                } else {
                                    v.push(id_select.clone());
                                }
                                v
                            } else {
                                vec![id_select.clone()]
                            }
                        });
                        selected.set(next_sel.clone());
                        if let Some(cb) = &on_sel {
                            cb(next_sel);
                        }
                    });

                if has_children {
                    line = line.child(
                        nsh_base::button()
                            .size(px(18.0))
                            .items_center()
                            .justify_center()
                            .on_press(move |(): &()| {
                                let next_exp = expanded.with_untracked(|cur| {
                                    let mut v = cur.clone();
                                    if let Some(pos) = v.iter().position(|x| x == &id_toggle) {
                                        v.remove(pos);
                                    } else {
                                        v.push(id_toggle.clone());
                                    }
                                    v
                                });
                                expanded.set(next_exp.clone());
                                if let Some(cb) = &on_exp {
                                    cb(next_exp);
                                }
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
