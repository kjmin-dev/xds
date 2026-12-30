//! The blocks of a [`Message`](crate::Message) in Markdown.

use std::rc::Rc;

use acme_tokens as tokens;
use acme_tokens::{MarkdownAlign, MarkdownBlock, MarkdownRun, markdown_blocks};
use nsh_core::prelude::*;

use crate::components::data_nav::{Table, TableColumn, TableRow};
use crate::components::tier3::streaming_cursor;
use crate::components::typography::{CodeBlock, mono_font};
use crate::theme::{TypographyExt as _, font_weight, theme, token_color};

/// Opens the address of a link.
pub(crate) type OpenLink = Rc<dyn Fn(SharedString)>;

/// How the text of a message is drawn, whichever of its blocks it is in.
#[derive(Clone)]
struct Look {
    color: AdaptiveColor,
    open: OpenLink,
}

/// The blocks of `content` one under another, with the cursor at the end of the last while more is
/// coming. A block is made again only when it changes, so what a person selected in the rest stays
/// selected.
pub(crate) fn message_blocks(
    content: Reactive<SharedString>,
    streaming: Memo<bool>,
    color: AdaptiveColor,
    open: OpenLink,
) -> AnyElement {
    let look = Look { color, open };
    let blocks = computed(move || markdown_blocks(&content.get()));
    let count = computed(move || blocks.with(Vec::len));
    let holds = computed(move || {
        blocks.with(|blocks| blocks.last().is_some_and(MarkdownBlock::holds_cursor))
    });
    let after = look.clone();
    view()
        // A selection goes on over the blocks, as one does on the web.
        .selectable(true)
        .flex_col()
        .w_full()
        .gap(px(theme().space.s3))
        .child(each(
            move || (0..count.get()).collect::<Vec<_>>(),
            |index: &usize| *index,
            move |_, index| {
                let block = computed(move || blocks.with(|all| all.get(index.get()).cloned()));
                let last = computed(move || {
                    streaming.get() && holds.get() && index.get() + 1 == count.get()
                });
                let look = look.clone();
                dynamic(move || match block.get() {
                    Some(block) => look.block(&block, last.get()),
                    None => view().into_element(),
                })
            },
        ))
        .child(when(
            move || streaming.get() && !holds.get(),
            move || after.line(&[], theme().typography.body, true),
        ))
        .into_element()
}

impl Look {
    fn blocks(&self, blocks: &[MarkdownBlock], streaming: bool) -> Vec<AnyElement> {
        let last = blocks.len().saturating_sub(1);
        let holds = blocks.last().is_some_and(MarkdownBlock::holds_cursor);
        let mut drawn: Vec<_> = blocks
            .iter()
            .enumerate()
            .map(|(index, block)| self.block(block, streaming && holds && index == last))
            .collect();
        if streaming && !holds {
            drawn.push(self.line(&[], theme().typography.body, true).into_element());
        }
        drawn
    }

    fn block(&self, block: &MarkdownBlock, streaming: bool) -> AnyElement {
        let t = theme();
        match block {
            MarkdownBlock::Paragraph { runs } => {
                self.line(runs, t.typography.body, streaming).into_element()
            }
            MarkdownBlock::Heading { level, runs } => {
                let typography = if *level == 1 {
                    t.typography.heading
                } else {
                    t.typography.body_strong
                };
                self.line(runs, typography, streaming)
                    .role(AccessibilityRole::Header)
                    .into_element()
            }
            MarkdownBlock::Code { language, text } => {
                let code = CodeBlock::new(text.clone());
                match language {
                    Some(language) => code.language(language.clone()),
                    None => code,
                }
                .into_element()
            }
            MarkdownBlock::Quote { blocks } => view()
                .flex_col()
                .gap(px(t.space.s2))
                .ps(px(t.space.s3))
                .border_s(px(t.border.width_thick))
                .border_color(token_color(|c| c.border_strong))
                .children(self.blocks(blocks, streaming))
                .into_element(),
            MarkdownBlock::List { start, items } => self.list(*start, items, streaming),
            MarkdownBlock::Rule => view()
                .w_full()
                .h(px(t.border.width_thin))
                .bg(token_color(|c| c.border_strong))
                .into_element(),
            MarkdownBlock::Table {
                align,
                header,
                rows,
            } => {
                let columns = header.iter().zip(align).enumerate();
                let columns = columns.map(|(index, (label, align))| {
                    TableColumn::new(index.to_string(), label.clone())
                        .numeric(*align == MarkdownAlign::End)
                });
                let rows = rows
                    .iter()
                    .enumerate()
                    .map(|(index, cells)| TableRow::new(index.to_string(), cells.clone()));
                Table::new(columns, rows)
                    .label(header.join(", "))
                    .into_element()
            }
        }
    }

