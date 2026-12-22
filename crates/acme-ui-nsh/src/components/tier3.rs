//! Tier 3 AI / Agentic UI primitives: [`AgentApproval`], [`Conversation`], [`DiffView`],
//! [`Message`], [`PromptInput`], [`Reasoning`], [`Sources`], and [`ToolCall`].

use std::rc::Rc;

use acme_tokens as tokens;
use nsh_core::element::StyleRefinement;
use nsh_core::prelude::*;

use crate::a11y::{apply_style, format_remove_label, styled_root};
use crate::components::buttons::{ButtonVariant, ControlSize, button};
use crate::components::feedback::{SpinnerSize, spinner};
use crate::components::media::{IconSize, icon};
use crate::defaults::defaults;
use crate::labels::labels;
use crate::theme::{TypographyExt as _, active_hsla, sizes, theme, token_color};

fn mono_font(t: &tokens::Theme) -> SharedString {
    SharedString::from(t.font.family_mono.first().copied().unwrap_or("monospace"))
}

fn format_duration_ms(ms: u32) -> SharedString {
    if ms >= 1000 {
        let secs = f64::from(ms) / 1000.0;
        SharedString::from(format!("{secs:.1}s"))
    } else {
        SharedString::from(format!("{ms}ms"))
    }
}

fn detect_prompt_trigger(text: &str) -> Option<(SharedString, SharedString)> {
    let token = text.split_whitespace().last()?;
    let (prefix, rest) = if let Some(rest) = token.strip_prefix('@') {
        ("@", rest)
    } else {
        let rest = token.strip_prefix('/')?;
        ("/", rest)
    };
    Some((
        SharedString::from(prefix),
        SharedString::from(rest.to_owned()),
    ))
}

// ---------------------------------------------------------------------------
// AgentApproval
// ---------------------------------------------------------------------------

/// Risk tone of an [`AgentApproval`] card.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum AgentApprovalTone {
    /// Low-risk action.
    #[default]
    Low,
    /// Medium-risk action.
    Medium,
    /// High-risk action.
    High,
}

/// Decision status of an [`AgentApproval`] card.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum AgentApprovalStatus {
    /// Awaiting user decision.
    #[default]
    Pending,
    /// Approved by the user.
    Approved,
    /// Rejected by the user.
    Rejected,
    /// Edited before execution.
    Edited,
}

/// Presents an inline human-in-the-loop confirmation card for approving, rejecting, or editing a
/// proposed agent action with risk level and status.
pub struct AgentApproval {
    title: SharedString,
    description: Option<SharedString>,
    tone: Option<AgentApprovalTone>,
    status: AgentApprovalStatus,
    details: Option<SharedString>,
    approve_label: Option<SharedString>,
    reject_label: Option<SharedString>,
    edit_label: Option<SharedString>,
    on_approve: Option<Rc<dyn Fn()>>,
    on_reject: Option<Rc<dyn Fn()>>,
    on_edit: Option<Rc<dyn Fn()>>,
    style: StyleRefinement,
}

