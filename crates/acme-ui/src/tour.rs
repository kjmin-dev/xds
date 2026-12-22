//! Guided multi-step onboarding tour card with step counter, skip, back, next, and finish actions.

use std::rc::Rc;

use gpui_kit::{
    App, ElementId, InteractiveElement as _, IntoElement, ParentElement as _, Refineable as _,
    RenderOnce, Role, SharedString, StatefulInteractiveElement as _, StyleRefinement, Styled,
    Window, div, px,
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

/// One step in a [`Tour`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TourStep {
    pub id: SharedString,
    pub title: SharedString,
    pub description: SharedString,
}

impl TourStep {
    pub fn new(
        id: impl Into<SharedString>,
        title: impl Into<SharedString>,
        description: impl Into<SharedString>,
    ) -> Self {
        Self {
            id: id.into(),
            title: title.into(),
            description: description.into(),
        }
    }
}

type StepChangeHandler = Rc<dyn Fn(usize, &mut Window, &mut App)>;
type OpenChangeHandler = Rc<dyn Fn(bool, &mut Window, &mut App)>;
type CompleteHandler = Rc<dyn Fn(&mut Window, &mut App)>;

/// Guided feature walkthrough card.
#[derive(IntoElement)]
pub struct Tour {
    id: ElementId,
    open: bool,
    steps: Vec<TourStep>,
    current_step: usize,
    skip_label: Option<SharedString>,
    previous_label: Option<SharedString>,
    next_label: Option<SharedString>,
    finish_label: Option<SharedString>,
    on_step_change: Option<StepChangeHandler>,
    on_open_change: Option<OpenChangeHandler>,
    on_complete: Option<CompleteHandler>,
    style: StyleRefinement,
}

impl Tour {
    pub fn new(
        id: impl Into<ElementId>,
        open: bool,
        steps: impl IntoIterator<Item = TourStep>,
    ) -> Self {
        Self {
            id: id.into(),
            open,
            steps: steps.into_iter().collect(),
            current_step: 0,
            skip_label: None,
            previous_label: None,
            next_label: None,
            finish_label: None,
            on_step_change: None,
            on_open_change: None,
            on_complete: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn current_step(mut self, current_step: usize) -> Self {
        self.current_step = current_step;
        self
    }

    pub fn skip_label(mut self, label: impl Into<SharedString>) -> Self {
        self.skip_label = Some(label.into());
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

    pub fn finish_label(mut self, label: impl Into<SharedString>) -> Self {
        self.finish_label = Some(label.into());
        self
    }

    pub fn on_step_change(
        mut self,
        handler: impl Fn(usize, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_step_change = Some(Rc::new(handler));
        self
    }

    pub fn on_open_change(
        mut self,
        handler: impl Fn(bool, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_open_change = Some(Rc::new(handler));
        self
    }

    pub fn on_complete(mut self, handler: impl Fn(&mut Window, &mut App) + 'static) -> Self {
        self.on_complete = Some(Rc::new(handler));
        self
    }
}

impl Styled for Tour {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for Tour {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        if !self.open || self.steps.is_empty() {
            return div().id(self.id);
        }

        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let lbl = labels(cx);

        let total = self.steps.len();
        let active = self.current_step.min(total - 1);
        let is_first = active == 0;
        let is_last = active + 1 >= total;
        let step = &self.steps[active];

        let skip_text = self.skip_label.unwrap_or(lbl.skip);
        let prev_text = self.previous_label.unwrap_or(lbl.back);
        let next_text: SharedString = self.next_label.unwrap_or_else(|| "Next".into());
        let finish_text = self.finish_label.unwrap_or(lbl.finish);

        let on_skip = self.on_open_change.clone();
        let on_prev = self.on_step_change.clone();
        let on_next = self.on_step_change;
        let on_finish_open = self.on_open_change;
        let on_complete = self.on_complete;

        let mut skip_btn = button((self.id.clone(), "skip"), skip_text)
            .variant(ButtonVariant::Ghost)
            .control_size(ControlSize::Sm);
        if let Some(cb) = on_skip {
            skip_btn = skip_btn.on_click(move |_, window, cx| {
                cb(false, window, cx);
            });
        }

        let mut prev_btn = button((self.id.clone(), "previous"), prev_text)
            .variant(ButtonVariant::Secondary)
            .control_size(ControlSize::Sm)
            .disabled(is_first);
        if !is_first && let Some(cb) = on_prev {
            prev_btn = prev_btn.on_click(move |_, window, cx| {
                cb(active - 1, window, cx);
            });
        }

        let mut forward_btn = button(
            (self.id.clone(), if is_last { "finish" } else { "next" }),
            if is_last { finish_text } else { next_text },
        )
        .variant(ButtonVariant::Primary)
        .control_size(ControlSize::Sm);

        if is_last {
            forward_btn = forward_btn.on_click(move |_, window, cx| {
                if let Some(cb) = &on_complete {
                    cb(window, cx);
                }
                if let Some(cb) = &on_finish_open {
                    cb(false, window, cx);
                }
            });
        } else if let Some(cb) = on_next {
            forward_btn = forward_btn.on_click(move |_, window, cx| {
                cb(active + 1, window, cx);
            });
        }

        let mut root = div()
            .id(self.id)
            .role(Role::Dialog)
            .aria_label(step.title.clone())
            .flex()
            .flex_col()
            .gap(px(t.space.s3))
            .p(px(t.space.s4))
            .rounded(px(t.radius.lg))
            .border(px(t.border.width_thin))
            .border_color(color(c.tour_border))
            .bg(color(c.tour_background))
            .text_color(color(c.tour_text))
            .child(
                div()
                    .flex()
                    .flex_row_in(dir)
                    .items_center()
                    .justify_between()
                    .gap(px(t.space.s2))
                    .child(
                        div()
                            .typography(t.typography.heading)
                            .text_color(color(c.tour_text))
                            .child(step.title.clone()),
                    )
                    .child(
                        div()
                            .typography(t.typography.footnote)
                            .text_color(color(c.text_secondary))
                            .child(format!("{} / {total}", active + 1)),
                    ),
            )
            .child(
                div()
                    .typography(t.typography.body)
                    .text_color(color(c.tour_text))
                    .child(step.description.clone()),
            )
            .child(
                div()
                    .flex()
                    .flex_row_in(dir)
                    .items_center()
                    .justify_between()
                    .gap(px(t.space.s2))
                    .child(skip_btn)
                    .child(
                        div()
                            .flex()
                            .flex_row_in(dir)
                            .items_center()
                            .gap(px(t.space.s2))
                            .child(prev_btn)
                            .child(forward_btn),
                    ),
            );

        root.style().refine(&self.style);
        root
    }
}
