//! Single conversation message with role-specific styling, streaming indicator, branch
//! navigation, and copy/regenerate/feedback actions.

use std::ops::Range;
use std::rc::Rc;

use acme_tokens as tokens;
use acme_tokens::MarkdownBlock;
use acme_tokens::MarkdownRun;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    Animation, AnimationExt as _, AnyElement, App, ElementId, FontStyle, HighlightStyle,
    InteractiveElement as _, IntoElement, ParentElement, Refineable as _, RenderOnce, Role,
    SharedString, StatefulInteractiveElement as _, StrikethroughStyle, StyleRefinement, Styled,
    StyledText, Window, accesskit, div, px,
};

use crate::ButtonVariant;
use crate::CodeBlock;
use crate::ControlSize;
use crate::DirectionalExt as _;
use crate::Table;
use crate::TableColumn;
use crate::TableRow;
use crate::TypographyExt as _;
use crate::a11y::NodeFlags;
use crate::a11y::a11y_flags;
use crate::a11y::a11y_live;
use crate::a11y::readable;
use crate::color;
use crate::direction;
use crate::direction::along_line;
use crate::icon_button;
use crate::labels;
use crate::palette;
use crate::reduced_motion;
use crate::selectable_text::SelectableText;
use crate::table::word_width;
use crate::theme::gpui_weight;
use crate::theme::mono_family;
use crate::theme::theme;

/// Author role of a [`Message`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum MessageRole {
    User,
    #[default]
    Assistant,
    System,
}

/// User feedback vote on a [`Message`].
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MessageFeedback {
    Up,
    Down,
}

type BranchChangeHandler = Rc<dyn Fn(usize, &mut Window, &mut App)>;
type ActionHandler = Rc<dyn Fn(&mut Window, &mut App)>;
type FeedbackHandler = Rc<dyn Fn(MessageFeedback, &mut Window, &mut App)>;
type LinkPressHandler = Rc<dyn Fn(&SharedString, &mut Window, &mut App)>;

/// Single conversation message with role styling, streaming indicator, branch navigation, and
/// action buttons.
#[derive(IntoElement)]
pub struct Message {
    id: ElementId,
    role: MessageRole,
    content: SharedString,
    markdown: bool,
    author: Option<SharedString>,
    timestamp: Option<SharedString>,
    streaming: bool,
    branch_index: Option<usize>,
    branch_count: Option<usize>,
    feedback: Option<MessageFeedback>,
    children: Vec<AnyElement>,
    on_branch_change: Option<BranchChangeHandler>,
    on_link_press: Option<LinkPressHandler>,
    on_copy: Option<ActionHandler>,
    on_regenerate: Option<ActionHandler>,
    on_feedback: Option<FeedbackHandler>,
    style: StyleRefinement,
}

impl Message {
    pub fn new(
        id: impl Into<ElementId>,
        role: MessageRole,
        content: impl Into<SharedString>,
    ) -> Self {
        Self {
            id: id.into(),
            role,
            content: content.into(),
            markdown: false,
            author: None,
            timestamp: None,
            streaming: false,
            branch_index: None,
            branch_count: None,
            feedback: None,
            children: Vec::new(),
            on_branch_change: None,
            on_link_press: None,
            on_copy: None,
            on_regenerate: None,
            on_feedback: None,
            style: StyleRefinement::default(),
        }
    }

    /// Draws the content as Markdown: headings, lists, quotes, code, tables, links and emphasis.
    /// HTML in it stays text, a picture is a link to it, and only `http`, `https` and `mailto`
    /// addresses open.
    pub const fn markdown(mut self, markdown: bool) -> Self {
        self.markdown = markdown;
        self
    }

    pub fn author(mut self, author: impl Into<SharedString>) -> Self {
        self.author = Some(author.into());
        self
    }

    pub fn timestamp(mut self, timestamp: impl Into<SharedString>) -> Self {
        self.timestamp = Some(timestamp.into());
        self
    }