impl AgentApproval {
    pub fn new(title: impl Into<SharedString>) -> Self {
        Self {
            title: title.into(),
            description: None,
            tone: None,
            status: AgentApprovalStatus::Pending,
            details: None,
            approve_label: None,
            reject_label: None,
            edit_label: None,
            on_approve: None,
            on_reject: None,
            on_edit: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    pub const fn tone(mut self, tone: AgentApprovalTone) -> Self {
        self.tone = Some(tone);
        self
    }

    pub const fn status(mut self, status: AgentApprovalStatus) -> Self {
        self.status = status;
        self
    }

    pub fn details(mut self, details: impl Into<SharedString>) -> Self {
        self.details = Some(details.into());
        self
    }

    pub fn approve_label(mut self, label: impl Into<SharedString>) -> Self {
        self.approve_label = Some(label.into());
        self
    }

    pub fn reject_label(mut self, label: impl Into<SharedString>) -> Self {
        self.reject_label = Some(label.into());
        self
    }

    pub fn edit_label(mut self, label: impl Into<SharedString>) -> Self {
        self.edit_label = Some(label.into());
        self
    }

    pub fn on_approve(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_approve = Some(Rc::new(handler));
        self
    }

    pub fn on_reject(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_reject = Some(Rc::new(handler));
        self
    }

    pub fn on_edit(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_edit = Some(Rc::new(handler));
        self
    }
}

styled_root!(AgentApproval);

impl IntoElement for AgentApproval {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let lbl = labels();
        let spec = defaults().agent_approval;
        let tone = self.tone.or(spec.tone).unwrap_or_default();

        let accent_color = match tone {
            AgentApprovalTone::Low => token_color(|c| c.approval_low),
            AgentApprovalTone::Medium => token_color(|c| c.approval_medium),
            AgentApprovalTone::High => token_color(|c| c.approval_high),
        };

        let mut header = view()
            .flex_row()
            .items_center()
            .justify_between()
            .gap(px(t.space.s2))
            .child(
                view()
                    .flex_row()
                    .items_center()
                    .gap(px(t.space.s2))
                    .child(
                        view()
                            .w(px(8.0))
                            .h(px(8.0))
                            .rounded(px(t.radius.full))
                            .bg(accent_color),
                    )
                    .child(
                        text(self.title.clone())
                            .typography(t.typography.body_strong)
                            .text_color(token_color(|c| c.text_primary)),
                    ),
            );

        if self.status != AgentApprovalStatus::Pending {
            let (status_text, bg, fg) = match self.status {
                AgentApprovalStatus::Pending => unreachable!(),
                AgentApprovalStatus::Approved => (
                    "Approved",
                    token_color(|c| c.status_success_subtle),
                    token_color(|c| c.status_success),
                ),
                AgentApprovalStatus::Rejected => (
                    "Rejected",
                    token_color(|c| c.status_danger_subtle),
                    token_color(|c| c.status_danger),
                ),
                AgentApprovalStatus::Edited => (
                    "Edited",
                    token_color(|c| c.status_info_subtle),
                    token_color(|c| c.status_info),
                ),
            };
            header = header.child(
                view()
                    .px(px(t.space.s2))
                    .py(px(2.0))
                    .rounded(px(t.radius.full))
                    .bg(bg)
                    .child(
                        text(status_text)
                            .typography(t.typography.detail)
                            .text_color(fg),
                    ),
            );
        }

        let mut body = view()
            .flex_col()
            .gap(px(t.space.s2))
            .p(px(t.space.s4))
            .flex_1()
            .child(header);

        if let Some(description) = self.description {
            body = body.child(
                text(description)
                    .typography(t.typography.body)
                    .text_color(token_color(|c| c.text_secondary)),
            );
        }

        if let Some(details) = self.details {
            body = body.child(
                view()
                    .w_full()
                    .p(px(t.space.s3))
                    .rounded(px(t.radius.md))
                    .bg(token_color(|c| c.background_raised))
                    .border_1()
                    .border_color(token_color(|c| c.border_default))
                    .child(
                        text(details)
                            .typography(t.typography.detail)
                            .font_family(mono_font(t))
                            .text_color(token_color(|c| c.text_primary)),
                    ),
            );
        }

        if self.status == AgentApprovalStatus::Pending {
            let approve_text = self.approve_label.unwrap_or(lbl.approve);
            let reject_text = self.reject_label.unwrap_or(lbl.reject);
            let edit_text = self.edit_label.unwrap_or(lbl.edit);

            let mut approve_btn = button(approve_text)
                .variant(ButtonVariant::Primary)
                .control_size(ControlSize::Sm);
            if let Some(cb) = self.on_approve {
                approve_btn = approve_btn.on_press(move || cb());
            }

            let mut reject_btn = button(reject_text)
                .variant(if tone == AgentApprovalTone::High {
                    ButtonVariant::Danger
                } else {
                    ButtonVariant::Secondary
                })
                .control_size(ControlSize::Sm);
            if let Some(cb) = self.on_reject {
                reject_btn = reject_btn.on_press(move || cb());
            }

            let mut actions = view()
                .flex_row()
                .flex_wrap()
                .items_center()
                .gap(px(t.space.s2))
                .pt(px(t.space.s1))
                .child(approve_btn)
                .child(reject_btn);

            if let Some(cb) = self.on_edit {
                actions = actions.child(
                    button(edit_text)
                        .variant(ButtonVariant::Ghost)
                        .control_size(ControlSize::Sm)
                        .on_press(move || cb()),
                );
            }

            body = body.child(actions);
        }

        let host = view()
            .label(self.title)
            .flex_row()
            .w_full()
            .rounded(px(t.radius.lg))
            .bg(token_color(|c| c.background_surface))
            .border_1()
            .border_color(token_color(|c| c.border_default))
            .overflow_hidden()
            .child(view().w(px(4.0)).bg(accent_color))
            .child(body);

        apply_style(host, self.style).into_element()
    }
}

// ---------------------------------------------------------------------------
// Conversation
// ---------------------------------------------------------------------------

/// Scrollable feed for agent and user messages with automatic stick-to-bottom streaming behavior
/// and a jump-to-latest control.
pub struct Conversation {
    label: SharedString,
    empty: Option<SharedString>,
    streaming: bool,
    at_bottom: bool,
    jump_to_latest_label: Option<SharedString>,
    children: Vec<AnyElement>,
    on_jump_to_latest: Option<Rc<dyn Fn()>>,
    style: StyleRefinement,
}

impl Conversation {
    pub fn new(label: impl Into<SharedString>) -> Self {
        Self {
            label: label.into(),
            empty: None,
            streaming: false,
            at_bottom: true,
            jump_to_latest_label: None,
            children: Vec::new(),
            on_jump_to_latest: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn empty(mut self, empty: impl Into<SharedString>) -> Self {
        self.empty = Some(empty.into());
        self
    }

    pub const fn streaming(mut self, streaming: bool) -> Self {
        self.streaming = streaming;
        self
    }

    pub const fn at_bottom(mut self, at_bottom: bool) -> Self {
        self.at_bottom = at_bottom;
        self
    }

    pub fn jump_to_latest_label(mut self, label: impl Into<SharedString>) -> Self {
        self.jump_to_latest_label = Some(label.into());
        self
    }

    pub fn child(mut self, child: impl IntoElement) -> Self {
        self.children.push(child.into_element());
        self
    }

    pub fn on_jump_to_latest(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_jump_to_latest = Some(Rc::new(handler));
        self
    }
}

styled_root!(Conversation);

impl IntoElement for Conversation {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let lbl = labels();

        let feed_inner = if self.children.is_empty() {
            if let Some(empty_text) = self.empty {
                view()
                    .w_full()
                    .p(px(t.space.s5))
                    .items_center()
                    .justify_center()
                    .child(
                        text(empty_text)
                            .typography(t.typography.body)
                            .text_color(token_color(|c| c.text_secondary)),
                    )
            } else {
                view().w_full()
            }
        } else {
            view()
                .flex_col()
                .w_full()
                .gap(px(t.space.s3))
                .p(px(t.space.s3))
                .children(self.children)
        };

        let mut host = view()
            .label(self.label)
            .flex_col()
            .w_full()
            .rounded(px(t.radius.lg))
            .bg(token_color(|c| c.background_base))
            .border_1()
            .border_color(token_color(|c| c.border_default))
            .overflow_hidden()
            .child(scroll().w_full().flex_1().child(feed_inner));

        if !self.at_bottom {
            let jump_text = self.jump_to_latest_label.unwrap_or(lbl.jump_to_latest);
            let mut jump_btn = button(jump_text)
                .variant(ButtonVariant::Secondary)
                .control_size(ControlSize::Sm)
                .icon_start(tokens::Icon::ArrowDown);
            if let Some(cb) = self.on_jump_to_latest {
                jump_btn = jump_btn.on_press(move || cb());
            }
            host = host.child(
                view()
                    .w_full()
                    .flex_row()
                    .justify_center()
                    .py(px(t.space.s2))
                    .border_t_1()
                    .border_color(token_color(|c| c.border_default))
                    .bg(token_color(|c| c.background_surface))
                    .child(jump_btn),
            );
        } else if self.streaming {
            host = host.child(
                view()
                    .w_full()
                    .flex_row()
                    .items_center()
                    .gap(px(t.space.s2))
                    .px(px(t.space.s3))
                    .py(px(t.space.s1))
                    .child(spinner().spinner_size(SpinnerSize::Sm)),
            );
        }

        apply_style(host, self.style).into_element()
    }
}

// ---------------------------------------------------------------------------
// DiffView
// ---------------------------------------------------------------------------

/// Layout mode of a [`DiffView`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum DiffViewLayout {
    /// Single-column unified diff.
    #[default]
    Unified,
    /// Two-column split diff.
    Split,
}

/// Kind of line in a [`DiffView`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum DiffLineType {
    /// Unchanged context line.
    #[default]
    Context,
    /// Added line (`+`).
    Added,
    /// Removed line (`-`).
    Removed,
}

/// A single line in a [`DiffView`].
#[derive(Debug, Clone, PartialEq, Eq, Default, JsObject)]
pub struct DiffLine {
    /// Whether the line is unchanged context, added, or removed.
    #[prop(rename = "type")]
    pub kind: DiffLineType,
    /// Text content of the line.
    pub content: SharedString,
    /// Line number in the original file, if applicable.
    pub old_line: Option<u32>,
    /// Line number in the updated file, if applicable.
    pub new_line: Option<u32>,
}

impl DiffLine {
    pub fn context(content: impl Into<SharedString>, old_line: u32, new_line: u32) -> Self {
        Self {
            kind: DiffLineType::Context,
            content: content.into(),
            old_line: Some(old_line),
            new_line: Some(new_line),
        }
    }

    pub fn added(content: impl Into<SharedString>, new_line: u32) -> Self {
        Self {
            kind: DiffLineType::Added,
            content: content.into(),
            old_line: None,
            new_line: Some(new_line),
        }
    }

    pub fn removed(content: impl Into<SharedString>, old_line: u32) -> Self {
        Self {
            kind: DiffLineType::Removed,
            content: content.into(),
            old_line: Some(old_line),
            new_line: None,
        }
    }
}