    fn list(
        &self,
        start: Option<usize>,
        items: &[Vec<MarkdownBlock>],
        streaming: bool,
    ) -> AnyElement {
        let t = theme();
        let last = items.len().saturating_sub(1);
        // The numbers take the room of the last, so that the items start on one line. A digit is
        // no wider than two thirds of its size in the fonts of the platforms, and the dot after it
        // half of that.
        let room = start.map_or(0.0, |start| {
            let digits = (start + last).to_string().len() as f32;
            (digits * 2.0 + 1.0) * t.typography.body.size / 3.0 * font_scale() + t.space.s2
        });
        let items = items.iter().enumerate().map(|(index, blocks)| {
            let mark = view()
                // It is not selected itself: a copy has it before each item taken from its start.
                .select_none()
                .flex_row()
                .justify_end()
                .flex_shrink(0.0)
                .min_w(px(room.max(t.space.s6)))
                .pe(px(t.space.s2));
            let shown = start.map_or_else(
                || SharedString::from("•"),
                |start| SharedString::from(format!("{}.", start + index)),
            );
            view()
                .flex_row()
                .items_start()
                .child(
                    mark
                        // A number says where the item is; a dot says nothing.
                        .accessibility_elements_hidden(start.is_none())
                        .child(
                            text(shown)
                                .typography(t.typography.body)
                                .text_color(self.color),
                        ),
                )
                .child(
                    view()
                        .flex_1()
                        .min_w(px(0.0))
                        .flex_col()
                        .gap(px(t.space.s1))
                        .children(self.blocks(blocks, streaming && index == last)),
                )
        });
        view()
            .role(AccessibilityRole::List)
            .flex_col()
            .gap(px(t.space.s1))
            .children(items)
            .into_element()
    }

    /// A paragraph or a heading: one text, which wraps and is selected as one.
    fn line(&self, runs: &[MarkdownRun], typography: tokens::Typography, streaming: bool) -> Text {
        let mut line = text("")
            .select_text()
            .typography(typography)
            .text_color(self.color);
        // Pieces of one link follow each other, and one link is one element.
        for linked in runs.chunk_by(|a, b| a.href == b.href) {
            let pieces = linked.iter().map(|run| piece(run, typography));
            line = match linked.first().and_then(|run| run.href.clone()) {
                None => line.children(pieces),
                Some(href) => line.child(self.link(href.into()).children(pieces)),
            };
        }
        if streaming {
            line = line.child(streaming_cursor(self.color));
        }
        line
    }

    /// A link in a line: a span of it, which wraps with the words around it, and which the keys
    /// reach as they do a link of its own.
    fn link(&self, href: SharedString) -> Text {
        let open = self.open.clone();
        text("")
            .role(AccessibilityRole::Link)
            .underline()
            .text_color(token_color(|c| c.link_text))
            .hover(|link| link.text_color(token_color(|c| c.link_text_hover)))
            .active(|link| link.text_color(token_color(|c| c.link_text_pressed)))
            .on_press(move |(): &()| open(href.clone()))
    }
}

/// A piece of a line, as its marks draw it.
fn piece(run: &MarkdownRun, line: tokens::Typography) -> Text {
    let t = theme();
    let mut piece = text(SharedString::from(run.text.clone()));
    if run.bold {
        piece = piece.font_weight(font_weight(t.typography.body_strong.weight));
    }
    if run.italic {
        piece = piece.italic();
    }
    if run.strike {
        piece = piece.line_through();
        // One decoration takes the place of another, also of the link around it.
        if run.href.is_some() {
            piece = piece.underline();
        }
    }
    if run.code {
        // As much smaller than its line as code is than a text of its own.
        let size = line.size * t.typography.detail.size / t.typography.body.size;
        piece = piece.font_family(mono_font()).text_size(px(size));
    }
    piece
}