    pub const fn streaming(mut self, streaming: bool) -> Self {
        self.streaming = streaming;
        self
    }

    pub const fn branch_index(mut self, index: usize) -> Self {
        self.branch_index = Some(index);
        self
    }

    pub const fn branch_count(mut self, count: usize) -> Self {
        self.branch_count = Some(count);
        self
    }

    pub const fn feedback(mut self, feedback: MessageFeedback) -> Self {
        self.feedback = Some(feedback);
        self
    }

    pub fn on_branch_change(
        mut self,
        handler: impl Fn(usize, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_branch_change = Some(Rc::new(handler));
        self
    }

    /// Opens a link of a message in Markdown. Without it the system does, with `cx.open_url`.
    pub fn on_link_press(
        mut self,
        handler: impl Fn(&SharedString, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_link_press = Some(Rc::new(handler));
        self
    }

    pub fn on_copy(mut self, handler: impl Fn(&mut Window, &mut App) + 'static) -> Self {
        self.on_copy = Some(Rc::new(handler));
        self
    }

    pub fn on_regenerate(mut self, handler: impl Fn(&mut Window, &mut App) + 'static) -> Self {
        self.on_regenerate = Some(Rc::new(handler));
        self
    }

    pub fn on_feedback(
        mut self,
        handler: impl Fn(MessageFeedback, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_feedback = Some(Rc::new(handler));
        self
    }
}

impl ParentElement for Message {
    fn extend(&mut self, elements: impl IntoIterator<Item = AnyElement>) {
        self.children.extend(elements);
    }
}

impl Styled for Message {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for Message {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let lbl = labels(cx);

        let (bg, fg, default_author) = match self.role {
            MessageRole::User => (c.message_user_bg, c.message_user_text, lbl.user),
            MessageRole::Assistant => (
                c.message_assistant_bg,
                c.message_assistant_text,
                lbl.assistant,
            ),
            MessageRole::System => (c.background_surface, c.text_secondary, lbl.system),
        };

        let author = self.author.unwrap_or(default_author);

        let header = div()
            .flex()
            .flex_row_in(dir)
            .items_center()
            .justify_between()
            .gap(px(t.space.s2))
            .child(
                div()
                    .id((self.id.clone(), "author"))
                    .role(Role::Heading)
                    .aria_level(3)
                    .aria_label(author.clone())
                    .typography(t.typography.label)
                    .text_color(color(fg))
                    .child(author.clone()),
            )
            .when_some(self.timestamp, |el, ts| {
                el.child(readable(
                    (self.id.clone(), "timestamp"),
                    ts,
                    div()
                        .typography(t.typography.footnote)
                        .text_color(color(c.text_secondary)),
                ))
            });

        let has_branches = self.branch_count.is_some_and(|count| count > 1);
        let has_actions = has_branches
            || self.on_copy.is_some()
            || self.on_regenerate.is_some()
            || self.on_feedback.is_some();

        let (said, drawn) = if self.markdown {
            let id: ElementId = (self.id.clone(), "markdown").into();
            let read = read_markdown(&id, self.content, window, cx);
            let drawing = Markdown {
                open: self.on_link_press,
            };
            let blocks = drawing.blocks(&id, &read.blocks, self.streaming, cx);
            let blocks = div()
                .id(id)
                .role(Role::Group)
                .flex()
                .flex_col()
                .gap(px(t.space.s3))
                .children(blocks);
            // What the message says is news as a whole, and not again for each of its blocks.
            let blocks = a11y_live(blocks, accesskit::Live::Off).into_any_element();
            (read.text, blocks)
        } else if self.streaming {
            let id = (self.id.clone(), "cursor").into();
            let text = streaming_text(id, &self.content, cx);
            (self.content, text)
        } else {
            let id = (self.id.clone(), "text");
            let text = SelectableText::new(id, self.content.clone()).into_any_element();
            (self.content, text)
        };

        // While it streams the text is no news to a live region around the message: it is said
        // once, when it is whole. What macOS says of a live region is its value.
        let content = a11y_flags(
            div()
                .id((self.id.clone(), "content"))
                .role(if self.markdown {
                    Role::Group
                } else {
                    Role::Paragraph
                })
                .aria_value(said)
                .typography(t.typography.body)
                .text_color(color(fg))
                .child(drawn),
            NodeFlags {
                live: self.streaming.then_some(accesskit::Live::Off),
                busy: self.streaming,
                ..NodeFlags::default()
            },
        );

        let mut root = div()
            .id(self.id.clone())
            .role(Role::Article)
            .aria_label(author)
            .flex()
            .flex_col()
            .text_start_in(dir)
            .gap(px(t.space.s2))
            .p(px(t.space.s4))
            .rounded(px(t.radius.md))
            .border(px(t.border.width_thin))
            .border_color(color(c.border_default))
            .bg(color(bg))
            .text_color(color(fg))
            .child(header)
            .child(content)
            .when(!self.children.is_empty(), |el| {
                el.child(
                    div()
                        .flex()
                        .flex_col()
                        .gap(px(t.space.s2))
                        .children(self.children),
                )
            });

        if has_actions {
            let mut footer = div()
                .flex()
                .flex_row_in(dir)
                .items_center()
                .gap(px(t.space.s1))
                .pt(px(t.space.s1));

            if let Some(count) = self.branch_count
                && count > 1
            {
                let index = self.branch_index.unwrap_or(0).min(count - 1);
                let prev_cb = self.on_branch_change.clone();
                let next_cb = self.on_branch_change;

                let mut prev_btn = icon_button(
                    (self.id.clone(), "prev-branch"),
                    along_line(tokens::Icon::ChevronLeft, dir),
                    lbl.previous_branch,
                )
                .variant(ButtonVariant::Ghost)
                .control_size(ControlSize::Sm)
                .disabled(index == 0);
                if let Some(cb) = prev_cb
                    && index > 0
                {
                    prev_btn = prev_btn.on_click(move |_, window, cx| cb(index - 1, window, cx));
                }

                let mut next_btn = icon_button(
                    (self.id.clone(), "next-branch"),
                    along_line(tokens::Icon::ChevronRight, dir),
                    lbl.next_branch,
                )
                .variant(ButtonVariant::Ghost)
                .control_size(ControlSize::Sm)
                .disabled(index + 1 >= count);
                if let Some(cb) = next_cb
                    && index + 1 < count
                {
                    next_btn = next_btn.on_click(move |_, window, cx| cb(index + 1, window, cx));
                }

                footer = footer
                    .child(prev_btn)
                    .child(readable(
                        (self.id.clone(), "branch"),
                        format!("{}/{count}", index + 1),
                        div()
                            .typography(t.typography.footnote)
                            .text_color(color(c.text_secondary)),
                    ))
                    .child(next_btn);
            }

            if let Some(on_copy) = self.on_copy {
                footer = footer.child(
                    icon_button((self.id.clone(), "copy"), tokens::Icon::Copy, lbl.copy)
                        .variant(ButtonVariant::Ghost)
                        .control_size(ControlSize::Sm)
                        .on_click(move |_, window, cx| on_copy(window, cx)),
                );
            }

            if let Some(on_regenerate) = self.on_regenerate {
                footer = footer.child(
                    icon_button(
                        (self.id.clone(), "regenerate"),
                        tokens::Icon::RotateCcw,
                        lbl.regenerate,
                    )
                    .variant(ButtonVariant::Ghost)
                    .control_size(ControlSize::Sm)
                    .on_click(move |_, window, cx| on_regenerate(window, cx)),
                );
            }

            if let Some(on_feedback) = self.on_feedback {
                let up_cb = on_feedback.clone();
                let down_cb = on_feedback;
                footer = footer
                    .child(
                        icon_button(
                            (self.id.clone(), "feedback-up"),
                            tokens::Icon::ThumbsUp,
                            lbl.helpful,
                        )
                        .variant(ButtonVariant::Ghost)
                        .selected(self.feedback == Some(MessageFeedback::Up))
                        .control_size(ControlSize::Sm)
                        .on_click(move |_, window, cx| up_cb(MessageFeedback::Up, window, cx)),
                    )
                    .child(
                        icon_button(
                            (self.id.clone(), "feedback-down"),
                            tokens::Icon::ThumbsDown,
                            lbl.not_helpful,
                        )
                        .variant(ButtonVariant::Ghost)
                        .selected(self.feedback == Some(MessageFeedback::Down))
                        .control_size(ControlSize::Sm)
                        .on_click(move |_, window, cx| down_cb(MessageFeedback::Down, window, cx)),
                    );
            }

            root = root.child(footer);
        }

        root.style().refine(&self.style);
        a11y_flags(
            root,
            NodeFlags {
                busy: self.streaming,
                ..NodeFlags::default()
            },
        )
    }
}

/// The mark after the last word of a message that is still being written.
const CURSOR: char = '\u{258d}';

/// How much of the cursor's color is gone, `phase` of the way through one beat: none at both
/// ends and nearly all in the middle.
fn cursor_fade(phase: f32) -> f32 {
    0.8 * (1.0 - (phase * std::f32::consts::TAU).cos()) / 2.0
}

/// `content` with the cursor after it. The cursor is a character of the text, so it wraps and
/// follows the direction of the text with it.
fn streaming_text(id: ElementId, content: &SharedString, cx: &App) -> AnyElement {
    let text: SharedString = format!("{content}{CURSOR}").into();
    let cursor = content.len()..text.len();
    pulsing(id, cx, move |fade| {
        StyledText::new(text.clone())
            .with_highlights(fade.map(|fade| (cursor.clone(), fade)))
            .into_any_element()
    })
}

/// The text that `draw` makes of how faded its cursor is, which is not at all where nothing moves.
fn pulsing(
    id: ElementId,
    cx: &App,
    draw: impl Fn(Option<HighlightStyle>) -> AnyElement + 'static,
) -> AnyElement {
    // GPUI holds a repeating animation still under reduced motion; asking here as well keeps
    // the cursor from registering one at all.
    if cx.reduce_motion() || reduced_motion(cx) {
        return draw(None);
    }
    div()
        .with_animation(
            id,
            Animation::new(theme(cx).motion.duration_pulse).repeat(),
            move |line, phase| {
                line.child(draw(Some(HighlightStyle {
                    fade_out: Some(cursor_fade(phase)),
                    ..HighlightStyle::default()
                })))
            },
        )
        .into_any_element()
}

/// What was read of a message in Markdown, kept from frame to frame.
#[derive(Clone, Default)]
struct Read {
    content: SharedString,
    text: SharedString,
    blocks: Rc<[MarkdownBlock]>,
}

/// The blocks of a message, read again only when its content is another.
fn read_markdown(id: &ElementId, content: SharedString, window: &mut Window, cx: &mut App) -> Read {
    window
        .use_keyed_state((id.clone(), "read"), cx, |_, _| Read::default())
        .update(cx, |read, _| {
            if read.content != content {
                let blocks = tokens::markdown_blocks(&content);
                *read = Read {
                    content,
                    text: tokens::markdown_text(&blocks).into(),
                    blocks: blocks.into(),
                };
            }
            read.clone()
        })
}

/// What a line of a message in Markdown is.
#[derive(Clone, Copy)]
enum Line {
    Paragraph,
    Heading(usize),
}

/// How the blocks of a message in Markdown are drawn.
struct Markdown {
    open: Option<LinkPressHandler>,
}

impl Markdown {
    /// The blocks one under another, with the cursor at the end of the last while more is coming.
    fn blocks(
        &self,
        id: &ElementId,
        blocks: &[MarkdownBlock],
        streaming: bool,
        cx: &App,
    ) -> Vec<AnyElement> {
        let last = blocks.len().wrapping_sub(1);
        let mut drawn: Vec<_> = blocks
            .iter()
            .enumerate()
            .map(|(index, block)| {
                let id = (id.clone(), index.to_string()).into();
                let holds = streaming && index == last && block.holds_cursor();
                self.block(id, block, holds, cx)
            })
            .collect();
        if streaming && !blocks.last().is_some_and(MarkdownBlock::holds_cursor) {
            let id = (id.clone(), "cursor").into();
            drawn.push(self.line(id, &[], Line::Paragraph, true, cx));
        }
        drawn
    }

    fn block(&self, id: ElementId, block: &MarkdownBlock, streaming: bool, cx: &App) -> AnyElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        match block {
            MarkdownBlock::Paragraph { runs } => {
                self.line(id, runs, Line::Paragraph, streaming, cx)
            }
            MarkdownBlock::Heading { level, runs } => {
                self.line(id, runs, Line::Heading(*level), streaming, cx)
            }
            MarkdownBlock::Code { language, text } => {
                let code = CodeBlock::new(id, text.clone());
                match language {
                    Some(language) => code.language(language.clone()),
                    None => code,
                }
                .into_any_element()
            }
            MarkdownBlock::Quote { blocks } => {
                let blocks = self.blocks(&id, blocks, streaming, cx);
                div()
                    .id(id)
                    .role(Role::Blockquote)
                    .flex()
                    .flex_col()
                    .gap(px(t.space.s2))
                    .ps_in(dir, px(t.space.s3))
                    .border_start_in(dir, px(t.border.width_thick))
                    .border_color(color(c.border_strong))
                    .children(blocks)
                    .into_any_element()
            }
            MarkdownBlock::List { start, items } => {
                let last = items.len().wrapping_sub(1);
                // The numbers take the room of the last, so that the items start on one line.
                let room = start.map_or(0.0, |start| {
                    let widest = word_width(&format!("{}.", start + last)) as f32;
                    widest / 10.0 * t.typography.body.size + t.space.s2
                });
                let items = items.iter().enumerate().map(|(index, blocks)| {
                    let id: ElementId = (id.clone(), index.to_string()).into();
                    let blocks = self.blocks(&id, blocks, streaming && index == last, cx);
                    let mark = div()
                        .flex_none()
                        .min_w(px(room.max(t.space.s6)))
                        .pe_in(dir, px(t.space.s2))
                        .text_end_in(dir);
                    div()
                        .id(id.clone())
                        .role(Role::ListItem)
                        .flex()
                        .flex_row_in(dir)
                        .items_start()
                        // A number says where the item is; a dot says nothing.
                        .child(match start {
                            Some(start) => {
                                readable((id, "number"), format!("{}.", start + index), mark)
                                    .into_any_element()
                            }
                            None => mark.child("•").into_any_element(),
                        })
                        .child(
                            div()
                                .flex_1()
                                .min_w_0()
                                .flex()
                                .flex_col()
                                .gap(px(t.space.s1))
                                .children(blocks),
                        )
                });
                div()
                    .id(id.clone())
                    .role(Role::List)
                    .flex()
                    .flex_col()
                    .gap(px(t.space.s1))
                    .children(items)
                    .into_any_element()
            }
            MarkdownBlock::Rule => div()
                .w_full()
                .h(px(t.border.width_thin))
                .bg(color(c.border_strong))
                .into_any_element(),
            MarkdownBlock::Table {
                align,
                header,
                rows,
            } => {
                let columns = header.iter().zip(align).enumerate();
                let columns = columns.map(|(index, (label, align))| {
                    let column = TableColumn::new(index.to_string(), label.clone());
                    match align {
                        tokens::MarkdownAlign::Start => column,
                        tokens::MarkdownAlign::End => column.align_end(),
                    }
                });
                let rows: Vec<_> = rows
                    .iter()
                    .enumerate()
                    .map(|(index, cells)| TableRow::new(index.to_string(), cells.clone()))
                    .collect();
                Table::new(id, header.join(", "), columns)
                    .rows(rows)
                    .into_any_element()
            }
        }
    }

    /// A paragraph or a heading: one text, which wraps and is selected as one.
    fn line(
        &self,
        id: ElementId,
        runs: &[MarkdownRun],
        line: Line,
        streaming: bool,
        cx: &App,
    ) -> AnyElement {
        let t = theme(cx);
        let LineText {
            mut text,
            highlights,
            codes,
            links,
        } = LineText::new(runs, t);
        let mono = SharedString::from(mono_family(cx));
        let families = codes.iter().map(|code| (code.clone(), mono.clone()));
        let said = SharedString::from(&text);
        let cursor = text.len();
        if streaming {
            text.push(CURSOR);
        }
        let cursor = cursor..text.len();
        let mut drawn = SelectableText::new((id.clone(), "text"), text)
            .families(families.collect())
            .outlines(codes)
            // The cursor would be copied with the text.
            .selectable(!streaming)
            .readable(matches!(line, Line::Paragraph) && !streaming);
        for (range, href) in links {
            let open = self.open.clone();
            drawn = drawn.link(range, move |window, cx| match &open {
                Some(open) => open(&href, window, cx),
                None => cx.open_url(&href),
            });
        }
        let drawn = if streaming {
            pulsing((id.clone(), "pulse").into(), cx, move |fade| {
                let mut highlights = highlights.clone();
                highlights.extend(fade.map(|fade| (cursor.clone(), fade)));
                drawn.clone().highlights(highlights).into_any_element()
            })
        } else {
            drawn.highlights(highlights).into_any_element()
        };
        let element = div().id(id);
        match line {
            Line::Paragraph if streaming => element.role(Role::Paragraph).aria_label(said),
            Line::Paragraph => element.role(Role::Paragraph),
            Line::Heading(level) => element
                .role(Role::Heading)
                // Below the author's, which is what the message is under.
                .aria_level((level + 3).min(6))
                .aria_label(said)
                .typography(if level == 1 {
                    t.typography.heading
                } else {
                    t.typography.body_strong
                }),
        }
        .child(drawn)
        .into_any_element()
    }
}

/// The pieces of a line as one text, and where in it each is, in bytes.
struct LineText {
    text: String,
    /// How each piece is drawn, but for the font of code and for what makes a link one.
    highlights: Vec<(Range<usize>, HighlightStyle)>,
    codes: Vec<Range<usize>>,
    /// The links, which are one each however many pieces their text has.
    links: Vec<(Range<usize>, SharedString)>,
}

impl LineText {
    fn new(runs: &[MarkdownRun], t: &tokens::Theme) -> Self {
        let mut line = Self {
            text: String::new(),
            highlights: Vec::new(),
            codes: Vec::new(),
            links: Vec::new(),
        };
        for run in runs {
            let start = line.text.len();
            line.text.push_str(&run.text);
            let range = start..line.text.len();
            let look = HighlightStyle {
                font_weight: run
                    .bold
                    .then(|| gpui_weight(t.typography.body_strong.weight)),
                font_style: run.italic.then_some(FontStyle::Italic),
                strikethrough: run.strike.then(|| StrikethroughStyle {
                    thickness: px(1.0),
                    color: None,
                }),
                ..HighlightStyle::default()
            };
            line.highlights.push((range.clone(), look));
            if run.code {
                line.codes.push(range.clone());
            }
            if let Some(href) = &run.href {
                match line.links.last_mut() {
                    Some((link, last)) if link.end == start && last.as_ref() == href => {
                        link.end = range.end;
                    }
                    _ => line.links.push((range, href.into())),
                }
            }
        }
        line
    }
}

#[cfg(test)]
mod tests {
    use std::{fs, path::PathBuf};

    use acme_tokens::MarkdownAlign;
    use serde_json::{Value, json};

    use super::*;

    fn runs_as_json(runs: &[MarkdownRun]) -> Value {
        let run = |run: &MarkdownRun| {
            let mut value = json!({ "text": run.text });
            for (key, on) in [
                ("bold", run.bold),
                ("italic", run.italic),
                ("strike", run.strike),
                ("code", run.code),
            ] {
                if on {
                    value[key] = json!(true);
                }
            }
            if let Some(href) = &run.href {
                value["href"] = json!(href);
            }
            value
        };
        runs.iter().map(run).collect()
    }

    /// The blocks as `design/markdown-cases.json` writes them.
    fn as_json(blocks: &[MarkdownBlock]) -> Value {
        let block = |block: &MarkdownBlock| match block {
            MarkdownBlock::Paragraph { runs } => {
                json!({ "type": "paragraph", "runs": runs_as_json(runs) })
            }
            MarkdownBlock::Heading { level, runs } => {
                json!({ "type": "heading", "level": level, "runs": runs_as_json(runs) })
            }
            MarkdownBlock::Code { language, text } => {
                let mut value = json!({ "type": "code", "text": text });
                if let Some(language) = language {
                    value["language"] = json!(language);
                }
                value
            }
            MarkdownBlock::Quote { blocks } => {
                json!({ "type": "quote", "blocks": as_json(blocks) })
            }
            MarkdownBlock::List { start, items } => {
                let items: Value = items.iter().map(|item| as_json(item)).collect();
                let mut value = json!({ "type": "list", "items": items });
                if let Some(start) = start {
                    value["start"] = json!(start);
                }
                value
            }
            MarkdownBlock::Rule => json!({ "type": "rule" }),
            MarkdownBlock::Table {
                align,
                header,
                rows,
            } => {
                let align: Value = align
                    .iter()
                    .map(|align| match align {
                        MarkdownAlign::Start => "start",
                        MarkdownAlign::End => "end",
                    })
                    .collect();
                json!({ "type": "table", "align": align, "header": header, "rows": rows })
            }
        };
        blocks.iter().map(block).collect()
    }

    #[test]
    fn the_blocks_of_a_message_are_those_of_the_cases_every_client_is_held_to() {
        // behavior: Message.drawsMarkdown
        let file =
            PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../design/markdown-cases.json");
        let file: Value =
            serde_json::from_str(&fs::read_to_string(file).expect("the cases are there"))
                .expect("the cases are JSON");
        for case in file["cases"].as_array().expect("a list") {
            let name = &case["name"];
            let blocks = tokens::markdown_blocks(case["markdown"].as_str().expect("a text"));
            assert_eq!(as_json(&blocks), case["blocks"], "{name}");
            assert_eq!(tokens::markdown_text(&blocks), case["text"], "{name}");
        }
    }

    #[test]
    fn each_mark_is_drawn_as_what_it_stands_for_in_one_text() {
        // behavior: Message.drawsMarkdown
        let content = "**안녕** *b* ~~c~~ `d` [e *f*](https://x.co)";
        let Some(MarkdownBlock::Paragraph { runs }) =
            tokens::markdown_blocks(content).into_iter().next()
        else {
            panic!("{content} is a paragraph");
        };
        let line = LineText::new(&runs, &tokens::DEFAULT_THEME);
        assert_eq!(line.text, "안녕 b c d e f");
        let look = |text: &str| {
            let (_, look) = line
                .highlights
                .iter()
                .find(|(range, _)| &line.text[range.clone()] == text)
                .expect("it is a piece of the line");
            *look
        };
        assert_eq!(look("안녕").font_weight, Some(gpui_weight(600.0)));
        assert_eq!(look("b").font_style, Some(FontStyle::Italic));
        assert!(look("c").strikethrough.is_some());
        assert_eq!(look(" "), HighlightStyle::default());
        assert_eq!(look("f").font_style, Some(FontStyle::Italic));
        let codes: Vec<_> = line
            .codes
            .iter()
            .map(|code| &line.text[code.clone()])
            .collect();
        assert_eq!(codes, ["d"]);
        let links: Vec<_> = line
            .links
            .iter()
            .map(|(link, href)| (&line.text[link.clone()], href.as_ref()))
            .collect();
        assert_eq!(links, [("e f", "https://x.co")]);
    }
}
