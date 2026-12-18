//! Compact inline trend visualization (line or bar) without axes, designed for stat cards and tables.

use std::panic::Location;

use gpui_kit::{
    App, InteractiveElement as _, IntoElement, ParentElement as _, PathBuilder, Refineable as _,
    RenderOnce, Role, SharedString, StatefulInteractiveElement as _, StyleRefinement, Styled,
    Window, canvas, div, point, px,
};

use crate::a11y::caller_id;
use crate::color;
use crate::defaults;
use crate::palette;
use crate::theme;

/// Visual style of a [`Sparkline`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum SparklineVariant {
    #[default]
    Line,
    Bar,
}

/// Stroke or fill color tone of a [`Sparkline`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum SparklineTone {
    #[default]
    Accent,
    Success,
    Danger,
    Neutral,
}

#[derive(IntoElement)]
pub struct Sparkline {
    data: Vec<f32>,
    label: SharedString,
    variant: Option<SparklineVariant>,
    tone: Option<SparklineTone>,
    width: f32,
    height: f32,
    style: StyleRefinement,
    caller: &'static Location<'static>,
}

impl Sparkline {
    #[track_caller]
    pub fn new(data: impl IntoIterator<Item = f32>, label: impl Into<SharedString>) -> Self {
        Self {
            data: data.into_iter().filter(|v| v.is_finite()).collect(),
            label: label.into(),
            variant: None,
            tone: None,
            width: 80.0,
            height: 24.0,
            style: StyleRefinement::default(),
            caller: Location::caller(),
        }
    }

    pub const fn variant(mut self, variant: SparklineVariant) -> Self {
        self.variant = Some(variant);
        self
    }

    pub const fn tone(mut self, tone: SparklineTone) -> Self {
        self.tone = Some(tone);
        self
    }

    pub const fn width(mut self, width: f32) -> Self {
        self.width = width;
        self
    }

    pub const fn height(mut self, height: f32) -> Self {
        self.height = height;
        self
    }
}

impl Styled for Sparkline {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for Sparkline {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let tokens = theme(cx);
        let colors = palette(cx);
        let spec = defaults(cx).sparkline;
        let variant = self.variant.or(spec.variant).unwrap_or_default();
        let tone = self.tone.or(spec.tone).unwrap_or_default();
        let spark_id = caller_id(self.caller, window, cx);

        let stroke_color = color(match tone {
            SparklineTone::Accent => colors.accent_default,
            SparklineTone::Success => colors.status_success,
            SparklineTone::Danger => colors.status_danger,
            SparklineTone::Neutral => colors.text_secondary,
        });

        let width = self.width.max(16.0);
        let height = self.height.max(8.0);
        let data = self.data;

        let mut root = div()
            .id(spark_id)
            .role(Role::Image)
            .aria_label(self.label)
            .w(px(width))
            .h(px(height))
            .flex()
            .items_end();

        if !data.is_empty() {
            let min = data.iter().copied().fold(f32::INFINITY, f32::min);
            let max = data.iter().copied().fold(f32::NEG_INFINITY, f32::max);
            let span = (max - min).max(f32::EPSILON);

            match variant {
                SparklineVariant::Bar => {
                    let count = data.len();
                    let gap = if count > 1 { 2.0 } else { 0.0 };
                    let mut bars = div()
                        .w_full()
                        .h_full()
                        .flex()
                        .flex_row()
                        .items_end()
                        .gap(px(gap));
                    for val in data {
                        let norm = if (max - min).abs() < f32::EPSILON {
                            0.5
                        } else {
                            ((val - min) / span).clamp(0.0, 1.0)
                        };
                        let bar_h = (norm * (height - 2.0)).max(2.0);
                        bars = bars.child(
                            div()
                                .flex_1()
                                .h(px(bar_h))
                                .rounded_t(px(tokens.radius.sm))
                                .bg(stroke_color),
                        );
                    }
                    root = root.child(bars);
                }
                SparklineVariant::Line => {
                    let line_canvas = canvas(
                        |_, _, _| {},
                        move |bounds, (), window, _| {
                            let pad = 2.0_f32;
                            let inner_w = (f32::from(bounds.size.width) - pad * 2.0).max(1.0);
                            let inner_h = (f32::from(bounds.size.height) - pad * 2.0).max(1.0);
                            let ox = f32::from(bounds.origin.x) + pad;
                            let oy = f32::from(bounds.origin.y) + pad;

                            let mut builder = PathBuilder::stroke(px(1.5));
                            let denom = (data.len().saturating_sub(1)).max(1) as f32;
                            for (index, &val) in data.iter().enumerate() {
                                let px_x = ox + (index as f32 / denom) * inner_w;
                                let norm = if (max - min).abs() < f32::EPSILON {
                                    0.5
                                } else {
                                    ((val - min) / span).clamp(0.0, 1.0)
                                };
                                let px_y = oy + (1.0 - norm) * inner_h;
                                let pt = point(px(px_x), px(px_y));
                                if index == 0 {
                                    builder.move_to(pt);
                                    if data.len() == 1 {
                                        builder.line_to(point(px(px_x + inner_w), px(px_y)));
                                    }
                                } else {
                                    builder.line_to(pt);
                                }
                            }
                            if let Ok(path) = builder.build() {
                                window.paint_path(path, stroke_color);
                            }
                        },
                    )
                    .size_full();
                    root = root.child(line_canvas);
                }
            }
        }

        root.style().refine(&self.style);
        root
    }
}
