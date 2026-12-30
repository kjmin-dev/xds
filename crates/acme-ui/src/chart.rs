//! Token-driven cross-platform data visualization supporting line, area, bar, pie, and donut charts.

use std::f32::consts::TAU;
use std::panic::Location;
use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, Bounds, Hsla, InteractiveElement as _, IntoElement, ParentElement as _, PathBuilder,
    Pixels, Point, Refineable as _, RenderOnce, Role, ShapedLine, SharedString,
    StatefulInteractiveElement as _, StyleRefinement, Styled, TextAlign, Window, canvas, div, fill,
    point, px, size,
};

use crate::a11y::caller_id;
use crate::calendar_locale::CalendarLocale;
use crate::color;
use crate::defaults;
use crate::direction::{DirectionalExt as _, direction};
use crate::palette;
use crate::theme::{TypographyExt as _, theme};

/// Visual chart type for [`Chart`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum ChartVariant {
    #[default]
    Line,
    Area,
    Bar,
    Pie,
    Donut,
}

/// A named numeric data series for [`Chart`].
#[derive(Debug, Clone, PartialEq)]
pub struct ChartSeries {
    pub id: SharedString,
    /// What the legend and assistive technology call it.
    pub label: SharedString,
    /// Its values, in the order of the chart's categories. One that is no number leaves a gap.
    pub data: Vec<f32>,
    /// Which of the theme's six chart colors it has, counted from 1. Without one it takes the
    /// color of its place among the series.
    pub color_index: Option<usize>,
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

    pub const fn color_index(mut self, color_index: usize) -> Self {
        self.color_index = Some(color_index);
        self
    }
}

/// Token-driven data visualization supporting line, area, bar, pie, and donut charts. Bars and
/// areas start at zero, and a negative value goes down from it. A pie and a donut draw the first
/// series, a slice for each value. Assistive technology reads the chart as one picture, with
/// every value in its description. Numbers are written as the system's language writes them.
#[derive(IntoElement)]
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
    caller: &'static Location<'static>,
}

