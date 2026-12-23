//! Guided multi-step tour of an app: a card beside each part of the window it is about, with a
//! step counter and skip, back, next, and finish actions.

use std::cell::Cell;
use std::collections::HashMap;
use std::panic::Location;
use std::rc::Rc;

use gpui_kit::base::{Align, ElementExt as _, Placement, Positioner};
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnimationExt as _, AnyElement, AnyWindowHandle, App, BorderStyle, Bounds, Corners, Edges,
    Element, ElementId, Entity, Global, GlobalElementId, InspectorElementId,
    InteractiveElement as _, IntoElement, LayoutId, ParentElement as _, Pixels, Point,
    Refineable as _, RenderOnce, ScrollHandle, SharedString, Size, StyleRefinement, Styled,
    WeakEntity, Window, canvas, div, point, px, quad, transparent_black,
};

use crate::ButtonVariant;
use crate::ControlSize;
use crate::DirectionalExt as _;
use crate::TextVariant;
use crate::button;
use crate::color;
use crate::components::shadow;
use crate::direction;
use crate::labels;
use crate::modal::{ModalLayer, modal_focus};
use crate::overlays::{CloseHandler, entrance};
use crate::palette;
use crate::scroll_area::scrollers_around;
use crate::step_count::step_count;
use crate::text;
use crate::theme;

/// One step in a [`Tour`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TourStep {
    pub id: SharedString,
    pub title: SharedString,
    pub description: SharedString,
    /// The name an app gave the part of its window the step is about, with [`tour_target`].
    /// Without one, and while no part has the name, the card is in the middle.
    pub target: Option<SharedString>,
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
            target: None,
        }
    }

    pub fn target(mut self, target: impl Into<SharedString>) -> Self {
        self.target = Some(target.into());
        self
    }
}

/// A named part of a window, as it was last laid out.
struct Part {
    /// What of it can be seen, in the window.
    seen: Option<Bounds<Pixels>>,
}

/// The parts of the app's windows that have a name, and the one a tour is at in each window.
#[derive(Default)]
struct TourParts {
    parts: HashMap<(AnyWindowHandle, SharedString), WeakEntity<Part>>,
    pointed: HashMap<AnyWindowHandle, Pointed>,
}

struct Pointed {
    name: SharedString,
    /// For how many frames more it may be scrolled into view, which is done once for each step:
    /// after that the scroll is the person's. A part that has just come into the window is first
    /// laid out with what scrolls it not yet knowing its size.
    reveal: u8,
}

impl Global for TourParts {}

/// Gives `part` of a window a name, for the steps of a [`Tour`] that point at it
/// ([`TourStep::target`]). It is laid out as it is without the name.
///
/// The tour scrolls the part into view if it is in a [`ScrollArea`](crate::ScrollArea) or a GPUI
/// `list`. For a scrolling `div` of the app's own, give the handle that tracks it to
/// [`TourTarget::scrolled_by`].
pub fn tour_target(name: impl Into<SharedString>, part: impl IntoElement) -> TourTarget {
    TourTarget {
        name: name.into(),
        part: part.into_any_element(),
        scrolled_by: Vec::new(),
    }
}

/// What [`tour_target`] returns.
#[derive(IntoElement)]
pub struct TourTarget {
    name: SharedString,
    part: AnyElement,
    scrolled_by: Vec<ScrollHandle>,
}

impl TourTarget {
    /// The scroll of a `div` around the part.
    pub fn scrolled_by(mut self, scroll: &ScrollHandle) -> Self {
        self.scrolled_by.push(scroll.clone());
        self
    }
}

impl RenderOnce for TourTarget {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let id = ElementId::from((ElementId::from("tour-target"), self.name.clone()));
        let part = window.use_keyed_state(id, cx, |window, cx| {
            // A tour at a part that leaves the window goes on without it.
            cx.on_release_in(window, |_: &mut Part, window, _| window.refresh())
                .detach();
            Part { seen: None }
        });
        let home = window.window_handle();
        let parts = &mut cx.default_global::<TourParts>().parts;
        parts.insert((home, self.name.clone()), part.downgrade());
        Named {
            name: self.name,
            state: part,
            part: self.part,
            scrolled_by: self.scrolled_by,
        }
    }
}

/// The element of a [`TourTarget`], which has the layout node of the part itself.
struct Named {
    name: SharedString,
    state: Entity<Part>,
    part: AnyElement,
    scrolled_by: Vec<ScrollHandle>,
}

/// How far to scroll so that a part `size` long, `start` into a view `room` long, comes into
/// view: to its middle, which leaves the card a side. Not at all where all of it is in view.
fn scroll_to_show(start: Pixels, size: Pixels, room: Pixels) -> Pixels {
    if start >= px(0.0) && start + size <= room {
        return px(0.0);
    }
    // Of a part longer than the view, its start.
    if size > room {
        start
    } else {
        start - (room - size) / 2.0
    }
}

