//! Tier 2 data visualization components: [`BarList`], [`Chart`], and [`Tracker`].

use std::f32::consts::{FRAC_PI_2, TAU};
use std::rc::Rc;

use nsh_core::canvas::LineCap;
use nsh_core::element::StyleRefinement;
use nsh_core::prelude::*;

use crate::a11y::{apply_style, styled_root};
use crate::defaults::defaults;
use crate::theme::{TypographyExt as _, active_hsla, sizes, theme, token_color};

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

fn format_number(value: f32) -> SharedString {
    if (value - value.round()).abs() < 1e-4 {
        SharedString::from(format!("{value:.0}"))
    } else {
        SharedString::from(format!("{value:.1}"))
    }
}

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

        let mut host = view()
            .label(self.label)
            .flex_col()
            .w_full()
            .gap(px(t.space.s2));

        for item in items {
            let ratio = (item.value.max(0.0) / max_val).clamp(0.0, 1.0);
            let display_value = item
                .formatted_value
                .unwrap_or_else(|| format_number(item.value));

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

/// A named numeric data series for [`Chart`].
#[derive(Debug, Clone, PartialEq, Default, JsObject)]
pub struct ChartSeries {
    /// Series display name shown in the legend.
    pub name: SharedString,
    /// Numeric values for each category.
    #[prop(default)]
    pub data: Vec<f32>,
}

impl ChartSeries {
    pub fn new(name: impl Into<SharedString>, data: impl IntoIterator<Item = f32>) -> Self {
        Self {
            name: name.into(),
            data: data.into_iter().filter(|v| v.is_finite()).collect(),
        }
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

fn chart_series_hsla(index: usize) -> Hsla {
    match index % 6 {
        0 => active_hsla(|c| c.chart_1),
        1 => active_hsla(|c| c.chart_2),
        2 => active_hsla(|c| c.chart_3),
        3 => active_hsla(|c| c.chart_4),
        4 => active_hsla(|c| c.chart_5),
        _ => active_hsla(|c| c.chart_6),
    }
}

fn chart_series_token(index: usize) -> AdaptiveColor {
    match index % 6 {
        0 => token_color(|c| c.chart_1),
        1 => token_color(|c| c.chart_2),
        2 => token_color(|c| c.chart_3),
        3 => token_color(|c| c.chart_4),
        4 => token_color(|c| c.chart_5),
        _ => token_color(|c| c.chart_6),
    }
}

impl IntoElement for Chart {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let spec = defaults().chart;
        let variant = self.variant.or(spec.variant).unwrap_or_default();
        let height = self.height.max(64.0);
        let width = 320.0_f32;
        let is_radial = matches!(variant, ChartVariant::Pie | ChartVariant::Donut);

        let legend_items: Vec<(SharedString, AdaptiveColor)> =
            if is_radial && self.series.len() == 1 {
                self.series[0]
                    .data
                    .iter()
                    .enumerate()
                    .map(|(i, _)| {
                        let name = self
                            .categories
                            .get(i)
                            .cloned()
                            .unwrap_or_else(|| SharedString::from(format!("Slice {}", i + 1)));
                        (name, chart_series_token(i))
                    })
                    .collect()
            } else {
                self.series
                    .iter()
                    .enumerate()
                    .map(|(i, s)| (s.name.clone(), chart_series_token(i)))
                    .collect()
            };

        let series_for_paint = self.series;
        let show_grid = self.show_grid;
        let show_axis = self.show_axis;

        let painter = move || {
            let pad = 8.0_f32;
            let inner_w = (width - pad * 2.0).max(1.0);
            let inner_h = (height - pad * 2.0).max(1.0);
            let mut p = Painter::new();

            if is_radial {
                let values: Vec<f32> = if series_for_paint.len() == 1 {
                    series_for_paint[0]
                        .data
                        .iter()
                        .map(|v| v.max(0.0))
                        .collect()
                } else {
                    series_for_paint
                        .iter()
                        .map(|s| s.data.iter().map(|v| v.max(0.0)).sum())
                        .collect()
                };
                let total: f32 = values.iter().sum();
                if total <= f32::EPSILON {
                    return p;
                }
                let cx = width * 0.5;
                let cy = height * 0.5;
                let outer_r = (inner_w.min(inner_h) * 0.45).max(8.0);
                let (ring_r, stroke_w) = if variant == ChartVariant::Donut {
                    let w = outer_r * 0.42;
                    (outer_r - w * 0.5, w)
                } else {
                    (outer_r * 0.5, outer_r)
                };
                let mut angle = -FRAC_PI_2;
                for (i, val) in values.into_iter().enumerate() {
                    let sweep = (val / total) * TAU;
                    if sweep > 1e-4 {
                        p = p
                            .stroke_color(chart_series_hsla(i))
                            .line_width(stroke_w)
                            .begin_path()
                            .arc(cx, cy, ring_r, angle, angle + sweep)
                            .stroke();
                    }
                    angle += sweep;
                }
                return p;
            }

            if show_grid {
                let grid = active_hsla(|c| c.chart_grid);
                for line_idx in 0..4 {
                    #[expect(clippy::cast_precision_loss, reason = "small grid index")]
                    let y = pad + (line_idx as f32 / 3.0) * inner_h;
                    p = p
                        .stroke_color(grid)
                        .line_width(1.0)
                        .begin_path()
                        .move_to(pad, y)
                        .line_to(pad + inner_w, y)
                        .stroke();
                }
            }

            if show_axis {
                let axis = active_hsla(|c| c.chart_axis);
                p = p
                    .stroke_color(axis)
                    .line_width(1.0)
                    .begin_path()
                    .move_to(pad, pad + inner_h)
                    .line_to(pad + inner_w, pad + inner_h)
                    .stroke();
            }

            let max_val = series_for_paint
                .iter()
                .flat_map(|s| s.data.iter().copied())
                .fold(0.0_f32, f32::max)
                .max(f32::EPSILON);
            let point_count = series_for_paint
                .iter()
                .map(|s| s.data.len())
                .max()
                .unwrap_or(0);
            if point_count == 0 {
                return p;
            }

            match variant {
                ChartVariant::Bar => {
                    let series_count = series_for_paint.len().max(1);
                    #[expect(clippy::cast_precision_loss, reason = "small bar count")]
                    let group_w = inner_w / point_count as f32;
                    let group_pad = (group_w * 0.16).min(8.0);
                    #[expect(clippy::cast_precision_loss, reason = "small series count")]
                    let bar_w = ((group_w - group_pad * 2.0) / series_count as f32).max(2.0);
                    for (s_idx, s) in series_for_paint.iter().enumerate() {
                        let col = chart_series_hsla(s_idx);
                        for (p_idx, &val) in s.data.iter().enumerate() {
                            let norm = (val.max(0.0) / max_val).clamp(0.0, 1.0);
                            let bar_h = (norm * inner_h).max(2.0);
                            #[expect(clippy::cast_precision_loss, reason = "small index")]
                            let x = pad
                                + p_idx as f32 * group_w
                                + group_pad
                                + s_idx as f32 * bar_w
                                + bar_w * 0.5;
                            let y0 = pad + inner_h;
                            let y1 = y0 - bar_h;
                            p = p
                                .stroke_color(col)
                                .line_width((bar_w - 2.0).max(2.0))
                                .begin_path()
                                .move_to(x, y0)
                                .line_to(x, y1)
                                .stroke();
                        }
                    }
                }
                ChartVariant::Line | ChartVariant::Area => {
                    #[expect(clippy::cast_precision_loss, reason = "small point count")]
                    let denom = point_count.saturating_sub(1).max(1) as f32;
                    for (s_idx, s) in series_for_paint.iter().enumerate() {
                        if s.data.is_empty() {
                            continue;
                        }
                        let stroke = chart_series_hsla(s_idx);
                        p = p
                            .stroke_color(stroke)
                            .line_width(2.0)
                            .line_cap(LineCap::Round)
                            .begin_path();
                        for (p_idx, &val) in s.data.iter().enumerate() {
                            #[expect(clippy::cast_precision_loss, reason = "small index")]
                            let px_x = pad + (p_idx as f32 / denom) * inner_w;
                            let norm = (val.max(0.0) / max_val).clamp(0.0, 1.0);
                            let px_y = pad + (1.0 - norm) * inner_h;
                            if p_idx == 0 {
                                p = p.move_to(px_x, px_y);
                                if s.data.len() == 1 {
                                    p = p.line_to(pad + inner_w, px_y);
                                }
                            } else {
                                p = p.line_to(px_x, px_y);
                            }
                        }
                        p = p.stroke();
                    }
                }
                ChartVariant::Pie | ChartVariant::Donut => {}
            }
            p
        };

        let mut host = view()
            .label(self.label)
            .flex_col()
            .w_full()
            .gap(px(t.space.s2))
            .child(canvas(painter).w(px(width)).h(px(height)));

        if self.show_axis && !is_radial && !self.categories.is_empty() {
            let mut axis_row = view()
                .flex_row()
                .justify_between()
                .w(px(width))
                .px(px(t.space.s2));
            for cat in self.categories {
                axis_row = axis_row.child(
                    text(cat)
                        .typography(t.typography.detail)
                        .text_color(token_color(|c| c.text_secondary)),
                );
            }
            host = host.child(axis_row);
        }

        if self.show_legend && !legend_items.is_empty() {
            let mut legend = view()
                .flex_row()
                .flex_wrap()
                .items_center()
                .gap(px(t.space.s3));
            for (name, swatch) in legend_items {
                legend = legend.child(
                    view()
                        .flex_row()
                        .items_center()
                        .gap(px(t.space.s1))
                        .child(
                            view()
                                .w(px(10.0))
                                .h(px(10.0))
                                .rounded(px(t.radius.sm))
                                .bg(swatch),
                        )
                        .child(
                            text(name)
                                .typography(t.typography.detail)
                                .text_color(token_color(|c| c.text_secondary)),
                        ),
                );
            }
            host = host.child(legend);
        }

        apply_style(host, self.style).into_element()
    }
}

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

impl TrackerTone {
    const fn default_label(self) -> &'static str {
        match self {
            Self::Success => "Operational",
            Self::Warning => "Degraded",
            Self::Danger => "Outage",
            Self::Info => "Maintenance",
            Self::Empty => "No data",
        }
    }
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
            let seg_label = segment
                .label
                .unwrap_or_else(|| SharedString::from(segment.tone.default_label()));
            host = host.child(
                view()
                    .label(seg_label)
                    .flex_1()
                    .h_full()
                    .rounded(px(t.radius.sm))
                    .bg(bg),
            );
        }

        apply_style(host, self.style).into_element()
    }
}
