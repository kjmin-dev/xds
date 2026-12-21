//! Flex layout primitive with token-based spacing, alignment, justification, and wrapping.

use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnyElement, App, IntoElement, ParentElement, Refineable as _, RenderOnce, StyleRefinement,
    Styled, Window, div, px,
};

use crate::DirectionalExt as _;
use crate::defaults;
use crate::direction;
use crate::theme;

/// Axis direction for [`Stack`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum StackLayout {
    #[default]
    Vertical,
    Horizontal,
}

/// Token spacing gap for [`Stack`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum StackGap {
    None,
    Xs,
    Sm,
    #[default]
    Md,
    Lg,
    Xl,
}

/// Cross-axis alignment for [`Stack`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum StackAlign {
    Start,
    Center,
    End,
    #[default]
    Stretch,
}

/// Main-axis distribution for [`Stack`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum StackJustify {
    #[default]
    Start,
    Center,
    End,
    Between,
}

/// Flex stack layout container.
#[derive(IntoElement)]
pub struct Stack {
    layout: Option<StackLayout>,
    gap: StackGap,
    align: StackAlign,
    justify: StackJustify,
    wrap: bool,
    children: Vec<AnyElement>,
    style: StyleRefinement,
}

impl Stack {
    #[must_use]
    pub fn new() -> Self {
        Self {
            layout: None,
            gap: StackGap::default(),
            align: StackAlign::default(),
            justify: StackJustify::default(),
            wrap: false,
            children: Vec::new(),
            style: StyleRefinement::default(),
        }
    }

    pub const fn layout(mut self, layout: StackLayout) -> Self {
        self.layout = Some(layout);
        self
    }

    pub const fn gap(mut self, gap: StackGap) -> Self {
        self.gap = gap;
        self
    }

    pub const fn align(mut self, align: StackAlign) -> Self {
        self.align = align;
        self
    }

    pub const fn justify(mut self, justify: StackJustify) -> Self {
        self.justify = justify;
        self
    }

    pub const fn wrap(mut self, wrap: bool) -> Self {
        self.wrap = wrap;
        self
    }
}

impl Default for Stack {
    fn default() -> Self {
        Self::new()
    }
}

impl ParentElement for Stack {
    fn extend(&mut self, elements: impl IntoIterator<Item = AnyElement>) {
        self.children.extend(elements);
    }
}

impl Styled for Stack {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for Stack {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let dir = direction(cx);
        let layout = self
            .layout
            .or_else(|| defaults(cx).stack.layout)
            .unwrap_or_default();

        let gap_px = match self.gap {
            StackGap::None => 0.0,
            StackGap::Xs => t.space.s1,
            StackGap::Sm => t.space.s2,
            StackGap::Md => t.space.s3,
            StackGap::Lg => t.space.s4,
            StackGap::Xl => t.space.s6,
        };

        let mut root = div()
            .flex()
            .map(|el| match layout {
                StackLayout::Vertical => el.flex_col(),
                StackLayout::Horizontal => el.flex_row_in(dir),
            })
            .gap(px(gap_px))
            .map(|el| match self.align {
                StackAlign::Start => el.items_start(),
                StackAlign::Center => el.items_center(),
                StackAlign::End => el.items_end(),
                StackAlign::Stretch => el,
            })
            .map(|el| match self.justify {
                StackJustify::Start => el.justify_start(),
                StackJustify::Center => el.justify_center(),
                StackJustify::End => el.justify_end(),
                StackJustify::Between => el.justify_between(),
            })
            .when(self.wrap, |el| el.flex_wrap())
            .children(self.children);

        root.style().refine(&self.style);
        root
    }
}
