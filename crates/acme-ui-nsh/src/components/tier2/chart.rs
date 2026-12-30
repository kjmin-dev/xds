//! How a [`Chart`] is drawn: what `plot.rs` places on a canvas, and words around it.

use std::f32::consts::{FRAC_PI_2, TAU};
use std::rc::Rc;

use nsh_core::canvas::{LineCap, LineJoin};
use nsh_core::prelude::*;

use super::plot::{Plot, Scale, bars, color_index, label_every, places, runs, shares};
use super::{Chart, ChartSeries, ChartVariant};
use crate::a11y::apply_style;
use crate::defaults::defaults;
use crate::direction;
use crate::formats::{grouped, locale_tag};
use crate::theme::{TypographyExt as _, active_hsla, theme, token_color};

/// The width it is drawn in until its own is known.
const WIDTH: f32 = 320.0;
/// The width of a line, and of the line at zero.
const LINE: f32 = 2.0;
/// How much of an area's color shows.
const AREA_ALPHA: f32 = 0.2;
/// How much of a donut is its ring.
const RING: f32 = 0.45;

fn hsla(index: usize) -> Hsla {
    match index {
        0 => active_hsla(|c| c.chart_1),
        1 => active_hsla(|c| c.chart_2),
        2 => active_hsla(|c| c.chart_3),
        3 => active_hsla(|c| c.chart_4),
        4 => active_hsla(|c| c.chart_5),
        _ => active_hsla(|c| c.chart_6),
    }
}

fn swatch(index: usize) -> AdaptiveColor {
    match index {
        0 => token_color(|c| c.chart_1),
        1 => token_color(|c| c.chart_2),
        2 => token_color(|c| c.chart_3),
        3 => token_color(|c| c.chart_4),
        4 => token_color(|c| c.chart_5),
        _ => token_color(|c| c.chart_6),
    }
}

/// What a chart says: every value with its series and its category, a sentence for each category.
fn description(series: &[ChartSeries], places: &[SharedString], tag: &str) -> String {
    let mut said = String::new();
    for (index, place) in places.iter().enumerate() {
        if index > 0 {
            said.push_str("; ");
        }
        said.push_str(place);
        for (at, series) in series.iter().enumerate() {
            said.push_str(if at == 0 { ": " } else { ", " });
            said.push_str(&series.label);
            said.push(' ');
            match series.data.get(index).filter(|value| value.is_finite()) {
                Some(&value) => said.push_str(&grouped(value.into(), tag)),
                None => said.push('\u{2013}'),
            }
        }
    }
    said
}

/// About how wide the longest of `words` is, in characters of `size`.
fn width_of<'a>(words: impl IntoIterator<Item = &'a str>, size: f32) -> f32 {
    let longest = words.into_iter().map(|word| word.chars().count()).max();
    longest.unwrap_or(0) as f32 * size * 0.6
}

/// Everything the painter and the words around it go by.
struct Drawing {
    variant: ChartVariant,
    series: Vec<ChartSeries>,
    count: usize,
    scale: Scale,
    grid: bool,
    axis: bool,
    height: f32,
    /// The room for the values' own labels, and for those under the plot.
    gutter: f32,
    under: f32,
    over: f32,
    rtl: bool,
}

impl Drawing {
    fn plot(&self, width: f32) -> Plot {
        Plot {
            left: if self.rtl { 0.0 } else { self.gutter },
            top: self.over,
            width: (width - self.gutter).max(1.0),
            height: (self.height - self.over - self.under).max(1.0),
            rtl: self.rtl,
        }
    }

    fn paint(&self, width: f32) -> Painter {
        let p = Painter::new();
        match self.variant {
            ChartVariant::Pie | ChartVariant::Donut => self.slices(p, width),
            _ => self.values(p, width),
        }
    }

    fn slices(&self, mut p: Painter, width: f32) -> Painter {
        let Some(series) = self.series.first() else {
            return p;
        };
        let radius = (width.min(self.height) / 2.0 - LINE).max(1.0);
        let (at, thick) = if self.variant == ChartVariant::Donut {
            (radius * (1.0 - RING / 2.0), radius * RING)
        } else {
            (radius / 2.0, radius)
        };
        let first = color_index(series.color_index, 0);
        let mut from = -FRAC_PI_2;
        for (index, share) in shares(&series.data).into_iter().enumerate() {
            if share <= 0.0 {
                continue;
            }
            let to = from + share * TAU;
            p = p
                .stroke_color(hsla((first + index) % 6))
                .line_width(thick)
                .begin_path()
                .arc(width / 2.0, self.height / 2.0, at, from, to)
                .stroke();
            from = to;
        }
        p
    }

