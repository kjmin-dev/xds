//! Native TSX bindings for Tier 3 AI / Agentic UI primitives: [`AgentApproval`],
//! [`Conversation`], [`DiffView`], [`Message`], [`PromptInput`], [`Reasoning`], [`Sources`],
//! and [`ToolCall`].

use std::rc::Rc;

use nsh_core::prelude::*;

use super::{controlled, rendered};
use crate::components::tier3 as c;

pub use c::{
    AgentApprovalStatus, AgentApprovalTone, DiffLine, DiffLineType, DiffViewLayout,
    MessageFeedback, MessageRole, PromptAttachment, PromptOption, PromptTrigger, ReasoningStep,
    ReasoningStepStatus, SourceItem, SourcesVariant, ToolCallStatus,
};

// ---------------------------------------------------------------------------
// AgentApproval
// ---------------------------------------------------------------------------

/// The props of [`AgentApproval`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct AgentApprovalProps {
    /// Heading naming the proposed agent action.
    pub title: Prop<SharedString>,
    /// Optional explanation of what the action will do.
    pub description: Prop<Option<SharedString>>,
    /// Risk level tone (`"low"`, `"medium"`, or `"high"`).
    pub tone: Prop<Option<AgentApprovalTone>>,
    /// Current decision status (`"pending"`, `"approved"`, `"rejected"`, or `"edited"`).
    pub status: Prop<Option<AgentApprovalStatus>>,
    /// Optional command or payload preview shown in monospace.
    pub details: Prop<Option<SharedString>>,
    /// Custom label for the approve button.
    pub approve_label: Prop<Option<SharedString>>,
    /// Custom label for the reject button.
    pub reject_label: Prop<Option<SharedString>>,
    /// Custom label for the edit button.
    pub edit_label: Prop<Option<SharedString>>,
}

/// The events of [`AgentApproval`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum AgentApprovalEvent {
    /// Fired when the user approves the proposed action.
    Approve,
    /// Fired when the user rejects the proposed action.
    Reject,
    /// Fired when the user chooses to edit the proposed action.
    Edit,
}

/// Presents an inline human-in-the-loop confirmation card for approving, rejecting, or editing a
/// proposed agent action with risk level and status.
#[component]
pub fn AgentApproval(props: AgentApprovalProps, cx: Scope<AgentApprovalEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::AgentApproval::new(props.title.get());
        if let Some(value) = props.description.get() {
            it = it.description(value);
        }
        if let Some(value) = props.tone.get() {
            it = it.tone(value);
        }
        it = it.status(move || props.status.get().unwrap_or_default());
        if let Some(value) = props.details.get() {
            it = it.details(value);
        }
        if let Some(value) = props.approve_label.get() {
            it = it.approve_label(value);
        }
        if let Some(value) = props.reject_label.get() {
            it = it.reject_label(value);
        }
        if let Some(value) = props.edit_label.get() {
            it = it.edit_label(value);
        }
        it = it.on_approve(move || cx.emit(AgentApprovalEvent::Approve));
        it = it.on_reject(move || cx.emit(AgentApprovalEvent::Reject));
        it = it.on_edit(move || cx.emit(AgentApprovalEvent::Edit));
        it.into_element()
    })
}

// ---------------------------------------------------------------------------
// Conversation
// ---------------------------------------------------------------------------

/// The props of [`Conversation`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct ConversationProps {
    /// Accessible name for the conversation feed.
    pub label: Prop<SharedString>,
    /// Empty-state message shown when there are no children.
    pub empty: Prop<Option<SharedString>>,
    /// Whether an assistant response is currently streaming.
    pub streaming: Prop<Option<bool>>,
    /// Whether the feed is at its end, which it then follows. Without it the feed goes by its
    /// own scroll position.
    pub at_bottom: Prop<Option<bool>>,
    /// Custom label for the jump-to-latest button.
    pub jump_to_latest_label: Prop<Option<SharedString>>,
    /// The messages of a short feed, all of which are made.
    pub children: Prop<Option<Slot>>,
    /// How many messages `renderItem` draws. A long feed makes those near the ones in view.
    pub count: Prop<Option<usize>>,
    /// What tells each message from the others, from the oldest. With it the feed keeps its
    /// place when earlier messages are put before those it has.
    pub item_key: Prop<Option<Vec<SharedString>>>,
    /// Draws the message at this place, counted from the oldest.
    pub render_item: Prop<Option<Renderer<usize>>>,
}