impl Chart {
    #[track_caller]
    pub fn new(
        label: impl Into<SharedString>,
        series: impl IntoIterator<Item = ChartSeries>,
    ) -> Self {
        Self {
            label: label.into(),
            series: series.into_iter().collect(),
            variant: None,
            categories: Vec::new(),
            height: 220.0,
            show_grid: true,
            show_legend: true,
            show_axis: true,
            style: StyleRefinement::default(),
            caller: Location::caller(),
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

impl Styled for Chart {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

fn series_palette(c: &tokens::Colors) -> [Hsla; 6] {
    [
        color(c.chart_1),
        color(c.chart_2),
        color(c.chart_3),
        color(c.chart_4),
        color(c.chart_5),
        color(c.chart_6),
    ]
}

/// Which of the six colors a series has, from 0: the one it asks for, or that of its place.
const fn color_of(color_index: Option<usize>, place: usize) -> usize {
    match color_index {
        // The one before the first is the last.
        Some(index) => (index + 5) % 6,
        None => place % 6,
    }
}

#[expect(
    clippy::cast_precision_loss,
    reason = "a chart has far fewer places than an f32 can count"
)]
const fn number(count: usize) -> f32 {
    count as f32
}

/// The round number at or above `rough`: 1, 2, 2.5 or 5 times a power of ten. The labels have two
/// decimals, so it has no more: labels of finer steps would be wrong, or the same.
fn round_step(rough: f64) -> f64 {
    let power = 10_f64.powf(rough.log10().floor().max(-2.0));
    let times = [1.0, 2.0, 2.5, 5.0]
        .into_iter()
        .filter(|&times| power >= 0.1 || times != 2.5)
        .find(|times| times * power >= rough * 0.999)
        .unwrap_or(10.0);
    times * power
}

/// Whether a line over these values would look flat on a scale from zero: they are all on one
/// side of it, and less than a sixth of the way to the furthest apart, as spreadsheets have it.
fn looks_flat_from_zero(low: f64, high: f64) -> bool {
    low * high > 0.0 && high > low && high - low < low.abs().max(high.abs()) / 6.0
}

/// How far past a step a value may be for being a 32-bit number: 98.2 is a little less than 98.2.
const ROUNDING: f64 = 1e-3;

/// The values a chart spans, and those its lines and labels are at.
#[derive(Debug, Clone, PartialEq)]
struct Scale {
    min: f64,
    max: f64,
    ticks: Vec<f64>,
}

impl Scale {
    /// One that holds every value and zero, from which bars and areas start; a `line` that would
    /// look flat from zero is without it. Its ends and its ticks are whole steps from zero.
    fn of(series: &[ChartSeries], line: bool) -> Self {
        let (mut low, mut high) = series
            .iter()
            .flat_map(|series| &series.data)
            .filter(|value| value.is_finite())
            .fold((f64::INFINITY, f64::NEG_INFINITY), |(low, high), &value| {
                (low.min(value.into()), high.max(value.into()))
            });
        if !line || !looks_flat_from_zero(low, high) {
            (low, high) = (low.min(0.0), high.max(0.0));
        }
        if high - low <= 0.0 {
            return Self {
                min: 0.0,
                max: 1.0,
                ticks: vec![0.0, 1.0],
            };
        }
        let step = round_step((high - low) / 3.0);
        let first = (low / step + ROUNDING).floor();
        let last = (high / step - ROUNDING).ceil();
        let ticks: Vec<f64> = std::iter::successors(Some(first), |at| Some(at + 1.0))
            .take_while(|at| *at <= last)
            // Each from its own multiple: added up, tenths would drift.
            .map(|at| at * step)
            .collect();
        Self {
            min: first * step,
            max: last * step,
            ticks,
        }
    }

    /// Whether zero is on it, and so the line the shapes stand on.
    fn holds_zero(&self) -> bool {
        self.min <= 0.0 && self.max >= 0.0
    }

    /// How far down `plot` a value is.
    fn y(&self, value: f64, plot: Bounds<Pixels>) -> Pixels {
        #[expect(
            clippy::cast_possible_truncation,
            reason = "a share of the plot's height, from 0 to 1"
        )]
        let share = ((value - self.min) / (self.max - self.min)) as f32;
        plot.bottom() - plot.size.height * share
    }
}

/// The middle of a place along `plot`, where its category's label, a line's point and a group of
/// bars are. Counted from the right where text is read from there.
fn place_x(index: usize, count: usize, plot: Bounds<Pixels>, rtl: bool) -> Pixels {
    let along = plot.size.width * ((number(index) + 0.5) / number(count.max(1)));
    if rtl {
        plot.right() - along
    } else {
        plot.left() + along
    }
}

/// How many places a chart has across: one for each category, or for each value.
fn places(series: &[ChartSeries], categories: usize) -> usize {
    series
        .iter()
        .map(|series| series.data.len())
        .fold(categories, usize::max)
}

/// The bars of a chart, each with its series: a group for each place, with its middle where the
/// place's is. A bar goes from zero to its value, up or down. A zero has none, nor has a value
/// that is no number.
fn bars(
    series: &[ChartSeries],
    count: usize,
    scale: &Scale,
    plot: Bounds<Pixels>,
    rtl: bool,
) -> Vec<(usize, Bounds<Pixels>)> {
    let place = plot.size.width / number(count.max(1));
    let gaps = number(series.len().saturating_sub(1));
    let gap = if series.len() > 1 {
        (place * 0.05).min(px(2.0))
    } else {
        px(0.0)
    };
    let width = (place * 0.75 - gap * gaps) / number(series.len().max(1));
    let group = width * number(series.len()) + gap * gaps;
    let zero = scale.y(0.0, plot);
    let mut bars = Vec::new();
    for (at, each) in series.iter().enumerate() {
        // The first series is the first to be read.
        let along = if rtl { series.len() - 1 - at } else { at };
        for (index, &value) in each.data.iter().enumerate() {
            if !value.is_finite() || value == 0.0 {
                continue;
            }
            let y = scale.y(value.into(), plot);
            let left =
                place_x(index, count, plot, rtl) - group / 2.0 + (width + gap) * number(along);
            bars.push((
                at,
                Bounds::new(point(left, y.min(zero)), size(width, (y - zero).abs())),
            ));
        }
    }
    bars
}

