//! Guided multi-step tour of an app: a card beside each part of the window it is about, with a
//! step counter and skip, back, next, and finish actions.

use std::cell::Cell;
use std::rc::Rc;

use gpui_kit::base::{Align, ElementExt as _, Placement, Positioner};
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnimationExt as _, App, BorderStyle, Bounds, Corners, Edges, ElementId,
    InteractiveElement as _, IntoElement, ParentElement as _, Pixels, Refineable as _, RenderOnce,
    SharedString, Size, StyleRefinement, Styled, Window, canvas, div, px, quad, transparent_black,
};

use crate::ButtonVariant;
use crate::ControlSize;
use crate::DirectionalExt as _;
use crate::TextVariant;
use crate::TourStep;
use crate::base::ext::*;
use crate::button;
use crate::color;
use crate::components::shadow;
use crate::direction;
use crate::labels;
use crate::modal::{ModalLayer, modal_focus};
use crate::overlays::{CloseHandler, entrance};
use crate::palette;
use crate::step_count::step_count;
use crate::text;
use crate::theme;
use crate::tour_target::{tour_lit, tour_point, tour_unpoint};

type StepChangeHandler = Rc<dyn Fn(usize, &mut Window, &mut App)>;
type OpenChangeHandler = Rc<dyn Fn(bool, &mut Window, &mut App)>;
type CompleteHandler = Rc<dyn Fn(&mut Window, &mut App)>;

/// Guided walkthrough of an app's window. It dims the window but for the part the step is about,
/// which has the step's [`target`](TourStep::target) as its name, and puts its card beside it.
/// The part is scrolled into view first, and the card stays with it as the window changes. The
/// focus is in the card while the tour is open. It does not close itself: `open` decides, and
/// `on_open_change` says when it is skipped, by its button or Escape, or finished.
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

/// What the tour keeps from frame to frame.
struct Shown {
    /// The step the focus was last brought to; none while the tour is closed.
    step: Option<usize>,
    /// How large the card was when it was last drawn.
    card: Rc<Cell<Size<Pixels>>>,
}

/// The side of the lit part the card goes on: under it, or over it, and beside it where a part
/// as high as the window leaves neither the room.
fn side(
    lit: Bounds<Pixels>,
    card: Size<Pixels>,
    view: Size<Pixels>,
    around: Pixels,
    rtl: bool,
) -> Placement {
    let under = view.height - lit.bottom() - around;
    let over = lit.top() - around;
    if card.height <= under.max(over) {
        return if card.height <= under {
            Placement::Bottom
        } else {
            Placement::Top
        };
    }
    let left = card.width <= lit.left() - around;
    let right = card.width <= view.width - lit.right() - around;
    match (left, right) {
        (true, true) if rtl => Placement::Left,
        (_, true) => Placement::Right,
        (true, false) => Placement::Left,
        (false, false) => Placement::Bottom,
    }
}

