//! Single conversation message with role-specific styling, streaming indicator, branch
//! navigation, and copy/regenerate/feedback actions.

use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    Animation, AnimationExt as _, AnyElement, App, ElementId, HighlightStyle,
    InteractiveElement as _, IntoElement, ParentElement, Refineable as _, RenderOnce, Role,
    SharedString, StatefulInteractiveElement as _, StyleRefinement, Styled, StyledText, Window,
    accesskit, div, px,
};

use crate::ButtonVariant;
use crate::ControlSize;
use crate::DirectionalExt as _;
use crate::TypographyExt as _;
use crate::a11y::NodeFlags;
use crate::a11y::a11y_flags;
use crate::a11y::readable;
use crate::color;
use crate::direction;
use crate::direction::along_line;
use crate::icon_button;
use crate::labels;
use crate::palette;
use crate::reduced_motion;
use crate::selectable_text::SelectableText;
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

/// Single conversation message with role styling, streaming indicator, branch navigation, and
/// action buttons.
#[derive(IntoElement)]
pub struct Message {
    id: ElementId,
    role: MessageRole,
    content: SharedString,
    author: Option<SharedString>,
    timestamp: Option<SharedString>,
    streaming: bool,
    branch_index: Option<usize>,
    branch_count: Option<usize>,
    feedback: Option<MessageFeedback>,
    children: Vec<AnyElement>,
    on_branch_change: Option<BranchChangeHandler>,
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
            author: None,
            timestamp: None,
            streaming: false,
            branch_index: None,
            branch_count: None,
            feedback: None,
            children: Vec::new(),
            on_branch_change: None,
            on_copy: None,
            on_regenerate: None,
            on_feedback: None,
            style: StyleRefinement::default(),
        }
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
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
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

        // While it streams the text is no news to a live region around the message: it is said
        // once, when it is whole. What macOS says of a live region is its value.
        let content = a11y_flags(
            div()
                .id((self.id.clone(), "content"))
                .role(Role::Paragraph)
                .aria_value(self.content.clone())
                .typography(t.typography.body)
                .text_color(color(fg))
                .child(if self.streaming {
                    streaming_text((self.id.clone(), "cursor").into(), &self.content, cx)
                } else {
                    SelectableText::new((self.id.clone(), "text"), self.content).into_any_element()
                }),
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
    // GPUI holds a repeating animation still under reduced motion; asking here as well keeps
    // the cursor from registering one at all.
    if cx.reduce_motion() || reduced_motion(cx) {
        return text.into_any_element();
    }
    let cursor = content.len()..text.len();
    div()
        .with_animation(
            id,
            Animation::new(theme(cx).motion.duration_pulse).repeat(),
            move |line, phase| {
                let fade = HighlightStyle {
                    fade_out: Some(cursor_fade(phase)),
                    ..HighlightStyle::default()
                };
                line.child(StyledText::new(text.clone()).with_highlights([(cursor.clone(), fade)]))
            },
        )
        .into_any_element()
}