/// The points of a line, in runs: a value that is no number leaves a gap in it.
fn runs(
    data: &[f32],
    count: usize,
    scale: &Scale,
    plot: Bounds<Pixels>,
    rtl: bool,
) -> Vec<Vec<Point<Pixels>>> {
    let mut runs = vec![Vec::new()];
    for (index, &value) in data.iter().enumerate() {
        if !value.is_finite() {
            runs.push(Vec::new());
        } else if let Some(run) = runs.last_mut() {
            run.push(point(
                place_x(index, count, plot, rtl),
                scale.y(value.into(), plot),
            ));
        }
    }
    runs.retain(|run| !run.is_empty());
    runs
}

/// Of how many categories one is labelled, so that labels this wide do not run together.
fn label_every(label: Pixels, count: usize, plot: Pixels) -> usize {
    let place = plot / number(count.max(1));
    (1..count.max(1))
        .find(|&every| place * number(every) >= label)
        .unwrap_or_else(|| count.max(1))
}

/// `value` as `locale` writes it, to at most two places after the decimal point.
fn write_number(value: f64, locale: CalendarLocale) -> String {
    let (point, group) = locale.number_separators();
    let written = format!("{:.2}", value.abs());
    let (whole, rest) = written.split_once('.').unwrap_or((&written, ""));
    let rest = rest.trim_end_matches('0');
    let mut text = String::new();
    if value < 0.0 && (!rest.is_empty() || whole != "0") {
        text.push('-');
    }
    for (index, digit) in whole.chars().enumerate() {
        if index > 0 && (whole.len() - index).is_multiple_of(3) {
            text.push_str(group);
        }
        text.push(digit);
    }
    if !rest.is_empty() {
        text.push_str(point);
        text.push_str(rest);
    }
    text
}

/// What a place is called: its category, or its number where it has none.
fn place_name(categories: &[SharedString], index: usize) -> SharedString {
    categories
        .get(index)
        .cloned()
        .unwrap_or_else(|| (index + 1).to_string().into())
}

/// Every value of each series, with its category.
fn describe(
    series: &[ChartSeries],
    categories: &[SharedString],
    write: impl Fn(f64) -> String,
) -> String {
    series
        .iter()
        .map(|series| {
            let values: Vec<String> = series
                .data
                .iter()
                .enumerate()
                .filter(|(_, value)| value.is_finite())
                .map(|(index, &value)| {
                    format!("{} {}", place_name(categories, index), write(value.into()))
                })
                .collect();
            format!("{}: {}", series.label, values.join(", "))
        })
        .collect::<Vec<_>>()
        .join(". ")
}

#[derive(Clone, Copy)]
struct PieWedge {
    center: Point<Pixels>,
    outer: Pixels,
    inner: Pixels,
    start: f32,
    end: f32,
    fill: Hsla,
}

fn paint_pie_wedge(window: &mut Window, wedge: PieWedge) {
    let sweep = wedge.end - wedge.start;
    if sweep < 1e-4 {
        return;
    }
    // One every few degrees.
    let steps = (1..=64)
        .find(|&steps| sweep / number(steps) <= TAU / 64.0)
        .unwrap_or(64);
    let at = |radius: Pixels, step: usize| {
        let angle = wedge.start + sweep * number(step) / number(steps);
        wedge.center + point(radius * angle.cos(), radius * angle.sin())
    };
    let mut path = PathBuilder::fill();
    path.move_to(at(wedge.outer, 0));
    for step in 1..=steps {
        path.line_to(at(wedge.outer, step));
    }
    for step in (0..=steps).rev() {
        path.line_to(at(wedge.inner, step));
    }
    path.close();
    if let Ok(path) = path.build() {
        window.paint_path(path, wedge.fill);
    }
}