    fn values(&self, mut p: Painter, width: f32) -> Painter {
        let plot = self.plot(width);
        let across = |p: Painter, y: f32| {
            p.begin_path()
                .move_to(plot.left, y)
                .line_to(plot.left + plot.width, y)
                .stroke()
        };
        if self.grid {
            p = p
                .stroke_color(active_hsla(|c| c.chart_grid))
                .line_width(1.0);
            for &tick in self.scale.ticks.iter().filter(|tick| **tick != 0.0) {
                p = across(p, plot.y(tick, &self.scale));
            }
        }
        let zero = plot.y(0.0, &self.scale);
        if self.variant == ChartVariant::Bar {
            for bar in bars(&self.series, self.count, &self.scale, plot) {
                p = p
                    .fill_color(hsla(bar.color))
                    .fill_rect(bar.left, bar.top, bar.width, bar.height);
            }
        } else {
            for (at, series) in self.series.iter().enumerate() {
                let color = hsla(color_index(series.color_index, at));
                for run in runs(&series.data, self.count, &self.scale, plot) {
                    p = self.run(p, &run, zero, color);
                }
            }
        }
        if !self.scale.holds_zero() {
            return p;
        }
        // Over the bars that start at it.
        p = p
            .stroke_color(active_hsla(|c| c.chart_axis))
            .line_width(1.0);
        across(p, zero)
    }

    fn run(&self, mut p: Painter, run: &[(f32, f32)], zero: f32, color: Hsla) -> Painter {
        let (Some(first), Some(last)) = (run.first(), run.last()) else {
            return p;
        };
        if self.variant == ChartVariant::Area {
            p = p
                .fill_color(color.opacity(AREA_ALPHA))
                .begin_path()
                .move_to(first.0, zero);
            for &(x, y) in run {
                p = p.line_to(x, y);
            }
            p = p.line_to(last.0, zero).close_path().fill();
        }
        p = p
            .stroke_color(color)
            .line_width(LINE)
            .line_cap(LineCap::Round)
            .line_join(LineJoin::Round)
            .begin_path()
            .move_to(first.0, first.1);
        // One value alone is a line of no length, which its round ends make a dot.
        for &(x, y) in run.get(1..).filter(|rest| !rest.is_empty()).unwrap_or(run) {
            p = p.line_to(x, y);
        }
        p.stroke()
    }
}

impl IntoElement for Chart {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let variant = self
            .variant
            .or_else(|| defaults().chart.variant)
            .unwrap_or_default();
        let is_round = matches!(variant, ChartVariant::Pie | ChartVariant::Donut);
        let height = self.height.max(64.0);
        let tag = locale_tag(None);
        let mut series = self.series;
        if is_round {
            // A pie is of one series: the others have no place in it.
            series.truncate(1);
        }
        let count = places(&series, self.categories.len());
        // A place without a category is called by its number.
        let names: Vec<SharedString> = (0..count)
            .map(|index| {
                self.categories
                    .get(index)
                    .cloned()
                    .unwrap_or_else(|| (index + 1).to_string().into())
            })
            .collect();
        let said = description(&series, &names, &tag);

        let legend: Vec<(SharedString, usize)> = if is_round {
            let first = series
                .first()
                .map_or(0, |series| color_index(series.color_index, 0));
            names
                .iter()
                .enumerate()
                .map(|(index, name)| (name.clone(), (first + index) % 6))
                .collect()
        } else {
            series
                .iter()
                .enumerate()
                .map(|(at, series)| (series.label.clone(), color_index(series.color_index, at)))
                .collect()
        };

        let scale = Scale::of(&series, variant == ChartVariant::Line);
        let axis = self.show_axis && !is_round;
        let size = t.typography.footnote.size * font_scale();
        let line = t.typography.footnote.line_height_px() * font_scale();
        let ticks: Vec<(f32, String)> = scale
            .ticks
            .iter()
            .map(|&tick| (tick, grouped(tick.into(), &tag)))
            .collect();
        let gutter = if axis {
            width_of(ticks.iter().map(|(_, tick)| tick.as_str()), size) + t.space.s2
        } else {
            0.0
        };
        let drawing = Rc::new(Drawing {
            variant,
            series,
            count,
            scale,
            grid: self.show_grid,
            axis,
            height,
            gutter,
            under: if axis { line + t.space.s1 } else { LINE },
            // Half a line above the highest value, whose label is centered on it.
            over: if axis { line / 2.0 } else { LINE },
            rtl: direction().is_rtl(),
        });

