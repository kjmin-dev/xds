//! Tier 3 AI / Agentic UI primitives: [`AgentApproval`], [`Conversation`], [`DiffView`],
//! [`Message`], [`PromptInput`], [`Reasoning`], [`Sources`], and [`ToolCall`].

use std::collections::HashSet;
use std::hash::{DefaultHasher, Hash as _, Hasher as _};
use std::rc::Rc;
use std::time::Duration;

use acme_tokens as tokens;
use nsh_core::AccessibilityActionDef;
use nsh_core::element::StyleRefinement;
use nsh_core::geometry::Axis;
use nsh_core::platform::Os;
use nsh_core::prelude::*;

use crate::a11y::{apply_style, format_pin_digit_label, format_remove_label, styled_root};
use crate::components::buttons::{ButtonVariant, ControlSize, button};
use crate::components::feedback::{SpinnerSize, spinner};
use crate::components::media::{IconSize, icon};
use crate::components::sheet::{SheetOptions, sheet};
use crate::defaults::defaults;
use crate::labels::labels;
use crate::theme::{
    Input, TypographyExt as _, active_hsla, input, motion_tokens, reduced_motion, sizes, theme,
    token_color,
};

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

/// The `@` mention or `/` command being written before a caret, `caret` UTF-16 units into
/// `text`: its first character, and what follows it.
fn detect_prompt_trigger(text: &str, caret: usize) -> Option<(SharedString, SharedString)> {
    let mut units = 0;
    let end = text
        .char_indices()
        .find(|(_, ch)| {
            units += ch.len_utf16();
            units > caret
        })
        .map_or(text.len(), |(at, _)| at);
    let word = text[..end].rsplit(char::is_whitespace).next()?;
    let trigger = word.get(..1).filter(|first| matches!(*first, "@" | "/"))?;
    Some((
        SharedString::from(trigger.to_owned()),
        SharedString::from(word[1..].to_owned()),
    ))
}

/// A list a component takes: values, or a closure or a signal of them, which changes what the
/// component shows in place.
pub struct Items<T>(Reactive<Vec<T>>);

impl<T: Clone + 'static> Items<T> {
    pub(crate) fn get(&self) -> Vec<T> {
        self.0.get()
    }
}

impl<T: 'static> From<Vec<T>> for Items<T> {
    fn from(items: Vec<T>) -> Self {
        Self(Reactive::Static(items))
    }
}

impl<T: 'static, const N: usize> From<[T; N]> for Items<T> {
    fn from(items: [T; N]) -> Self {
        Self(Reactive::Static(items.into()))
    }
}

impl<T: 'static, F: Fn() -> Vec<T> + 'static> From<F> for Items<T> {
    fn from(items: F) -> Self {
        Self(Reactive::Bound(Rc::new(items)))
    }
}

impl<T: Clone + 'static> From<Signal<Vec<T>>> for Items<T> {
    fn from(items: Signal<Vec<T>>) -> Self {
        Self(Reactive::Bound(Rc::new(move || items.get())))
    }
}

/// Whether a disclosure is open: the app's word where it gives one, else its own state, which a
/// press changes. Returns how to read it and how to change it.
fn disclosure(
    given: Reactive<Option<bool>>,
    default_open: bool,
    on_change: Option<Rc<dyn Fn(bool)>>,
) -> (Memo<bool>, impl Fn() + 'static) {
    let own = signal(default_open);
    let open = computed(move || given.get().unwrap_or_else(|| own.get()));
    let toggle = move || {
        let next = !open.get_untracked();
        own.set(next);
        if let Some(on_change) = &on_change {
            on_change(next);
        }
    };
    (open, toggle)
}