/// What the canvas of a chart is painted from.
struct Drawing {
    series: Vec<ChartSeries>,
    categories: Vec<SharedString>,
    variant: ChartVariant,
    show_grid: bool,
    show_axis: bool,
    rtl: bool,
    locale: CalendarLocale,
    colors: [Hsla; 6],
    grid: Hsla,
    axis: Hsla,
    t: &'static tokens::Theme,
}

impl Drawing {
    fn series_color(&self, at: usize) -> Hsla {
        self.colors[color_of(self.series[at].color_index, at)]
    }

    fn slice_color(&self, index: usize) -> Hsla {
        let first = self.series.first().and_then(|series| series.color_index);
        self.colors[color_of(first.map(|first| first + index), index)]
    }

    fn paint(&self, bounds: Bounds<Pixels>, window: &mut Window, cx: &mut App) {
        if matches!(self.variant, ChartVariant::Pie | ChartVariant::Donut) {
            self.paint_slices(bounds, window);
        } else {
            self.paint_plot(bounds, window, cx);
        }
    }

    fn paint_slices(&self, bounds: Bounds<Pixels>, window: &mut Window) {
        let Some(series) = self.series.first() else {
            return;
        };
        // A slice has a size, so a negative value and one that is no number have none.
        let sized = |value: &f32| {
            if value.is_finite() {
                value.max(0.0)
            } else {
                0.0
            }
        };
        let total: f32 = series.data.iter().map(sized).sum();
        if total <= 0.0 {
            return;
        }
        let outer = bounds.size.width.min(bounds.size.height) / 2.0;
        let mut start = -TAU / 4.0;
        for (index, value) in series.data.iter().enumerate() {
            let end = start + sized(value) / total * TAU;
            paint_pie_wedge(
                window,
                PieWedge {
                    center: bounds.center(),
                    outer,
                    inner: if self.variant == ChartVariant::Donut {
                        outer * 0.55
                    } else {
                        px(0.0)
                    },
                    start,
                    end,
                    fill: self.slice_color(index),
                },
            );
            start = end;
        }
    }

