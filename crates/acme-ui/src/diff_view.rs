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

/// The rows of the split view, by the places of their lines: removals with the additions after them
/// beside, and what did not change on both sides.
fn split_rows(lines: &[DiffLine]) -> Vec<(Option<usize>, Option<usize>)> {
    let mut rows = Vec::with_capacity(lines.len());
    let mut at = 0;
    while at < lines.len() {
        if lines[at].kind == DiffLineKind::Context {
            rows.push((Some(at), Some(at)));
            at += 1;
            continue;
        }
        let run = |from: usize, kind| {
            from + lines[from..]
                .iter()
                .take_while(|line| line.kind == kind)
                .count()
        };
        let (removed, added) = (at, run(at, DiffLineKind::Removed));
        let end = run(added, DiffLineKind::Added);
        for index in 0..(added - removed).max(end - added) {
            let place = |from: usize, to: usize| Some(from + index).filter(|place| *place < to);
            rows.push((place(removed, added), place(added, end)));
        }
        at = end;
    }
    rows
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
                    // GPUI clips to rectangles only, so the header has the frame's corners.
                    .rounded_t(px(t.radius.md - t.border.width_thin))
                    .bg(color(c.background_base))
                    .child(
                        div()
                            .typography(t.typography.detail)
                            .font_family(mono)
                            .text_color(color(c.text_primary))
                            .child(filename),
                    ),
            );
        }

        // Room for the longest number. A digit of the monospaced font is under two thirds of
        // the font's size wide.
        let digits = self
            .lines
            .iter()
            .flat_map(|line| [line.old_line, line.new_line])
            .flatten()
            .max()
            .map_or(1, |number| number.ilog10() + 1);
        let gutter = px((digits as f32)
            .mul_add(t.typography.detail.size / 1.5, t.space.s2 * 2.0)
            .ceil());
        let number = |number: Option<usize>| {
            div()
                .flex_none()
                .w(gutter)
                .px(px(t.space.s2))
                .bg(color(c.background_surface))
                .text_color(color(c.diff_gutter))
                .text_end_in(dir)
                .child(number.map_or_else(String::new, |number| number.to_string()))
        };
        // One side of a line, or the whole of it in the unified layout.
        let cell = |index: usize, side: DiffLineKind, line: Option<&DiffLine>| {
            let kind = line.map_or(DiffLineKind::Context, |line| line.kind);
            let (bg, fg, prefix) = match kind {
                DiffLineKind::Context => (c.background_surface, c.text_primary, " "),
                DiffLineKind::Added => (c.diff_added_bg, c.diff_added_text, "+"),
                DiffLineKind::Removed => (c.diff_removed_bg, c.diff_removed_text, "-"),
            };
            let content = line.map_or_default(|line| line.content.clone());
            let cell = div()
                .flex()
                .flex_row_in(dir)
                .flex_1()
                .min_w_0()
                .items_start()
                .bg(color(bg))
                .text_color(color(fg))
                .when(show_nums && side != DiffLineKind::Added, |cell| {
                    cell.child(number(line.and_then(|line| line.old_line)))
                })
                .when(show_nums && side != DiffLineKind::Removed, |cell| {
                    cell.child(number(line.and_then(|line| line.new_line)))
                })
                .child(
                    div()
                        .flex_none()
                        .w(px(t.space.s5))
                        .px(px(t.space.s1))
                        .child(prefix),
                )
                .child(
                    div()
                        .flex_1()
                        .min_w_0()
                        .px(px(t.space.s2))
                        .child(content.clone()),
                );
            // Read with its mark, so what changed is heard and not only seen.
            let named = cell.id((SharedString::from(format!("{side:?}")), index));
            if content.is_empty() {
                named
            } else {
                let read: SharedString =
                    format!("{prefix} {content}").trim_start().to_owned().into();
                named
                    .role(Role::Label)
                    .aria_label(read.clone())
                    .aria_value(read)
            }
        };

        let row = || div().flex().flex_row_in(dir);
        let lines: Vec<_> = match layout {
            DiffViewLayout::Unified => self
                .lines
                .iter()
                .enumerate()
                .map(|(index, line)| row().child(cell(index, DiffLineKind::Context, Some(line))))
                .collect(),
            DiffViewLayout::Split => split_rows(&self.lines)
                .into_iter()
                .enumerate()
                .map(|(index, (left, right))| {
                    let on = |side, place: Option<usize>| {
                        cell(index, side, place.map(|place| &self.lines[place]))
                    };
                    row()
                        .child(
                            on(DiffLineKind::Removed, left)
                                .border_end_in(dir, px(t.border.width_thin))
                                .border_color(color(c.border_default)),
                        )
                        .child(on(DiffLineKind::Added, right))
                })
                .collect(),
        };
        let body = div()
            .flex()
            .flex_col()
            .text_start_in(dir)
            .typography(t.typography.detail)
            .font_family(mono)
            .children(lines);

        root = root.child(body);
        root.style().refine(&self.style);
        root
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    // behavior: DiffView.splitPairsChanges
    #[test]
    fn a_split_view_pairs_what_changed_and_keeps_the_rest_level() {
        let lines = [
            DiffLine::removed("a"),
            DiffLine::removed("b"),
            DiffLine::added("c"),
            DiffLine::context("d"),
            DiffLine::added("e"),
            DiffLine::removed("f"),
        ];
        assert_eq!(
            split_rows(&lines),
            [
                (Some(0), Some(2)),
                (Some(1), None),
                (Some(3), Some(3)),
                (None, Some(4)),
                (Some(5), None),
            ]
        );
        assert_eq!(split_rows(&[]), []);
    }
}