/// The events of [`Conversation`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum ConversationEvent {
    /// The scroll reached the feed's end, or left it.
    AtBottomChange(bool),
    /// Fired when the user presses the jump-to-latest control.
    JumpToLatest,
}

/// A feed of messages that stays at the newest one while the reader is there. A scroll up lets
/// go of it, and a control then offers the way back.
#[component]
pub fn Conversation(props: ConversationProps, cx: Scope<ConversationEvent>) -> impl IntoElement {
    // Whether it draws its rows, which a function made anew each time does not change.
    let draws = computed(move || props.render_item.get().is_some());
    let keyed = computed(move || props.item_key.get().is_some());
    dynamic(move || {
        let mut it = c::Conversation::new(props.label.get())
            .streaming(move || props.streaming.get().unwrap_or_default());
        it.at_bottom = Reactive::Bound(Rc::new(move || props.at_bottom.get()));
        if let Some(value) = props.empty.get() {
            it = it.empty(value);
        }
        if let Some(value) = props.jump_to_latest_label.get() {
            it = it.jump_to_latest_label(value);
        }
        if draws.get() {
            it = it
                .count(move || props.count.get().unwrap_or_default())
                .render_item(move |index| {
                    rendered(props.render_item.get().as_ref(), index.to_string(), index)
                });
            if keyed.get() {
                it = it.item_key(move |index| {
                    let key = props
                        .item_key
                        .with(|keys| keys.as_ref().and_then(|keys| keys.get(index)).cloned());
                    key.unwrap_or_else(|| index.to_string().into())
                });
            }
        } else if let Some(value) = props.children.get() {
            it = it.child(value.element());
        }
        it = it.on_at_bottom_change(move |at| cx.emit(ConversationEvent::AtBottomChange(at)));
        it = it.on_jump_to_latest(move || cx.emit(ConversationEvent::JumpToLatest));
        it.into_element()
    })
}

// ---------------------------------------------------------------------------
// DiffView
// ---------------------------------------------------------------------------

/// The props of [`DiffView`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct DiffViewProps {
    /// Accessible name for the diff region.
    pub label: Prop<SharedString>,
    /// Diff lines to display.
    #[prop(default)]
    pub lines: Prop<Vec<DiffLine>>,
    /// Optional filename displayed in the header bar.
    pub filename: Prop<Option<SharedString>>,
    /// Diff layout (`"unified"` or `"split"`).
    pub layout: Prop<Option<DiffViewLayout>>,
    /// Whether to display line number gutters.
    pub show_line_numbers: Prop<Option<bool>>,
}

/// Displays code or text additions and removals in a unified or split diff layout with optional
/// line numbers.
#[component]
pub fn DiffView(props: DiffViewProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::DiffView::new(props.label.get(), props.lines.get());
        if let Some(value) = props.filename.get() {
            it = it.filename(value);
        }
        if let Some(value) = props.layout.get() {
            it = it.layout(value);
        }
        if let Some(value) = props.show_line_numbers.get() {
            it = it.show_line_numbers(value);
        }
        it.into_element()
    })
}

// ---------------------------------------------------------------------------
// Message
// ---------------------------------------------------------------------------

/// An action button a [`Message`] can show in TSX.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PropEnum)]
pub enum MessageAction {
    /// Copy the message text.
    Copy,
    /// Ask for another response.
    Regenerate,
    /// Rate the response as helpful or not helpful.
    Feedback,
}