    fn paint_plot(&self, bounds: Bounds<Pixels>, window: &mut Window, cx: &mut App) {
        let t = self.t;
        let style = window.text_style();
        let font_size = style.font_size.to_pixels(window.rem_size());
        let line_height = window.line_height();
        let shape = |text: SharedString, window: &Window| -> ShapedLine {
            let runs = [style.to_run(text.len())];
            window
                .text_system()
                .shape_line(text, font_size, &runs, None)
        };
        let widest = |lines: &[ShapedLine]| {
            lines
                .iter()
                .map(ShapedLine::width)
                .fold(px(0.0), Pixels::max)
        };

        let scale = Scale::of(&self.series, self.variant == ChartVariant::Line);
        let count = places(&self.series, self.categories.len());
        let labels: Vec<ShapedLine> = if self.show_axis {
            scale
                .ticks
                .iter()
                .map(|&tick| shape(write_number(tick, self.locale).into(), window))
                .collect()
        } else {
            Vec::new()
        };
        let categories: Vec<ShapedLine> = if self.show_axis {
            self.categories
                .iter()
                // A label is one line.
                .map(|category| shape(category.replace('\n', " ").into(), window))
                .collect()
        } else {
            Vec::new()
        };
        let gap = px(t.space.s2);
        let gutter = if self.show_axis {
            widest(&labels) + gap
        } else {
            px(0.0)
        };
        // Half a line above the highest value, whose label is centered on it.
        let top = line_height / 2.0;
        let below = if categories.is_empty() {
            line_height / 2.0
        } else {
            line_height + px(t.space.s1)
        };
        let plot = Bounds::new(
            point(
                bounds.left() + if self.rtl { px(0.0) } else { gutter },
                bounds.top() + top,
            ),
            size(
                (bounds.size.width - gutter).max(px(1.0)),
                (bounds.size.height - top - below).max(px(1.0)),
            ),
        );
        let thin = px(t.border.width_thin);
        let across = |y: Pixels| {
            Bounds::new(
                point(plot.left(), y - thin / 2.0),
                size(plot.size.width, thin),
            )
        };

        if self.show_grid {
            for &tick in scale.ticks.iter().filter(|&&tick| tick != 0.0) {
                window.paint_quad(fill(across(scale.y(tick, plot)), self.grid));
            }
        }
        for (&tick, label) in scale.ticks.iter().zip(&labels) {
            let left = if self.rtl {
                plot.right() + gap
            } else {
                plot.left() - gap - label.width()
            };
            let origin = point(left, scale.y(tick, plot) - line_height / 2.0);
            // Without a glyph that can be drawn there is nothing to say of it.
            drop(label.paint(origin, line_height, TextAlign::Left, None, window, cx));
        }
        let every = label_every(widest(&categories) + gap, count, plot.size.width);
        for (index, label) in categories.iter().enumerate().step_by(every) {
            let middle = place_x(index, count, plot, self.rtl);
            let origin = point(middle - label.width() / 2.0, bounds.bottom() - line_height);
            drop(label.paint(origin, line_height, TextAlign::Left, None, window, cx));
        }

        let zero = scale.y(0.0, plot);
        let lines: Vec<(Hsla, Vec<Point<Pixels>>)> = if self.variant == ChartVariant::Bar {
            for (at, bar) in bars(&self.series, count, &scale, plot, self.rtl) {
                let radius = px(t.radius.sm / 3.0)
                    .min(bar.size.width / 2.0)
                    .min(bar.size.height / 2.0);
                window.paint_quad(fill(bar, self.series_color(at)).corner_radii(radius));
            }
            Vec::new()
        } else {
            self.series
                .iter()
                .enumerate()
                .flat_map(|(at, series)| {
                    let color = self.series_color(at);
                    runs(&series.data, count, &scale, plot, self.rtl)
                        .into_iter()
                        .map(move |run| (color, run))
                })
                .collect()
        };
        if self.variant == ChartVariant::Area {
            for (color, run) in &lines {
                let (Some(first), Some(last)) = (run.first(), run.last()) else {
                    continue;
                };
                let mut area = PathBuilder::fill();
                area.move_to(point(first.x, zero));
                for &at in run {
                    area.line_to(at);
                }
                area.line_to(point(last.x, zero));
                area.close();
                if let Ok(path) = area.build() {
                    window.paint_path(path, color.opacity(0.18));
                }
            }
        }
        // Over the shapes, which start at it.
        if scale.holds_zero() {
            window.paint_quad(fill(across(zero), self.axis));
        }
        for (color, run) in &lines {
            if let [alone] = run.as_slice() {
                // One value has no line to draw.
                let dot = px(t.space.s2);
                let origin = *alone - point(dot / 2.0, dot / 2.0);
                let mark = fill(Bounds::new(origin, size(dot, dot)), *color);
                window.paint_quad(mark.corner_radii(dot / 2.0));
                continue;
            }
            let mut line = PathBuilder::stroke(px(t.border.width_thick));
            for (index, &at) in run.iter().enumerate() {
                if index == 0 {
                    line.move_to(at);
                } else {
                    line.line_to(at);
                }
            }
            if let Ok(path) = line.build() {
                window.paint_path(path, *color);
            }
        }
    }
}

impl RenderOnce for Chart {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let spec = defaults(cx).chart;
        let variant = self.variant.or(spec.variant).unwrap_or_default();
        let is_radial = matches!(variant, ChartVariant::Pie | ChartVariant::Donut);
        let mut series = self.series;
        if is_radial {
            series.truncate(1);
        }
        let locale = CalendarLocale::system();
        let description = describe(&series, &self.categories, |value| {
            write_number(value, locale)
        });
        let drawing = Rc::new(Drawing {
            series,
            categories: self.categories,
            variant,
            show_grid: self.show_grid,
            show_axis: self.show_axis,
            rtl: dir.is_rtl(),
            locale,
            colors: series_palette(c),
            grid: color(c.chart_grid),
            axis: color(c.chart_axis),
            t,
        });

