//! Reads charts off the window: where their bars and labels are, and what is said of them.

use acme_ui::{Chart, ChartSeries, ChartVariant, Direction};
use gpui_kit::accesskit::Role;
use gpui_kit::{
    AnyWindowHandle, AppContext as _, Context, IntoElement, ParentElement as _, Render,
    Styled as _, Window, div, px,
};

use super::{Harness, all_nodes};

const WIDTH: f32 = 600.0;
const HEIGHT: f32 = 300.0;

struct ChartView(fn() -> Chart);

impl Render for ChartView {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        div()
            .size_full()
            .child(div().w(px(WIDTH)).child((self.0)().height(HEIGHT)))
    }
}

fn open(harness: &mut Harness, draw: fn() -> Chart) -> AnyWindowHandle {
    let (window, _) = harness.open(|_, cx| cx.new(|_| ChartView(draw)));
    harness.settle(window, 3);
    window
}

/// The chart as it is drawn, and how many pixels a point has.
struct Picture {
    image: image::RgbaImage,
    scale: f32,
}

impl Picture {
    fn of(harness: &mut Harness, window: AnyWindowHandle) -> Self {
        let scale = harness
            .cx
            .update_window(window, |_, window, _| window.scale_factor())
            .expect("window is open");
        let image = harness
            .cx
            .capture_screenshot(window)
            .expect("the window is drawn");
        Self { image, scale }
    }

    fn at(&self, x: f32, y: f32) -> [u8; 3] {
        let color = self
            .image
            .get_pixel((x * self.scale) as u32, (y * self.scale) as u32);
        [color[0], color[1], color[2]]
    }

    /// The stretches of the points from 0 to `length` that `drawn` holds for, those at most
    /// `apart` from each other taken as one.
    fn stretches(&self, length: f32, apart: f32, drawn: impl Fn(f32) -> bool) -> Vec<(f32, f32)> {
        let step = 1.0 / self.scale;
        let mut stretches: Vec<(f32, f32)> = Vec::new();
        for index in 0..(length / step) as usize {
            let at = index as f32 * step;
            if !drawn(at) {
                continue;
            }
            match stretches.last_mut() {
                Some((_, end)) if at - *end <= apart => *end = at + step,
                _ => stretches.push((at, at + step)),
            }
        }
        stretches
    }

    /// The columns with a pixel of `color` between two heights.
    fn columns(&self, color: [u8; 3], top: f32, bottom: f32, apart: f32) -> Vec<(f32, f32)> {
        let rows = ((bottom - top) * self.scale) as usize;
        self.stretches(WIDTH, apart, |x| {
            (0..rows).any(|row| self.at(x, top + row as f32 / self.scale) == color)
        })
    }

    /// The columns with anything drawn in the last line of the chart, its category labels.
    fn labels(&self) -> Vec<(f32, f32)> {
        let background = self.at(WIDTH - 1.0, HEIGHT - 1.0);
        self.stretches(WIDTH, 12.0, |x| {
            (0..(14.0 * self.scale) as usize)
                .any(|row| self.at(x, HEIGHT - 15.0 + row as f32 / self.scale) != background)
        })
    }
}

const fn rgb(color: acme_ui::tokens::Color) -> [u8; 3] {
    [color.r, color.g, color.b]
}

const fn middle((start, end): (f32, f32)) -> f32 {
    f32::midpoint(start, end)
}

fn colors(harness: &mut Harness) -> [[u8; 3]; 2] {
    harness.cx.update(|cx| {
        let palette = acme_ui::palette(cx);
        [rgb(palette.chart_1), rgb(palette.chart_2)]
    })
}

