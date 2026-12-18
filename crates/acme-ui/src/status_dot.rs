//! Compact semantic status indicator dot with optional pulse emphasis and accessible label.

use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, IntoElement, ParentElement as _, Refineable as _, RenderOnce, SharedString,
    StyleRefinement, Styled, Window, div, px,
};

use crate::DirectionalExt as _;
use crate::TypographyExt as _;
use crate::color;
use crate::defaults;
use crate::direction;
use crate::palette;
use crate::reduced_motion;
use crate::theme;

/// Semantic tone of a [`StatusDot`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum StatusDotTone {
    #[default]
    Neutral,
    Accent,
    Success,
    Warning,
    Danger,
}

/// Diameter of a [`StatusDot`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum StatusDotSize {
    Sm,
    #[default]
    Md,
    Lg,
}

#[derive(IntoElement)]
pub struct StatusDot {
    tone: Option<StatusDotTone>,
    size: Option<StatusDotSize>,
    pulse: bool,
    label: Option<SharedString>,
    style: StyleRefinement,
}

impl Default for StatusDot {
    fn default() -> Self {
        Self::new()
    }
}

impl StatusDot {
    pub fn new() -> Self {
        Self {
            tone: None,
            size: None,
            pulse: false,
            label: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn tone(mut self, tone: StatusDotTone) -> Self {
        self.tone = Some(tone);
        self
    }

    pub const fn size(mut self, size: StatusDotSize) -> Self {
        self.size = Some(size);
        self
    }

    pub const fn pulse(mut self, pulse: bool) -> Self {
        self.pulse = pulse;
        self
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }
}

impl Styled for StatusDot {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for StatusDot {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let colors = palette(cx);
        let dir = direction(cx);
        let d = defaults(cx).status_dot;
        let tone = self.tone.or(d.tone).unwrap_or_default();
        let size = self.size.or(d.size).unwrap_or_default();

        let (dot_color, halo_color) = match tone {
            StatusDotTone::Neutral => (colors.text_tertiary, colors.border_default),
            StatusDotTone::Accent => (colors.accent_default, colors.accent_subtle),
            StatusDotTone::Success => (colors.status_success, colors.status_success_subtle),
            StatusDotTone::Warning => (colors.status_warning, colors.status_warning_subtle),
            StatusDotTone::Danger => (colors.status_danger, colors.status_danger_subtle),
        };

        let diameter = match size {
            StatusDotSize::Sm => 6.0,
            StatusDotSize::Md => 8.0,
            StatusDotSize::Lg => 10.0,
        };

        let show_halo = self.pulse && !reduced_motion(cx);
        let dot = div()
            .flex_none()
            .w(px(diameter))
            .h(px(diameter))
            .rounded(px(t.radius.full))
            .bg(color(dot_color));

        let indicator = if show_halo {
            div()
                .flex_none()
                .flex()
                .items_center()
                .justify_center()
                .w(px(diameter + 6.0))
                .h(px(diameter + 6.0))
                .rounded(px(t.radius.full))
                .bg(color(halo_color))
                .child(dot)
        } else {
            dot
        };

        let mut root = div()
            .flex()
            .flex_row_in(dir)
            .items_center()
            .gap(px(t.space.s2))
            .child(indicator)
            .when_some(self.label, |el, label| {
                el.child(
                    div()
                        .typography(t.typography.detail)
                        .text_color(color(colors.text_primary))
                        .child(label),
                )
            });

        root.style().refine(&self.style);
        root
    }
}
