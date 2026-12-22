//! Native TSX bindings for Tier 2 data visualization components: [`BarList`], [`Chart`], and [`Tracker`].

use nsh_core::prelude::*;

use crate::components::tier2 as c;

pub use c::{
    BarListItem, BarListSize, BarListTone, ChartSeries, ChartVariant, TrackerSegment, TrackerSize,
    TrackerTone,
};

/// The props of [`BarList`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct BarListProps {
    /// Accessible name for the bar list.
    pub label: Prop<SharedString>,
    /// Ranked rows to display.
    #[prop(default)]
    pub items: Prop<Vec<BarListItem>>,
    /// Explicit upper bound for bar widths; defaults to the largest item value.
    pub max: Prop<Option<f32>>,
    /// Semantic color tone for the bars.
    pub tone: Prop<Option<BarListTone>>,
    /// Row density size (`"sm"` or `"md"`).
    pub size: Prop<Option<BarListSize>>,
    /// Whether to display formatted values on the trailing edge.
    pub show_values: Prop<Option<bool>>,
    /// Whether to sort items descending by value.
    pub sort: Prop<Option<bool>>,
}

/// The events of [`BarList`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum BarListEvent {
    /// Fired when a user selects a bar item, with its id.
    Select(SharedString),
}

/// Horizontal proportional ranking bars pairing each item label with a relative bar width and value.
#[component]
pub fn BarList(props: BarListProps, cx: Scope<BarListEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::BarList::new(props.label.get(), props.items.get());
        if let Some(value) = props.max.get() {
            it = it.max(value);
        }
        if let Some(value) = props.tone.get() {
            it = it.tone(value);
        }
        if let Some(value) = props.size.get() {
            it = it.size(value);
        }
        if let Some(value) = props.show_values.get() {
            it = it.show_values(value);
        }
        if let Some(value) = props.sort.get() {
            it = it.sort(value);
        }
        it = it.on_select(move |id| cx.emit(BarListEvent::Select(id)));
        it.into_element()
    })
}

/// The props of [`Chart`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct ChartProps {
    /// Accessible name for the chart.
    pub label: Prop<SharedString>,
    /// Visual chart variant (`"line"`, `"area"`, `"bar"`, `"pie"`, or `"donut"`).
    pub variant: Prop<Option<ChartVariant>>,
    /// Named numeric data series.
    #[prop(default)]
    pub series: Prop<Vec<ChartSeries>>,
    /// Optional category labels along the horizontal axis or slices.
    pub categories: Prop<Option<Vec<SharedString>>>,
    /// Plot height in pixels.
    pub height: Prop<Option<f32>>,
    /// Whether to draw horizontal grid lines.
    pub show_grid: Prop<Option<bool>>,
    /// Whether to display the series legend.
    pub show_legend: Prop<Option<bool>>,
    /// Whether to display the baseline axis and category labels.
    pub show_axis: Prop<Option<bool>>,
}

/// Token-driven cross-platform data visualization supporting line, area, bar, pie, and donut charts.
#[component]
pub fn Chart(props: ChartProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::Chart::new(props.label.get(), props.series.get());
        if let Some(value) = props.variant.get() {
            it = it.variant(value);
        }
        if let Some(value) = props.categories.get() {
            it = it.categories(value);
        }
        if let Some(value) = props.height.get() {
            it = it.height(value);
        }
        if let Some(value) = props.show_grid.get() {
            it = it.show_grid(value);
        }
        if let Some(value) = props.show_legend.get() {
            it = it.show_legend(value);
        }
        if let Some(value) = props.show_axis.get() {
            it = it.show_axis(value);
        }
        it.into_element()
    })
}

/// The props of [`Tracker`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct TrackerProps {
    /// Accessible name for the tracker strip.
    pub label: Prop<SharedString>,
    /// Ordered status segments to display.
    #[prop(default)]
    pub segments: Prop<Vec<TrackerSegment>>,
    /// Strip height size (`"sm"`, `"md"`, or `"lg"`).
    pub size: Prop<Option<TrackerSize>>,
}

/// Compact horizontal strip of status blocks showing uptime, health, or discrete interval states.
#[component]
pub fn Tracker(props: TrackerProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::Tracker::new(props.label.get(), props.segments.get());
        if let Some(value) = props.size.get() {
            it = it.size(value);
        }
        it.into_element()
    })
}
