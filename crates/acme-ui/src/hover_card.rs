//! A nonmodal preview whose contents can take focus and handle pointer input.

use std::cell::Cell;
use std::rc::Rc;
use std::time::Duration;

use gpui_kit::base::{ElementExt as _, Placement, Positioner};
use gpui_kit::{
    AnyElement, App, Bounds, Context, DispatchPhase, ElementId, Entity, FocusHandle,
    InteractiveElement as _, IntoElement, KeyDownEvent, ParentElement, Pixels, Refineable as _,
    RenderOnce, Role, StatefulInteractiveElement as _, StyleRefinement, Styled, Subscription, Task,
    Window, canvas, deferred, div, px,
};

use crate::components::shadow;
use crate::popover::PopoverPlacement;
use crate::theme::{TypographyExt as _, color, palette, theme};

type Handler = Rc<dyn Fn(&bool, &mut Window, &mut App)>;

struct State {
    bounds: Rc<Cell<Bounds<Pixels>>>,
    focus: FocusHandle,
    _subscriptions: [Subscription; 2],
    hovered: [bool; 2],
    focused: bool,
    open: bool,
    controlled: bool,
    open_delay: Duration,
    close_delay: Duration,
    change: Option<Handler>,
    timer: Option<Task<()>>,
}

impl State {
    fn request(&mut self, next: bool, window: &mut Window, cx: &mut Context<Self>) {
        if self.open == next {
            return;
        }
        if !self.controlled {
            self.open = next;
        }
        if let Some(change) = &self.change {
            change(&next, window, cx);
        }
        cx.notify();
    }

    fn schedule(&mut self, window: &mut Window, cx: &mut Context<Self>) {
        let next = self.focused || self.hovered.contains(&true);
        self.timer = (next != self.open).then(|| {
            let delay = if next {
                self.open_delay
            } else {
                self.close_delay
            };
            cx.spawn_in(window, async move |state, cx| {
                cx.background_executor().timer(delay).await;
                let _ = state.update_in(cx, |state, window, cx| state.request(next, window, cx));
            })
        });
    }
}

#[derive(IntoElement)]
pub struct HoverCard {
    style: StyleRefinement,
    id: ElementId,
    trigger: Option<AnyElement>,
    children: Vec<AnyElement>,
    placement: PopoverPlacement,
    open: Option<bool>,
    default_open: bool,
    open_delay: Option<Duration>,
    close_delay: Option<Duration>,
    change: Option<Handler>,
}

impl HoverCard {
    pub fn new(id: impl Into<ElementId>) -> Self {
        Self {
            id: id.into(),
            style: StyleRefinement::default(),
            trigger: None,
            children: Vec::new(),
            placement: PopoverPlacement::Bottom,
            open: None,
            default_open: false,
            open_delay: None,
            close_delay: None,
            change: None,
        }
    }
    pub fn trigger(mut self, trigger: impl IntoElement) -> Self {
        self.trigger = Some(trigger.into_any_element());
        self
    }
    pub const fn placement(mut self, placement: PopoverPlacement) -> Self {
        self.placement = placement;
        self
    }
    pub const fn open(mut self, open: bool) -> Self {
        self.open = Some(open);
        self
    }
    pub const fn default_open(mut self, open: bool) -> Self {
        self.default_open = open;
        self
    }
    pub const fn open_delay(mut self, delay: Duration) -> Self {
        self.open_delay = Some(delay);
        self
    }
    pub const fn close_delay(mut self, delay: Duration) -> Self {
        self.close_delay = Some(delay);
        self
    }
    pub fn on_open_change(
        mut self,
        change: impl Fn(&bool, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.change = Some(Rc::new(change));
        self
    }
}

impl ParentElement for HoverCard {
    fn extend(&mut self, children: impl IntoIterator<Item = AnyElement>) {
        self.children.extend(children);
    }
}

impl Styled for HoverCard {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

fn track_hover(state: Entity<State>, part: usize) -> impl Fn(&bool, &mut Window, &mut App) {
    move |hovered, window, cx| {
        state.update(cx, |state, cx| {
            state.hovered[part] = *hovered;
            state.schedule(window, cx);
        });
    }
}

impl RenderOnce for HoverCard {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let state = window.use_keyed_state(self.id.clone(), cx, |window, cx| {
            let focus = cx.focus_handle();
            let enter = cx.on_focus_in(&focus, window, |state: &mut State, window, cx| {
                state.focused = true;
                state.schedule(window, cx);
            });
            let leave = cx.on_focus_out(&focus, window, |state: &mut State, _, window, cx| {
                state.focused = false;
                state.schedule(window, cx);
            });
            State {
                focus,
                _subscriptions: [enter, leave],
                bounds: Rc::default(),
                hovered: [false; 2],
                focused: false,
                open: self.default_open,
                controlled: false,
                open_delay: Duration::ZERO,
                close_delay: Duration::ZERO,
                change: None,
                timer: None,
            }
        });
        let (open, bounds, focus) = state.update(cx, |state, _| {
            state.controlled = self.open.is_some();
            state.open = self.open.unwrap_or(state.open);
            state.open_delay = self.open_delay.unwrap_or(t.motion.duration_tooltip_delay);
            state.close_delay = self.close_delay.unwrap_or(t.motion.duration_fast);
            state.change = self.change;
            (state.open, state.bounds.clone(), state.focus.clone())
        });
        let trigger = div()
            .id((self.id.clone(), "trigger"))
            .flex()
            .flex_none()
            .on_hover(track_hover(state.clone(), 0))
            .children(self.trigger)
            .on_prepaint({
                let bounds = bounds.clone();
                move |rect, window, _| {
                    if bounds.replace(rect) != rect && open {
                        window.request_animation_frame();
                    }
                }
            });
        let root = div()
            .id(self.id.clone())
            .role(Role::Group)
            .track_focus(&focus)
            .aria_expanded(open)
            .flex()
            .flex_none()
            .child(trigger);
        if !open {
            return root;
        }
        let mut surface = div()
            .id((self.id, "surface"))
            .role(Role::Group)
            .flex()
            .flex_col()
            .gap(px(t.space.s2))
            .w(px(t.space.s12 * 6.0))
            .p(px(t.space.s4))
            .rounded(px(t.radius.lg))
            .border(px(t.border.width_thin))
            .border_color(color(c.popover_border))
            .bg(color(c.popover_background))
            .shadow(shadow(t.shadow.raised))
            .text_color(color(c.popover_text))
            .typography(t.typography.body)
            .on_hover(track_hover(state.clone(), 1))
            .children(self.children);
        surface.style().refine(&self.style);
        let placed = Positioner::side(bounds.get())
            .placement(match self.placement {
                PopoverPlacement::Top => Placement::Top,
                PopoverPlacement::Bottom => Placement::Bottom,
            })
            .offset(px(t.space.s1))
            .margin(px(t.space.s1))
            .child(surface);
        let escape = canvas(
            |_, _, _| {},
            move |_, (), window, _| {
                let state = state.downgrade();
                window.on_key_event(move |event: &KeyDownEvent, phase, window, cx| {
                    if phase == DispatchPhase::Bubble && event.keystroke.key == "escape" {
                        cx.stop_propagation();
                        let _ = state.update(cx, |state, cx| {
                            state.timer = None;
                            state.hovered[1] = false;
                            state.request(false, window, cx);
                        });
                    }
                });
            },
        )
        .absolute()
        .size_0();
        root.child(escape)
            .child(deferred(placed).with_priority(100))
    }
}
