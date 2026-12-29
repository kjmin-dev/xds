//! Where a [`Chart`](super::Chart) draws what: numbers only, so that a test can ask.

use super::ChartSeries;

/// How many colors a chart has before they come round again.
const COLORS: i64 = 6;

/// The color of a series, from 0: the one it asks for by its number from 1, or that of its
/// place among the others.
pub(super) fn color_index(asked: Option<f32>, place: usize) -> usize {
    let wanted = asked
        .filter(|asked| asked.is_finite())
        .map_or(place as i64, |asked| asked.round() as i64 - 1);
    wanted.rem_euclid(COLORS) as usize
}

/// The values a chart spans, and those its lines and labels are at.
#[derive(Debug, Clone, PartialEq)]
pub(super) struct Scale {
    pub min: f32,
    pub max: f32,
    pub ticks: Vec<f32>,
}

/// How far past a step a value may be for being a 32-bit number: 0.3 is a little more than 0.3.
const ROUNDING: f64 = 1e-3;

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

impl Scale {
    /// A scale that holds every value and zero, from which bars and areas start; a `line` that
    /// would look flat from zero is without it. Its ends and its ticks are whole steps from zero.
    pub(super) fn of(series: &[ChartSeries], line: bool) -> Self {
        let (mut low, mut high) = series
            .iter()
            .flat_map(|series| series.data.iter().copied())
            .filter(|value| value.is_finite())
            .fold((f64::INFINITY, f64::NEG_INFINITY), |(low, high), value| {
                (low.min(value.into()), high.max(value.into()))
            });
        if !line || !looks_flat_from_zero(low, high) {
            (low, high) = (low.min(0.0), high.max(0.0));
        }
        if low == high {
            return Self {
                min: 0.0,
                max: 1.0,
                ticks: vec![0.0, 1.0],
            };
        }
        let step = round_step((high - low) / 3.0);
        let first = (low / step + ROUNDING).floor() as i64;
        let last = (high / step - ROUNDING).ceil() as i64;
        // Each from its own multiple: added up, tenths would drift.
        let at = |n: i64| (n as f64 * step) as f32;
        Self {
            min: at(first),
            max: at(last),
            ticks: (first..=last).map(at).collect(),
        }
    }

    /// Whether zero is on it, and so the line the shapes stand on.
    pub(super) fn holds_zero(&self) -> bool {
        self.min <= 0.0 && self.max >= 0.0
    }
}

/// Where a chart draws its values: inside its labels.
#[derive(Debug, Clone, Copy, PartialEq)]
pub(super) struct Plot {
    pub left: f32,
    pub top: f32,
    pub width: f32,
    pub height: f32,
    /// The categories run from the right.
    pub rtl: bool,
}

impl Plot {
    pub(super) fn y(self, value: f32, scale: &Scale) -> f32 {
        self.top + (1.0 - (value - scale.min) / (scale.max - scale.min)) * self.height
    }

    /// The middle of a place along the axis, where its category's label, a line's point and the
    /// middle of its bars are.
    pub(super) fn x(self, index: usize, count: usize) -> f32 {
        let along = (index as f32 + 0.5) / count.max(1) as f32;
        self.left + self.width * if self.rtl { 1.0 - along } else { along }
    }
}

/// How many places a chart has along its axis.
pub(super) fn places(series: &[ChartSeries], categories: usize) -> usize {
    series
        .iter()
        .map(|series| series.data.len())
        .max()
        .unwrap_or(0)
        .max(categories)
}

