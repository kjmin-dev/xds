//! Multi-step form wizard with progress header, step body, optional summary, and navigation footer.

use std::rc::Rc;

use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnyElement, App, ElementId, InteractiveElement as _, IntoElement, ParentElement,
    Refineable as _, RenderOnce, Role, SharedString, StatefulInteractiveElement as _,
    StyleRefinement, Styled, Window, div, px,
};

use crate::ButtonVariant;
use crate::ControlSize;
use crate::DirectionalExt as _;
use crate::TypographyExt as _;
use crate::button;
use crate::color;
use crate::direction;
use crate::labels;
use crate::palette;
use crate::theme;

/// One step in a [`FormWizard`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FormWizardStep {
    pub id: SharedString,
    pub title: SharedString,
    pub description: Option<SharedString>,
    pub optional: bool,
}

impl FormWizardStep {
    pub fn new(id: impl Into<SharedString>, title: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            title: title.into(),
            description: None,
            optional: false,
        }
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    pub const fn optional(mut self, optional: bool) -> Self {
        self.optional = optional;
        self
    }
}

type StepChangeHandler = Rc<dyn Fn(usize, &mut Window, &mut App)>;
type CompleteHandler = Rc<dyn Fn(&mut Window, &mut App)>;

/// Multi-step form wizard with back/next/complete navigation.
#[derive(IntoElement)]
pub struct FormWizard {
    id: ElementId,
    label: SharedString,
    steps: Vec<FormWizardStep>,
    current_step: usize,
    can_advance: bool,
    previous_label: Option<SharedString>,
    next_label: Option<SharedString>,
    complete_label: Option<SharedString>,
    summary: Option<SharedString>,
    children: Vec<AnyElement>,
    on_step_change: Option<StepChangeHandler>,
    on_complete: Option<CompleteHandler>,
    style: StyleRefinement,
}

impl FormWizard {
    pub fn new(
        id: impl Into<ElementId>,
        label: impl Into<SharedString>,
        steps: impl IntoIterator<Item = FormWizardStep>,
        current_step: usize,
    ) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            steps: steps.into_iter().collect(),
            current_step,
            can_advance: true,
            previous_label: None,
            next_label: None,
            complete_label: None,
            summary: None,
            children: Vec::new(),
            on_step_change: None,
            on_complete: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn can_advance(mut self, can_advance: bool) -> Self {
        self.can_advance = can_advance;
        self
    }

    pub fn previous_label(mut self, label: impl Into<SharedString>) -> Self {
        self.previous_label = Some(label.into());
        self
    }

    pub fn next_label(mut self, label: impl Into<SharedString>) -> Self {
        self.next_label = Some(label.into());
        self
    }

    pub fn complete_label(mut self, label: impl Into<SharedString>) -> Self {
        self.complete_label = Some(label.into());
        self
    }

    pub fn summary(mut self, summary: impl Into<SharedString>) -> Self {
        self.summary = Some(summary.into());
        self
    }

    pub fn on_step_change(
        mut self,
        handler: impl Fn(usize, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_step_change = Some(Rc::new(handler));
        self
    }

    pub fn on_complete(mut self, handler: impl Fn(&mut Window, &mut App) + 'static) -> Self {
        self.on_complete = Some(Rc::new(handler));
        self
    }
}

impl ParentElement for FormWizard {
    fn extend(&mut self, elements: impl IntoIterator<Item = AnyElement>) {
        self.children.extend(elements);
    }
}

impl Styled for FormWizard {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for FormWizard {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let lbl = labels(cx);

        let total = self.steps.len();
        let active = if total == 0 {
            0
        } else {
            self.current_step.min(total - 1)
        };
        let is_first = active == 0;
        let is_last = total == 0 || active + 1 >= total;

        let previous_text = self.previous_label.unwrap_or(lbl.back);
        let next_text: SharedString = self.next_label.unwrap_or_else(|| "Next".into());
        let complete_text = self.complete_label.unwrap_or(lbl.complete);

        let mut step_pills = div()
            .flex()
            .flex_row_in(dir)
            .flex_wrap()
            .items_center()
            .gap(px(t.space.s2));

