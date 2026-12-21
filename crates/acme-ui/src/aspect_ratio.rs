//! Container that frames its content at a token-defined aspect ratio.

use gpui_kit::{
    AnyElement, App, IntoElement, ParentElement, Refineable as _, RenderOnce, StyleRefinement,
    Styled, Window, div, px,
};

use crate::color;
use crate::defaults;
use crate::palette;
use crate::theme;

/// Supported aspect ratios for [`AspectRatio`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum AspectRatioValue {
    Ratio1x1,
    Ratio4x3,
    #[default]
    Ratio16x9,
    Ratio21x9,
    Ratio3x4,
}

impl AspectRatioValue {
    /// Width divided by height.
    #[must_use]
    pub const fn factor(self) -> f32 {
        match self {
            Self::Ratio1x1 => 1.0,
            Self::Ratio4x3 => 4.0 / 3.0,
            Self::Ratio16x9 => 16.0 / 9.0,
            Self::Ratio21x9 => 21.0 / 9.0,
            Self::Ratio3x4 => 3.0 / 4.0,
        }
    }
}

/// Container that constrains its content to a fixed aspect ratio.
#[derive(IntoElement)]
pub struct AspectRatio {
    ratio: Option<AspectRatioValue>,
    children: Vec<AnyElement>,
    style: StyleRefinement,
}

impl AspectRatio {
    #[must_use]
    pub fn new() -> Self {
        Self {
            ratio: None,
            children: Vec::new(),
            style: StyleRefinement::default(),
        }
    }

    pub const fn ratio(mut self, ratio: AspectRatioValue) -> Self {
        self.ratio = Some(ratio);
        self
    }
}

impl Default for AspectRatio {
    fn default() -> Self {
        Self::new()
    }
}

impl ParentElement for AspectRatio {
    fn extend(&mut self, elements: impl IntoIterator<Item = AnyElement>) {
        self.children.extend(elements);
    }
}

impl Styled for AspectRatio {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for AspectRatio {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let ratio = self
            .ratio
            .or_else(|| defaults(cx).aspect_ratio.ratio)
            .unwrap_or_default();
        let reference_width = 320.0_f32;
        let height = (reference_width / ratio.factor()).round();

        let mut root = div()
            .relative()
            .w_full()
            .min_h(px(height))
            .rounded(px(t.radius.md))
            .bg(color(c.background_base))
            .overflow_hidden()
            .flex()
            .items_center()
            .justify_center()
            .children(self.children);

        root.style().refine(&self.style);
        root
    }
}