/// Displays code or text additions and removals in a unified or split diff layout with optional
/// line numbers.
pub struct DiffView {
    label: SharedString,
    lines: Vec<DiffLine>,
    filename: Option<SharedString>,
    layout: Option<DiffViewLayout>,
    show_line_numbers: bool,
    style: StyleRefinement,
}

impl DiffView {
    pub fn new(label: impl Into<SharedString>, lines: impl IntoIterator<Item = DiffLine>) -> Self {
        Self {
            label: label.into(),
            lines: lines.into_iter().collect(),
            filename: None,
            layout: None,
            show_line_numbers: true,
            style: StyleRefinement::default(),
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

    pub const fn show_line_numbers(mut self, show_line_numbers: bool) -> Self {
        self.show_line_numbers = show_line_numbers;
        self
    }
}

styled_root!(DiffView);

fn diff_line_colors(kind: DiffLineType) -> (Option<AdaptiveColor>, AdaptiveColor, &'static str) {
    match kind {
        DiffLineType::Context => (None, token_color(|c| c.text_primary), " "),
        DiffLineType::Added => (
            Some(token_color(|c| c.diff_added_bg)),
            token_color(|c| c.diff_added_text),
            "+",
        ),
        DiffLineType::Removed => (
            Some(token_color(|c| c.diff_removed_bg)),
            token_color(|c| c.diff_removed_text),
            "-",
        ),
    }
}

impl IntoElement for DiffView {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let spec = defaults().diff_view;
        let layout = self.layout.or(spec.layout).unwrap_or_default();

        let mut host = view()
            .label(self.label)
            .flex_col()
            .w_full()
            .rounded(px(t.radius.lg))
            .bg(token_color(|c| c.background_surface))
            .border_1()
            .border_color(token_color(|c| c.border_default))
            .overflow_hidden();

        if let Some(filename) = self.filename {
            host = host.child(
                view()
                    .w_full()
                    .px(px(t.space.s3))
                    .py(px(t.space.s2))
                    .bg(token_color(|c| c.background_raised))
                    .border_b_1()
                    .border_color(token_color(|c| c.border_default))
                    .child(
                        text(filename)
                            .typography(t.typography.detail)
                            .font_family(mono_font(t))
                            .text_color(token_color(|c| c.text_primary)),
                    ),
            );
        }

        let mut rows = view().flex_col().w_full();
        match layout {
            DiffViewLayout::Unified => {
                for line in self.lines {
                    let (bg, fg, prefix) = diff_line_colors(line.kind);
                    let mut row = view()
                        .flex_row()
                        .items_center()
                        .w_full()
                        .px(px(t.space.s3))
                        .py(px(2.0))
                        .gap(px(t.space.s2));
                    if let Some(bg) = bg {
                        row = row.bg(bg);
                    }
                    if self.show_line_numbers {
                        let old_str = line.old_line.map_or_else(
                            || SharedString::from(""),
                            |n| SharedString::from(n.to_string()),
                        );
                        let new_str = line.new_line.map_or_else(
                            || SharedString::from(""),
                            |n| SharedString::from(n.to_string()),
                        );
                        row = row
                            .child(
                                view().w(px(28.0)).child(
                                    text(old_str)
                                        .typography(t.typography.detail)
                                        .font_family(mono_font(t))
                                        .text_color(token_color(|c| c.diff_gutter)),
                                ),
                            )
                            .child(
                                view().w(px(28.0)).child(
                                    text(new_str)
                                        .typography(t.typography.detail)
                                        .font_family(mono_font(t))
                                        .text_color(token_color(|c| c.diff_gutter)),
                                ),
                            );
                    }
                    row = row
                        .child(
                            text(prefix)
                                .typography(t.typography.detail)
                                .font_family(mono_font(t))
                                .text_color(fg),
                        )
                        .child(
                            text(line.content)
                                .typography(t.typography.detail)
                                .font_family(mono_font(t))
                                .text_color(fg),
                        );
                    rows = rows.child(row);
                }
            }
            DiffViewLayout::Split => {
                for line in self.lines {
                    let (left_cell, right_cell) = match line.kind {
                        DiffLineType::Context => {
                            let mk = |num: Option<u32>, content: SharedString| {
                                let mut cell = view()
                                    .flex_1()
                                    .flex_row()
                                    .items_center()
                                    .gap(px(t.space.s2))
                                    .px(px(t.space.s2))
                                    .py(px(2.0));
                                if self.show_line_numbers {
                                    let num_str = num.map_or_else(
                                        || SharedString::from(""),
                                        |n| SharedString::from(n.to_string()),
                                    );
                                    cell = cell.child(
                                        view().w(px(24.0)).child(
                                            text(num_str)
                                                .typography(t.typography.detail)
                                                .font_family(mono_font(t))
                                                .text_color(token_color(|c| c.diff_gutter)),
                                        ),
                                    );
                                }
                                cell.child(
                                    text(format!(" {content}"))
                                        .typography(t.typography.detail)
                                        .font_family(mono_font(t))
                                        .text_color(token_color(|c| c.text_primary)),
                                )
                            };
                            (
                                mk(line.old_line, line.content.clone()),
                                mk(line.new_line, line.content),
                            )
                        }
                        DiffLineType::Removed => {
                            let mut left = view()
                                .flex_1()
                                .flex_row()
                                .items_center()
                                .gap(px(t.space.s2))
                                .px(px(t.space.s2))
                                .py(px(2.0))
                                .bg(token_color(|c| c.diff_removed_bg));
                            if self.show_line_numbers {
                                let num_str = line.old_line.map_or_else(
                                    || SharedString::from(""),
                                    |n| SharedString::from(n.to_string()),
                                );
                                left = left.child(
                                    view().w(px(24.0)).child(
                                        text(num_str)
                                            .typography(t.typography.detail)
                                            .font_family(mono_font(t))
                                            .text_color(token_color(|c| c.diff_gutter)),
                                    ),
                                );
                            }
                            left = left.child(
                                text(format!("-{}", line.content))
                                    .typography(t.typography.detail)
                                    .font_family(mono_font(t))
                                    .text_color(token_color(|c| c.diff_removed_text)),
                            );
                            (left, view().flex_1().px(px(t.space.s2)).py(px(2.0)))
                        }
                        DiffLineType::Added => {
                            let mut right = view()
                                .flex_1()
                                .flex_row()
                                .items_center()
                                .gap(px(t.space.s2))
                                .px(px(t.space.s2))
                                .py(px(2.0))
                                .bg(token_color(|c| c.diff_added_bg));
                            if self.show_line_numbers {
                                let num_str = line.new_line.map_or_else(
                                    || SharedString::from(""),
                                    |n| SharedString::from(n.to_string()),
                                );
                                right = right.child(
                                    view().w(px(24.0)).child(
                                        text(num_str)
                                            .typography(t.typography.detail)
                                            .font_family(mono_font(t))
                                            .text_color(token_color(|c| c.diff_gutter)),
                                    ),
                                );
                            }
                            right = right.child(
                                text(format!("+{}", line.content))
                                    .typography(t.typography.detail)
                                    .font_family(mono_font(t))
                                    .text_color(token_color(|c| c.diff_added_text)),
                            );
                            (view().flex_1().px(px(t.space.s2)).py(px(2.0)), right)
                        }
                    };
                    rows = rows.child(
                        view()
                            .flex_row()
                            .w_full()
                            .child(left_cell)
                            .child(view().w(px(1.0)).bg(token_color(|c| c.border_default)))
                            .child(right_cell),
                    );
                }
            }
        }

        host = host.child(rows);
        apply_style(host, self.style).into_element()
    }
}

// ---------------------------------------------------------------------------
// Message
// ---------------------------------------------------------------------------

/// Role of a [`Message`] sender.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum MessageRole {
    /// End user message.
    User,
    /// Assistant response.
    #[default]
    Assistant,
    /// System context or notice.
    System,
}