        for (index, step) in self.steps.iter().enumerate() {
            let is_current = index == active;
            let is_done = index < active;
            let badge_bg = if is_current || is_done {
                c.accent_default
            } else {
                c.background_base
            };
            let badge_fg = if is_current || is_done {
                c.text_on_accent
            } else {
                c.text_secondary
            };

            step_pills = step_pills.child(
                div()
                    .flex()
                    .flex_row_in(dir)
                    .items_center()
                    .gap(px(t.space.s2))
                    .px(px(t.space.s2))
                    .py(px(t.space.s1))
                    .rounded(px(t.radius.sm))
                    .when(is_current, |el| el.bg(color(c.accent_subtle)))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .justify_center()
                            .w(px(20.0))
                            .h(px(20.0))
                            .rounded(px(t.radius.full))
                            .bg(color(badge_bg))
                            .text_color(color(badge_fg))
                            .typography(t.typography.footnote)
                            .child(format!("{}", index + 1)),
                    )
                    .child(
                        div()
                            .typography(if is_current {
                                t.typography.body_strong
                            } else {
                                t.typography.detail
                            })
                            .text_color(color(if is_current {
                                c.text_primary
                            } else {
                                c.text_secondary
                            }))
                            .child(step.title.clone()),
                    ),
            );
        }

        let current_title = self.steps.get(active).map(|s| s.title.clone());
        let current_description = self.steps.get(active).and_then(|s| s.description.clone());

        let on_prev = self.on_step_change.clone();
        let on_next = self.on_step_change;
        let on_complete = self.on_complete;

        let mut prev_btn = button((self.id.clone(), "previous"), previous_text)
            .variant(ButtonVariant::Secondary)
            .control_size(ControlSize::Sm)
            .disabled(is_first);
        if !is_first && let Some(cb) = on_prev {
            prev_btn = prev_btn.on_click(move |_, window, cx| {
                cb(active.saturating_sub(1), window, cx);
            });
        }

        let mut forward_btn = button(
            (self.id.clone(), if is_last { "complete" } else { "next" }),
            if is_last { complete_text } else { next_text },
        )
        .variant(ButtonVariant::Primary)
        .control_size(ControlSize::Sm)
        .disabled(!self.can_advance);

        if self.can_advance {
            if is_last {
                if let Some(cb) = on_complete {
                    forward_btn = forward_btn.on_click(move |_, window, cx| {
                        cb(window, cx);
                    });
                }
            } else if let Some(cb) = on_next {
                forward_btn = forward_btn.on_click(move |_, window, cx| {
                    cb(active + 1, window, cx);
                });
            }
        }

        let mut root = div()
            .id(self.id)
            .role(Role::Region)
            .aria_label(self.label)
            .flex()
            .flex_col()
            .gap(px(t.space.s4))
            .p(px(t.space.s4))
            .rounded(px(t.radius.md))
            .border(px(t.border.width_thin))
            .border_color(color(c.border_default))
            .bg(color(c.background_surface))
            .child(step_pills)
            .child(
                div()
                    .flex()
                    .flex_col()
                    .gap(px(t.space.s2))
                    .when_some(current_title, |el, title| {
                        el.child(
                            div()
                                .typography(t.typography.heading)
                                .text_color(color(c.text_primary))
                                .child(title),
                        )
                    })
                    .when_some(current_description, |el, desc| {
                        el.child(
                            div()
                                .typography(t.typography.detail)
                                .text_color(color(c.text_secondary))
                                .child(desc),
                        )
                    })
                    .children(self.children)
                    .when_some(self.summary, |el, summary| {
                        el.child(
                            div()
                                .p(px(t.space.s3))
                                .rounded(px(t.radius.sm))
                                .bg(color(c.background_base))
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
                    .justify_between()
                    .pt(px(t.space.s3))
                    .border_t(px(t.border.width_thin))
                    .border_color(color(c.border_default))
                    .child(prev_btn)
                    .child(forward_btn),
            );

        root.style().refine(&self.style);
        root
    }
}
