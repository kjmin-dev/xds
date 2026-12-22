//! Token-driven cross-platform data visualization supporting line, area, bar, pie, and donut charts.

use std::f32::consts::TAU;
use std::panic::Location;

use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, Hsla, InteractiveElement as _, IntoElement, ParentElement as _, PathBuilder,
    Refineable as _, RenderOnce, Role, SharedString, StatefulInteractiveElement as _,
    StyleRefinement, Styled, Window, canvas, div, point, px,
};

use crate::a11y::caller_id;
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
    pub name: SharedString,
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

/// Token-driven data visualization supporting line, area, bar, pie, and donut charts.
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
            height: 200.0,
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

fn series_palette(c: &acme_tokens::Colors) -> [Hsla; 6] {
    [
        color(c.chart_1),
        color(c.chart_2),
        color(c.chart_3),
        color(c.chart_4),
        color(c.chart_5),
        color(c.chart_6),
    ]
}

#[derive(Clone, Copy)]
struct PieWedge {
    cx: f32,
    cy: f32,
    outer_r: f32,
    inner_r: f32,
    start_angle: f32,
    end_angle: f32,
    fill: Hsla,
}

fn paint_pie_wedge(window: &mut Window, wedge: PieWedge) {
    let PieWedge {
        cx,
        cy,
        outer_r,
        inner_r,
        start_angle,
        end_angle,
        fill,
    } = wedge;
    let sweep = (end_angle - start_angle).abs();
    if sweep < 1e-4 {
        return;
    }
    #[expect(
        clippy::cast_possible_truncation,
        clippy::cast_sign_loss,
        reason = "small positive step count for arc tessellation"
    )]
    let steps = ((sweep / TAU) * 48.0).ceil().max(4.0) as usize;
    let mut builder = PathBuilder::fill();
    if inner_r > 0.5 {
        let p0 = point(
            px(cx + outer_r * start_angle.cos()),
            px(cy + outer_r * start_angle.sin()),
        );
        builder.move_to(p0);
        for step in 1..=steps {
            #[expect(clippy::cast_precision_loss, reason = "small arc step index")]
            let t = step as f32 / steps as f32;
            let angle = start_angle + (end_angle - start_angle) * t;
            builder.line_to(point(
                px(cx + outer_r * angle.cos()),
                px(cy + outer_r * angle.sin()),
            ));
        }
        for step in (0..=steps).rev() {
            #[expect(clippy::cast_precision_loss, reason = "small arc step index")]
            let t = step as f32 / steps as f32;
            let angle = start_angle + (end_angle - start_angle) * t;
            builder.line_to(point(
                px(cx + inner_r * angle.cos()),
                px(cy + inner_r * angle.sin()),
            ));
        }
        builder.close();
    } else {
        builder.move_to(point(px(cx), px(cy)));
        for step in 0..=steps {
            #[expect(clippy::cast_precision_loss, reason = "small arc step index")]
            let t = step as f32 / steps as f32;
            let angle = start_angle + (end_angle - start_angle) * t;
            builder.line_to(point(
                px(cx + outer_r * angle.cos()),
                px(cy + outer_r * angle.sin()),
            ));
        }
        builder.close();
    }
    if let Ok(path) = builder.build() {
        window.paint_path(path, fill);
    }
}

impl RenderOnce for Chart {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let spec = defaults(cx).chart;
        let variant = self.variant.or(spec.variant).unwrap_or_default();
        let chart_id = caller_id(self.caller, window, cx);
        let colors_pal = series_palette(c);
        let grid_color = color(c.chart_grid);
        let axis_color = color(c.chart_axis);
        let height = self.height.max(64.0);
        let is_radial = matches!(variant, ChartVariant::Pie | ChartVariant::Donut);

        let legend_items: Vec<(SharedString, Hsla)> = if is_radial && self.series.len() == 1 {
            let s = &self.series[0];
            s.data
                .iter()
                .enumerate()
                .map(|(i, _)| {
                    let name = self
                        .categories
                        .get(i)
                        .cloned()
                        .unwrap_or_else(|| format!("Slice {}", i + 1).into());
                    (name, colors_pal[i % colors_pal.len()])
                })
                .collect()
        } else {
            self.series
                .iter()
                .enumerate()
                .map(|(i, s)| (s.name.clone(), colors_pal[i % colors_pal.len()]))
                .collect()
        };

        let series_for_paint = self.series;
        let show_grid = self.show_grid;
        let show_axis = self.show_axis;

        let plot = canvas(
            |_, _, _| {},
            move |bounds, (), window, _| {
                let pad = 8.0_f32;
                let inner_w = (f32::from(bounds.size.width) - pad * 2.0).max(1.0);
                let inner_h = (f32::from(bounds.size.height) - pad * 2.0).max(1.0);
                let ox = f32::from(bounds.origin.x) + pad;
                let oy = f32::from(bounds.origin.y) + pad;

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
                        return;
                    }
                    let center_x = ox + inner_w * 0.5;
                    let center_y = oy + inner_h * 0.5;
                    let outer_r = (inner_w.min(inner_h) * 0.45).max(8.0);
                    let inner_r = if variant == ChartVariant::Donut {
                        outer_r * 0.58
                    } else {
                        0.0
                    };
                    let mut angle = -TAU * 0.25;
                    for (i, val) in values.into_iter().enumerate() {
                        let sweep = (val / total) * TAU;
                        paint_pie_wedge(
                            window,
                            PieWedge {
                                cx: center_x,
                                cy: center_y,
                                outer_r,
                                inner_r,
                                start_angle: angle,
                                end_angle: angle + sweep,
                                fill: colors_pal[i % colors_pal.len()],
                            },
                        );
                        angle += sweep;
                    }
                    return;
                }