/// User feedback sentiment on a [`Message`].
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PropEnum)]
pub enum MessageFeedback {
    /// Positive / helpful feedback.
    Up,
    /// Negative / not helpful feedback.
    Down,
}

/// Renders a single conversation message with role-specific styling, streaming indicator, branch
/// navigation, and copy/regenerate/feedback actions.
pub struct Message {
    role: MessageRole,
    content: SharedString,
    author: Option<SharedString>,
    timestamp: Option<SharedString>,
    streaming: bool,
    branch_index: usize,
    branch_count: usize,
    feedback: Option<MessageFeedback>,
    children: Vec<AnyElement>,
    on_branch_change: Option<Rc<dyn Fn(usize)>>,
    on_copy: Option<Rc<dyn Fn()>>,
    on_regenerate: Option<Rc<dyn Fn()>>,
    on_feedback: Option<Rc<dyn Fn(MessageFeedback)>>,
    style: StyleRefinement,
}

impl Message {
    pub fn new(role: MessageRole, content: impl Into<SharedString>) -> Self {
        Self {
            role,
            content: content.into(),
            author: None,
            timestamp: None,
            streaming: false,
            branch_index: 0,
            branch_count: 1,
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
        self.branch_index = index;
        self
    }

    pub const fn branch_count(mut self, count: usize) -> Self {
        self.branch_count = count;
        self
    }

    pub const fn feedback(mut self, feedback: MessageFeedback) -> Self {
        self.feedback = Some(feedback);
        self
    }

    pub fn child(mut self, child: impl IntoElement) -> Self {
        self.children.push(child.into_element());
        self
    }

    pub fn on_branch_change(mut self, handler: impl Fn(usize) + 'static) -> Self {
        self.on_branch_change = Some(Rc::new(handler));
        self
    }

    pub fn on_copy(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_copy = Some(Rc::new(handler));
        self
    }

    pub fn on_regenerate(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_regenerate = Some(Rc::new(handler));
        self
    }

    pub fn on_feedback(mut self, handler: impl Fn(MessageFeedback) + 'static) -> Self {
        self.on_feedback = Some(Rc::new(handler));
        self
    }
}

styled_root!(Message);

impl IntoElement for Message {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let lbl = labels();

        let (bg, fg, default_author) = match self.role {
            MessageRole::User => (
                token_color(|c| c.message_user_bg),
                token_color(|c| c.message_user_text),
                "User",
            ),
            MessageRole::Assistant => (
                token_color(|c| c.message_assistant_bg),
                token_color(|c| c.message_assistant_text),
                "Assistant",
            ),
            MessageRole::System => (
                token_color(|c| c.background_raised),
                token_color(|c| c.text_secondary),
                "System",
            ),
        };

        let author = self
            .author
            .unwrap_or_else(|| SharedString::from(default_author));

        let mut header = view()
            .flex_row()
            .items_center()
            .justify_between()
            .gap(px(t.space.s2))
            .child(
                view()
                    .flex_row()
                    .items_center()
                    .gap(px(t.space.s2))
                    .child(
                        text(author.clone())
                            .typography(t.typography.label)
                            .text_color(fg),
                    )
                    .when(self.streaming, |v| {
                        v.child(spinner().spinner_size(SpinnerSize::Sm))
                    }),
            );

        if let Some(timestamp) = self.timestamp {
            header = header.child(
                text(timestamp)
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.text_secondary)),
            );
        }

        let mut bubble = view()
            .label(author)
            .flex_col()
            .w_full()
            .gap(px(t.space.s2))
            .p(px(t.space.s3))
            .rounded(px(t.radius.lg))
            .bg(bg)
            .border_1()
            .border_color(token_color(|c| c.border_default))
            .child(header)
            .child(
                text(self.content)
                    .typography(t.typography.body)
                    .text_color(fg),
            );

        if !self.children.is_empty() {
            bubble = bubble.child(
                view()
                    .flex_col()
                    .w_full()
                    .gap(px(t.space.s2))
                    .children(self.children),
            );
        }

        let show_branches = self.branch_count > 1;
        let show_actions = show_branches
            || self.on_copy.is_some()
            || self.on_regenerate.is_some()
            || self.on_feedback.is_some();

        if show_actions {
            let mut footer = view()
                .flex_row()
                .flex_wrap()
                .items_center()
                .gap(px(t.space.s1))
                .pt(px(t.space.s1));

            if show_branches {
                let idx = self.branch_index;
                let count = self.branch_count;
                let prev_cb = self.on_branch_change.clone();
                let next_cb = self.on_branch_change;

                let mut prev_btn = button(lbl.previous_branch)
                    .variant(ButtonVariant::Ghost)
                    .control_size(ControlSize::Sm)
                    .disabled(idx == 0);
                if let Some(cb) = prev_cb {
                    prev_btn = prev_btn.on_press(move || cb(idx.saturating_sub(1)));
                }

                let mut next_btn = button(lbl.next_branch)
                    .variant(ButtonVariant::Ghost)
                    .control_size(ControlSize::Sm)
                    .disabled(idx + 1 >= count);
                if let Some(cb) = next_cb {
                    next_btn = next_btn.on_press(move || cb((idx + 1).min(count - 1)));
                }

                footer = footer
                    .child(prev_btn)
                    .child(
                        text(format!("{} / {}", idx + 1, count))
                            .typography(t.typography.detail)
                            .text_color(token_color(|c| c.text_secondary)),
                    )
                    .child(next_btn);
            }

            if let Some(cb) = self.on_copy {
                footer = footer.child(
                    button(lbl.copy)
                        .variant(ButtonVariant::Ghost)
                        .control_size(ControlSize::Sm)
                        .icon_start(tokens::Icon::Copy)
                        .on_press(move || cb()),
                );
            }

            if let Some(cb) = self.on_regenerate {
                footer = footer.child(
                    button(lbl.regenerate)
                        .variant(ButtonVariant::Ghost)
                        .control_size(ControlSize::Sm)
                        .on_press(move || cb()),
                );
            }

            if let Some(cb) = self.on_feedback {
                let cb_up = cb.clone();
                let cb_down = cb;
                footer = footer
                    .child(
                        button(lbl.helpful)
                            .variant(if self.feedback == Some(MessageFeedback::Up) {
                                ButtonVariant::Secondary
                            } else {
                                ButtonVariant::Ghost
                            })
                            .control_size(ControlSize::Sm)
                            .on_press(move || cb_up(MessageFeedback::Up)),
                    )
                    .child(
                        button(lbl.not_helpful)
                            .variant(if self.feedback == Some(MessageFeedback::Down) {
                                ButtonVariant::Secondary
                            } else {
                                ButtonVariant::Ghost
                            })
                            .control_size(ControlSize::Sm)
                            .on_press(move || cb_down(MessageFeedback::Down)),
                    );
            }

            bubble = bubble.child(footer);
        }

        apply_style(bubble, self.style).into_element()
    }
}