/// The props of [`Message`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct MessageProps {
    /// Sender role (`"user"`, `"assistant"`, or `"system"`).
    pub role: Prop<MessageRole>,
    /// Primary text content of the message.
    pub content: Prop<SharedString>,
    /// Draws `content` as Markdown: headings, lists, quotes, code, tables, links and emphasis.
    /// HTML in it stays text, a picture is a link to it, and only `http`, `https` and `mailto`
    /// addresses open.
    pub markdown: Prop<Option<bool>>,
    /// Optional display name for the message author.
    pub author: Prop<Option<SharedString>>,
    /// Optional formatted timestamp shown in the header.
    pub timestamp: Prop<Option<SharedString>>,
    /// Whether the message is currently streaming.
    pub streaming: Prop<Option<bool>>,
    /// Zero-based index of the active response branch.
    pub branch_index: Prop<Option<usize>>,
    /// Total number of available response branches.
    pub branch_count: Prop<Option<usize>>,
    /// Active feedback sentiment (`"up"` or `"down"`).
    pub feedback: Prop<Option<MessageFeedback>>,
    /// Which action buttons (`"copy"`, `"regenerate"`, `"feedback"`) to show.
    pub actions: Prop<Option<Vec<MessageAction>>>,
    /// Whether the app opens the links of a message in Markdown itself, when `onLinkPress` gives
    /// it one. Without it the system does, and `onLinkPress` is not called.
    pub own_links: Prop<Option<bool>>,
    /// Optional nested content such as tool calls, reasoning, or sources.
    pub children: Prop<Option<Slot>>,
}

/// The events of [`Message`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum MessageEvent {
    /// Fired when the user navigates to another response branch, with its zero-based index.
    BranchChange(usize),
    /// Fired when the user presses a link that the app opens (`ownLinks`), with its address.
    LinkPress(SharedString),
    /// Fired when the user presses the copy action.
    Copy,
    /// Fired when the user presses the regenerate action.
    Regenerate,
    /// Fired when the user selects helpful or not-helpful feedback.
    Feedback(MessageFeedback),
}

/// Renders a single conversation message with role-specific styling, streaming indicator, branch
/// navigation, and copy/regenerate/feedback actions.
#[component]
pub fn Message(props: MessageProps, cx: Scope<MessageEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::Message::new(props.role.get(), move || props.content.get())
            .markdown(props.markdown.get().unwrap_or_default())
            .streaming(move || props.streaming.get().unwrap_or_default());
        if let Some(value) = props.author.get() {
            it = it.author(value);
        }
        if let Some(value) = props.timestamp.get() {
            it = it.timestamp(value);
        }
        if let Some(value) = props.branch_index.get() {
            it = it.branch_index(value);
        }
        if let Some(value) = props.branch_count.get() {
            it = it.branch_count(value);
        }
        if let Some(value) = props.feedback.get() {
            it = it.feedback(value);
        }
        if let Some(value) = props.children.get() {
            it = it.child(value.element());
        }
        it = it.on_branch_change(move |index| cx.emit(MessageEvent::BranchChange(index)));
        if props.own_links.get().unwrap_or_default() {
            it = it.on_link_press(move |href| cx.emit(MessageEvent::LinkPress(href)));
        }
        let actions = props.actions.get().unwrap_or_default();
        if actions.contains(&MessageAction::Copy) {
            it = it.on_copy(move || cx.emit(MessageEvent::Copy));
        }
        if actions.contains(&MessageAction::Regenerate) {
            it = it.on_regenerate(move || cx.emit(MessageEvent::Regenerate));
        }
        if actions.contains(&MessageAction::Feedback) {
            it = it.on_feedback(move |feedback| cx.emit(MessageEvent::Feedback(feedback)));
        }
        it.into_element()
    })
}

// ---------------------------------------------------------------------------
// PromptInput
// ---------------------------------------------------------------------------