impl RenderOnce for Tour {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let open = self.open && !self.steps.is_empty();
        let focus = modal_focus(&self.id, open, window, cx);
        let home = window.window_handle();
        let shown = window.use_keyed_state((self.id.clone(), "shown"), cx, |_, cx| {
            cx.on_release(move |shown: &mut Shown, cx| {
                if shown.step.is_some() {
                    tour_unpoint(home, cx);
                }
            })
            .detach();
            Shown {
                step: None,
                card: Rc::default(),
            }
        });
        if !open {
            if shown.update(cx, |shown, _| shown.step.take()).is_some() {
                tour_unpoint(home, cx);
            }
            return div().into_any_element();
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

        let (before, card) = shown.update(cx, |shown, _| {
            (shown.step.replace(active), shown.card.clone())
        });
        if before != Some(active) {
            focus.focus(window, cx);
        }
        match &step.target {
            Some(name) => tour_point(home, name, before != Some(active), cx),
            None => tour_unpoint(home, cx),
        }

        let skip_text = self.skip_label.unwrap_or(lbl.skip);
        let prev_text = self.previous_label.unwrap_or(lbl.back);
        let next_text = self.next_label.unwrap_or(lbl.next);
        let finish_text = self.finish_label.unwrap_or(lbl.finish);

        let on_prev = self.on_step_change.clone();
        let on_next = self.on_step_change;
        let on_finish_open = self.on_open_change.clone();
        let on_complete = self.on_complete;
        let on_skip: Option<CloseHandler> = self.on_open_change.map(|on_open_change| {
            let handler: CloseHandler =
                Rc::new(move |(): &(), window: &mut Window, cx: &mut App| {
                    on_open_change(false, window, cx);
                });
            handler
        });

        let skip_btn = button((self.id.clone(), "skip"), skip_text)
            .variant(ButtonVariant::Ghost)
            .control_size(ControlSize::Sm)
            .when_some(on_skip.clone(), |button, on_skip| {
                button.on_click(move |_, window, cx| on_skip(&(), window, cx))
            });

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

        let margin = px(t.space.s4);
        let mut surface = div()
            .id((self.id.clone(), "card"))
            .occlude()
            .flex()
            .flex_col()
            .flex_none()
            .text_start_in(dir)
            // Six times `space.12`, and no wider than the window.
            .w(px(t.space.s12 * 6.0))
            .max_w((window.viewport_size().width - margin * 2.0).max(px(0.0)))
            .gap(px(t.space.s3))
            .p(px(t.space.s4))
            .rounded(px(t.radius.lg))
            .border(px(t.border.width_thin))
            .border_color(color(c.tour_border))
            .bg(color(c.tour_background))
            .shadow(shadow(t.shadow.overlay))
            .text_color(color(c.tour_text))
            .child(
                div()
                    .flex()
                    .flex_row_in(dir)
                    .items_center()
                    .justify_between()
                    .gap(px(t.space.s2))
                    .child(
                        div().flex_1().min_w_0().child(
                            text(step.title.clone())
                                .variant(TextVariant::Heading)
                                .heading_level(2),
                        ),
                    )
                    .child(step_count((self.id.clone(), "count"), active, total, cx)),
            )
            .child(text(step.description.clone()).variant(TextVariant::Body))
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
        surface.style().refine(&self.style);

        let lit = tour_lit(step.target.as_ref(), px(t.space.s1), window, cx);
        let gap = px(t.space.s2);
        let place = lit.map(|lit| {
            let view = window.viewport_size();
            side(lit, card.get(), view, gap + margin, dir.is_rtl())
        });
        let surface = surface
            .on_prepaint(move |bounds, window, _| {
                // The side it goes on depends on how large it is.
                if card.replace(bounds.size) != bounds.size {
                    window.request_animation_frame();
                }
            })
            .with_animation(
                (self.id.clone(), format!("card-{active}")),
                entrance(t),
                |surface, fade| surface.opacity(fade),
            );
        let surface = match (lit, place) {
            (Some(lit), Some(place)) => Positioner::side(lit)
                .placement(place)
                .align(Align::Center)
                .offset(gap)
                .margin(margin)
                .child(surface)
                .into_any_element(),
            _ => surface.into_any_element(),
        };

        let radius = px(t.radius.md);
        let dim = color(c.scrim);
        let scrim = div()
            .size_full()
            .child(
                canvas(
                    |_, _, _| (),
                    move |bounds, (), window, _| match lit {
                        None => window.paint_quad(gpui_kit::fill(bounds, dim)),
                        Some(lit) => {
                            // GPUI has no shape with a hole in it but a box with a border: one so
                            // wide that it covers the window from any place in it.
                            let border = bounds.size.width + bounds.size.height;
                            let corner = radius.min(lit.size.width.min(lit.size.height) / 2.0);
                            window.paint_quad(quad(
                                lit.dilate(border),
                                Corners::all(corner + border),
                                transparent_black(),
                                Edges::all(border),
                                dim,
                                BorderStyle::Solid,
                            ));
                        }
                    },
                )
                .size_full(),
            )
            .with_animation((self.id.clone(), "scrim"), entrance(t), |scrim, fade| {
                scrim.opacity(fade)
            });

        ModalLayer {
            id: self.id,
            label: step.title.clone(),
            focus,
            scrim: scrim.into_any_element(),
            // A press beside the card would end the tour by accident.
            on_press_outside: None,
            on_escape: on_skip,
        }
        .draw(window, |layer| {
            layer
                .flex()
                .items_center()
                .justify_center()
                .p(margin)
                .child(surface)
        })
    }
}

#[cfg(test)]
mod tests {
    use gpui_kit::base::Placement;
    use gpui_kit::{Bounds, point, px, size};

    use super::side;

    #[test]
    fn the_card_goes_on_the_side_with_room() {
        let card = size(px(300.0), px(200.0));
        let view = size(px(900.0), px(700.0));
        let at = |x, y, width, height, rtl| {
            let lit = Bounds::new(point(px(x), px(y)), size(px(width), px(height)));
            side(lit, card, view, px(24.0), rtl)
        };
        assert_eq!(at(100.0, 50.0, 80.0, 40.0, false), Placement::Bottom);
        assert_eq!(at(100.0, 600.0, 80.0, 40.0, false), Placement::Top);
        // As high as the window, as a sidebar is.
        assert_eq!(at(0.0, 0.0, 240.0, 700.0, false), Placement::Right);
        assert_eq!(at(660.0, 0.0, 240.0, 700.0, false), Placement::Left);
        assert_eq!(at(350.0, 0.0, 200.0, 700.0, false), Placement::Right);
        assert_eq!(at(350.0, 0.0, 200.0, 700.0, true), Placement::Left);
        // No side has room: over the part, inside the window.
        assert_eq!(at(0.0, 0.0, 900.0, 700.0, false), Placement::Bottom);
    }
}