        let legend: Vec<(SharedString, Hsla)> = if is_radial {
            let slices = drawing.series.first().map_or(0, |first| first.data.len());
            (0..slices)
                .map(|index| {
                    (
                        place_name(&drawing.categories, index),
                        drawing.slice_color(index),
                    )
                })
                .collect()
        } else {
            drawing
                .series
                .iter()
                .enumerate()
                .map(|(at, series)| (series.label.clone(), drawing.series_color(at)))
                .collect()
        };

        let plot = canvas(
            |_, _, _| (),
            move |bounds, (), window, cx| drawing.paint(bounds, window, cx),
        )
        .size_full();
        let mut root = div()
            .id(caller_id(self.caller, window, cx))
            .role(Role::Image)
            .aria_label(self.label)
            .aria_description(description)
            .flex()
            .flex_col()
            .w_full()
            .gap(px(t.space.s2))
            .child(
                div()
                    .w_full()
                    .h(px(self.height))
                    .typography(t.typography.footnote)
                    .text_color(color(c.chart_axis))
                    .child(plot),
            )
            .when(self.show_legend && !legend.is_empty(), |root| {
                root.child(
                    div()
                        .flex()
                        .flex_row_in(dir)
                        .flex_wrap()
                        .items_center()
                        .gap(px(t.space.s3))
                        .children(legend.into_iter().map(|(name, swatch)| {
                            div()
                                .flex()
                                .flex_row_in(dir)
                                .items_center()
                                .gap(px(t.space.s1))
                                .child(
                                    div()
                                        .size(px(t.space.s2_5))
                                        .rounded(px(t.radius.full))
                                        .bg(swatch),
                                )
                                .child(
                                    div()
                                        .typography(t.typography.detail)
                                        .text_color(color(c.text_secondary))
                                        .child(name),
                                )
                        })),
                )
            });

        root.style().refine(&self.style);
        root
    }
}

#[cfg(test)]
mod tests {
    use gpui_kit::{Bounds, Pixels, point, px, size};

    use super::{
        ChartSeries, Scale, bars, color_of, describe, label_every, place_x, runs, write_number,
    };
    use crate::calendar_locale::CalendarLocale;

    fn plot() -> Bounds<Pixels> {
        Bounds::new(point(px(40.0), px(10.0)), size(px(300.0), px(200.0)))
    }

    fn near(one: Pixels, other: Pixels) -> bool {
        (one - other).abs() < px(0.01)
    }

    #[test]
    fn the_scale_has_zero_among_its_ticks() {
        let ticks =
            |data: &[f32]| Scale::of(&[ChartSeries::new("a", "A", data.to_vec())], false).ticks;
        assert_eq!(ticks(&[32.0, 74.0]), [0.0, 25.0, 50.0, 75.0]);
        assert_eq!(ticks(&[-20.0, 40.0]), [-20.0, 0.0, 20.0, 40.0]);
        assert_eq!(ticks(&[-8.0, -3.0]), [-10.0, -5.0, 0.0]);
        assert_eq!(ticks(&[0.0]), [0.0, 1.0]);
        assert_eq!(ticks(&[f32::NAN]), [0.0, 1.0]);
    }

    // behavior: Chart.showsCloseValues
    #[test]
    fn a_line_of_close_values_is_drawn_over_them_and_not_from_zero() {
        let of = |data: &[f32], line| Scale::of(&[ChartSeries::new("a", "A", data.to_vec())], line);
        let close = [98.2, 98.6, 99.1, 98.9];
        assert_eq!(of(&close, true).ticks, [98.0, 98.5, 99.0, 99.5]);
        assert!(!of(&close, true).holds_zero());
        for (data, line) in [
            (&close[..], false),
            (&[60.0, 100.0], true),
            (&[7.0, 7.0], true),
        ] {
            assert!(of(data, line).holds_zero(), "{data:?}");
        }
        // Two decimals are what the labels have.
        assert_eq!(of(&[98.2, 98.201], true).ticks.len(), 2);
    }