        let width = signal(WIDTH);
        let painted = Rc::clone(&drawing);
        let mut graphic = view()
            .accessible(true)
            .role(AccessibilityRole::Image)
            .label(self.label)
            .accessibility_description(said)
            .relative()
            .w_full()
            .h(px(height))
            .on_layout(move |at: &Bounds<Points>| {
                if at.size.width.0 > 0.0 && width.get_untracked() != at.size.width.0 {
                    width.set(at.size.width.0);
                }
            })
            .child(
                canvas(move || painted.paint(width.get()))
                    .absolute()
                    .inset_0(),
            );
        if drawing.axis {
            graphic = graphic
                .children(values(&drawing, ticks, line))
                .child(categories(&drawing, self.categories, width, size));
        }

        let mut root = view()
            .flex_col()
            .w_full()
            .gap(px(t.space.s2))
            .child(graphic);
        if self.show_legend && !legend.is_empty() {
            root = root.child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .items_center()
                    .gap(px(t.space.s3))
                    .children(legend.into_iter().map(|(name, color)| {
                        view()
                            .flex_row()
                            .items_center()
                            .gap(px(t.space.s1))
                            .child(
                                view()
                                    .size(px(10.0))
                                    .rounded(px(t.radius.sm))
                                    .bg(swatch(color)),
                            )
                            .child(
                                text(name)
                                    .typography(t.typography.detail)
                                    .text_color(token_color(|c| c.text_secondary)),
                            )
                    })),
            );
        }
        apply_style(root, self.style).into_element()
    }
}

/// The values the lines are at, each centered on its own.
fn values(drawing: &Drawing, ticks: Vec<(f32, String)>, line: f32) -> Vec<AnyElement> {
    let t = theme();
    let plot = drawing.plot(WIDTH);
    ticks
        .into_iter()
        .map(|(tick, label)| {
            view()
                .absolute()
                .start(px(0.0))
                .w(px(drawing.gutter - t.space.s2))
                .top(px(plot.y(tick, &drawing.scale) - line / 2.0))
                .h(px(line))
                .items_end()
                .justify_center()
                .accessibility_elements_hidden(true)
                .child(
                    text(label)
                        .typography(t.typography.footnote)
                        .text_color(token_color(|c| c.text_secondary)),
                )
                .into_element()
        })
        .collect()
}

/// The names of the places, each centered on the middle of its own.
fn categories(
    drawing: &Rc<Drawing>,
    names: Vec<SharedString>,
    width: Signal<f32>,
    size: f32,
) -> AnyElement {
    let drawing = Rc::clone(drawing);
    let widest = width_of(names.iter().map(SharedString::as_str), size);
    dynamic(move || {
        let t = theme();
        let plot = drawing.plot(width.get());
        let count = drawing.count.max(1);
        let every = label_every(widest + t.space.s1, count, plot.width);
        let room = plot.width / count as f32 * every as f32;
        names
            .iter()
            .enumerate()
            .filter(|(index, _)| index % every == 0)
            .map(|(index, name)| {
                view()
                    .absolute()
                    .left(px(plot.x(index, count) - room / 2.0))
                    .w(px(room))
                    .bottom_0()
                    .items_center()
                    .accessibility_elements_hidden(true)
                    .child(
                        text(name.clone())
                            .truncate()
                            .typography(t.typography.footnote)
                            .text_color(token_color(|c| c.text_secondary)),
                    )
            })
            .collect::<Vec<_>>()
    })
    .into_element()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn it_says_every_value_with_its_series_and_category() {
        let series = [
            ChartSeries::new("r", "Revenue", [1200.0, f32::NAN]),
            ChartSeries::new("c", "Costs", [0.5, -30.0]),
        ];
        let places = ["Q1".into(), "Q2".into()];
        assert_eq!(
            description(&series, &places, "en-US"),
            "Q1: Revenue 1,200, Costs 0.5; Q2: Revenue \u{2013}, Costs -30"
        );
        assert_eq!(
            description(&series[1..], &places, "de-DE"),
            "Q1: Costs 0,5; Q2: Costs -30"
        );
    }
}