/// The props of [`PromptInput`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct PromptInputProps {
    /// Accessible name for the prompt composer.
    pub label: Prop<SharedString>,
    /// Current text value of the composer.
    pub value: Prop<SharedString>,
    /// Placeholder text shown when empty.
    pub placeholder: Prop<Option<SharedString>>,
    /// Whether the composer is disabled.
    pub disabled: Prop<Option<bool>>,
    /// Whether a response is streaming, toggling the submit button to a stop button.
    pub streaming: Prop<Option<bool>>,
    /// Available model options shown in the toolbar.
    pub models: Prop<Option<Vec<PromptOption>>>,
    /// Currently selected model value.
    pub model: Prop<Option<SharedString>>,
    /// Attached context chips displayed above the text input.
    pub attachments: Prop<Option<Vec<PromptAttachment>>>,
    /// Custom label for the send button.
    pub submit_label: Prop<Option<SharedString>>,
    /// Custom label for the stop button.
    pub stop_label: Prop<Option<SharedString>>,
    /// Custom label for the attach button.
    pub attach_label: Prop<Option<SharedString>>,
    /// Whether to show the attach button.
    pub attachable: Prop<Option<bool>>,
}

/// The events of [`PromptInput`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum PromptInputEvent {
    /// Fired when the text value changes.
    Change(SharedString),
    /// Fired when the user submits the prompt text.
    Submit(SharedString),
    /// Fired when the user presses stop while streaming.
    Stop,
    /// Fired when the user selects a different model.
    ModelChange(SharedString),
    /// Fired when the user presses the attach button.
    Attach,
    /// Fired when the user removes an attachment chip, with its id.
    RemoveAttachment(SharedString),
    /// Fired when the user types an `@` mention or `/` slash command trigger.
    Trigger(PromptTrigger),
}

/// Transport-agnostic chat composer supporting multiline input, attachments, model selection,
/// mention/slash trigger callbacks, and submit/stop toggle.
#[component]
pub fn PromptInput(props: PromptInputProps, cx: Scope<PromptInputEvent>) -> impl IntoElement {
    let held_value = controlled(props.value);
    dynamic(move || {
        let mut it = c::PromptInput::new(props.label.get(), move || held_value.get())
            .disabled(move || props.disabled.get().unwrap_or_default())
            .streaming(move || props.streaming.get().unwrap_or_default())
            .models(move || props.models.get().unwrap_or_default())
            .attachments(move || props.attachments.get().unwrap_or_default());
        it.model = Reactive::Bound(Rc::new(move || props.model.get()));
        if let Some(value) = props.placeholder.get() {
            it = it.placeholder(value);
        }
        if let Some(value) = props.submit_label.get() {
            it = it.submit_label(value);
        }
        if let Some(value) = props.stop_label.get() {
            it = it.stop_label(value);
        }
        if let Some(value) = props.attach_label.get() {
            it = it.attach_label(value);
        }
        it = it.on_change(move |value| {
            held_value.said(value.clone());
            cx.emit(PromptInputEvent::Change(value));
        });
        it = it.on_submit(move |value| cx.emit(PromptInputEvent::Submit(value)));
        it = it.on_stop(move || cx.emit(PromptInputEvent::Stop));
        it = it.on_model_change(move |model| cx.emit(PromptInputEvent::ModelChange(model)));
        if props.attachable.get().unwrap_or(false) {
            it = it.on_attach(move || cx.emit(PromptInputEvent::Attach));
        }
        it = it.on_remove_attachment(move |id| cx.emit(PromptInputEvent::RemoveAttachment(id)));
        it = it.on_trigger(move |trigger, query| {
            cx.emit(PromptInputEvent::Trigger(PromptTrigger { trigger, query }));
        });
        it.into_element()
    })
}

// ---------------------------------------------------------------------------
// Reasoning
// ---------------------------------------------------------------------------

/// The props of [`Reasoning`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct ReasoningProps {
    /// Ordered reasoning steps displayed inside the disclosure body.
    #[prop(default)]
    pub steps: Prop<Vec<ReasoningStep>>,
    /// Optional custom heading for the disclosure button.
    pub title: Prop<Option<SharedString>>,
    /// Optional summary shown above the reasoning steps.
    pub summary: Prop<Option<SharedString>>,
    /// Whether reasoning steps are actively streaming.
    pub streaming: Prop<Option<bool>>,
    /// Elapsed reasoning duration in milliseconds.
    pub duration_ms: Prop<Option<u32>>,
    /// Controlled open state of the disclosure.
    pub open: Prop<Option<bool>>,
    /// Initial open state when uncontrolled.
    pub default_open: Prop<Option<bool>>,
}

