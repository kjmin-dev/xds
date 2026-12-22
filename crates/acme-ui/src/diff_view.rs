//! Code or text additions and removals in a unified or split diff layout with optional line
//! numbers.

use std::panic::Location;

use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, InteractiveElement as _, IntoElement, ParentElement as _, Refineable as _, RenderOnce,
    Role, SharedString, StatefulInteractiveElement as _, StyleRefinement, Styled, Window, div, px,
};

use crate::DirectionalExt as _;
use crate::TypographyExt as _;
use crate::a11y::caller_id;
use crate::color;
use crate::defaults;
use crate::direction;
use crate::palette;
use crate::theme::mono_family;
use crate::theme::theme;

/// Display layout of a [`DiffView`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum DiffViewLayout {
    #[default]
    Unified,
    Split,
}

/// Kind of change represented by a [`DiffLine`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum DiffLineKind {
    #[default]
    Context,
    Added,
    Removed,
}

/// A single line inside a [`DiffView`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DiffLine {
    pub kind: DiffLineKind,
    pub content: SharedString,
    pub old_line: Option<usize>,
    pub new_line: Option<usize>,
}

impl DiffLine {
    pub fn context(content: impl Into<SharedString>) -> Self {
        Self {
            kind: DiffLineKind::Context,
            content: content.into(),
            old_line: None,
            new_line: None,
        }
    }

    pub fn added(content: impl Into<SharedString>) -> Self {
        Self {
            kind: DiffLineKind::Added,
            content: content.into(),
            old_line: None,
            new_line: None,
        }
    }

    pub fn removed(content: impl Into<SharedString>) -> Self {
        Self {
            kind: DiffLineKind::Removed,
            content: content.into(),
            old_line: None,
            new_line: None,
        }
    }

    pub const fn old_line(mut self, line: usize) -> Self {
        self.old_line = Some(line);
        self
    }

    pub const fn new_line(mut self, line: usize) -> Self {
        self.new_line = Some(line);
        self
    }
}

/// Code or text diff viewer supporting unified and split layouts.
#[derive(IntoElement)]
pub struct DiffView {
    label: SharedString,
    lines: Vec<DiffLine>,
    filename: Option<SharedString>,
    layout: Option<DiffViewLayout>,
    show_line_numbers: bool,
    style: StyleRefinement,
    caller: &'static Location<'static>,
}

impl DiffView {
    #[track_caller]
    pub fn new(label: impl Into<SharedString>, lines: impl IntoIterator<Item = DiffLine>) -> Self {
        Self {
            label: label.into(),
            lines: lines.into_iter().collect(),
            filename: None,
            layout: None,
            show_line_numbers: true,
            style: StyleRefinement::default(),
            caller: Location::caller(),
        }
    }

    pub fn filename(mut self, filename: impl Into<SharedString>) -> Self {
        self.filename = Some(filename.into());
        self
    }

    pub const fn layout(mut self, layout: DiffViewLayout) -> Self {
        self.layout = Some(layout);
        self
    }

    pub const fn show_line_numbers(mut self, show: bool) -> Self {
        self.show_line_numbers = show;
        self
    }
}

impl Styled for DiffView {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

fn format_line_number(number: Option<usize>) -> SharedString {
    number.map_or_else(String::new, |n| n.to_string()).into()
}

impl RenderOnce for DiffView {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let mono = mono_family(cx);
        let layout = self
            .layout
            .or_else(|| defaults(cx).diff_view.layout)
            .unwrap_or_default();
        let show_nums = self.show_line_numbers;

        let mut root = div()
            .id(caller_id(self.caller, window, cx))
            .role(Role::Region)
            .aria_label(self.label)
            .flex()
            .flex_col()
            .rounded(px(t.radius.md))
            .border(px(t.border.width_thin))
            .border_color(color(c.border_default))
            .bg(color(c.background_surface))
            .overflow_hidden();

        if let Some(filename) = self.filename {
            root = root.child(
                div()
                    .flex()
                    .flex_row_in(dir)
                    .items_center()
                    .justify_between()
                    .px(px(t.space.s3))
                    .py(px(t.space.s2))
                    .border_b(px(t.border.width_thin))
                    .border_color(color(c.border_default))
                    .bg(color(c.diff_gutter))
                    .child(
                        div()
                            .typography(t.typography.detail)
                            .font_family(mono)
                            .text_color(color(c.text_primary))
                            .child(filename),
                    ),
            );
        }

        let mut body = div()
            .flex()
            .flex_col()
            .typography(t.typography.detail)
            .font_family(mono);

