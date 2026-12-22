//! Tier 2 data visualization components: [`BarList`], [`Chart`], and [`Tracker`].

use std::rc::Rc;

use nsh_core::element::StyleRefinement;
use nsh_core::prelude::*;

use crate::a11y::{apply_style, styled_root};
use crate::defaults::defaults;
use crate::formats::{grouped, locale_tag};
use crate::theme::{TypographyExt as _, sizes, theme, token_color};

mod chart;
mod plot;

/// Semantic color tone of a [`BarList`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum BarListTone {
    /// Accent brand color.
    #[default]
    Accent,
    /// Neutral muted color.
    Neutral,
    /// Positive / success color.
    Success,
    /// Warning color.
    Warning,
    /// Danger / error color.
    Danger,
}

/// Row density size of a [`BarList`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum BarListSize {
    /// Compact row height.
    Sm,
    /// Default row height.
    #[default]
    Md,
}

/// A single ranked row in a [`BarList`].
#[derive(Debug, Clone, PartialEq, Default, JsObject)]
pub struct BarListItem {
    /// Unique identifier for this item.
    pub id: SharedString,
    /// Display label for the row.
    pub label: SharedString,
    /// Numeric value determining relative bar width.
    pub value: f32,
    /// Optional formatted value string displayed on the trailing edge.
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

/// Horizontal proportional ranking bars pairing each item label with a relative bar width and value.
pub struct BarList {
    label: SharedString,
    items: Vec<BarListItem>,
    max: Option<f32>,
    tone: Option<BarListTone>,
    size: Option<BarListSize>,
    show_values: bool,
    sort: bool,
    on_select: Option<Rc<dyn Fn(SharedString)>>,
    style: StyleRefinement,
}

impl BarList {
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

    pub fn on_select(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_select = Some(Rc::new(handler));
        self
    }
}

styled_root!(BarList);

impl IntoElement for BarList {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let s = sizes();
        let spec = defaults().bar_list;
        let tone = self.tone.or(spec.tone).unwrap_or_default();
        let size = self.size.or(spec.size).unwrap_or_default();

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

        let fill_color = match tone {
            BarListTone::Accent => token_color(|c| c.bar_list_fill),
            BarListTone::Neutral => token_color(|c| c.background_raised),
            BarListTone::Success => token_color(|c| c.status_success_subtle),
            BarListTone::Warning => token_color(|c| c.status_warning_subtle),
            BarListTone::Danger => token_color(|c| c.status_danger_subtle),
        };
        let accent_bar_color = match tone {
            BarListTone::Accent => token_color(|c| c.bar_list_bar),
            BarListTone::Neutral => token_color(|c| c.text_secondary),
            BarListTone::Success => token_color(|c| c.status_success),
            BarListTone::Warning => token_color(|c| c.status_warning),
            BarListTone::Danger => token_color(|c| c.status_danger),
        };

        let row_h = match size {
            BarListSize::Sm => s.control_sm,
            BarListSize::Md => s.control_md,
        };
        let typo = match size {
            BarListSize::Sm => t.typography.detail,
            BarListSize::Md => t.typography.body,
        };

        let tag = locale_tag(None);
        let mut host = view()
            .role(AccessibilityRole::List)
            .label(self.label)
            .flex_col()
            .w_full()
            .gap(px(t.space.s2));

        for item in items {
            let ratio = (item.value.max(0.0) / max_val).clamp(0.0, 1.0);
            let display_value = item
                .formatted_value
                .unwrap_or_else(|| grouped(item.value.into(), &tag).into());

            let track = view()
                .relative()
                .flex_1()
                .h(px(row_h))
                .rounded(px(t.radius.sm))
                .bg(token_color(|c| c.bar_list_track))
                .overflow_hidden()
                .child(
                    view()
                        .absolute()
                        .top(px(0.0))
                        .bottom(px(0.0))
                        .left(px(0.0))
                        .w(percentage(ratio))
                        .rounded(px(t.radius.sm))
                        .bg(fill_color)
                        .border_l_1()
                        .border_color(accent_bar_color),
                )
                .child(
                    view()
                        .w_full()
                        .h_full()
                        .flex_row()
                        .items_center()
                        .px(px(t.space.s3))
                        .child(
                            text(item.label.clone())
                                .typography(typo)
                                .text_color(token_color(|c| c.text_primary)),
                        ),
                );

            if let Some(on_select) = self.on_select.clone() {
                let item_id = item.id.clone();
                let mut row = nsh_base::button()
                    .accessibility_label(Some(SharedString::from(format!(
                        "{}: {}",
                        item.label, display_value
                    ))))
                    .flex_row()
                    .items_center()
                    .w_full()
                    .gap(px(t.space.s3))
                    .on_press(move |(): &()| {
                        on_select(item_id.clone());
                    })
                    .child(track);
                if self.show_values {
                    row = row.child(
                        text(display_value)
                            .typography(typo)
                            .text_color(token_color(|c| c.text_secondary)),
                    );
                }
                host = host.child(row);
            } else {
                let mut row = view()
                    .flex_row()
                    .items_center()
                    .w_full()
                    .gap(px(t.space.s3))
                    .child(track);
                if self.show_values {
                    row = row.child(
                        text(display_value)
                            .typography(typo)
                            .text_color(token_color(|c| c.text_secondary)),
                    );
                }
                host = host.child(row);
            }
        }

        apply_style(host, self.style).into_element()
    }
}

/// Visual chart type for [`Chart`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum ChartVariant {
    /// Connected line chart.
    #[default]
    Line,
    /// Filled area chart.
    Area,
    /// Grouped vertical bar chart.
    Bar,
    /// Pie chart.
    Pie,
    /// Donut chart with hollow center.
    Donut,
}