/// A text that shows while there is something to say.
fn optional_text(
    content: Reactive<Option<SharedString>>,
    draw: impl Fn(Text) -> Text + 'static,
) -> AnyElement {
    let content = computed(move || content.get());
    when(
        move || content.with(Option::is_some),
        move || draw(text(move || content.get().unwrap_or_default())).into_element(),
    )
    .into_element()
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

nsh_core::static_reactive!(AgentApprovalStatus: AgentApprovalStatus);

/// Presents an inline human-in-the-loop confirmation card for approving, rejecting, or editing a
/// proposed agent action with risk level and status.
pub struct AgentApproval {
    title: SharedString,
    description: Option<SharedString>,
    tone: Option<AgentApprovalTone>,
    status: Reactive<AgentApprovalStatus>,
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
            status: Reactive::Static(AgentApprovalStatus::Pending),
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

    /// Where the decision stands. As a signal or a closure it changes the card in place, which
    /// then tells a screen reader of the decision.
    pub fn status(mut self, status: impl IntoReactive<AgentApprovalStatus>) -> Self {
        self.status = status.into_reactive();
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

/// What a button of an [`AgentApproval`] says, how it looks and what it does.
type ApprovalAction = (SharedString, ButtonVariant, Rc<dyn Fn()>);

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

        let status = {
            let status = self.status;
            computed(move || status.get())
        };
        // Its risk while the decision is out, and then the decision.
        let badge_text = {
            let lbl = lbl.clone();
            move |status: AgentApprovalStatus| match status {
                AgentApprovalStatus::Pending => match tone {
                    AgentApprovalTone::Low => lbl.risk_low.clone(),
                    AgentApprovalTone::Medium => lbl.risk_medium.clone(),
                    AgentApprovalTone::High => lbl.risk_high.clone(),
                },
                AgentApprovalStatus::Approved => lbl.approved.clone(),
                AgentApprovalStatus::Rejected => lbl.rejected.clone(),
                AgentApprovalStatus::Edited => lbl.edited.clone(),
            }
        };
        let badge_colors = move |status: AgentApprovalStatus| match status {
            AgentApprovalStatus::Pending => (token_color(|c| c.background_base), accent_color),
            AgentApprovalStatus::Approved => (
                token_color(|c| c.status_success_subtle),
                token_color(|c| c.status_success),
            ),
            AgentApprovalStatus::Rejected => (
                token_color(|c| c.status_danger_subtle),
                token_color(|c| c.status_danger),
            ),
            AgentApprovalStatus::Edited => (
                token_color(|c| c.status_info_subtle),
                token_color(|c| c.status_info),
            ),
        };

        let said = stored(status.get_untracked());
        {
            let (title, badge_text) = (self.title.clone(), badge_text.clone());
            effect(move || {
                let now = status.get();
                if said.replace(now) != now && now != AgentApprovalStatus::Pending {
                    announce_for_accessibility(format!("{title}. {}", badge_text(now)));
                }
            });
        }

        let header = view()
            .flex_row()
            .items_center()
            .justify_between()
            .gap(px(t.space.s2))
            .child(
                view()
                    .flex_row()
                    .flex_1()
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
                            .flex_1()
                            .typography(t.typography.body_strong)
                            .text_color(token_color(|c| c.text_primary)),
                    ),
            )
            .child(dynamic(move || {
                let status = status.get();
                let (bg, fg) = badge_colors(status);
                view()
                    .px(px(t.space.s2))
                    .py(px(2.0))
                    .rounded(px(t.radius.full))
                    .bg(bg)
                    .child(
                        text(badge_text(status))
                            .typography(t.typography.detail)
                            .text_color(fg),
                    )
            }));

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

        // Those the app answers to, while the decision is out.
        let actions: Vec<ApprovalAction> = [
            (
                self.approve_label.unwrap_or(lbl.approve),
                ButtonVariant::Primary,
                self.on_approve,
            ),
            (
                self.reject_label.unwrap_or(lbl.reject),
                if tone == AgentApprovalTone::High {
                    ButtonVariant::Danger
                } else {
                    ButtonVariant::Secondary
                },
                self.on_reject,
            ),
            (
                self.edit_label.unwrap_or(lbl.edit),
                ButtonVariant::Ghost,
                self.on_edit,
            ),
        ]
        .into_iter()
        .filter_map(|(label, variant, act)| Some((label, variant, act?)))
        .collect();
        if !actions.is_empty() {
            body = body.child(when(
                move || status.get() == AgentApprovalStatus::Pending,
                move || {
                    let actions = actions.iter().cloned().map(|(label, variant, act)| {
                        button(label)
                            .variant(variant)
                            .control_size(ControlSize::Sm)
                            .on_press(move || act())
                    });
                    view()
                        .flex_row()
                        .flex_wrap()
                        .items_center()
                        .gap(px(t.space.s2))
                        .pt(px(t.space.s1))
                        .children(actions)
                        .into_element()
                },
            ));
        }

        let host = view()
            .role(AccessibilityRole::Region)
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

/// How near the end, in points, a scroll down comes for the feed to follow it again.
const NEAR_END: f32 = 24.0;

/// Offsets and heights are rounded to whole pixels, so an end is an end within a point.
const END_SLACK: f32 = 1.0;

/// Height a row of a long feed is taken for until it is measured.
const ROW_ESTIMATE: f32 = 96.0;

/// How a [`Conversation`] has the [`Message`]s in it read out as they arrive. NSH has no log
/// role, whose platform would read what is added to it, so the messages say themselves.
#[derive(Clone)]
struct Voice {
    /// Whether the feed has opened, and what was said or stood in it by then, hashed.
    heard: Stored<(bool, HashSet<u64>)>,
    /// Whether the message is the newest of a long feed, whose older rows come and go as it
    /// scrolls. Without it every message that is added is new.
    newest: Option<Rc<dyn Fn() -> bool>>,
}

impl Voice {
    fn new() -> Self {
        let heard = stored((false, HashSet::new()));
        // What the feed opened with is not news.
        set_timeout(Duration::ZERO, move || {
            heard.with(|heard| heard.0 = true);
        });
        Self {
            heard,
            newest: None,
        }
    }

    /// Says a complete message once. Said while it streams, it would begin again at every word.
    fn say(&self, message: &str) {
        let mut hasher = DefaultHasher::new();
        message.hash(&mut hasher);
        let news = self
            .heard
            .with(|(opened, heard)| heard.insert(hasher.finish()) && *opened);
        if news {
            announce_for_accessibility(message);
        }
    }
}

/// What the last scroll and layout said of a feed.
#[derive(Clone, Copy, Default)]
struct FeedMetrics {
    offset: f32,
    content: f32,
    viewport: f32,
}

impl FeedMetrics {
    /// How far the end is below what shows.
    const fn left(self) -> f32 {
        self.content - self.viewport - self.offset
    }
}

type RenderItem = Rc<dyn Fn(usize) -> AnyElement>;
type ItemKey = Rc<dyn Fn(usize) -> SharedString>;

/// A feed of messages that stays at the newest one while the reader is there. A scroll up lets
/// go of it, and a control then offers the way back.
///
/// A short feed takes its messages as children. A long one takes `count` and `render_item`, and
/// makes only the messages near the ones in view. It scrolls in the height its style or its
/// parent gives it, and is never taller than the window. `count`, `streaming` and `at_bottom`
/// can be signals or closures, which change the feed in place.
pub struct Conversation {
    label: SharedString,
    empty: Option<SharedString>,
    pub(crate) streaming: Reactive<bool>,
    pub(crate) at_bottom: Reactive<Option<bool>>,
    jump_to_latest_label: Option<SharedString>,
    children: Vec<Box<dyn FnOnce() -> AnyElement>>,
    count: Option<Reactive<usize>>,
    item_key: Option<ItemKey>,
    render_item: Option<RenderItem>,
    on_jump_to_latest: Option<Rc<dyn Fn()>>,
    on_at_bottom_change: Option<Rc<dyn Fn(bool)>>,
    style: StyleRefinement,
}

impl Conversation {
    pub fn new(label: impl Into<SharedString>) -> Self {
        Self {
            label: label.into(),
            empty: None,
            streaming: Reactive::Static(false),
            at_bottom: Reactive::Static(None),
            jump_to_latest_label: None,
            children: Vec::new(),
            count: None,
            item_key: None,
            render_item: None,
            on_jump_to_latest: None,
            on_at_bottom_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn empty(mut self, empty: impl Into<SharedString>) -> Self {
        self.empty = Some(empty.into());
        self
    }

    /// A message is arriving: the feed is busy, for a screen reader.
    pub fn streaming(mut self, streaming: impl IntoReactive<bool>) -> Self {
        self.streaming = streaming.into_reactive();
        self
    }

    /// Whether the feed is at its end, which it then follows. Without it the feed goes by its
    /// own scroll position.
    pub fn at_bottom(mut self, at_bottom: impl IntoReactive<bool>) -> Self {
        self.at_bottom = at_bottom.into_reactive().map(Some);
        self
    }

    pub fn jump_to_latest_label(mut self, label: impl Into<SharedString>) -> Self {
        self.jump_to_latest_label = Some(label.into());
        self
    }

    /// Adds a message of a short feed, all of which are made.
    pub fn child(mut self, child: impl IntoElement + 'static) -> Self {
        // Made in the feed, where a message finds how to be read out.
        self.children.push(Box::new(move || child.into_element()));
        self
    }

    /// How many messages `render_item` draws.
    pub fn count(mut self, count: impl IntoReactive<usize>) -> Self {
        self.count = Some(count.into_reactive());
        self
    }

    /// What tells a message from the others, by its place. With it the feed keeps its place when
    /// earlier messages are put before those it has.
    pub fn item_key<K: Into<SharedString>>(mut self, key: impl Fn(usize) -> K + 'static) -> Self {
        self.item_key = Some(Rc::new(move |index| key(index).into()));
        self
    }

    /// Draws the message at a place, counted from the oldest.
    pub fn render_item<E: IntoElement>(mut self, render: impl Fn(usize) -> E + 'static) -> Self {
        self.render_item = Some(Rc::new(move |index| render(index).into_element()));
        self
    }

    pub fn on_jump_to_latest(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_jump_to_latest = Some(Rc::new(handler));
        self
    }

    /// Hears the scroll reach the feed's end and leave it, also where the app gives `at_bottom`.
    pub fn on_at_bottom_change(mut self, handler: impl Fn(bool) + 'static) -> Self {
        self.on_at_bottom_change = Some(Rc::new(handler));
        self
    }
}

styled_root!(Conversation);

impl IntoElement for Conversation {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let lbl = labels();
        let gap = px(t.space.s3);
        let voice = Voice::new();

        // A short feed is one part of the list that is never recycled, a long one its rows.
        let count = self.count.unwrap_or(Reactive::Static(0));
        let total = {
            let count = count.clone();
            computed(move || count.get())
        };
        let (held, feed) = if let Some(render) = self.render_item {
            let feed = list(count, move |at: Position| {
                let voice = Voice {
                    newest: Some(Rc::new(move || at.index() + 1 == total.get())),
                    ..voice.clone()
                };
                let render = render.clone();
                dynamic(move || {
                    provide_context(voice.clone());
                    render(at.index())
                })
            })
            .estimated_item_size(px(ROW_ESTIMATE))
            .row_gap(gap);
            let feed = match self.item_key {
                Some(key) => feed.key_at(move |index| key(index)),
                None => feed,
            };
            (false, feed)
        } else {
            provide_context(voice);
            let messages: Vec<AnyElement> =
                self.children.into_iter().map(|child| child()).collect();
            let held = !messages.is_empty();
            let column = view().flex_col().w_full().gap(gap).children(messages);
            let feed = list(0_usize, |_| view());
            (held, if held { feed.header(column) } else { feed })
        };
        let has_messages = move || held || total.get() > 0;

        let given = {
            let given = self.at_bottom;
            computed(move || given.get())
        };
        let own = signal(true);
        let metrics = stored(FeedMetrics::default());
        // A scroll to the end is on its way. A long feed measures rows as it goes, and keeping
        // their place can move it back, which is then no scroll of the reader's.
        let arriving = stored(false);
        let following = computed(move || given.get().unwrap_or_else(|| own.get()));
        let on_at_bottom_change = self.on_at_bottom_change;
        let moved: Rc<dyn Fn(bool)> = Rc::new(move |at_bottom| {
            if own.get_untracked() != at_bottom {
                own.set(at_bottom);
                if let Some(on_change) = &on_at_bottom_change {
                    on_change(at_bottom);
                }
            }
        });

        let feed_ref = element_ref();
        // Its messages' height, once they are measured.
        let height = signal(None::<f32>);
        effect(move || {
            // The app says the feed is at its end, and the scroll is not there.
            if given.get() == Some(true) && !own.get_untracked() {
                arriving.replace(true);
                feed_ref.scroll_to_end(false);
            }
        });

        let scrolled = moved.clone();
        let resized = moved.clone();
        let feed = feed
            .element_ref(&feed_ref)
            .initial_scroll_at_end()
            // Off the end by more than this, what grows below moves nothing that is read.
            .follow_end(move || px(if following.get() { NEAR_END } else { 0.0 }))
            .content_padding(gap)
            .on_scroll_drag_start(move |_: &Point<Points>| {
                arriving.replace(false);
            })
            .on_scroll(move |event: &ScrollEvent| {
                let now = FeedMetrics {
                    offset: event.offset.y.0,
                    content: event.content_size.height.0,
                    viewport: event.size.height.0,
                };
                let before = metrics.replace(now);
                let left = now.left();
                if arriving.get() {
                    // Rows measured on the way change the content; without that, a move back is
                    // the reader's.
                    let turned = now.offset < before.offset - END_SLACK / 2.0
                        && now.content.to_bits() == before.content.to_bits();
                    if left <= END_SLACK {
                        arriving.replace(false);
                        scrolled(true);
                    } else if turned {
                        arriving.replace(false);
                        scrolled(false);
                    }
                    return;
                }
                let up = now.offset < before.offset - END_SLACK / 2.0;
                let down = now.offset > before.offset;
                // Content that grew only puts the end further away, which is no reason to let
                // go: the feed is about to catch up with it.
                scrolled(if own.get_untracked() {
                    !(up && left > END_SLACK)
                } else {
                    left <= END_SLACK || (down && left <= NEAR_END)
                });
            })
            .on_content_size_change(move |size: &Size<Points>| {
                height.set(Some(size.height.0));
                metrics.with(|now| now.content = size.height.0);
                let now = metrics.get();
                // The list follows an end it is at by itself. One that is on its way there, or
                // that the app wants there, is sent after it.
                if arriving.get() || (given.get_untracked() == Some(true) && !own.get_untracked()) {
                    feed_ref.scroll_to_end(false);
                } else if now.viewport > 0.0 && now.content <= now.viewport + END_SLACK {
                    // All of it shows, so there is no scroll to say that the end does.
                    resized(true);
                }
            })
            .on_layout(move |at: &Bounds<Points>| {
                metrics.with(|now| now.viewport = at.size.height.0);
            })
            .w_full()
            // As tall as its messages where nothing gives it a height, and it scrolls in less. It
            // opens as tall as it may be: from no height it would open scrolled to an end that is
            // gone once it has one, and be moved back from there twice, by the list and by itself.
            .flex_grow(1.0)
            .flex_shrink(1.0)
            .h(move || height.get().map_or_else(|| window().height, px))
            .min_h(px(0.0));

        let jump_label = self.jump_to_latest_label.unwrap_or(lbl.jump_to_latest);
        let on_jump = self.on_jump_to_latest;
        let jump = Rc::new(move || {
            moved(true);
            arriving.replace(metrics.get().left() > END_SLACK);
            feed_ref.scroll_to_end(!reduced_motion());
            if let Some(on_jump) = &on_jump {
                on_jump();
            }
        });

        let host = view()
            .role(AccessibilityRole::Region)
            .label(self.label)
            .accessibility_state(move || AccessibilityState {
                busy: self.streaming.get(),
                ..AccessibilityState::default()
            })
            .relative()
            .flex_col()
            .w_full()
            // NSH shrinks nothing by itself. A TSX component's style is on the view around this
            // one, and the feed has to come down to the height it gives.
            .flex_shrink(1.0)
            .min_h(px(0.0))
            .max_h(move || px(window().height.0))
            .rounded(px(t.radius.lg))
            .bg(token_color(|c| c.background_base))
            .border_1()
            .border_color(token_color(|c| c.border_default))
            .overflow_hidden()
            .child(feed)
            .child(when(
                move || has_messages() && !following.get(),
                move || {
                    let jump = jump.clone();
                    // Over the feed, so that it comes and goes without moving a message.
                    view()
                        .absolute()
                        .bottom(gap)
                        .left_0()
                        .right_0()
                        .items_center()
                        .pointer_events(PointerEvents::BoxNone)
                        .child(
                            button(jump_label.clone())
                                .variant(ButtonVariant::Secondary)
                                .control_size(ControlSize::Sm)
                                .icon_start(tokens::Icon::ArrowDown)
                                .on_press(move || jump()),
                        )
                        .into_element()
                },
            ));
        let host = match self.empty {
            Some(empty) => host.child(when(
                move || !has_messages(),
                move || {
                    view()
                        .w_full()
                        .p(px(t.space.s5))
                        .items_center()
                        .justify_center()
                        .child(
                            text(empty.clone())
                                .typography(t.typography.body)
                                .text_color(token_color(|c| c.text_secondary)),
                        )
                        .into_element()
                },
            )),
            None => host,
        };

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
    content: Reactive<SharedString>,
    author: Option<SharedString>,
    timestamp: Option<SharedString>,
    streaming: Reactive<bool>,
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
    /// A message of `content`: text, or a signal or a closure of it, which streams in without
    /// the message being made again.
    pub fn new(role: MessageRole, content: impl IntoReactive<SharedString>) -> Self {
        Self {
            role,
            content: content.into_reactive(),
            author: None,
            timestamp: None,
            streaming: Reactive::Static(false),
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

    /// The message is still arriving: a cursor pulses at its end.
    pub fn streaming(mut self, streaming: impl IntoReactive<bool>) -> Self {
        self.streaming = streaming.into_reactive();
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

/// The mark at the end of a message that is still arriving. It pulses, and stays still where the
/// user asked for less motion.
fn streaming_cursor(color: AdaptiveColor) -> AnyElement {
    let t = theme();
    dynamic(move || {
        let cursor = view()
            .w(px(t.border.width_thick))
            .h(px(t.typography.body.size * font_scale()))
            .mb(px(t.space.s1))
            .bg(color);
        if reduced_motion() {
            cursor
        } else {
            cursor.animation(
                KeyframeAnimation::new(Keyframes::Pulse)
                    .duration(motion_tokens().duration_pulse.as_secs_f32() * 1000.0),
            )
        }
    })
    .into_element()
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
                lbl.user,
            ),
            MessageRole::Assistant => (
                token_color(|c| c.message_assistant_bg),
                token_color(|c| c.message_assistant_text),
                lbl.assistant,
            ),
            MessageRole::System => (
                token_color(|c| c.background_raised),
                token_color(|c| c.text_secondary),
                lbl.system,
            ),
        };

        let author = self.author.unwrap_or(default_author);
        let content = self.content;
        let streaming = {
            let streaming = self.streaming;
            computed(move || streaming.get())
        };

        if let Some(voice) = use_context::<Voice>() {
            let (name, content) = (author.clone(), content.clone());
            effect(move || {
                if !streaming.get() && voice.newest.as_ref().is_none_or(|newest| newest()) {
                    voice.say(&format!("{name}. {}", content.get()));
                }
            });
        }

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
                    .child(when(
                        move || streaming.get(),
                        || spinner().spinner_size(SpinnerSize::Sm).into_element(),
                    )),
            );

        if let Some(timestamp) = self.timestamp {
            header = header.child(
                text(timestamp)
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.text_secondary)),
            );
        }

        let mut bubble = view()
            .role(AccessibilityRole::Group)
            .label(author)
            .accessibility_state(move || AccessibilityState {
                busy: streaming.get(),
                ..AccessibilityState::default()
            })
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
                view()
                    .flex_row()
                    .items_end()
                    .gap(px(t.space.s0_5))
                    .child(
                        text(move || content.get())
                            .flex_shrink(1.0)
                            .min_w(px(0.0))
                            .typography(t.typography.body)
                            .text_color(fg),
                    )
                    .child(when(move || streaming.get(), move || streaming_cursor(fg))),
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
                            .label(format_pin_digit_label(&lbl.step_progress, idx + 1, count))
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
///
/// The app keeps the text: `on_change` reports each edit, to give back as `value`. Pass it, and
/// what else changes while a reply is written, as signals or closures: made again, the field
/// would lose its focus and its caret.
pub struct PromptInput {
    label: SharedString,
    value: Reactive<SharedString>,
    placeholder: Option<SharedString>,
    disabled: Reactive<bool>,
    streaming: Reactive<bool>,
    models: Items<PromptOption>,
    pub(crate) model: Reactive<Option<SharedString>>,
    attachments: Items<PromptAttachment>,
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
    pub fn new(label: impl Into<SharedString>, value: impl IntoReactive<SharedString>) -> Self {
        Self {
            label: label.into(),
            value: value.into_reactive(),
            placeholder: None,
            disabled: Reactive::Static(false),
            streaming: Reactive::Static(false),
            models: Vec::new().into(),
            model: Reactive::Static(None),
            attachments: Vec::new().into(),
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

    pub fn disabled(mut self, disabled: impl IntoReactive<bool>) -> Self {
        self.disabled = disabled.into_reactive();
        self
    }

    /// A reply is arriving: what sends the prompt stops the reply instead.
    pub fn streaming(mut self, streaming: impl IntoReactive<bool>) -> Self {
        self.streaming = streaming.into_reactive();
        self
    }

    pub fn models(mut self, models: impl Into<Items<PromptOption>>) -> Self {
        self.models = models.into();
        self
    }

    pub fn model(mut self, model: impl IntoReactive<SharedString>) -> Self {
        self.model = model.into_reactive().map(Some);
        self
    }

    pub fn attachments(mut self, attachments: impl Into<Items<PromptAttachment>>) -> Self {
        self.attachments = attachments.into();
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

    /// Hears the `@` mention or `/` command the caret is at the end of, at each edit: its first
    /// character, and what is typed after it.
    pub fn on_trigger(mut self, handler: impl Fn(SharedString, SharedString) + 'static) -> Self {
        self.on_trigger = Some(Rc::new(handler));
        self
    }
}

styled_root!(PromptInput);

/// The fewest and the most lines of text a [`PromptInput`] shows, past which it scrolls.
const PROMPT_LINES: (f32, f32) = (2.0, 8.0);

impl IntoElement for PromptInput {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let lbl = labels();
        let disabled = {
            let disabled = self.disabled;
            computed(move || disabled.get())
        };
        let streaming = {
            let streaming = self.streaming;
            computed(move || streaming.get())
        };

        // What the field holds. The app gives back what it was told, which changes nothing here
        // and so leaves the caret alone; only another value is written into the field.
        let value = self.value;
        let draft = signal(untracked(|| value.get()));
        effect(move || {
            let value = value.get();
            if draft.with_untracked(|draft| *draft != value) {
                draft.set(value);
            }
        });

        let focused = signal(false);
        let mut host = view()
            .role(AccessibilityRole::Group)
            .label(self.label.clone())
            .flex_col()
            .w_full()
            .gap(px(t.space.s2))
            .p(px(t.space.s3))
            .rounded(px(t.radius.lg))
            .bg(move || {
                if disabled.get() {
                    token_color(|c| c.background_disabled)
                } else {
                    token_color(|c| c.field_background)
                }
            })
            .border_1()
            .border_color(move || {
                if focused.get() {
                    token_color(|c| c.field_border_focus)
                } else {
                    token_color(|c| c.field_border)
                }
            });

        let attachments = {
            let attachments = self.attachments.0;
            computed(move || attachments.get())
        };
        let on_remove = self.on_remove_attachment;
        let remove_item = lbl.remove_item;
        host = host.child(when(
            move || !attachments.with(Vec::is_empty),
            move || {
                let (on_remove, remove_item) = (on_remove.clone(), remove_item.clone());
                view()
                    .flex_row()
                    .flex_wrap()
                    .items_center()
                    .gap(px(t.space.s1))
                    .child(dynamic(move || {
                        attachments
                            .get()
                            .into_iter()
                            .map(|attachment| {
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
                                if let Some(on_remove) = on_remove.clone() {
                                    let id = attachment.id;
                                    let name = format_remove_label(&remove_item, &attachment.label);
                                    chip = chip.child(
                                        nsh_base::button()
                                            .disabled(move || disabled.get())
                                            .accessibility_label(Some(SharedString::from(name)))
                                            .on_press(move |(): &()| on_remove(id.clone()))
                                            .child(
                                                icon(tokens::Icon::X)
                                                    .icon_size(IconSize::Sm)
                                                    .text_color(token_color(|c| c.text_secondary)),
                                            ),
                                    );
                                }
                                chip.into_element()
                            })
                            .collect::<Vec<_>>()
                    }))
                    .into_element()
            },
        ));

        let on_submit = self.on_submit;
        let can_submit = move || {
            !disabled.get() && !streaming.get() && draft.with(|text| !text.trim().is_empty())
        };
        let submit: Rc<dyn Fn()> = Rc::new(move || {
            if untracked(can_submit)
                && let Some(on_submit) = &on_submit
            {
                on_submit(draft.get_untracked());
            }
        });

        // Where the caret is, in the UTF-16 units the field counts in.
        let caret = stored(draft.with_untracked(|text| text.encode_utf16().count()));
        let on_trigger = self.on_trigger;
        let look = Rc::new(move || {
            if let Some(on_trigger) = &on_trigger
                && let Some((trigger, query)) =
                    draft.with_untracked(|text| detect_prompt_trigger(text, caret.get()))
            {
                on_trigger(trigger, query);
            }
        });
        // AppKit and UIKit tell of the caret an edit leaves before its text, and the others after
        // it. Either way it is read once both are known.
        let caret_first = matches!(os(), Os::MacOs | Os::Ios);
        let edited = stored(false);

        let on_change = self.on_change;
        let looked = look.clone();
        let entered = submit.clone();
        let line = t.typography.body.line_height_px();
        let lines = move |count: f32| px(count * line * font_scale());
        let mut field = nsh_base::input()
            .label(self.label)
            .value(move || draft.get().to_string())
            .multiline(true)
            .readonly(move || disabled.get())
            // Return sends the prompt from a keyboard, where Shift and Return start a line. An
            // on-screen keyboard has only the one key, which starts a line, and the button sends.
            .submit_behavior(if input() == Input::Pointer {
                SubmitBehavior::Submit
            } else {
                SubmitBehavior::Newline
            })
            .w_full()
            .min_h(move || lines(PROMPT_LINES.0))
            .max_h(move || lines(PROMPT_LINES.1))
            .typography(t.typography.body)
            .text_color(move || {
                if disabled.get() {
                    token_color(|c| c.text_disabled)
                } else {
                    token_color(|c| c.text_primary)
                }
            })
            .placeholder_color(move || active_hsla(|c| c.text_tertiary))
            .caret_color(move || active_hsla(|c| c.text_primary))
            .on_focus(move || focused.set(true))
            .on_blur(move || focused.set(false))
            .on_selection_change(move |selection: &Selection| {
                caret.replace(selection.end as usize);
                if edited.replace(false) {
                    look();
                }
            })
            .on_change(move |text: &str| {
                let text = SharedString::from(text.to_owned());
                draft.set(text.clone());
                if let Some(on_change) = &on_change {
                    on_change(text);
                }
                if caret_first {
                    looked();
                } else {
                    edited.replace(true);
                }
            })
            .on_submit(move |_: &str| entered());
        if let Some(placeholder) = self.placeholder {
            field = field.placeholder(placeholder.to_string());
        }
        host = host.child(field);

        let mut left_controls = view()
            .flex_row()
            .flex_wrap()
            .items_center()
            .gap(px(t.space.s1));

        if self.on_attach.is_some() || self.attach_label.is_some() {
            let label = self.attach_label.unwrap_or(lbl.attach);
            let on_attach = self.on_attach;
            left_controls = left_controls.child(dynamic(move || {
                let mut attach = button(label.clone())
                    .variant(ButtonVariant::Ghost)
                    .control_size(ControlSize::Sm)
                    .disabled(disabled.get());
                if let Some(on_attach) = on_attach.clone() {
                    attach = attach.on_press(move || on_attach());
                }
                attach
            }));
        }

        let models = {
            let models = self.models.0;
            computed(move || models.get())
        };
        let model = {
            let model = self.model;
            computed(move || model.get())
        };
        let on_model_change = self.on_model_change;
        left_controls = left_controls.child(when(
            move || !models.with(Vec::is_empty),
            move || {
                let on_model_change = on_model_change.clone();
                nsh_base::radio_group()
                    .axis(Some(Axis::Horizontal))
                    .accessibility_label(Some(lbl.model.clone()))
                    .flex_row()
                    .flex_wrap()
                    .gap(px(t.space.s1))
                    .child(dynamic(move || {
                        models
                            .get()
                            .into_iter()
                            .map(|option| {
                                model_choice(option, model, disabled, on_model_change.clone())
                            })
                            .collect::<Vec<_>>()
                    }))
                    .into_element()
            },
        ));

        let send_label = self.submit_label.unwrap_or(lbl.send);
        let stop_label = self.stop_label.unwrap_or(lbl.stop);
        let on_stop = self.on_stop;
        let sends = computed(can_submit);
        let primary_action = dynamic(move || {
            if streaming.get() {
                let mut stop = button(stop_label.clone())
                    .variant(ButtonVariant::Danger)
                    .control_size(ControlSize::Sm);
                if let Some(on_stop) = on_stop.clone() {
                    stop = stop.on_press(move || on_stop());
                }
                stop
            } else {
                let submit = submit.clone();
                button(send_label.clone())
                    .variant(ButtonVariant::Primary)
                    .control_size(ControlSize::Sm)
                    .disabled(!sends.get())
                    .on_press(move || submit())
            }
        });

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

/// One model of a [`PromptInput`]'s choice.
fn model_choice(
    option: PromptOption,
    model: Memo<Option<SharedString>>,
    disabled: Memo<bool>,
    on_change: Option<Rc<dyn Fn(SharedString)>>,
) -> AnyElement {
    let t = theme();
    let value = option.value;
    let shown = value.clone();
    let chosen = move || model.with(|model| model.as_ref() == Some(&shown));
    let (filled, edged, written) = (chosen.clone(), chosen.clone(), chosen.clone());
    nsh_base::radio()
        .checked(chosen)
        .disabled(move || disabled.get())
        .flex_row()
        .items_center()
        .min_h(px(sizes().control_sm))
        .px(px(t.space.s3))
        .rounded(px(t.radius.full))
        .bg(move || {
            if filled() {
                token_color(|c| c.chip_selected_background)
            } else {
                token_color(|c| c.chip_background)
            }
        })
        .border_1()
        .border_color(move || {
            if edged() {
                token_color(|c| c.chip_selected_border)
            } else {
                token_color(|c| c.chip_background)
            }
        })
        .on_change(move |checked: &bool| {
            if *checked && let Some(on_change) = &on_change {
                on_change(value.clone());
            }
        })
        .child(
            text(option.label)
                .typography(t.typography.footnote)
                .text_color(move || {
                    if written() {
                        token_color(|c| c.chip_selected_text)
                    } else {
                        token_color(|c| c.chip_text)
                    }
                }),
        )
        .into_element()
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
///
/// `steps`, `summary`, `streaming` and `duration_ms` can be signals or closures, which change it
/// in place: made again, it would lose the time it counted and whether it is open.
pub struct Reasoning {
    steps: Items<ReasoningStep>,
    pub(crate) title: Reactive<Option<SharedString>>,
    pub(crate) summary: Reactive<Option<SharedString>>,
    streaming: Reactive<bool>,
    pub(crate) duration_ms: Reactive<Option<u32>>,
    pub(crate) open: Reactive<Option<bool>>,
    default_open: bool,
    on_open_change: Option<Rc<dyn Fn(bool)>>,
    style: StyleRefinement,
}

impl Reasoning {
    pub fn new(steps: impl Into<Items<ReasoningStep>>) -> Self {
        Self {
            steps: steps.into(),
            title: Reactive::Static(None),
            summary: Reactive::Static(None),
            streaming: Reactive::Static(false),
            duration_ms: Reactive::Static(None),
            open: Reactive::Static(None),
            default_open: false,
            on_open_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn title(mut self, title: impl IntoReactive<SharedString>) -> Self {
        self.title = title.into_reactive().map(Some);
        self
    }

    pub fn summary(mut self, summary: impl IntoReactive<SharedString>) -> Self {
        self.summary = summary.into_reactive().map(Some);
        self
    }

    pub fn streaming(mut self, streaming: impl IntoReactive<bool>) -> Self {
        self.streaming = streaming.into_reactive();
        self
    }

    /// How long it took. Without it the seconds are counted while it streams.
    pub fn duration_ms(mut self, duration_ms: impl IntoReactive<u32>) -> Self {
        self.duration_ms = duration_ms.into_reactive().map(Some);
        self
    }

    /// Whether it is open, where the app keeps that.
    pub fn open(mut self, open: impl IntoReactive<bool>) -> Self {
        self.open = open.into_reactive().map(Some);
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

/// The whole seconds since `counts` last began to hold, which stay as they are when it ends.
fn elapsed(counts: impl Fn() -> bool + 'static) -> Signal<Option<u64>> {
    const SECOND: Duration = Duration::from_secs(1);
    let seconds = signal(None);
    let counts = computed(counts);
    effect(move || {
        if counts.get() {
            let from = nsh_core::time::now();
            seconds.set(Some(0));
            // Stops with this run of the effect, so there is no timer while nothing counts.
            set_interval(SECOND, move || {
                let since = nsh_core::time::now().duration_since(from);
                seconds.set(Some(since.as_secs()));
            });
        }
    });
    seconds
}

styled_root!(Reasoning);

impl IntoElement for Reasoning {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let s = sizes();
        let lbl = labels();
        let (is_open, toggle) = disclosure(self.open, self.default_open, self.on_open_change);
        let streaming = {
            let streaming = self.streaming;
            computed(move || streaming.get())
        };
        let duration = {
            let duration = self.duration_ms;
            computed(move || duration.get())
        };
        let counted = elapsed(move || streaming.get() && duration.get().is_none());
        let took = move || {
            duration.get().map(format_duration_ms).or_else(|| {
                counted
                    .get()
                    .map(|seconds| SharedString::from(format!("{seconds}s")))
            })
        };
        let title = self.title;

        let header_left = view()
            .flex_row()
            .items_center()
            .gap(px(t.space.s2))
            .child(when(
                move || streaming.get(),
                || spinner().spinner_size(SpinnerSize::Sm).into_element(),
            ))
            .child(
                text(move || title.get().unwrap_or_else(|| lbl.reasoning.clone()))
                    .typography(t.typography.label)
                    .text_color(token_color(|c| c.text_primary)),
            )
            .child(optional_text(Reactive::Bound(Rc::new(took)), move |text| {
                text.typography(t.typography.detail)
                    .text_color(token_color(|c| c.text_secondary))
            }));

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
            .on_press(move |(): &()| toggle())
            .child(header_left)
            .child(
                icon(tokens::Icon::ChevronDown)
                    .icon_size(IconSize::Sm)
                    .text_color(token_color(|c| c.text_secondary)),
            );

        let steps = self.steps.0;
        let body = view()
            .flex_col()
            .w_full()
            .gap(px(t.space.s2))
            .px(px(t.space.s3))
            .pb(px(t.space.s3))
            .style_when(move || !is_open.get(), |st| st.hidden())
            .child(optional_text(self.summary, move |text| {
                text.typography(t.typography.detail)
                    .text_color(token_color(|c| c.text_secondary))
            }))
            .child(dynamic(move || {
                steps
                    .get()
                    .into_iter()
                    .map(|step| reasoning_step(step).into_element())
                    .collect::<Vec<_>>()
            }));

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

fn reasoning_step(step: ReasoningStep) -> View {
    let t = theme();
    let lbl = labels();
    let (dot_color, status) = match step.status {
        ReasoningStepStatus::Pending => (token_color(|c| c.text_tertiary), lbl.status_pending),
        ReasoningStepStatus::Running => (token_color(|c| c.status_info), lbl.status_running),
        ReasoningStepStatus::Done => (token_color(|c| c.status_success), lbl.status_success),
    };
    // One thing to a screen reader, with the status in words: the dot tells it by its color alone.
    let mut said = format!("{}, {status}", step.label);
    if let Some(detail) = step.detail.as_ref().filter(|detail| !detail.is_empty()) {
        said.push_str(", ");
        said.push_str(detail);
    }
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
    view()
        .accessible(true)
        .label(said)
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
        .child(step_text)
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
///
/// A pill previews its source: beside it while a pointer rests on it or the keyboard has it, and
/// in a [`BottomSheet`](crate::BottomSheet) after a long press.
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

impl SourceItem {
    /// Whether there is more to its source than the pill says.
    const fn has_preview(&self) -> bool {
        self.domain.is_some() || self.snippet.is_some()
    }

    /// What a pointer or a long press shows of its source.
    fn preview(&self) -> View {
        let t = theme();
        view()
            .flex_col()
            .w_full()
            .gap(px(t.space.s1))
            .child(
                text(self.title.clone())
                    .typography(t.typography.body_strong)
                    .text_color(token_color(|c| c.text_primary)),
            )
            .when_some(self.domain.clone(), |preview, domain| {
                preview.child(
                    text(domain)
                        .typography(t.typography.detail)
                        .text_color(token_color(|c| c.text_secondary)),
                )
            })
            .when_some(self.snippet.clone(), |preview, snippet| {
                preview.child(
                    text(snippet)
                        .typography(t.typography.detail)
                        .text_color(token_color(|c| c.text_secondary)),
                )
            })
    }
}

/// The name of the accessibility action that opens a citation's preview.
const PREVIEW_ACTION: &str = "preview";

/// How wide a citation's preview is beside it.
const CITATION_WIDTH: f32 = 280.0;

/// `pill` with its preview beside it while a pointer rests on it or it has the keyboard's focus.
/// Escape closes it either way.
fn previewed(pill: View, item: &SourceItem) -> AnyElement {
    let t = theme();
    let open = signal(false);
    let card = nsh_base::hover_card()
        .open(move || Some(open.get()))
        .on_open_change(move |event: &nsh_base::HoverCardEvent| {
            if let nsh_base::HoverCardEvent::OpenChange(next, _) = *event {
                open.set(next);
            }
        })
        .offset(px(6.0))
        .popup_style(move |st| {
            st.w(px(CITATION_WIDTH))
                .p(px(t.space.s3))
                .rounded(px(t.radius.md))
                .bg(token_color(|c| c.background_raised))
                .border_1()
                .border_color(token_color(|c| c.border_default))
        });
    card.trigger(
        pill.on_focus(move || open.set(true))
            .on_blur(move || open.set(false)),
    )
    .child(item.preview())
    .into_element()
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
                .role(AccessibilityRole::List)
                .label(host_label)
                .flex_row()
                .flex_wrap()
                .items_center()
                .gap(px(t.space.s2)),
            SourcesVariant::List => view()
                .role(AccessibilityRole::List)
                .label(host_label)
                .flex_col()
                .w_full()
                .gap(px(t.space.s2)),
        };

        let touch = input() == Input::Touch;
        // The source whose preview a long press opened.
        let previewing = signal(None::<SourceItem>);
        for (idx, item) in self.items.into_iter().enumerate() {
            let whole = item.clone();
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
                    let mut pill = view()
                        .role(AccessibilityRole::Button)
                        .label(a11y_label)
                        .focusable(true)
                        .min_h(px(if touch { sizes().control_sm } else { 0.0 }))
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
                        pill = pill.on_press(move || cb(item_id.clone()));
                    }
                    if !whole.has_preview() {
                        pill.into_element()
                    } else if touch {
                        let asked = whole.clone();
                        // The same for a screen reader, which has no long press of its own.
                        pill.accessibility_actions(vec![AccessibilityActionDef {
                            name: PREVIEW_ACTION.into(),
                            label: Some(lbl.preview.as_str().into()),
                        }])
                        .on_accessibility_action(move |action: &str| {
                            if action == PREVIEW_ACTION {
                                previewing.set(Some(asked.clone()));
                            }
                        })
                        .on_long_press(move || previewing.set(Some(whole.clone())))
                        .into_element()
                    } else {
                        previewed(pill, &whole)
                    }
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
        if touch && variant == SourcesVariant::Inline {
            host = host.child(sheet(
                move || previewing.with(Option::is_some),
                Rc::new(move || previewing.set(None)),
                SheetOptions {
                    title: Some(lbl.preview),
                    ..SheetOptions::default()
                },
                dynamic(move || previewing.get().map_or_else(view, |item| item.preview())),
            ));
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

nsh_core::static_reactive!(ToolCallStatus: ToolCallStatus);

/// Collapsible execution trace card showing a tool invocation name, status, duration, input
/// payload, and output result.
///
/// What changes while the tool runs can be a signal or a closure, which changes the card in
/// place: made again, it would lose whether it is open.
pub struct ToolCall {
    name: SharedString,
    status: Reactive<ToolCallStatus>,
    pub(crate) input: Reactive<Option<SharedString>>,
    pub(crate) output: Reactive<Option<SharedString>>,
    pub(crate) duration_ms: Reactive<Option<u32>>,
    pub(crate) open: Reactive<Option<bool>>,
    default_open: bool,
    on_open_change: Option<Rc<dyn Fn(bool)>>,
    style: StyleRefinement,
}

impl ToolCall {
    pub fn new(name: impl Into<SharedString>, status: impl IntoReactive<ToolCallStatus>) -> Self {
        Self {
            name: name.into(),
            status: status.into_reactive(),
            input: Reactive::Static(None),
            output: Reactive::Static(None),
            duration_ms: Reactive::Static(None),
            open: Reactive::Static(None),
            default_open: false,
            on_open_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn input(mut self, input: impl IntoReactive<SharedString>) -> Self {
        self.input = input.into_reactive().map(Some);
        self
    }

    pub fn output(mut self, output: impl IntoReactive<SharedString>) -> Self {
        self.output = output.into_reactive().map(Some);
        self
    }

    pub fn duration_ms(mut self, duration_ms: impl IntoReactive<u32>) -> Self {
        self.duration_ms = duration_ms.into_reactive().map(Some);
        self
    }

    /// Whether it is open, where the app keeps that.
    pub fn open(mut self, open: impl IntoReactive<bool>) -> Self {
        self.open = open.into_reactive().map(Some);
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
        let lbl = labels();
        let (is_open, toggle) = disclosure(self.open, self.default_open, self.on_open_change);
        let status = {
            let status = self.status;
            computed(move || status.get())
        };
        let status_text = {
            let lbl = lbl.clone();
            move || match status.get() {
                ToolCallStatus::Pending => lbl.status_pending.clone(),
                ToolCallStatus::Running => lbl.status_running.clone(),
                ToolCallStatus::Success => lbl.status_success.clone(),
                ToolCallStatus::Error => lbl.status_error.clone(),
            }
        };
        let status_colors = move || match status.get() {
            ToolCallStatus::Pending => (
                token_color(|c| c.badge_neutral_background),
                token_color(|c| c.badge_neutral_text),
            ),
            ToolCallStatus::Running => (
                token_color(|c| c.status_info_subtle),
                token_color(|c| c.status_info),
            ),
            ToolCallStatus::Success => (
                token_color(|c| c.status_success_subtle),
                token_color(|c| c.status_success),
            ),
            ToolCallStatus::Error => (
                token_color(|c| c.status_danger_subtle),
                token_color(|c| c.status_danger),
            ),
        };

        let a11y_label = {
            let (name, status_text) = (self.name.clone(), status_text.clone());
            move || Some(SharedString::from(format!("{name} ({})", status_text())))
        };

        let header_left = view()
            .flex_row()
            .items_center()
            .gap(px(t.space.s2))
            .child(when(
                move || status.get() == ToolCallStatus::Running,
                || spinner().spinner_size(SpinnerSize::Sm).into_element(),
            ))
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
                    .bg(move || status_colors().0)
                    .child(
                        text(status_text)
                            .typography(t.typography.detail)
                            .text_color(move || status_colors().1),
                    ),
            );

        let duration = self.duration_ms;
        let header_left = header_left.child(optional_text(
            duration.map(|ms| ms.map(format_duration_ms)),
            move |text| {
                text.typography(t.typography.detail)
                    .text_color(token_color(|c| c.text_secondary))
            },
        ));

        let trigger = nsh_base::button()
            .accessibility_label(a11y_label)
            .expanded(move || Some(is_open.get()))
            .flex_row()
            .items_center()
            .justify_between()
            .w_full()
            .min_h(px(s.control_md))
            .px(px(t.space.s3))
            .py(px(t.space.s2))
            .hover(|st| st.bg(token_color(|c| c.control_hover)))
            .on_press(move |(): &()| toggle())
            .child(header_left)
            .child(
                icon(tokens::Icon::ChevronDown)
                    .icon_size(IconSize::Sm)
                    .text_color(token_color(|c| c.text_secondary)),
            );

        let body = view()
            .flex_col()
            .w_full()
            .gap(px(t.space.s2))
            .px(px(t.space.s3))
            .pb(px(t.space.s3))
            .style_when(move || !is_open.get(), |st| st.hidden())
            .child(tool_payload(lbl.tool_input, self.input))
            .child(tool_payload(lbl.tool_output, self.output));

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

/// What went into a tool or came out of it, under its name, once there is any.
fn tool_payload(name: SharedString, payload: Reactive<Option<SharedString>>) -> AnyElement {
    let t = theme();
    let payload = computed(move || payload.get());
    when(
        move || payload.with(Option::is_some),
        move || {
            view()
                .flex_col()
                .w_full()
                .gap(px(t.space.s1))
                .child(
                    text(name.clone())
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
                            text(move || payload.get().unwrap_or_default())
                                .typography(t.typography.detail)
                                .font_family(mono_font(t))
                                .text_color(token_color(|c| c.text_primary)),
                        ),
                )
                .into_element()
        },
    )
    .into_element()
}
