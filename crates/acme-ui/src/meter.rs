//! Displays a scalar measurement within a known range with optional threshold coloring.

use std::panic::Location;

use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, InteractiveElement as _, IntoElement, ParentElement as _, Refineable as _, RenderOnce,
    Role, SharedString, StatefulInteractiveElement as _, StyleRefinement, Styled, Window, div, px,
    relative,
};

use crate::DirectionalExt as _;
use crate::TypographyExt as _;
use crate::a11y::caller_id;
use crate::color;
use crate::defaults;
use crate::direction;
use crate::palette;
use crate::theme;

/// Fill color tone of a [`Meter`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum MeterTone {
    #[default]
    Auto,
    Accent,
    Success,
    Warning,
    Danger,
}

#[derive(IntoElement)]
pub struct Meter {
    value: f32,
    label: SharedString,
    min: f32,
    max: f32,
    low: Option<f32>,
    high: Option<f32>,
    optimum: Option<f32>,
    value_label: Option<SharedString>,
    tone: Option<MeterTone>,
    style: StyleRefinement,
    caller: &'static Location<'static>,
}

impl Meter {
    #[track_caller]
    pub fn new(value: f32, label: impl Into<SharedString>) -> Self {
        Self {
            value,
            label: label.into(),
            min: 0.0,
            max: 100.0,
            low: None,
            high: None,
            optimum: None,
            value_label: None,
            tone: None,
            style: StyleRefinement::default(),
            caller: Location::caller(),
        }
    }

    pub const fn min(mut self, min: f32) -> Self {
        self.min = min;
        self
    }

    pub const fn max(mut self, max: f32) -> Self {
        self.max = max;
        self
    }

    pub const fn low(mut self, low: f32) -> Self {
        self.low = Some(low);
        self
    }

    pub const fn high(mut self, high: f32) -> Self {
        self.high = Some(high);
        self
    }

    pub const fn optimum(mut self, optimum: f32) -> Self {
        self.optimum = Some(optimum);
        self
    }

    pub fn value_label(mut self, value_label: impl Into<SharedString>) -> Self {
        self.value_label = Some(value_label.into());
        self
    }

    pub const fn tone(mut self, tone: MeterTone) -> Self {
        self.tone = Some(tone);
        self
    }
}

impl Styled for Meter {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

fn resolve_tone(
    value: f32,
    min: f32,
    max: f32,
    low: Option<f32>,
    high: Option<f32>,
    optimum: Option<f32>,
    tone: MeterTone,
) -> MeterTone {
    if tone != MeterTone::Auto {
        return tone;
    }
    if low.is_none() && high.is_none() {
        return MeterTone::Accent;
    }
    let clamped = value.clamp(min, max);
    let lo = low.unwrap_or(min);
    let hi = high.unwrap_or(max);
    let opt = optimum.unwrap_or_else(|| f32::midpoint(min, max));
    let region = |n: f32| -> i32 {
        if n < lo {
            0
        } else if n > hi {
            2
        } else {
            1
        }
    };
    match (region(clamped) - region(opt)).abs() {
        0 => MeterTone::Success,
        1 => MeterTone::Warning,
        _ => MeterTone::Danger,
    }
}

impl RenderOnce for Meter {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let colors = palette(cx);
        let dir = direction(cx);
        let meter_id = caller_id(self.caller, window, cx);
        let requested_tone = self
            .tone
            .or_else(|| defaults(cx).meter.tone)
            .unwrap_or_default();
        let resolved = resolve_tone(
            self.value,
            self.min,
            self.max,
            self.low,
            self.high,
            self.optimum,
            requested_tone,
        );

        let span = self.max - self.min;
        let fraction = if span.is_finite() && span > 0.0 {
            ((self.value.clamp(self.min, self.max) - self.min) / span).clamp(0.0, 1.0)
        } else {
            0.0
        };

        let fill_color = match resolved {
            MeterTone::Auto | MeterTone::Accent => colors.progress_fill,
            MeterTone::Success => colors.status_success,
            MeterTone::Warning => colors.status_warning,
            MeterTone::Danger => colors.status_danger,
        };

        let mut root = div()
            .flex()
            .flex_col()
            .gap(px(t.space.s1))
            .w_full()
            .child(
                div()
                    .flex()
                    .flex_row_in(dir)
                    .items_baseline()
                    .justify_between()
                    .gap(px(t.space.s2))
                    .child(
                        div()
                            .typography(t.typography.detail)
                            .text_color(color(colors.text_primary))
                            .child(self.label.clone()),
                    )
                    .when_some(self.value_label, |el, readout| {
                        el.child(
                            div()
                                .typography(t.typography.detail)
                                .text_color(color(colors.text_secondary))
                                .child(readout),
                        )
                    }),
            )
            .child(
                div()
                    .id(meter_id)
                    .role(Role::Meter)
                    .aria_label(self.label)
                    .aria_min_numeric_value(f64::from(self.min))
                    .aria_max_numeric_value(f64::from(self.max))
                    .aria_numeric_value(f64::from(self.value.clamp(self.min, self.max)))
                    .w_full()
                    .h(px(t.space.s2))
                    .rounded(px(t.radius.full))
                    .bg(color(colors.progress_track))
                    .overflow_hidden()
                    .child(
                        div()
                            .h_full()
                            .w(relative(fraction))
                            .rounded(px(t.radius.full))
                            .bg(color(fill_color)),
                    ),
            );

        root.style().refine(&self.style);
        root
    }
}
