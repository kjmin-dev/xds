//! Displays a key metric with label, formatted value, optional delta badge, description, and sparkline.

use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, IntoElement, ParentElement as _, Refineable as _, RenderOnce, SharedString,
    StyleRefinement, Styled, Window, div, px,
};

use crate::DirectionalExt as _;
use crate::Sparkline;
use crate::SparklineTone;
use crate::SparklineVariant;
use crate::TypographyExt as _;
use crate::color;
use crate::direction;
use crate::labels;
use crate::palette;
use crate::theme;

/// Semantic tone of a [`StatCard`] delta indicator.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum StatCardDeltaTone {
    #[default]
    Neutral,
    Success,
    Danger,
}

#[derive(IntoElement)]
pub struct StatCard {
    label: SharedString,
    value: SharedString,
    delta: Option<SharedString>,
    delta_tone: StatCardDeltaTone,
    description: Option<SharedString>,
    sparkline: Option<Vec<f32>>,
    style: StyleRefinement,
}

impl StatCard {
    pub fn new(label: impl Into<SharedString>, value: impl Into<SharedString>) -> Self {
        Self {
            label: label.into(),
            value: value.into(),
            delta: None,
            delta_tone: StatCardDeltaTone::Neutral,
            description: None,
            sparkline: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn delta(mut self, delta: impl Into<SharedString>) -> Self {
        self.delta = Some(delta.into());
        self
    }

    pub const fn delta_tone(mut self, tone: StatCardDeltaTone) -> Self {
        self.delta_tone = tone;
        self
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    pub fn sparkline(mut self, data: impl IntoIterator<Item = f32>) -> Self {
        self.sparkline = Some(data.into_iter().collect());
        self
    }
}

impl Styled for StatCard {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for StatCard {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let colors = palette(cx);
        let dir = direction(cx);

        let (delta_bg, delta_fg, spark_tone) = match self.delta_tone {
            StatCardDeltaTone::Neutral => (
                colors.badge_neutral_background,
                colors.badge_neutral_text,
                SparklineTone::Accent,
            ),
            StatCardDeltaTone::Success => (
                colors.badge_success_background,
                colors.badge_success_text,
                SparklineTone::Success,
            ),
            StatCardDeltaTone::Danger => (
                colors.badge_danger_background,
                colors.badge_danger_text,
                SparklineTone::Danger,
            ),
        };

        let spark_label = labels(cx).trend.replace("{name}", &self.label);

        let mut root = div()
            .flex()
            .flex_col()
            .gap(px(t.space.s2))
            .p(px(t.space.s4))
            .rounded(px(t.radius.lg))
            .bg(color(colors.background_surface))
            .border_1()
            .border_color(color(colors.border_default))
            .child(
                div()
                    .flex()
                    .flex_row_in(dir)
                    .items_center()
                    .justify_between()
                    .gap(px(t.space.s2))
                    .child(
                        div()
                            .typography(t.typography.detail)
                            .text_color(color(colors.text_secondary))
                            .child(self.label),
                    )
                    .when_some(self.delta, |el, delta| {
                        el.child(
                            div()
                                .px(px(t.space.s2))
                                .py(px(2.0))
                                .rounded(px(t.radius.full))
                                .bg(color(delta_bg))
                                .typography(t.typography.detail)
                                .text_color(color(delta_fg))
                                .child(delta),
                        )
                    }),
            )
            .child(
                div()
                    .flex()
                    .flex_row_in(dir)
                    .items_end()
                    .justify_between()
                    .gap(px(t.space.s3))
                    .child(
                        div()
                            .typography(t.typography.title)
                            .text_color(color(colors.text_primary))
                            .child(self.value),
                    )
                    .when_some(self.sparkline, |el, data| {
                        el.child(
                            Sparkline::new(data, spark_label)
                                .variant(SparklineVariant::Line)
                                .tone(spark_tone),
                        )
                    }),
            )
            .when_some(self.description, |el, desc| {
                el.child(
                    div()
                        .typography(t.typography.detail)
                        .text_color(color(colors.text_secondary))
                        .child(desc),
                )
            });

        root.style().refine(&self.style);
        root
    }
}