// ---------------------------------------------------------------------------
// PromptInput
// ---------------------------------------------------------------------------

/// Selectable model option for [`PromptInput`].
#[derive(Debug, Clone, PartialEq, Eq, Default, JsObject)]
pub struct PromptOption {
    /// Model identifier value.
    pub value: SharedString,
    /// Display label for the model.
    pub label: SharedString,
}

impl PromptOption {
    pub fn new(value: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            value: value.into(),
            label: label.into(),
        }
    }
}

/// Attached file or context chip for [`PromptInput`].
#[derive(Debug, Clone, PartialEq, Eq, Default, JsObject)]
pub struct PromptAttachment {
    /// Unique identifier for the attachment.
    pub id: SharedString,
    /// Display label for the attachment.
    pub label: SharedString,
}

impl PromptAttachment {
    pub fn new(id: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
        }
    }
}

/// Mention or slash command trigger emitted by [`PromptInput`].
#[derive(Debug, Clone, PartialEq, Eq, Default, JsObject)]
pub struct PromptTrigger {
    /// Trigger prefix (`"@"` or `"/"`).
    pub trigger: SharedString,
    /// Query text following the trigger prefix.
    pub query: SharedString,
}

/// Transport-agnostic chat composer supporting multiline input, attachments, model selection,
/// mention/slash trigger callbacks, and submit/stop toggle.
pub struct PromptInput {
    label: SharedString,
    value: SharedString,
    placeholder: Option<SharedString>,
    disabled: bool,
    streaming: bool,
    models: Vec<PromptOption>,
    model: Option<SharedString>,
    attachments: Vec<PromptAttachment>,
    submit_label: Option<SharedString>,
    stop_label: Option<SharedString>,
    attach_label: Option<SharedString>,
    on_change: Option<Rc<dyn Fn(SharedString)>>,
    on_submit: Option<Rc<dyn Fn(SharedString)>>,
    on_stop: Option<Rc<dyn Fn()>>,
    on_model_change: Option<Rc<dyn Fn(SharedString)>>,
    on_attach: Option<Rc<dyn Fn()>>,
    on_remove_attachment: Option<Rc<dyn Fn(SharedString)>>,
    on_trigger: Option<Rc<dyn Fn(SharedString, SharedString)>>,
    style: StyleRefinement,
}

impl PromptInput {
    pub fn new(label: impl Into<SharedString>, value: impl Into<SharedString>) -> Self {
        Self {
            label: label.into(),
            value: value.into(),
            placeholder: None,
            disabled: false,
            streaming: false,
            models: Vec::new(),
            model: None,
            attachments: Vec::new(),
            submit_label: None,
            stop_label: None,
            attach_label: None,
            on_change: None,
            on_submit: None,
            on_stop: None,
            on_model_change: None,
            on_attach: None,
            on_remove_attachment: None,
            on_trigger: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn placeholder(mut self, placeholder: impl Into<SharedString>) -> Self {
        self.placeholder = Some(placeholder.into());
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub const fn streaming(mut self, streaming: bool) -> Self {
        self.streaming = streaming;
        self
    }

    pub fn models(mut self, models: impl IntoIterator<Item = PromptOption>) -> Self {
        self.models = models.into_iter().collect();
        self
    }

    pub fn model(mut self, model: impl Into<SharedString>) -> Self {
        self.model = Some(model.into());
        self
    }

    pub fn attachments(mut self, attachments: impl IntoIterator<Item = PromptAttachment>) -> Self {
        self.attachments = attachments.into_iter().collect();
        self
    }

    pub fn submit_label(mut self, label: impl Into<SharedString>) -> Self {
        self.submit_label = Some(label.into());
        self
    }

    pub fn stop_label(mut self, label: impl Into<SharedString>) -> Self {
        self.stop_label = Some(label.into());
        self
    }

    pub fn attach_label(mut self, label: impl Into<SharedString>) -> Self {
        self.attach_label = Some(label.into());
        self
    }

    pub fn on_change(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }

    pub fn on_submit(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_submit = Some(Rc::new(handler));
        self
    }

    pub fn on_stop(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_stop = Some(Rc::new(handler));
        self
    }

    pub fn on_model_change(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_model_change = Some(Rc::new(handler));
        self
    }

    pub fn on_attach(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_attach = Some(Rc::new(handler));
        self
    }

    pub fn on_remove_attachment(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_remove_attachment = Some(Rc::new(handler));
        self
    }

    pub fn on_trigger(mut self, handler: impl Fn(SharedString, SharedString) + 'static) -> Self {
        self.on_trigger = Some(Rc::new(handler));
        self
    }
}

styled_root!(PromptInput);

impl IntoElement for PromptInput {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let lbl = labels();
        let current_value = signal(self.value.clone());

        let bg = if self.disabled {
            token_color(|c| c.background_disabled)
        } else {
            token_color(|c| c.field_background)
        };

        let mut host = view()
            .label(self.label.clone())
            .flex_col()
            .w_full()
            .gap(px(t.space.s2))
            .p(px(t.space.s3))
            .rounded(px(t.radius.lg))
            .bg(bg)
            .border_1()
            .border_color(token_color(|c| c.field_border));

        if !self.attachments.is_empty() {
            let mut chips = view()
                .flex_row()
                .flex_wrap()
                .items_center()
                .gap(px(t.space.s1));
            for attachment in self.attachments {
                let mut chip = view()
                    .flex_row()
                    .items_center()
                    .gap(px(t.space.s1))
                    .px(px(t.space.s2))
                    .py(px(2.0))
                    .rounded(px(t.radius.full))
                    .bg(token_color(|c| c.background_raised))
                    .border_1()
                    .border_color(token_color(|c| c.border_default))
                    .child(
                        text(attachment.label.clone())
                            .typography(t.typography.detail)
                            .text_color(token_color(|c| c.text_primary)),
                    );
                if let Some(cb) = self.on_remove_attachment.clone() {
                    let id = attachment.id;
                    let remove_lbl = format_remove_label(&lbl.remove_item, &attachment.label);
                    chip = chip.child(
                        nsh_base::button()
                            .disabled(self.disabled)
                            .accessibility_label(Some(SharedString::from(remove_lbl)))
                            .on_press(move |(): &()| cb(id.clone()))
                            .child(
                                text("×")
                                    .typography(t.typography.detail)
                                    .text_color(token_color(|c| c.text_secondary)),
                            ),
                    );
                }
                chips = chips.child(chip);
            }
            host = host.child(chips);
        }

        let on_change = self.on_change;
        let on_trigger = self.on_trigger;
        let on_submit_field = self.on_submit.clone();

        let mut field = nsh_base::input()
            .default_value(self.value.to_string())
            .multiline(true)
            .readonly(self.disabled)
            .w_full()
            .min_h(px(48.0))
            .typography(t.typography.body)
            .text_color(if self.disabled {
                token_color(|c| c.text_disabled)
            } else {
                token_color(|c| c.text_primary)
            })
            .placeholder_color(move || active_hsla(|c| c.text_tertiary))
            .caret_color(move || active_hsla(|c| c.text_primary))
            .on_change(move |val: &str| {
                let next = SharedString::from(val.to_owned());
                current_value.set(next.clone());
                if let Some(cb) = &on_change {
                    cb(next);
                }
                if let Some(cb) = &on_trigger
                    && let Some((trigger, query)) = detect_prompt_trigger(val)
                {
                    cb(trigger, query);
                }
            });

        if let Some(ph) = self.placeholder {
            field = field.placeholder(ph.to_string());
        }
        if let Some(cb) = on_submit_field {
            field = field.on_submit(move |val: &str| cb(SharedString::from(val.to_owned())));
        }

        host = host.child(field);

        let mut left_controls = view()
            .flex_row()
            .flex_wrap()
            .items_center()
            .gap(px(t.space.s1));

        if self.on_attach.is_some() || self.attach_label.is_some() {
            let attach_text = self.attach_label.unwrap_or(lbl.attach);
            let mut attach_btn = button(attach_text)
                .variant(ButtonVariant::Ghost)
                .control_size(ControlSize::Sm)
                .disabled(self.disabled);
            if let Some(cb) = self.on_attach {
                attach_btn = attach_btn.on_press(move || cb());
            }
            left_controls = left_controls.child(attach_btn);
        }

        for option in self.models {
            let selected = self.model.as_deref() == Some(option.value.as_ref());
            let mut model_btn = button(option.label)
                .variant(if selected {
                    ButtonVariant::Secondary
                } else {
                    ButtonVariant::Ghost
                })
                .control_size(ControlSize::Sm)
                .disabled(self.disabled);
            if let Some(cb) = self.on_model_change.clone() {
                let val = option.value;
                model_btn = model_btn.on_press(move || cb(val.clone()));
            }
            left_controls = left_controls.child(model_btn);
        }

        let primary_action = if self.streaming {
            let stop_text = self.stop_label.unwrap_or(lbl.stop);
            let mut stop_btn = button(stop_text)
                .variant(ButtonVariant::Danger)
                .control_size(ControlSize::Sm)
                .disabled(self.disabled);
            if let Some(cb) = self.on_stop {
                stop_btn = stop_btn.on_press(move || cb());
            }
            stop_btn
        } else {
            let send_text = self.submit_label.unwrap_or(lbl.send);
            let mut send_btn = button(send_text)
                .variant(ButtonVariant::Primary)
                .control_size(ControlSize::Sm)
                .disabled(self.disabled);
            if let Some(cb) = self.on_submit {
                send_btn = send_btn.on_press(move || cb(current_value.get_untracked()));
            }
            send_btn
        };

        let toolbar = view()
            .flex_row()
            .flex_wrap()
            .items_center()
            .justify_between()
            .w_full()
            .gap(px(t.space.s2))
            .child(left_controls)
            .child(primary_action);

        host = host.child(toolbar);
        apply_style(host, self.style).into_element()
    }
}

// ---------------------------------------------------------------------------
// Reasoning
// ---------------------------------------------------------------------------

/// Execution status of a [`ReasoningStep`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum ReasoningStepStatus {
    /// Step has not started yet.
    Pending,
    /// Step is actively running.
    Running,
    /// Step is complete.
    #[default]
    Done,
}

/// One step in a [`Reasoning`] trace.
#[derive(Debug, Clone, PartialEq, Eq, Default, JsObject)]
pub struct ReasoningStep {
    /// Unique identifier for this step.
    pub id: SharedString,
    /// Short summary label for the step.
    pub label: SharedString,
    /// Optional longer detail text for the step.
    pub detail: Option<SharedString>,
    /// Execution status of the step.
    #[prop(default)]
    pub status: ReasoningStepStatus,
}

impl ReasoningStep {
    pub fn new(id: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            detail: None,
            status: ReasoningStepStatus::Done,
        }
    }

