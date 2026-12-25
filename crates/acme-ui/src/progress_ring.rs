//! A determinate circular progress indicator, from 0 to 1, for uploads, downloads and timers.

use std::f32::consts::{FRAC_PI_2, PI, TAU};
use std::panic::Location;
use std::sync::Arc;

use acme_tokens as tokens;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, Bounds, FontFeatures, InteractiveElement as _, IntoElement, ParentElement as _,
    PathBuilder, Pixels, Point, Refineable as _, RenderOnce, Role, SharedString,
    StatefulInteractiveElement as _, StyleRefinement, Styled, Window, canvas, div, fill, point, px,
    size,
};

use crate::a11y::caller_id;
use crate::defaults::defaults;
use crate::direction::DirectionalExt as _;
use crate::direction::direction;
use crate::theme::TypographyExt as _;
use crate::theme::color;
use crate::theme::palette;
use crate::theme::theme;

/// Ring diameter tokens for [`ProgressRing`].
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum ProgressRingSize {
    Sm,
    #[default]
    Md,
    Lg,
}

impl ProgressRingSize {
    pub const fn diameter(self, t: &tokens::Theme) -> f32 {
        match self {
            Self::Sm => t.pointer.progress_ring_sm,
            Self::Md => t.pointer.progress_ring_md,
            Self::Lg => t.pointer.progress_ring_lg,
        }
    }

    pub const fn stroke_width(self) -> f32 {
        match self {
            Self::Sm => 3.0,
            Self::Md => 4.0,
            Self::Lg => 5.0,
        }
    }
}

/// Clamps a progress fraction into `0.0..=1.0`, treating non-finite values as `0.0`.
const fn clamp_progress(value: f32) -> f32 {
    if value.is_finite() {
        value.clamp(0.0, 1.0)
    } else {
        0.0
    }
}

/// Whole percentage from `0` to `100` for a `0.0..=1.0` progress fraction.
fn progress_percent(value: f32) -> u32 {
    (clamp_progress(value) * 100.0).round() as u32
}

/// Builds a closed circular stroke path centered at `center` with `radius` and `stroke` width.
fn build_circle_path(
    center: Point<Pixels>,
    radius: f32,
    stroke: f32,
) -> Option<gpui_kit::Path<Pixels>> {
    if radius <= 0.0 {
        return None;
    }
    let r = px(radius);
    let mut builder = PathBuilder::stroke(px(stroke));
    builder.move_to(point(center.x, center.y - r));
    builder.arc_to(
        point(r, r),
        px(0.0),
        false,
        true,
        point(center.x, center.y + r),
    );
    builder.arc_to(
        point(r, r),
        px(0.0),
        false,
        true,
        point(center.x, center.y - r),
    );
    builder.close();
    builder.build().ok()
}

/// A determinate circular progress indicator from 0 to 1.
///
/// Its size is `.ring_size`, or else the registered [`Defaults`](crate::Defaults), or else `Md`.
/// When `.show_value(true)` is set, the rounded percentage is drawn centered inside `Md` and `Lg`
/// rings and beside `Sm` rings without being announced twice.
#[derive(IntoElement)]
pub struct ProgressRing {
    style: StyleRefinement,
    label: SharedString,
    value: f32,
    size: Option<ProgressRingSize>,
    show_value: bool,
    caller: &'static Location<'static>,
}

impl ProgressRing {
    /// `label` names what is progressing for assistive technology; `value` is clamped to `0.0..=1.0`.
    #[track_caller]
    pub fn new(label: impl Into<SharedString>, value: f32) -> Self {
        Self {
            style: StyleRefinement::default(),
            label: label.into(),
            value,
            size: None,
            show_value: false,
            caller: Location::caller(),
        }
    }

    /// Named apart from `Styled::size`, which sets a width and a height.
    pub const fn ring_size(mut self, size: ProgressRingSize) -> Self {
        self.size = Some(size);
        self
    }

    /// Draws the rounded percentage inside `Md`/`Lg` rings or beside `Sm` rings.
    pub const fn show_value(mut self, show_value: bool) -> Self {
        self.show_value = show_value;
        self
    }
}

impl Styled for ProgressRing {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for ProgressRing {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let dir = direction(cx);
        let c = palette(cx);
        let ring_size = self
            .size
            .or_else(|| defaults(cx).progress_ring.size)
            .unwrap_or_default();
        let clamped = clamp_progress(self.value);
        let percent = progress_percent(self.value);
        let diameter = ring_size.diameter(t);
        let stroke = ring_size.stroke_width();
        let track_color = color(c.progress_track);
        let fill_color = color(c.progress_fill);