    #[test]
    fn bars_start_at_zero_and_go_either_way() {
        let series = [
            ChartSeries::new("a", "A", [10.0, -10.0, 0.0]),
            ChartSeries::new("b", "B", [5.0, f32::NAN, 5.0]),
        ];
        let scale = Scale::of(&series, false);
        let zero = scale.y(0.0, plot());
        let bars = bars(&series, 3, &scale, plot(), false);
        // Zero and what is no number have none.
        assert_eq!(bars.len(), 4);
        assert!(near(bars[0].1.bottom(), zero) && near(bars[0].1.top(), px(10.0)));
        assert!(near(bars[1].1.top(), zero) && near(bars[1].1.bottom(), px(210.0)));
        // The middle of the group is that of its place, where the label is.
        let (first, second) = (bars[0].1, bars[2].1);
        assert!(near(
            (first.left() + second.right()) / 2.0,
            place_x(0, 3, plot(), false)
        ));
    }

    #[test]
    fn right_to_left_the_places_count_from_the_right() {
        assert_eq!(place_x(0, 3, plot(), false), px(90.0));
        assert_eq!(place_x(0, 3, plot(), true), px(290.0));
        let series = [
            ChartSeries::new("a", "A", [1.0]),
            ChartSeries::new("b", "B", [1.0]),
        ];
        let bars = bars(&series, 1, &Scale::of(&series, false), plot(), true);
        assert!(bars[0].1.left() > bars[1].1.left());
    }

    #[test]
    fn what_is_no_number_leaves_a_gap() {
        let data = [1.0, 2.0, f32::NAN, 3.0];
        let scale = Scale::of(&[ChartSeries::new("a", "A", data)], false);
        let runs = runs(&data, 4, &scale, plot(), false);
        assert_eq!(runs.iter().map(Vec::len).collect::<Vec<_>>(), [2, 1]);
        assert_eq!(runs[1][0].x, place_x(3, 4, plot(), false));
    }

    #[test]
    fn a_series_has_the_color_it_asks_for() {
        assert_eq!(color_of(None, 0), 0);
        assert_eq!(color_of(None, 7), 1);
        assert_eq!(color_of(Some(1), 4), 0);
        assert_eq!(color_of(Some(6), 0), 5);
        assert_eq!(color_of(Some(8), 0), 1);
    }

    #[test]
    fn labels_that_would_run_together_are_left_out() {
        assert_eq!(label_every(px(40.0), 6, px(300.0)), 1);
        assert_eq!(label_every(px(60.0), 6, px(300.0)), 2);
        assert_eq!(label_every(px(600.0), 6, px(300.0)), 6);
        assert_eq!(label_every(px(10.0), 0, px(300.0)), 1);
    }

    #[test]
    fn numbers_are_written_as_the_language_writes_them() {
        let write = |value, tag| write_number(value, CalendarLocale::from_tag(tag));
        assert_eq!(write(1_234_567.891, "en-US"), "1,234,567.89");
        assert_eq!(write(-1234.5, "de-DE"), "-1.234,5");
        assert_eq!(write(12.0, "en-US"), "12");
        assert_eq!(write(-0.001, "en-US"), "0");
    }

    #[test]
    fn every_value_is_told_with_its_series_and_category() {
        let series = [
            ChartSeries::new("a", "Revenue", [1.0, f32::NAN, 3.0]),
            ChartSeries::new("b", "Costs", [-4.0]),
        ];
        assert_eq!(
            describe(&series, &["Jan".into(), "Feb".into()], |value| value
                .to_string()),
            "Revenue: Jan 1, 3 3. Costs: Jan -4"
        );
    }
}