/// The events of [`Reasoning`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum ReasoningEvent {
    /// Fired when the user toggles the disclosure open or closed.
    OpenChange(bool),
}

/// Collapsible chain-of-thought disclosure displaying streaming or completed reasoning steps and
/// elapsed duration.
#[component]
pub fn Reasoning(props: ReasoningProps, cx: Scope<ReasoningEvent>) -> impl IntoElement {
    let mut it = c::Reasoning::new(move || props.steps.get())
        .streaming(move || props.streaming.get().unwrap_or_default())
        .default_open(props.default_open.get_untracked().unwrap_or_default())
        .on_open_change(move |open| cx.emit(ReasoningEvent::OpenChange(open)));
    it.title = Reactive::Bound(Rc::new(move || props.title.get()));
    it.summary = Reactive::Bound(Rc::new(move || props.summary.get()));
    it.duration_ms = Reactive::Bound(Rc::new(move || props.duration_ms.get()));
    it.open = Reactive::Bound(Rc::new(move || props.open.get()));
    it
}

// ---------------------------------------------------------------------------
// Sources
// ---------------------------------------------------------------------------

/// The props of [`Sources`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct SourcesProps {
    /// Accessible name for the list of sources.
    pub label: Prop<SharedString>,
    /// Cited reference items to display.
    #[prop(default)]
    pub items: Prop<Vec<SourceItem>>,
    /// Presentation variant (`"inline"` or `"list"`).
    pub variant: Prop<Option<SourcesVariant>>,
}

/// The events of [`Sources`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum SourcesEvent {
    /// Fired when the user selects a source citation, with its id.
    Select(SharedString),
}

/// Displays inline citation pills or an expandable list of cited references with title, domain/URL,
/// and optional snippet.
#[component]
pub fn Sources(props: SourcesProps, cx: Scope<SourcesEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::Sources::new(props.label.get(), props.items.get());
        if let Some(value) = props.variant.get() {
            it = it.variant(value);
        }
        it = it.on_select(move |id| cx.emit(SourcesEvent::Select(id)));
        it.into_element()
    })
}

// ---------------------------------------------------------------------------
// ToolCall
// ---------------------------------------------------------------------------

/// The props of [`ToolCall`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct ToolCallProps {
    /// Name of the invoked tool.
    pub name: Prop<SharedString>,
    /// Execution status (`"pending"`, `"running"`, `"success"`, or `"error"`).
    pub status: Prop<ToolCallStatus>,
    /// Optional serialized input payload.
    pub input: Prop<Option<SharedString>>,
    /// Optional serialized output payload.
    pub output: Prop<Option<SharedString>>,
    /// Elapsed execution duration in milliseconds.
    pub duration_ms: Prop<Option<u32>>,
    /// Controlled open state of the disclosure.
    pub open: Prop<Option<bool>>,
    /// Initial open state when uncontrolled.
    pub default_open: Prop<Option<bool>>,
}

/// The events of [`ToolCall`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum ToolCallEvent {
    /// Fired when the user toggles the disclosure open or closed.
    OpenChange(bool),
}

/// Collapsible execution trace card showing a tool invocation name, status, duration, input
/// payload, and output result.
#[component]
pub fn ToolCall(props: ToolCallProps, cx: Scope<ToolCallEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::ToolCall::new(props.name.get(), move || props.status.get())
            .default_open(props.default_open.get_untracked().unwrap_or_default())
            .on_open_change(move |open| cx.emit(ToolCallEvent::OpenChange(open)));
        it.input = Reactive::Bound(Rc::new(move || props.input.get()));
        it.output = Reactive::Bound(Rc::new(move || props.output.get()));
        it.duration_ms = Reactive::Bound(Rc::new(move || props.duration_ms.get()));
        it.open = Reactive::Bound(Rc::new(move || props.open.get()));
        it
    })
}
