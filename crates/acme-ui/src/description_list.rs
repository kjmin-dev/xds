//! Structured list of term/description pairs for metadata, settings summaries, and detail panels.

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
use crate::theme;

/// Visual arrangement of a [`DescriptionList`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum DescriptionListLayout {
    #[default]
    Stacked,
    Horizontal,
    Grid,
}

/// One term/description pair in a [`DescriptionList`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DescriptionItem {
    pub id: Option<SharedString>,
    pub term: SharedString,
    pub description: SharedString,
}

impl DescriptionItem {
    pub fn new(term: impl Into<SharedString>, description: impl Into<SharedString>) -> Self {
        Self {
            id: None,
            term: term.into(),
            description: description.into(),
        }
    }

    pub fn id(mut self, id: impl Into<SharedString>) -> Self {
        self.id = Some(id.into());
        self
    }
}

#[derive(IntoElement)]
pub struct DescriptionList {
    items: Vec<DescriptionItem>,
    layout: Option<DescriptionListLayout>,
    columns: Option<u16>,
    style: StyleRefinement,
}

impl DescriptionList {
    pub fn new(items: impl IntoIterator<Item = DescriptionItem>) -> Self {
        Self {
            items: items.into_iter().collect(),
            layout: None,
            columns: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn layout(mut self, layout: DescriptionListLayout) -> Self {
        self.layout = Some(layout);
        self
    }

    pub const fn columns(mut self, columns: u16) -> Self {
        self.columns = Some(columns);
        self
    }
}

impl Styled for DescriptionList {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for DescriptionList {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let colors = palette(cx);
        let dir = direction(cx);
        let layout = self
            .layout
            .or_else(|| defaults(cx).description_list.layout)
            .unwrap_or_default();
        let cols = self.columns.unwrap_or(2).clamp(1, 3) as usize;

        let mut root = match layout {
            DescriptionListLayout::Stacked => {
                let mut col = div().flex().flex_col().gap(px(t.space.s3));
                for item in self.items {
                    col = col.child(
                        div()
                            .flex()
                            .flex_col()
                            .gap(px(t.space.s1))
                            .child(
                                div()
                                    .typography(t.typography.detail)
                                    .text_color(color(colors.text_secondary))
                                    .child(item.term),
                            )
                            .child(
                                div()
                                    .typography(t.typography.body)
                                    .text_color(color(colors.text_primary))
                                    .child(item.description),
                            ),
                    );
                }
                col
            }
            DescriptionListLayout::Horizontal => {
                let mut col = div().flex().flex_col().gap(px(t.space.s2));
                for item in self.items {
                    col = col.child(
                        div()
                            .flex()
                            .flex_row_in(dir)
                            .items_baseline()
                            .justify_between()
                            .gap(px(t.space.s4))
                            .pb(px(t.space.s2))
                            .border_b_1()
                            .border_color(color(colors.border_default))
                            .child(
                                div()
                                    .flex_none()
                                    .typography(t.typography.detail)
                                    .text_color(color(colors.text_secondary))
                                    .child(item.term),
                            )
                            .child(
                                div()
                                    .typography(t.typography.body)
                                    .text_color(color(colors.text_primary))
                                    .child(item.description),
                            ),
                    );
                }
                col
            }
            DescriptionListLayout::Grid => {
                let mut container = div().flex().flex_col().gap(px(t.space.s4));
                for chunk in self.items.chunks(cols) {
                    let mut row = div().flex().flex_row_in(dir).gap(px(t.space.s4));
                    for item in chunk {
                        row = row.child(
                            div()
                                .flex_1()
                                .flex()
                                .flex_col()
                                .gap(px(t.space.s1))
                                .child(
                                    div()
                                        .typography(t.typography.detail)
                                        .text_color(color(colors.text_secondary))
                                        .child(item.term.clone()),
                                )
                                .child(
                                    div()
                                        .typography(t.typography.body)
                                        .text_color(color(colors.text_primary))
                                        .child(item.description.clone()),
                                ),
                        );
                    }
                    container = container.child(row);
                }
                container
            }
        };

        root.style().refine(&self.style);
        root
    }
}