fn check_labels(harness: &mut Harness) {
    // behavior: Chart.alignsLabels
    let [first, second] = colors(harness);
    let bars = || {
        Chart::new(
            "Traffic",
            [
                ChartSeries::new("a", "A", [8.0, 8.0, 8.0]),
                ChartSeries::new("b", "B", [8.0, 8.0, 8.0]),
            ],
        )
        .variant(ChartVariant::Bar)
        .categories(["The first", "Second", "III"])
        .show_legend(false)
    };
    for rtl in [false, true] {
        harness.cx.update(|cx| {
            let direction = if rtl { Direction::Rtl } else { Direction::Ltr };
            acme_ui::set_direction(direction, cx);
        });
        let window = open(harness, bars);
        let picture = Picture::of(harness, window);
        let ones = picture.columns(first, 200.0, 240.0, 0.0);
        let others = picture.columns(second, 200.0, 240.0, 0.0);
        let labels = picture.labels();
        assert_eq!((ones.len(), others.len(), labels.len()), (3, 3, 3), "{rtl}");
        let width = |(start, end): (f32, f32)| end - start;
        assert_eq!(
            width(labels[0]) > width(labels[2]),
            !rtl,
            "each label is at its own place: {labels:?}"
        );
        for place in 0..3 {
            let (one, other) = (ones[place], others[place]);
            assert_eq!(one.0 < other.0, !rtl, "the first series comes first");
            let group = (one.0.min(other.0), one.1.max(other.1));
            assert!(
                (middle(group) - middle(labels[place])).abs() <= 2.0,
                "the label {:?} is under the middle of {group:?}",
                labels[place]
            );
        }
        harness.close(window);
    }
    harness
        .cx
        .update(|cx| acme_ui::set_direction(Direction::Ltr, cx));

    // The peak of a line is over the label of its place.
    let window = open(harness, || {
        Chart::new(
            "Traffic",
            [ChartSeries::new("a", "A", [0.0, 9.0, 0.0, 0.0])],
        )
        .categories(["One", "Second", "III", "Four"])
        .show_legend(false)
    });
    let picture = Picture::of(harness, window);
    let peak = (0..HEIGHT as usize)
        .map(|y| picture.columns(first, y as f32, y as f32 + 1.0, 4.0))
        .find(|columns| !columns.is_empty())
        .expect("the line is drawn");
    assert!((middle(peak[0]) - middle(picture.labels()[1])).abs() <= 2.0);
    harness.close(window);
}

fn check_zero(harness: &mut Harness) {
    // behavior: Chart.drawsFromZero
    let [color, _] = colors(harness);
    let window = open(harness, || {
        Chart::new(
            "Change",
            [ChartSeries::new("a", "A", [6.0, -6.0, 0.0, 3.0])],
        )
        .variant(ChartVariant::Bar)
        .categories(["One", "Second", "III", "Four"])
        .show_legend(false)
    });
    let picture = Picture::of(harness, window);
    let bars = picture.columns(color, 0.0, HEIGHT, 0.0);
    assert_eq!(bars.len(), 3, "zero draws nothing: {bars:?}");
    let rows = |bar: (f32, f32)| {
        let stretches = picture.stretches(HEIGHT, 0.0, |y| picture.at(middle(bar), y) == color);
        assert_eq!(stretches.len(), 1);
        stretches[0]
    };
    let (up, down, half) = (rows(bars[0]), rows(bars[1]), rows(bars[2]));
    // They meet at the line of zero, a point thick.
    assert!((up.1 - down.0).abs() <= 2.0, "{up:?} and {down:?}");
    assert!((half.1 - up.1).abs() <= 1.0);
    let (high, low, middle) = (up.1 - up.0, down.1 - down.0, half.1 - half.0);
    assert!((high - low).abs() <= 2.0 && (middle * 2.0 - high).abs() <= 3.0);
    harness.close(window);

    // An area of a loss lies under zero.
    let window = open(harness, || {
        Chart::new(
            "Change",
            [ChartSeries::new("a", "A", [4.0, 4.0, -4.0, -4.0])],
        )
        .variant(ChartVariant::Area)
        .show_axis(false)
        .show_grid(false)
        .show_legend(false)
    });
    let picture = Picture::of(harness, window);
    let empty = picture.at(WIDTH - 1.0, HEIGHT / 4.0);
    let (left, right) = (WIDTH * 0.25, WIDTH * 0.75);
    let (over, under) = (HEIGHT * 0.45, HEIGHT * 0.55);
    assert_ne!(picture.at(left, over), empty);
    assert_eq!(picture.at(left, under), empty);
    assert_eq!(picture.at(right, over), empty);
    assert_ne!(picture.at(right, under), empty);
    harness.close(window);
}

fn check_values(harness: &mut Harness) {
    // behavior: Chart.readsValues
    let window = open(harness, || {
        Chart::new(
            "Change",
            [
                ChartSeries::new("a", "Revenue", [12.0, -6.0]),
                ChartSeries::new("b", "Costs", [0.0, 3.0]).color_index(4),
            ],
        )
        .categories(["Jan", "Feb"])
    });
    let tree = harness.tree(window);
    let nodes = all_nodes(&tree);
    let charts: Vec<_> = nodes
        .iter()
        .filter(|node| node.role() == Role::Image)
        .collect();
    assert_eq!(charts.len(), 1, "it is one graphic");
    assert_eq!(charts[0].label().as_deref(), Some("Change"));
    assert_eq!(
        charts[0].data().description(),
        Some("Revenue: Jan 12, Feb -6. Costs: Jan 0, Feb 3")
    );
    drop(nodes);
    drop(tree);
    harness.close(window);
}

pub fn check(harness: &mut Harness) {
    check_labels(harness);
    check_zero(harness);
    check_values(harness);
}