                if show_grid {
                    for line_idx in 0..4 {
                        #[expect(clippy::cast_precision_loss, reason = "small grid index")]
                        let y = oy + (line_idx as f32 / 3.0) * inner_h;
                        let mut grid = PathBuilder::stroke(px(1.0));
                        grid.move_to(point(px(ox), px(y)));
                        grid.line_to(point(px(ox + inner_w), px(y)));
                        if let Ok(path) = grid.build() {
                            window.paint_path(path, grid_color);
                        }
                    }
                }

                if show_axis {
                    let mut axis = PathBuilder::stroke(px(1.0));
                    axis.move_to(point(px(ox), px(oy + inner_h)));
                    axis.line_to(point(px(ox + inner_w), px(oy + inner_h)));
                    if let Ok(path) = axis.build() {
                        window.paint_path(path, axis_color);
                    }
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
                    return;
                }

                match variant {
                    ChartVariant::Bar => {
                        let series_count = series_for_paint.len().max(1);
                        #[expect(clippy::cast_precision_loss, reason = "small bar counts")]
                        let group_w = inner_w / point_count as f32;
                        let group_pad = (group_w * 0.16).min(8.0);
                        #[expect(clippy::cast_precision_loss, reason = "small series count")]
                        let bar_w = ((group_w - group_pad * 2.0) / series_count as f32).max(2.0);
                        for (s_idx, s) in series_for_paint.iter().enumerate() {
                            let fill = colors_pal[s_idx % colors_pal.len()];
                            for (p_idx, &val) in s.data.iter().enumerate() {
                                let norm = (val.max(0.0) / max_val).clamp(0.0, 1.0);
                                let bar_h = (norm * inner_h).max(2.0);
                                #[expect(clippy::cast_precision_loss, reason = "small index")]
                                let x0 =
                                    ox + p_idx as f32 * group_w + group_pad + s_idx as f32 * bar_w;
                                let x1 = x0 + (bar_w - 2.0).max(1.0);
                                let y0 = oy + inner_h - bar_h;
                                let y1 = oy + inner_h;
                                let mut rect = PathBuilder::fill();
                                rect.move_to(point(px(x0), px(y0)));
                                rect.line_to(point(px(x1), px(y0)));
                                rect.line_to(point(px(x1), px(y1)));
                                rect.line_to(point(px(x0), px(y1)));
                                rect.close();
                                if let Ok(path) = rect.build() {
                                    window.paint_path(path, fill);
                                }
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
                            let stroke = colors_pal[s_idx % colors_pal.len()];
                            let mut pts = Vec::with_capacity(s.data.len());
                            for (p_idx, &val) in s.data.iter().enumerate() {
                                #[expect(clippy::cast_precision_loss, reason = "small index")]
                                let px_x = ox + (p_idx as f32 / denom) * inner_w;
                                let norm = (val.max(0.0) / max_val).clamp(0.0, 1.0);
                                let px_y = oy + (1.0 - norm) * inner_h;
                                pts.push(point(px(px_x), px(px_y)));
                            }
                            if variant == ChartVariant::Area && pts.len() >= 2 {
                                let mut area = PathBuilder::fill();
                                area.move_to(point(pts[0].x, px(oy + inner_h)));
                                for &pt in &pts {
                                    area.line_to(pt);
                                }
                                if let Some(&last) = pts.last() {
                                    area.line_to(point(last.x, px(oy + inner_h)));
                                }
                                area.close();
                                let mut fill = stroke;
                                fill.a = 0.22;
                                if let Ok(path) = area.build() {
                                    window.paint_path(path, fill);
                                }
                            }
                            let mut line = PathBuilder::stroke(px(2.0));
                            for (i, &pt) in pts.iter().enumerate() {
                                if i == 0 {
                                    line.move_to(pt);
                                    if pts.len() == 1 {
                                        line.line_to(point(px(ox + inner_w), pt.y));
                                    }
                                } else {
                                    line.line_to(pt);
                                }
                            }
                            if let Ok(path) = line.build() {
                                window.paint_path(path, stroke);
                            }
                        }
                    }
                    ChartVariant::Pie | ChartVariant::Donut => {}
                }
            },
        )
        .w_full()
        .h(px(height));

        let mut root = div()
            .id(chart_id)
            .role(Role::Image)
            .aria_label(self.label)
            .flex()
            .flex_col()
            .w_full()
            .gap(px(t.space.s2))
            .child(plot)
            .when(
                self.show_axis && !is_radial && !self.categories.is_empty(),
                |root| {
                    root.child(
                        div()
                            .flex()
                            .flex_row_in(dir)
                            .justify_between()
                            .w_full()
                            .px(px(t.space.s2))
                            .children(self.categories.into_iter().map(|cat| {
                                div()
                                    .typography(t.typography.detail)
                                    .text_color(color(c.text_secondary))
                                    .child(cat)
                            })),
                    )
                },
            )
            .when(self.show_legend && !legend_items.is_empty(), |root| {
                root.child(
                    div()
                        .flex()
                        .flex_row_in(dir)
                        .flex_wrap()
                        .items_center()
                        .gap(px(t.space.s3))
                        .children(legend_items.into_iter().map(|(name, swatch)| {
                            div()
                                .flex()
                                .flex_row_in(dir)
                                .items_center()
                                .gap(px(t.space.s1))
                                .child(
                                    div()
                                        .w(px(10.0))
                                        .h(px(10.0))
                                        .rounded(px(t.radius.sm))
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