/// Scrolls the part at `bounds` into view in each of `scrollers`, the innermost first, and says
/// whether all of them have been laid out.
fn reveal(mut bounds: Bounds<Pixels>, scrollers: &[ScrollHandle]) -> bool {
    for scroller in scrollers {
        let view = scroller.bounds();
        if view.size.height <= px(0.0) {
            return false;
        }
        let (at, max) = (scroller.offset(), scroller.max_offset());
        let start = bounds.origin - view.origin;
        let next = point(
            (at.x - scroll_to_show(start.x, bounds.size.width, view.size.width))
                .clamp(-max.x.max(px(0.0)), px(0.0)),
            (at.y - scroll_to_show(start.y, bounds.size.height, view.size.height))
                .clamp(-max.y.max(px(0.0)), px(0.0)),
        );
        scroller.set_offset(next);
        bounds.origin += next - at;
    }
    true
}

impl IntoElement for Named {
    type Element = Self;

    fn into_element(self) -> Self {
        self
    }
}

impl Element for Named {
    type RequestLayoutState = ();
    type PrepaintState = ();

    fn id(&self) -> Option<ElementId> {
        None
    }

    fn source_location(&self) -> Option<&'static Location<'static>> {
        None
    }

    fn request_layout(
        &mut self,
        _: Option<&GlobalElementId>,
        _: Option<&InspectorElementId>,
        window: &mut Window,
        cx: &mut App,
    ) -> (LayoutId, ()) {
        (self.part.request_layout(window, cx), ())
    }

    fn prepaint(
        &mut self,
        _: Option<&GlobalElementId>,
        _: Option<&InspectorElementId>,
        bounds: Bounds<Pixels>,
        (): &mut (),
        window: &mut Window,
        cx: &mut App,
    ) {
        self.part.prepaint(window, cx);
        let home = window.window_handle();
        let pointed = cx
            .default_global::<TourParts>()
            .pointed
            .get(&home)
            .filter(|pointed| pointed.name == self.name)
            .map(|pointed| pointed.reveal);
        if pointed.is_some_and(|frames| frames > 0) {
            // A GPUI list takes this as it lays out its rows; nothing else listens.
            window.request_autoscroll(bounds);
            let mut scrollers = std::mem::take(&mut self.scrolled_by);
            scrollers.extend(scrollers_around(cx));
            // Each is inside the ones larger than it.
            let area = |scroller: &ScrollHandle| {
                let view = scroller.bounds().size;
                f32::from(view.width) * f32::from(view.height)
            };
            scrollers.sort_by(|one, other| area(one).total_cmp(&area(other)));
            let done = reveal(bounds, &scrollers);
            if let Some(pointed) = cx.default_global::<TourParts>().pointed.get_mut(&home) {
                pointed.reveal = if done { 0 } else { pointed.reveal - 1 };
            }
            window.request_animation_frame();
        }
        let seen = Some(bounds.intersect(&window.content_mask().bounds))
            .filter(|seen| seen.size.width > px(0.0) && seen.size.height > px(0.0));
        let before = self
            .state
            .update(cx, |part, _| std::mem::replace(&mut part.seen, seen));
        if pointed.is_some() && before != seen {
            window.request_animation_frame();
        }
    }

    fn paint(
        &mut self,
        _: Option<&GlobalElementId>,
        _: Option<&InspectorElementId>,
        _: Bounds<Pixels>,
        (): &mut (),
        (): &mut (),
        window: &mut Window,
        cx: &mut App,
    ) {
        self.part.paint(window, cx);
    }
}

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

/// The part of the window a tour lights: the one named `target`, with `room` around it.
fn lit(
    target: Option<&SharedString>,
    room: Pixels,
    window: &Window,
    cx: &App,
) -> Option<Bounds<Pixels>> {
    let key = (window.window_handle(), target?.clone());
    let part = cx.try_global::<TourParts>()?.parts.get(&key)?.upgrade()?;
    let seen = part.read(cx).seen?;
    let view = Bounds::new(Point::default(), window.viewport_size());
    Some(seen.dilate(room).intersect(&view))
        .filter(|lit| lit.size.width > px(0.0) && lit.size.height > px(0.0))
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
                    cx.default_global::<TourParts>().pointed.remove(&home);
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
                cx.default_global::<TourParts>().pointed.remove(&home);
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
        let pointed = &mut cx.default_global::<TourParts>().pointed;
        match &step.target {
            Some(name) => {
                let kept = pointed
                    .get(&home)
                    .is_some_and(|pointed| pointed.name == *name);
                if before != Some(active) || !kept {
                    let name = name.clone();
                    pointed.insert(home, Pointed { name, reveal: 3 });
                }
            }
            None => {
                pointed.remove(&home);
            }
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

        let lit = lit(step.target.as_ref(), px(t.space.s1), window, cx);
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

    use super::{scroll_to_show, side};

    #[test]
    fn a_part_out_of_view_is_scrolled_to_the_middle() {
        let by = |start, size| scroll_to_show(px(start), px(size), px(400.0));
        assert_eq!(by(0.0, 100.0), px(0.0));
        assert_eq!(by(300.0, 100.0), px(0.0));
        assert_eq!(by(301.0, 100.0), px(151.0));
        assert_eq!(by(-10.0, 100.0), px(-160.0));
        // One longer than the view shows its start.
        assert_eq!(by(250.0, 500.0), px(250.0));
    }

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
