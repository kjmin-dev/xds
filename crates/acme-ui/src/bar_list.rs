//! Horizontal proportional ranking bars pairing each item label with a relative bar width and value.

use std::panic::Location;
use std::rc::Rc;

use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, InteractiveElement as _, IntoElement, MouseButton, ParentElement as _, Refineable as _,
    RenderOnce, Role, SharedString, StatefulInteractiveElement as _, StyleRefinement, Styled,
    Window, div, px, relative,
};

use crate::a11y::caller_id;
use crate::color;
use crate::defaults;
use crate::direction::{DirectionalExt as _, direction};
use crate::palette;
use crate::theme::{TypographyExt as _, theme};

/// Semantic color tone of a [`BarList`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum BarListTone {
    #[default]
    Accent,
    Neutral,
    Success,
    Warning,
    Danger,
}

/// Row density size of a [`BarList`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum BarListSize {
    Sm,
    #[default]
    Md,
}

/// A single ranked row in a [`BarList`].
#[derive(Debug, Clone, PartialEq)]
pub struct BarListItem {
    pub id: SharedString,
    pub label: SharedString,
    pub value: f32,
    pub formatted_value: Option<SharedString>,
}

impl BarListItem {
    pub fn new(id: impl Into<SharedString>, label: impl Into<SharedString>, value: f32) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            value,
            formatted_value: None,
        }
    }

    pub fn formatted_value(mut self, formatted_value: impl Into<SharedString>) -> Self {
        self.formatted_value = Some(formatted_value.into());
        self
    }
}

type SelectHandler = Rc<dyn Fn(&SharedString, &mut Window, &mut App)>;

/// Horizontal proportional ranking bars pairing each item label with a relative bar width and value.
#[derive(IntoElement)]
pub struct BarList {
    label: SharedString,
    items: Vec<BarListItem>,
    max: Option<f32>,
    tone: Option<BarListTone>,
    size: Option<BarListSize>,
    show_values: bool,
    sort: bool,
    on_select: Option<SelectHandler>,
    style: StyleRefinement,
    caller: &'static Location<'static>,
}

impl BarList {
    #[track_caller]
    pub fn new(
        label: impl Into<SharedString>,
        items: impl IntoIterator<Item = BarListItem>,
    ) -> Self {
        Self {
            label: label.into(),
            items: items.into_iter().collect(),
            max: None,
            tone: None,
            size: None,
            show_values: true,
            sort: true,
            on_select: None,
            style: StyleRefinement::default(),
            caller: Location::caller(),
        }
    }

    pub const fn max(mut self, max: f32) -> Self {
        self.max = Some(max);
        self
    }

    pub const fn tone(mut self, tone: BarListTone) -> Self {
        self.tone = Some(tone);
        self
    }

    pub const fn size(mut self, size: BarListSize) -> Self {
        self.size = Some(size);
        self
    }

    pub const fn show_values(mut self, show_values: bool) -> Self {
        self.show_values = show_values;
        self
    }

    pub const fn sort(mut self, sort: bool) -> Self {
        self.sort = sort;
        self
    }

    pub fn on_select(
        mut self,
        handler: impl Fn(&SharedString, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_select = Some(Rc::new(handler));
        self
    }
}

impl Styled for BarList {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

fn format_number(value: f32) -> SharedString {
    if (value - value.round()).abs() < 1e-4 {
        format!("{value:.0}").into()
    } else {
        format!("{value:.1}").into()
    }
}

impl RenderOnce for BarList {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let spec = defaults(cx).bar_list;
        let tone = self.tone.or(spec.tone).unwrap_or_default();
        let size = self.size.or(spec.size).unwrap_or_default();
        let list_id = caller_id(self.caller, window, cx);

        let mut items = self.items;
        if self.sort {
            items.sort_by(|a, b| b.value.total_cmp(&a.value));
        }

        let max_val = self
            .max
            .filter(|v| v.is_finite() && *v > 0.0)
            .unwrap_or_else(|| {
                items
                    .iter()
                    .map(|item| item.value.max(0.0))
                    .fold(0.0_f32, f32::max)
            })
            .max(f32::EPSILON);

        let (fill_color, accent_bar_color) = match tone {
            BarListTone::Accent => (color(c.bar_list_fill), color(c.bar_list_bar)),
            BarListTone::Neutral => (color(c.background_raised), color(c.text_secondary)),
            BarListTone::Success => (color(c.status_success_subtle), color(c.status_success)),
            BarListTone::Warning => (color(c.status_warning_subtle), color(c.status_warning)),
            BarListTone::Danger => (color(c.status_danger_subtle), color(c.status_danger)),
        };

        let row_height = match size {
            BarListSize::Sm => t.pointer.control_sm,
            BarListSize::Md => t.pointer.control_md,
        };
        let row_typo = match size {
            BarListSize::Sm => t.typography.detail,
            BarListSize::Md => t.typography.body,
        };

        let mut root = div()
            .id(list_id.clone())
            .role(Role::List)
            .aria_label(self.label)
            .flex()
            .flex_col()
            .w_full()
            .gap(px(t.space.s2));

        for (index, item) in items.into_iter().enumerate() {
            let ratio = (item.value.max(0.0) / max_val).clamp(0.0, 1.0);
            let display_value = item
                .formatted_value
                .unwrap_or_else(|| format_number(item.value));
            let row_id = (list_id.clone(), format!("row-{index}"));
            let item_id = item.id.clone();

            let bar_track = div()
                .relative()
                .flex_1()
                .min_w_0()
                .h(px(row_height))
                .rounded(px(t.radius.sm))
                .bg(color(c.bar_list_track))
                .overflow_hidden()
                .child(
                    div()
                        .absolute()
                        .top_0()
                        .bottom_0()
                        // From the start of the line, where its label is.
                        .start_in(dir, px(0.0))
                        .w(relative(ratio))
                        .rounded(px(t.radius.sm))
                        .bg(fill_color)
                        .map(|bar| {
                            let line = px(t.border.width_thick);
                            if dir.is_rtl() {
                                bar.border_r(line)
                            } else {
                                bar.border_l(line)
                            }
                        })
                        .border_color(accent_bar_color),
                )
                .child(
                    div()
                        .relative()
                        .size_full()
                        .px(px(t.space.s3))
                        .flex()
                        .flex_row_in(dir)
                        .items_center()
                        .child(
                            div()
                                .truncate()
                                .typography(row_typo)
                                .text_color(color(c.text_primary))
                                .child(item.label.clone()),
                        ),
                );

            let row = div()
                .id(row_id)
                .role(if self.on_select.is_some() {
                    Role::Button
                } else {
                    Role::ListItem
                })
                .aria_label(format!("{}: {}", item.label, display_value))
                .flex()
                .flex_row_in(dir)
                .items_center()
                .w_full()
                .gap(px(t.space.s3))
                .when_some(self.on_select.clone(), |row, on_select| {
                    row.cursor_pointer()
                        .rounded(px(t.radius.sm))
                        .on_mouse_down(MouseButton::Left, |_, window, _| {
                            window.prevent_default();
                        })
                        .on_click(move |_, window, cx| {
                            on_select(&item_id, window, cx);
                        })
                })
                .child(bar_track)
                .when(self.show_values, |row| {
                    row.child(
                        div()
                            .flex_shrink_0()
                            .typography(row_typo)
                            .text_color(color(c.text_secondary))
                            .child(display_value),
                    )
                });

            root = root.child(row);
        }

        root.style().refine(&self.style);
        root
    }
}