    pub fn detail(mut self, detail: impl Into<SharedString>) -> Self {
        self.detail = Some(detail.into());
        self
    }

    pub const fn status(mut self, status: ReasoningStepStatus) -> Self {
        self.status = status;
        self
    }
}

/// Collapsible chain-of-thought disclosure displaying streaming or completed reasoning steps and
/// elapsed duration.
pub struct Reasoning {
    steps: Vec<ReasoningStep>,
    title: Option<SharedString>,
    summary: Option<SharedString>,
    streaming: bool,
    duration_ms: Option<u32>,
    open: Option<bool>,
    default_open: bool,
    on_open_change: Option<Rc<dyn Fn(bool)>>,
    style: StyleRefinement,
}

impl Reasoning {
    pub fn new(steps: impl IntoIterator<Item = ReasoningStep>) -> Self {
        Self {
            steps: steps.into_iter().collect(),
            title: None,
            summary: None,
            streaming: false,
            duration_ms: None,
            open: None,
            default_open: false,
            on_open_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn title(mut self, title: impl Into<SharedString>) -> Self {
        self.title = Some(title.into());
        self
    }

    pub fn summary(mut self, summary: impl Into<SharedString>) -> Self {
        self.summary = Some(summary.into());
        self
    }

    pub const fn streaming(mut self, streaming: bool) -> Self {
        self.streaming = streaming;
        self
    }

    pub const fn duration_ms(mut self, duration_ms: u32) -> Self {
        self.duration_ms = Some(duration_ms);
        self
    }

    pub const fn open(mut self, open: bool) -> Self {
        self.open = Some(open);
        self
    }

    pub const fn default_open(mut self, default_open: bool) -> Self {
        self.default_open = default_open;
        self
    }

    pub fn on_open_change(mut self, handler: impl Fn(bool) + 'static) -> Self {
        self.on_open_change = Some(Rc::new(handler));
        self
    }
}

styled_root!(Reasoning);

impl IntoElement for Reasoning {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let s = sizes();
        let lbl = labels();
        let is_open = signal(self.open.unwrap_or(self.default_open));
        let on_change = self.on_open_change;
        let title_text = self.title.unwrap_or(lbl.reasoning);

        let mut header_left = view()
            .flex_row()
            .items_center()
            .gap(px(t.space.s2))
            .when(self.streaming, |v| {
                v.child(spinner().spinner_size(SpinnerSize::Sm))
            })
            .child(
                text(title_text)
                    .typography(t.typography.label)
                    .text_color(token_color(|c| c.text_primary)),
            );

        if let Some(ms) = self.duration_ms {
            header_left = header_left.child(
                text(format_duration_ms(ms))
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.text_secondary)),
            );
        }

        let trigger = nsh_base::button()
            .expanded(move || Some(is_open.get()))
            .flex_row()
            .items_center()
            .justify_between()
            .w_full()
            .min_h(px(s.control_md))
            .px(px(t.space.s3))
            .py(px(t.space.s2))
            .hover(|st| st.bg(token_color(|c| c.control_hover)))
            .on_press(move |(): &()| {
                let next = !is_open.get_untracked();
                is_open.set(next);
                if let Some(cb) = &on_change {
                    cb(next);
                }
            })
            .child(header_left)
            .child(
                icon(tokens::Icon::ChevronDown)
                    .icon_size(IconSize::Sm)
                    .text_color(token_color(|c| c.text_secondary)),
            );