/// A numeric data series for [`Chart`].
#[derive(Debug, Clone, PartialEq, Default, JsObject)]
pub struct ChartSeries {
    /// Unique identifier of the series.
    pub id: SharedString,
    /// Its name in the legend, and to assistive technology.
    pub label: SharedString,
    /// Its value for each category, in their order. One that is no number leaves a gap.
    #[prop(default)]
    pub data: Vec<f32>,
    /// The chart color it has, from 1 to 6: that of its place among the series unless set. The
    /// slices of a pie or a donut take the colors from this one on.
    pub color_index: Option<f32>,
}

impl ChartSeries {
    pub fn new(
        id: impl Into<SharedString>,
        label: impl Into<SharedString>,
        data: impl IntoIterator<Item = f32>,
    ) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            data: data.into_iter().collect(),
            color_index: None,
        }
    }

    pub fn color_index(mut self, color_index: u8) -> Self {
        self.color_index = Some(color_index.into());
        self
    }
}

/// Token-driven cross-platform data visualization supporting line, area, bar, pie, and donut charts.
pub struct Chart {
    label: SharedString,
    series: Vec<ChartSeries>,
    variant: Option<ChartVariant>,
    categories: Vec<SharedString>,
    height: f32,
    show_grid: bool,
    show_legend: bool,
    show_axis: bool,
    style: StyleRefinement,
}

impl Chart {
    pub fn new(
        label: impl Into<SharedString>,
        series: impl IntoIterator<Item = ChartSeries>,
    ) -> Self {
        Self {
            label: label.into(),
            series: series.into_iter().collect(),
            variant: None,
            categories: Vec::new(),
            height: 200.0,
            show_grid: true,
            show_legend: true,
            show_axis: true,
            style: StyleRefinement::default(),
        }
    }

    pub const fn variant(mut self, variant: ChartVariant) -> Self {
        self.variant = Some(variant);
        self
    }

    pub fn categories(
        mut self,
        categories: impl IntoIterator<Item = impl Into<SharedString>>,
    ) -> Self {
        self.categories = categories.into_iter().map(Into::into).collect();
        self
    }

    pub const fn height(mut self, height: f32) -> Self {
        self.height = height;
        self
    }

    pub const fn show_grid(mut self, show_grid: bool) -> Self {
        self.show_grid = show_grid;
        self
    }

    pub const fn show_legend(mut self, show_legend: bool) -> Self {
        self.show_legend = show_legend;
        self
    }

    pub const fn show_axis(mut self, show_axis: bool) -> Self {
        self.show_axis = show_axis;
        self
    }
}

styled_root!(Chart);

/// Semantic status tone of a [`TrackerSegment`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum TrackerTone {
    /// Healthy / operational interval.
    Success,
    /// Degraded / warning interval.
    Warning,
    /// Outage / critical interval.
    Danger,
    /// Informational / maintenance interval.
    Info,
    /// Empty / no data interval.
    #[default]
    Empty,
}

/// Height size of a [`Tracker`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum TrackerSize {
    /// Compact strip height.
    Sm,
    /// Default strip height.
    #[default]
    Md,
    /// Tall strip height.
    Lg,
}

/// One interval block in a [`Tracker`].
#[derive(Debug, Clone, PartialEq, Eq, Default, JsObject)]
pub struct TrackerSegment {
    /// Unique identifier for this segment.
    pub id: SharedString,
    /// Status tone of the interval.
    #[prop(default)]
    pub tone: TrackerTone,
    /// Optional accessible label describing this interval.
    pub label: Option<SharedString>,
}

impl TrackerSegment {
    pub fn new(id: impl Into<SharedString>, tone: TrackerTone) -> Self {
        Self {
            id: id.into(),
            tone,
            label: None,
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }
}

/// Compact horizontal strip of status blocks showing uptime, health, or discrete interval states.
pub struct Tracker {
    label: SharedString,
    segments: Vec<TrackerSegment>,
    size: Option<TrackerSize>,
    style: StyleRefinement,
}

impl Tracker {
    pub fn new(
        label: impl Into<SharedString>,
        segments: impl IntoIterator<Item = TrackerSegment>,
    ) -> Self {
        Self {
            label: label.into(),
            segments: segments.into_iter().collect(),
            size: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn size(mut self, size: TrackerSize) -> Self {
        self.size = Some(size);
        self
    }
}

styled_root!(Tracker);

impl IntoElement for Tracker {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let spec = defaults().tracker;
        let size = self.size.or(spec.size).unwrap_or_default();
        let height = match size {
            TrackerSize::Sm => 16.0,
            TrackerSize::Md => 24.0,
            TrackerSize::Lg => 32.0,
        };

        let mut host = view()
            .role(AccessibilityRole::Group)
            .label(self.label)
            .flex_row()
            .items_center()
            .w_full()
            .h(px(height))
            .gap(px(2.0));

        for segment in self.segments {
            let bg = match segment.tone {
                TrackerTone::Success => token_color(|c| c.tracker_success),
                TrackerTone::Warning => token_color(|c| c.tracker_warning),
                TrackerTone::Danger => token_color(|c| c.tracker_danger),
                TrackerTone::Info => token_color(|c| c.tracker_info),
                TrackerTone::Empty => token_color(|c| c.tracker_empty),
            };
            let mut block = view().flex_1().h_full().rounded(px(t.radius.sm)).bg(bg);
            if let Some(label) = segment.label {
                block = block
                    .accessible(true)
                    .role(AccessibilityRole::Image)
                    .label(label);
            }
            host = host.child(block);
        }

        apply_style(host, self.style).into_element()
    }
}