        match layout {
            DiffViewLayout::Unified => {
                for line in self.lines {
                    let (bg, fg, prefix) = match line.kind {
                        DiffLineKind::Context => (c.background_surface, c.text_primary, " "),
                        DiffLineKind::Added => (c.diff_added_bg, c.diff_added_text, "+"),
                        DiffLineKind::Removed => (c.diff_removed_bg, c.diff_removed_text, "-"),
                    };
                    body = body.child(
                        div()
                            .flex()
                            .flex_row_in(dir)
                            .items_start()
                            .bg(color(bg))
                            .text_color(color(fg))
                            .when(show_nums, |el| {
                                el.child(
                                    div()
                                        .flex_none()
                                        .w(px(36.0))
                                        .px(px(t.space.s2))
                                        .bg(color(c.diff_gutter))
                                        .text_color(color(c.text_secondary))
                                        .child(format_line_number(line.old_line)),
                                )
                                .child(
                                    div()
                                        .flex_none()
                                        .w(px(36.0))
                                        .px(px(t.space.s2))
                                        .bg(color(c.diff_gutter))
                                        .text_color(color(c.text_secondary))
                                        .child(format_line_number(line.new_line)),
                                )
                            })
                            .child(
                                div()
                                    .flex_none()
                                    .w(px(20.0))
                                    .px(px(t.space.s1))
                                    .child(prefix),
                            )
                            .child(div().flex_1().px(px(t.space.s2)).child(line.content)),
                    );
                }
            }
            DiffViewLayout::Split => {
                for line in self.lines {
                    let (left_bg, left_fg, left_prefix, left_num, left_text) = match line.kind {
                        DiffLineKind::Context => (
                            c.background_surface,
                            c.text_primary,
                            " ",
                            line.old_line,
                            line.content.clone(),
                        ),
                        DiffLineKind::Removed => (
                            c.diff_removed_bg,
                            c.diff_removed_text,
                            "-",
                            line.old_line,
                            line.content.clone(),
                        ),
                        DiffLineKind::Added => (
                            c.background_surface,
                            c.text_secondary,
                            " ",
                            None,
                            SharedString::default(),
                        ),
                    };
                    let (right_bg, right_fg, right_prefix, right_num, right_text) = match line.kind
                    {
                        DiffLineKind::Context => (
                            c.background_surface,
                            c.text_primary,
                            " ",
                            line.new_line,
                            line.content,
                        ),
                        DiffLineKind::Added => (
                            c.diff_added_bg,
                            c.diff_added_text,
                            "+",
                            line.new_line,
                            line.content,
                        ),
                        DiffLineKind::Removed => (
                            c.background_surface,
                            c.text_secondary,
                            " ",
                            None,
                            SharedString::default(),
                        ),
                    };

                    body = body.child(
                        div()
                            .flex()
                            .flex_row_in(dir)
                            .child(
                                div()
                                    .flex_1()
                                    .flex()
                                    .flex_row_in(dir)
                                    .bg(color(left_bg))
                                    .text_color(color(left_fg))
                                    .border_r(px(t.border.width_thin))
                                    .border_color(color(c.border_default))
                                    .when(show_nums, |el| {
                                        el.child(
                                            div()
                                                .flex_none()
                                                .w(px(36.0))
                                                .px(px(t.space.s2))
                                                .bg(color(c.diff_gutter))
                                                .text_color(color(c.text_secondary))
                                                .child(format_line_number(left_num)),
                                        )
                                    })
                                    .child(
                                        div()
                                            .flex_none()
                                            .w(px(20.0))
                                            .px(px(t.space.s1))
                                            .child(left_prefix),
                                    )
                                    .child(div().flex_1().px(px(t.space.s2)).child(left_text)),
                            )
                            .child(
                                div()
                                    .flex_1()
                                    .flex()
                                    .flex_row_in(dir)
                                    .bg(color(right_bg))
                                    .text_color(color(right_fg))
                                    .when(show_nums, |el| {
                                        el.child(
                                            div()
                                                .flex_none()
                                                .w(px(36.0))
                                                .px(px(t.space.s2))
                                                .bg(color(c.diff_gutter))
                                                .text_color(color(c.text_secondary))
                                                .child(format_line_number(right_num)),
                                        )
                                    })
                                    .child(
                                        div()
                                            .flex_none()
                                            .w(px(20.0))
                                            .px(px(t.space.s1))
                                            .child(right_prefix),
                                    )
                                    .child(div().flex_1().px(px(t.space.s2)).child(right_text)),
                            ),
                    );
                }
            }
        }

        root = root.child(body);
        root.style().refine(&self.style);
        root
    }
}