        let ring_canvas = canvas(
            |_, _, _| {},
            move |bounds, (), window, _| {
                let side = f32::from(bounds.size.width.min(bounds.size.height));
                let radius = ((side - stroke) / 2.0).max(0.0);
                if radius <= 0.0 {
                    return;
                }
                let center = point(
                    bounds.origin.x + bounds.size.width / 2.0,
                    bounds.origin.y + bounds.size.height / 2.0,
                );
                if let Some(track) = build_circle_path(center, radius, stroke) {
                    window.paint_path(track, track_color);
                }
                if clamped <= 0.0 {
                    return;
                }
                if clamped >= 1.0 - 1e-3 {
                    if let Some(full) = build_circle_path(center, radius, stroke) {
                        window.paint_path(full, fill_color);
                    }
                    return;
                }
                let sweep = clamped * TAU;
                let start_angle = -FRAC_PI_2;
                let end_angle = start_angle + sweep;
                let start_pt = point(
                    center.x + px(radius * start_angle.cos()),
                    center.y + px(radius * start_angle.sin()),
                );
                let end_pt = point(
                    center.x + px(radius * end_angle.cos()),
                    center.y + px(radius * end_angle.sin()),
                );
                if sweep >= 1e-3 {
                    let mut arc = PathBuilder::stroke(px(stroke));
                    arc.move_to(start_pt);
                    arc.arc_to(
                        point(px(radius), px(radius)),
                        px(0.0),
                        sweep > PI,
                        true,
                        end_pt,
                    );
                    if let Ok(path) = arc.build() {
                        window.paint_path(path, fill_color);
                    }
                }
                // Rounded caps at both ends of an open arc.
                let cap_size = size(px(stroke), px(stroke));
                let cap_radius = px(stroke / 2.0);
                window.paint_quad(
                    fill(Bounds::centered_at(start_pt, cap_size), fill_color)
                        .corner_radii(cap_radius),
                );
                window.paint_quad(
                    fill(Bounds::centered_at(end_pt, cap_size), fill_color)
                        .corner_radii(cap_radius),
                );
            },
        )
        .size_full();

        let value_style = match ring_size {
            ProgressRingSize::Sm | ProgressRingSize::Md => t.typography.footnote,
            ProgressRingSize::Lg => t.typography.label,
        };
        let percent_label: SharedString = format!("{percent}%").into();
        let make_value_label = || {
            div()
                .typography(value_style)
                .text_color(color(c.text_primary))
                .whitespace_nowrap()
                .font_features(FontFeatures(Arc::new(vec![("tnum".into(), 1)])))
                .child(percent_label.clone())
        };

        let inline_value =
            (self.show_value && ring_size == ProgressRingSize::Sm).then(&make_value_label);
        let centered_value = (self.show_value && ring_size != ProgressRingSize::Sm).then(|| {
            div()
                .absolute()
                .inset_0()
                .flex()
                .items_center()
                .justify_center()
                .child(make_value_label())
        });

        let ring_box = div()
            .relative()
            .flex_none()
            .size(px(diameter))
            .child(ring_canvas)
            .children(centered_value);

        let mut root = div()
            .id(caller_id(self.caller, window, cx))
            .role(Role::ProgressIndicator)
            .aria_label(self.label)
            .aria_min_numeric_value(0.0)
            .aria_max_numeric_value(100.0)
            .aria_numeric_value(f64::from(percent))
            .flex()
            .flex_row_in(dir)
            .flex_none()
            .items_center()
            .when(inline_value.is_some(), |root| root.gap(px(t.space.s2)))
            .child(ring_box)
            .children(inline_value);
        root.style().refine(&self.style);
        root
    }
}

#[cfg(test)]
mod tests {
    use super::{ProgressRingSize, clamp_progress, progress_percent};

    #[test]
    fn progress_values_clamp_and_round_safely() {
        assert_eq!(clamp_progress(-0.5), 0.0);
        assert_eq!(clamp_progress(0.0), 0.0);
        assert_eq!(clamp_progress(0.65), 0.65);
        assert_eq!(clamp_progress(1.5), 1.0);
        assert_eq!(clamp_progress(f32::NAN), 0.0);
        assert_eq!(clamp_progress(f32::INFINITY), 0.0);
        assert_eq!(clamp_progress(f32::NEG_INFINITY), 0.0);

        assert_eq!(progress_percent(-0.2), 0);
        assert_eq!(progress_percent(0.0), 0);
        assert_eq!(progress_percent(0.354), 35);
        assert_eq!(progress_percent(0.356), 36);
        assert_eq!(progress_percent(1.0), 100);
        assert_eq!(progress_percent(1.4), 100);
        assert_eq!(progress_percent(f32::NAN), 0);
    }

    #[test]
    fn ring_sizes_use_expected_stroke_widths() {
        assert_eq!(ProgressRingSize::default(), ProgressRingSize::Md);
        assert_eq!(ProgressRingSize::Sm.stroke_width(), 3.0);
        assert_eq!(ProgressRingSize::Md.stroke_width(), 4.0);
        assert_eq!(ProgressRingSize::Lg.stroke_width(), 5.0);
    }
}