        let mut body = view()
            .flex_col()
            .w_full()
            .gap(px(t.space.s2))
            .px(px(t.space.s3))
            .pb(px(t.space.s3))
            .style_when(move || !is_open.get(), |st| st.hidden());

        if let Some(summary) = self.summary {
            body = body.child(
                text(summary)
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.text_secondary)),
            );
        }

        for step in self.steps {
            let dot_color = match step.status {
                ReasoningStepStatus::Pending => token_color(|c| c.text_tertiary),
                ReasoningStepStatus::Running => token_color(|c| c.status_info),
                ReasoningStepStatus::Done => token_color(|c| c.status_success),
            };
            let mut step_text = view().flex_col().flex_1().gap(px(2.0)).child(
                text(step.label)
                    .typography(t.typography.body)
                    .text_color(token_color(|c| c.text_primary)),
            );
            if let Some(detail) = step.detail {
                step_text = step_text.child(
                    text(detail)
                        .typography(t.typography.detail)
                        .text_color(token_color(|c| c.text_secondary)),
                );
            }
            body = body.child(
                view()
                    .flex_row()
                    .items_center()
                    .gap(px(t.space.s2))
                    .child(
                        view()
                            .w(px(8.0))
                            .h(px(8.0))
                            .rounded(px(t.radius.full))
                            .bg(dot_color),
                    )
                    .child(step_text),
            );
        }

        let host = view()
            .flex_col()
            .w_full()
            .rounded(px(t.radius.lg))
            .bg(token_color(|c| c.background_surface))
            .border_1()
            .border_color(token_color(|c| c.border_default))
            .overflow_hidden()
            .child(trigger)
            .child(body);

        apply_style(host, self.style).into_element()
    }
}

// ---------------------------------------------------------------------------
// Sources
// ---------------------------------------------------------------------------

/// Presentation variant of [`Sources`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum SourcesVariant {
    /// Inline wrapped row of citation pills.
    #[default]
    Inline,
    /// Stacked vertical list of citation cards.
    List,
}

/// A single cited source item in [`Sources`].
#[derive(Debug, Clone, PartialEq, Eq, Default, JsObject)]
pub struct SourceItem {
    /// Unique identifier for the source.
    pub id: SharedString,
    /// Display title of the source.
    pub title: SharedString,
    /// Optional URL of the source.
    pub url: Option<SharedString>,
    /// Optional domain label (e.g. `"docs.rs"`).
    pub domain: Option<SharedString>,
    /// Optional excerpt snippet shown in list layout.
    pub snippet: Option<SharedString>,
}

impl SourceItem {
    pub fn new(id: impl Into<SharedString>, title: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            title: title.into(),
            url: None,
            domain: None,
            snippet: None,
        }
    }

    pub fn url(mut self, url: impl Into<SharedString>) -> Self {
        self.url = Some(url.into());
        self
    }

    pub fn domain(mut self, domain: impl Into<SharedString>) -> Self {
        self.domain = Some(domain.into());
        self
    }

    pub fn snippet(mut self, snippet: impl Into<SharedString>) -> Self {
        self.snippet = Some(snippet.into());
        self
    }
}

/// Displays inline citation pills or an expandable list of cited references with title, domain/URL,
/// and optional snippet.
pub struct Sources {
    label: SharedString,
    items: Vec<SourceItem>,
    variant: Option<SourcesVariant>,
    on_select: Option<Rc<dyn Fn(SharedString)>>,
    style: StyleRefinement,
}

impl Sources {
    pub fn new(
        label: impl Into<SharedString>,
        items: impl IntoIterator<Item = SourceItem>,
    ) -> Self {
        Self {
            label: label.into(),
            items: items.into_iter().collect(),
            variant: None,
            on_select: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn variant(mut self, variant: SourcesVariant) -> Self {
        self.variant = Some(variant);
        self
    }

    pub fn on_select(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_select = Some(Rc::new(handler));
        self
    }
}

styled_root!(Sources);

impl IntoElement for Sources {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let lbl = labels();
        let spec = defaults().sources;
        let variant = self.variant.or(spec.variant).unwrap_or_default();
        let host_label = if self.label.is_empty() {
            lbl.sources
        } else {
            self.label
        };

        let mut host = match variant {
            SourcesVariant::Inline => view()
                .label(host_label)
                .flex_row()
                .flex_wrap()
                .items_center()
                .gap(px(t.space.s2)),
            SourcesVariant::List => view()
                .label(host_label)
                .flex_col()
                .w_full()
                .gap(px(t.space.s2)),
        };

        for (idx, item) in self.items.into_iter().enumerate() {
            let num = idx + 1;
            let meta = item.domain.or(item.url);
            let a11y_label = match &meta {
                Some(m) => SharedString::from(format!("[{num}] {} ({m})", item.title)),
                None => SharedString::from(format!("[{num}] {}", item.title)),
            };

            let on_select = self.on_select.clone();
            let item_id = item.id;

            let card_el: AnyElement = match variant {
                SourcesVariant::Inline => {
                    let mut pill = nsh_base::button()
                        .accessibility_label(Some(a11y_label))
                        .flex_row()
                        .items_center()
                        .gap(px(t.space.s1))
                        .px(px(t.space.s2))
                        .py(px(4.0))
                        .rounded(px(t.radius.full))
                        .bg(token_color(|c| c.background_surface))
                        .border_1()
                        .border_color(token_color(|c| c.border_default))
                        .hover(|st| st.bg(token_color(|c| c.control_hover)))
                        .child(
                            text(format!("[{num}]"))
                                .typography(t.typography.detail)
                                .text_color(token_color(|c| c.text_accent)),
                        )
                        .child(
                            text(item.title)
                                .typography(t.typography.detail)
                                .text_color(token_color(|c| c.text_primary)),
                        );
                    if let Some(m) = meta {
                        pill = pill.child(
                            text(m)
                                .typography(t.typography.detail)
                                .text_color(token_color(|c| c.text_secondary)),
                        );
                    }
                    if let Some(cb) = on_select {
                        pill = pill.on_press(move |(): &()| cb(item_id.clone()));
                    }
                    pill.into_element()
                }
                SourcesVariant::List => {
                    let mut row_content = view().flex_col().flex_1().gap(px(2.0)).child(
                        view()
                            .flex_row()
                            .items_center()
                            .gap(px(t.space.s2))
                            .child(
                                text(format!("[{num}]"))
                                    .typography(t.typography.detail)
                                    .text_color(token_color(|c| c.text_accent)),
                            )
                            .child(
                                text(item.title)
                                    .typography(t.typography.body_strong)
                                    .text_color(token_color(|c| c.text_primary)),
                            ),
                    );
                    if let Some(m) = meta {
                        row_content = row_content.child(
                            text(m)
                                .typography(t.typography.detail)
                                .text_color(token_color(|c| c.text_secondary)),
                        );
                    }
                    if let Some(snippet) = item.snippet {
                        row_content = row_content.child(
                            text(snippet)
                                .typography(t.typography.detail)
                                .text_color(token_color(|c| c.text_secondary)),
                        );
                    }
                    let mut item_btn = nsh_base::button()
                        .accessibility_label(Some(a11y_label))
                        .w_full()
                        .flex_row()
                        .items_center()
                        .p(px(t.space.s3))
                        .rounded(px(t.radius.md))
                        .bg(token_color(|c| c.background_surface))
                        .border_1()
                        .border_color(token_color(|c| c.border_default))
                        .hover(|st| st.bg(token_color(|c| c.control_hover)))
                        .child(row_content);
                    if let Some(cb) = on_select {
                        item_btn = item_btn.on_press(move |(): &()| cb(item_id.clone()));
                    }
                    item_btn.into_element()
                }
            };
            host = host.child(card_el);
        }

        apply_style(host, self.style).into_element()
    }
}

// ---------------------------------------------------------------------------
// ToolCall
// ---------------------------------------------------------------------------

/// Execution status of a [`ToolCall`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum ToolCallStatus {
    /// Queued and not yet started.
    #[default]
    Pending,
    /// Currently executing.
    Running,
    /// Completed successfully.
    Success,
    /// Failed with an error.
    Error,
}

