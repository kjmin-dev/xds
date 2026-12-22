//! Collapsible chain-of-thought disclosure displaying streaming or completed reasoning steps and
//! elapsed duration.

use std::rc::Rc;
use std::time::Duration;

use acme_tokens as tokens;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, Context, ElementId, InteractiveElement as _, IntoElement, ParentElement as _,
    Refineable as _, RenderOnce, Role, SharedString, StatefulInteractiveElement as _,
    StyleRefinement, Styled, Task, Window, div, px,
};

use crate::DirectionalExt as _;
use crate::SpinnerSize;
use crate::TypographyExt as _;
use crate::color;
use crate::controls::IconSize;
use crate::controls::icon;
use crate::direction;
use crate::disclosure::Heading;
use crate::disclosure::Opening;
use crate::disclosure::disclosure_row;
use crate::disclosure::format_duration;
use crate::labels;
use crate::palette;
use crate::spinner;
use crate::theme::theme;

/// Progress state of a single [`ReasoningStep`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum ReasoningStepStatus {
    Pending,
    Running,
    #[default]
    Done,
}

/// A single step inside a [`Reasoning`] trace.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ReasoningStep {
    pub id: SharedString,
    pub label: SharedString,
    pub detail: Option<SharedString>,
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

/// Collapsible chain-of-thought disclosure displaying reasoning steps and elapsed duration.
#[derive(IntoElement)]
pub struct Reasoning {
    id: ElementId,
    steps: Vec<ReasoningStep>,
    title: Option<SharedString>,
    summary: Option<SharedString>,
    streaming: bool,
    duration_ms: Option<u64>,
    opening: Opening,
    style: StyleRefinement,
}

