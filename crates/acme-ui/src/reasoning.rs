//! Collapsible chain-of-thought disclosure displaying streaming or completed reasoning steps and
//! elapsed duration.

use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, ElementId, InteractiveElement as _, IntoElement, MouseButton, ParentElement as _,
    Refineable as _, RenderOnce, Role, SharedString, StatefulInteractiveElement as _,
    StyleRefinement, Styled, Window, div, px,
};

use crate::DirectionalExt as _;
use crate::SpinnerSize;
use crate::TypographyExt as _;
use crate::color;
use crate::controls::IconSize;
use crate::controls::icon;
use crate::direction;
use crate::labels;
use crate::palette;
use crate::spinner;
use crate::theme::theme;

/// Progress state of a single [`ReasoningStep`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum ReasoningStepStatus {
    Pending,
    Active,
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

type OpenChangeHandler = Rc<dyn Fn(bool, &mut Window, &mut App)>;

/// Collapsible chain-of-thought disclosure displaying reasoning steps and elapsed duration.
#[derive(IntoElement)]
pub struct Reasoning {
    id: ElementId,
    steps: Vec<ReasoningStep>,
    title: Option<SharedString>,
    summary: Option<SharedString>,
    streaming: bool,
    duration_ms: Option<u64>,
    open: bool,
    default_open: bool,
    on_open_change: Option<OpenChangeHandler>,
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
            open: false,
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

    pub const fn duration_ms(mut self, duration_ms: u64) -> Self {
        self.duration_ms = Some(duration_ms);
        self
    }

    pub const fn open(mut self, open: bool) -> Self {
        self.open = open;
        self
    }

    pub const fn default_open(mut self, default_open: bool) -> Self {
        self.default_open = default_open;
        self.open = default_open;
        self
    }

    pub fn on_open_change(
        mut self,
        handler: impl Fn(bool, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_open_change = Some(Rc::new(handler));
        self
    }
}

impl Styled for Reasoning {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

fn format_duration(ms: u64) -> SharedString {
    if ms < 1000 {
        format!("{ms}ms").into()
    } else {
        format!("{:.1}s", (ms as f64) / 1000.0).into()
    }
}

impl RenderOnce for Reasoning {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let lbl = labels(cx);
        let title = self.title.unwrap_or(lbl.reasoning);
        let is_open = self.open;
        let on_open_change = self.on_open_change;

        let trigger = div()
            .id((self.id.clone(), "trigger"))
            .role(Role::Button)
            .aria_label(title.clone())
            .flex()
            .flex_row_in(dir)
            .items_center()
            .justify_between()
            .gap(px(t.space.s2))
            .px(px(t.space.s3))
            .py(px(t.space.s2))
            .min_h(px(t.pointer.control_md))
            .cursor_pointer()
            .on_mouse_down(MouseButton::Left, move |_, window, cx| {
                if let Some(cb) = &on_open_change {
                    cb(!is_open, window, cx);
                }
            })
            .child(
                div()
                    .flex()
                    .flex_row_in(dir)
                    .items_center()
                    .gap(px(t.space.s2))
                    .child(if self.streaming {
                        div().child(spinner().spinner_size(SpinnerSize::Sm))
                    } else {
                        div().child(
                            icon(tokens::Icon::Sparkles)
                                .icon_size(IconSize::Sm)
                                .text_color(color(c.text_secondary)),
                        )
                    })
                    .child(
                        div()
                            .typography(t.typography.body_strong)
                            .text_color(color(c.text_primary))
                            .child(title),
                    )
                    .when_some(self.summary, |el, summary| {
                        el.child(
                            div()
                                .typography(t.typography.detail)
                                .text_color(color(c.text_secondary))
                                .child(summary),
                        )
                    }),
            )
            .child(
                div()
                    .flex()
                    .flex_row_in(dir)
                    .items_center()
                    .gap(px(t.space.s2))
                    .when_some(self.duration_ms, |el, ms| {
                        el.child(
                            div()
                                .typography(t.typography.footnote)
                                .text_color(color(c.text_secondary))
                                .child(format_duration(ms)),
                        )
                    })
                    .child(
                        icon(if is_open {
                            tokens::Icon::ChevronUp
                        } else {
                            tokens::Icon::ChevronDown
                        })
                        .icon_size(IconSize::Sm)
                        .text_color(color(c.text_secondary)),
                    ),
            );

        let mut root = div()
            .id(self.id.clone())
            .flex()
            .flex_col()
            .rounded(px(t.radius.md))
            .border(px(t.border.width_thin))
            .border_color(color(c.border_default))
            .bg(color(c.background_surface))
            .overflow_hidden()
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

            for (index, step) in self.steps.into_iter().enumerate() {
                let status_el = match step.status {
                    ReasoningStepStatus::Done => div().child(
                        icon(tokens::Icon::CircleCheck)
                            .icon_size(IconSize::Sm)
                            .text_color(color(c.status_success)),
                    ),
                    ReasoningStepStatus::Active => {
                        div().child(spinner().spinner_size(SpinnerSize::Sm))
                    }
                    ReasoningStepStatus::Pending => div().child(
                        icon(tokens::Icon::Clock)
                            .icon_size(IconSize::Sm)
                            .text_color(color(c.text_secondary)),
                    ),
                };

                let item_id =
                    ElementId::NamedInteger(format!("{}-step", self.id).into(), index as u64);
                list = list.child(
                    div()
                        .id(item_id)
                        .role(Role::ListItem)
                        .flex()
                        .flex_row_in(dir)
                        .items_start()
                        .gap(px(t.space.s2))
                        .child(status_el)
                        .child(
                            div()
                                .flex()
                                .flex_col()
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