/// The points of a line, in runs: a value that is no number leaves a gap in it.
pub(super) fn runs(data: &[f32], count: usize, scale: &Scale, plot: Plot) -> Vec<Vec<(f32, f32)>> {
    let mut runs = Vec::new();
    let mut run = Vec::new();
    for (index, &value) in data.iter().enumerate() {
        if value.is_finite() {
            run.push((plot.x(index, count), plot.y(value, scale)));
        } else if !run.is_empty() {
            runs.push(std::mem::take(&mut run));
        }
    }
    if !run.is_empty() {
        runs.push(run);
    }
    runs
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub(super) struct Bar {
    pub color: usize,
    pub left: f32,
    pub top: f32,
    pub width: f32,
    pub height: f32,
}

/// The bars of a chart, a group for each place with its middle where the place's is. A bar goes
/// from zero to its value, up or down. A zero has none, nor has a value that is no number.
pub(super) fn bars(series: &[ChartSeries], count: usize, scale: &Scale, plot: Plot) -> Vec<Bar> {
    let many = series.len() as f32;
    let place = plot.width / count.max(1) as f32;
    let gap = if series.len() > 1 {
        (place * 0.05).min(2.0)
    } else {
        0.0
    };
    let width = (place.mul_add(0.75, -gap * (many - 1.0)) / many.max(1.0)).max(0.0);
    let group = width.mul_add(many, gap * (many - 1.0));
    let zero = plot.y(0.0, scale);
    let mut bars = Vec::new();
    for (at, series) in series.iter().enumerate() {
        // The first series is the first its group is read from.
        let order = if plot.rtl {
            many - 1.0 - at as f32
        } else {
            at as f32
        };
        for (index, &value) in series.data.iter().enumerate() {
            if !value.is_finite() || value == 0.0 {
                continue;
            }
            let y = plot.y(value, scale);
            bars.push(Bar {
                color: color_index(series.color_index, at),
                left: plot.x(index, count) - group / 2.0 + order * (width + gap),
                top: y.min(zero),
                width,
                height: (y - zero).abs(),
            });
        }
    }
    bars
}

/// The shares of a pie: a slice has a size, so zero, a negative value and one that is no number
/// have none.
pub(super) fn shares(data: &[f32]) -> Vec<f32> {
    let sized: Vec<f32> = data
        .iter()
        .map(|&value| {
            if value.is_finite() {
                value.max(0.0)
            } else {
                0.0
            }
        })
        .collect();
    let total: f32 = sized.iter().sum();
    sized
        .into_iter()
        .map(|value| if total > 0.0 { value / total } else { 0.0 })
        .collect()
}

/// Of how many categories one is labelled, so that labels this wide do not run together.
pub(super) fn label_every(label: f32, count: usize, width: f32) -> usize {
    if count == 0 || width <= 0.0 {
        return 1;
    }
    ((label / (width / count as f32)).ceil() as usize).max(1)
}

#[cfg(test)]
mod tests {
    use super::*;

    const PLOT: Plot = Plot {
        left: 40.0,
        top: 0.0,
        width: 300.0,
        height: 100.0,
        rtl: false,
    };

    fn series(data: &[f32]) -> ChartSeries {
        ChartSeries::new("s", "Series", data.iter().copied())
    }

    #[test]
    fn the_scale_holds_zero_in_whole_steps() {
        assert_eq!(
            Scale::of(&[series(&[12.0, 88.0])], false).ticks,
            [0.0, 50.0, 100.0]
        );
        let crossing = Scale::of(&[series(&[-30.0, 60.0])], false);
        assert_eq!(crossing.ticks, [-50.0, 0.0, 50.0, 100.0]);
        assert_eq!((crossing.min, crossing.max), (-50.0, 100.0));
        assert_eq!(Scale::of(&[series(&[-3.0, -9.0])], false).max, 0.0);
        assert_eq!(
            Scale::of(&[series(&[0.1, 0.3])], false).ticks,
            [0.0, 0.1, 0.2, 0.3]
        );
        // Nothing to span: still a line at zero.
        assert_eq!(
            Scale::of(&[series(&[0.0, f32::NAN])], false).ticks,
            [0.0, 1.0]
        );
    }

    // behavior: Chart.showsCloseValues
    #[test]
    fn a_line_of_close_values_is_drawn_over_them_and_not_from_zero() {
        let close = [98.2, 98.6, 99.1, 98.9];
        let drawn = Scale::of(&[series(&close)], true);
        assert_eq!(drawn.ticks, [98.0, 98.5, 99.0, 99.5]);
        assert!(!drawn.holds_zero());
        assert!(Scale::of(&[series(&close)], false).holds_zero());
        for data in [[60.0, 100.0], [7.0, 7.0]] {
            assert!(Scale::of(&[series(&data)], true).holds_zero(), "{data:?}");
        }
        // Two decimals are what the labels have.
        assert_eq!(Scale::of(&[series(&[98.2, 98.201])], true).ticks.len(), 2);
    }

    // behavior: Chart.drawsFromZero
    #[test]
    fn bars_start_at_zero_go_down_below_it_and_a_zero_has_none() {
        let data = [series(&[50.0, 0.0, -50.0])];
        let scale = Scale::of(&data, false);
        assert_eq!((scale.min, scale.max), (-50.0, 50.0));
        let bars = bars(&data, 3, &scale, PLOT);
        assert_eq!(bars.len(), 2, "a zero draws nothing");
        assert_eq!((bars[0].top, bars[0].height), (0.0, 50.0));
        assert_eq!((bars[1].top, bars[1].height), (50.0, 50.0));
    }

    #[test]
    fn a_group_of_bars_is_around_the_middle_of_its_place() {
        let data = [series(&[1.0, 2.0]), series(&[2.0, 1.0])];
        let scale = Scale::of(&data, false);
        for rtl in [false, true] {
            let plot = Plot { rtl, ..PLOT };
            let bars = bars(&data, 2, &scale, plot);
            for index in 0..2 {
                let group = [bars[index], bars[index + 2]];
                let left = group.iter().map(|bar| bar.left).fold(f32::MAX, f32::min);
                let right = group
                    .iter()
                    .map(|bar| bar.left + bar.width)
                    .fold(f32::MIN, f32::max);
                let middle = f32::midpoint(left, right);
                assert!((middle - plot.x(index, 2)).abs() < 0.01, "{middle}");
            }
            // The first series comes first in the way the page is read.
            assert_eq!(bars[0].left < bars[2].left, !rtl);
        }
    }

    #[test]
    fn a_value_that_is_no_number_leaves_a_gap_in_its_place() {
        let data = [1.0, f32::NAN, 3.0, 4.0];
        let scale = Scale::of(&[series(&data)], false);
        let runs = runs(&data, 4, &scale, PLOT);
        assert_eq!(runs.iter().map(Vec::len).collect::<Vec<_>>(), [1, 2]);
        assert_eq!(runs[1][0].0, PLOT.x(2, 4));
    }

    #[test]
    fn a_series_has_the_color_it_asks_for() {
        assert_eq!(color_index(None, 1), 1);
        assert_eq!(color_index(Some(4.0), 1), 3);
        assert_eq!(color_index(Some(7.0), 1), 0);
        assert_eq!(color_index(Some(0.0), 1), 5);
        assert_eq!(color_index(None, 6), 0);
    }

    #[test]
    fn a_slice_has_a_size() {
        assert_eq!(shares(&[1.0, 0.0, -2.0, 3.0]), [0.25, 0.0, 0.0, 0.75]);
        assert_eq!(shares(&[0.0]), [0.0]);
    }

    #[test]
    fn labels_that_would_run_together_are_left_out() {
        assert_eq!(label_every(40.0, 5, 300.0), 1);
        assert_eq!(label_every(40.0, 12, 300.0), 2);
    }
}