impl Reasoning {
    pub fn new(id: impl Into<ElementId>, steps: impl IntoIterator<Item = ReasoningStep>) -> Self {
        Self {
            id: id.into(),
            steps: steps.into_iter().collect(),
            title: None,
            summary: None,
            streaming: false,
            duration_ms: None,
            opening: Opening::default(),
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

    /// How long the reasoning took. Without it the component counts the seconds while
    /// `streaming`, from when it is first drawn so, and keeps the last count.
    pub const fn duration_ms(mut self, duration_ms: u64) -> Self {
        self.duration_ms = Some(duration_ms);
        self
    }

    /// Whether the steps are shown, when the app decides. Without it a press opens and closes
    /// them.
    pub const fn open(mut self, open: bool) -> Self {
        self.opening.open = Some(open);
        self
    }

    pub const fn default_open(mut self, default_open: bool) -> Self {
        self.opening.default_open = default_open;
        self
    }

    pub fn on_open_change(
        mut self,
        handler: impl Fn(bool, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.opening.on_change = Some(Rc::new(handler));
        self
    }
}

impl Styled for Reasoning {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

/// The seconds a [`Reasoning`] counts while it streams.
#[derive(Default)]
struct Elapsed {
    seconds: Option<u64>,
    /// Counts on for as long as it is held.
    timer: Option<Task<()>>,
}

impl Elapsed {
    fn count(&mut self, counts: bool, window: &Window, cx: &mut Context<Self>) {
        if !counts {
            self.timer = None;
            return;
        }
        if self.timer.is_some() {
            return;
        }
        self.seconds = Some(0);
        let began = cx.background_executor().now();
        self.timer = Some(cx.spawn_in(window, async move |elapsed, cx| {
            loop {
                // For the rest of the second by the clock, so a timer that comes late does not
                // put the count behind.
                let passed = cx.background_executor().now() - began;
                let rest = Duration::from_secs(passed.as_secs() + 1).saturating_sub(passed);
                cx.background_executor().timer(rest).await;
                let seconds = (cx.background_executor().now() - began).as_secs();
                let told = elapsed.update(cx, |elapsed, cx| {
                    elapsed.seconds = Some(seconds);
                    cx.notify();
                });
                if told.is_err() {
                    return;
                }
            }
        }));
    }
}

impl RenderOnce for Reasoning {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let title = self.title.unwrap_or_else(|| labels(cx).reasoning);

        let counts = self.streaming && self.duration_ms.is_none();
        let elapsed =
            window.use_keyed_state((self.id.clone(), "elapsed"), cx, |_, _| Elapsed::default());
        elapsed.update(cx, |elapsed, cx| elapsed.count(counts, window, cx));
        let duration = self.duration_ms.map(format_duration).or_else(|| {
            let seconds = elapsed.read(cx).seconds?;
            Some(format!("{seconds}s").into())
        });

        let mark = if self.streaming {
            spinner().spinner_size(SpinnerSize::Sm).into_any_element()
        } else {
            icon(tokens::Icon::Sparkles)
                .icon_size(IconSize::Sm)
                .text_color(color(c.text_secondary))
                .into_any_element()
        };
        let heading = [
            mark,
            div()
                .typography(t.typography.body_strong)
                .text_color(color(c.text_primary))
                .child(title.clone())
                .into_any_element(),
        ];
        let summary = self.summary.clone().map(|summary| {
            div()
                .typography(t.typography.detail)
                .text_color(color(c.text_secondary))
                .child(summary)
                .into_any_element()
        });
        let (trigger, is_open) = disclosure_row(
            &self.id,
            Heading {
                name: title,
                summary: self.summary,
                duration,
                content: heading.into_iter().chain(summary).collect(),
            },
            self.opening,
            window,
            cx,
        );

        let mut root = div()
            .id(self.id.clone())
            .flex()
            .flex_col()
            .rounded(px(t.radius.md))
            .border(px(t.border.width_thin))
            .border_color(color(c.border_default))
            .bg(color(c.background_surface))
            .child(trigger);

        if is_open {
            let mut list = div()
                .id((self.id.clone(), "steps"))
                .role(Role::List)
                .flex()
                .flex_col()
                .gap(px(t.space.s2))
                .p(px(t.space.s3))
                .border_t(px(t.border.width_thin))
                .border_color(color(c.border_default));

            let lbl = labels(cx);
            let count = self.steps.len();
            for (index, step) in self.steps.into_iter().enumerate() {
                let (status, mark) = match step.status {
                    ReasoningStepStatus::Done => (
                        lbl.status_success.clone(),
                        icon(tokens::Icon::CircleCheck)
                            .icon_size(IconSize::Sm)
                            .text_color(color(c.status_success))
                            .into_any_element(),
                    ),
                    ReasoningStepStatus::Running => (
                        lbl.status_running.clone(),
                        spinner().spinner_size(SpinnerSize::Sm).into_any_element(),
                    ),
                    ReasoningStepStatus::Pending => (
                        lbl.status_pending.clone(),
                        icon(tokens::Icon::Clock)
                            .icon_size(IconSize::Sm)
                            .text_color(color(c.text_secondary))
                            .into_any_element(),
                    ),
                };
                // The status is an icon to the eye, and a word to the ear. It is part of the name,
                // since a description may be left unread.
                let mut name = format!("{}, {status}", step.label);
                if let Some(detail) = &step.detail {
                    name.push_str(", ");
                    name.push_str(detail);
                }
                list = list.child(
                    div()
                        .id((self.id.clone(), format!("step-{}", step.id)))
                        .role(Role::ListItem)
                        .aria_label(name)
                        .aria_position_in_set(index + 1)
                        .aria_size_of_set(count)
                        .flex()
                        .flex_row_in(dir)
                        .items_start()
                        .gap(px(t.space.s2))
                        .child(
                            // In the middle of the first line.
                            div()
                                .flex()
                                .flex_none()
                                .items_center()
                                .h(px(t.typography.body.line_height_px()))
                                .child(mark),
                        )
                        .child(
                            div()
                                .flex()
                                .flex_col()
                                .min_w_0()
                                .gap(px(t.space.s1))
                                .child(
                                    div()
                                        .typography(t.typography.body)
                                        .text_color(color(c.text_primary))
                                        .child(step.label),
                                )
                                .when_some(step.detail, |el, detail| {
                                    el.child(
                                        div()
                                            .typography(t.typography.detail)
                                            .text_color(color(c.text_secondary))
                                            .child(detail),
                                    )
                                }),
                        ),
                );
            }
            root = root.child(list);
        }

        root.style().refine(&self.style);
        root
    }
}