/// Collapsible execution trace card showing a tool invocation name, status, duration, input
/// payload, and output result.
pub struct ToolCall {
    name: SharedString,
    status: ToolCallStatus,
    input: Option<SharedString>,
    output: Option<SharedString>,
    duration_ms: Option<u32>,
    open: Option<bool>,
    default_open: bool,
    on_open_change: Option<Rc<dyn Fn(bool)>>,
    style: StyleRefinement,
}

impl ToolCall {
    pub fn new(name: impl Into<SharedString>, status: ToolCallStatus) -> Self {
        Self {
            name: name.into(),
            status,
            input: None,
            output: None,
            duration_ms: None,
            open: None,
            default_open: false,
            on_open_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn input(mut self, input: impl Into<SharedString>) -> Self {
        self.input = Some(input.into());
        self
    }

    pub fn output(mut self, output: impl Into<SharedString>) -> Self {
        self.output = Some(output.into());
        self
    }

    pub const fn duration_ms(mut self, duration_ms: u32) -> Self {
        self.duration_ms = Some(duration_ms);
        self
    }

    pub const fn open(mut self, open: bool) -> Self {
        self.open = Some(open);
        self
    }

    pub const fn default_open(mut self, default_open: bool) -> Self {
        self.default_open = default_open;
        self
    }

    pub fn on_open_change(mut self, handler: impl Fn(bool) + 'static) -> Self {
        self.on_open_change = Some(Rc::new(handler));
        self
    }
}

styled_root!(ToolCall);

impl IntoElement for ToolCall {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let s = sizes();
        let is_open = signal(self.open.unwrap_or(self.default_open));
        let on_change = self.on_open_change;

        let (status_label, badge_bg, badge_fg) = match self.status {
            ToolCallStatus::Pending => (
                "Pending",
                token_color(|c| c.badge_neutral_background),
                token_color(|c| c.badge_neutral_text),
            ),
            ToolCallStatus::Running => (
                "Running",
                token_color(|c| c.status_info_subtle),
                token_color(|c| c.status_info),
            ),
            ToolCallStatus::Success => (
                "Success",
                token_color(|c| c.status_success_subtle),
                token_color(|c| c.status_success),
            ),
            ToolCallStatus::Error => (
                "Error",
                token_color(|c| c.status_danger_subtle),
                token_color(|c| c.status_danger),
            ),
        };

        let a11y_label = SharedString::from(format!("{} ({status_label})", self.name));

        let mut header_left = view()
            .flex_row()
            .items_center()
            .gap(px(t.space.s2))
            .when(self.status == ToolCallStatus::Running, |v| {
                v.child(spinner().spinner_size(SpinnerSize::Sm))
            })
            .child(
                text(self.name)
                    .typography(t.typography.detail)
                    .font_family(mono_font(t))
                    .text_color(token_color(|c| c.text_primary)),
            )
            .child(
                view()
                    .px(px(t.space.s2))
                    .py(px(2.0))
                    .rounded(px(t.radius.full))
                    .bg(badge_bg)
                    .child(
                        text(status_label)
                            .typography(t.typography.detail)
                            .text_color(badge_fg),
                    ),
            );

        if let Some(ms) = self.duration_ms {
            header_left = header_left.child(
                text(format_duration_ms(ms))
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.text_secondary)),
            );
        }

        let trigger = nsh_base::button()
            .accessibility_label(Some(a11y_label))
            .expanded(move || Some(is_open.get()))
            .flex_row()
            .items_center()
            .justify_between()
            .w_full()
            .min_h(px(s.control_md))
            .px(px(t.space.s3))
            .py(px(t.space.s2))
            .hover(|st| st.bg(token_color(|c| c.control_hover)))
            .on_press(move |(): &()| {
                let next = !is_open.get_untracked();
                is_open.set(next);
                if let Some(cb) = &on_change {
                    cb(next);
                }
            })
            .child(header_left)
            .child(
                icon(tokens::Icon::ChevronDown)
                    .icon_size(IconSize::Sm)
                    .text_color(token_color(|c| c.text_secondary)),
            );

        let mut body = view()
            .flex_col()
            .w_full()
            .gap(px(t.space.s2))
            .px(px(t.space.s3))
            .pb(px(t.space.s3))
            .style_when(move || !is_open.get(), |st| st.hidden());

        if let Some(input) = self.input {
            body = body.child(
                view()
                    .flex_col()
                    .w_full()
                    .gap(px(t.space.s1))
                    .child(
                        text("Input")
                            .typography(t.typography.detail)
                            .text_color(token_color(|c| c.text_secondary)),
                    )
                    .child(
                        view()
                            .w_full()
                            .p(px(t.space.s2))
                            .rounded(px(t.radius.md))
                            .bg(token_color(|c| c.background_raised))
                            .child(
                                text(input)
                                    .typography(t.typography.detail)
                                    .font_family(mono_font(t))
                                    .text_color(token_color(|c| c.text_primary)),
                            ),
                    ),
            );
        }

        if let Some(output) = self.output {
            body = body.child(
                view()
                    .flex_col()
                    .w_full()
                    .gap(px(t.space.s1))
                    .child(
                        text("Output")
                            .typography(t.typography.detail)
                            .text_color(token_color(|c| c.text_secondary)),
                    )
                    .child(
                        view()
                            .w_full()
                            .p(px(t.space.s2))
                            .rounded(px(t.radius.md))
                            .bg(token_color(|c| c.background_raised))
                            .child(
                                text(output)
                                    .typography(t.typography.detail)
                                    .font_family(mono_font(t))
                                    .text_color(token_color(|c| c.text_primary)),
                            ),
                    ),
            );
        }

        let host = view()
            .flex_col()
            .w_full()
            .rounded(px(t.radius.lg))
            .bg(token_color(|c| c.background_surface))
            .border_1()
            .border_color(token_color(|c| c.border_default))
            .overflow_hidden()
            .child(trigger)
            .child(body);

        apply_style(host, self.style).into_element()
    }
}
