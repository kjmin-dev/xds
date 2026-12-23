//! A nonmodal preview whose contents can take focus and handle pointer input.

use std::cell::Cell;
use std::rc::Rc;
use std::time::Duration;

use gpui_kit::base::active_focus_trap;
use gpui_kit::base::{ElementExt as _, Placement, Positioner};
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnyElement, App, Bounds, Context, ElementId, Entity, FocusHandle, InteractiveElement as _,
    IntoElement, KeyDownEvent, ParentElement, Pixels, Refineable as _, RenderOnce, Role,
    StatefulInteractiveElement as _, StyleRefinement, Styled, Subscription, Task, Window, deferred,
    div, px,
};

use crate::components::shadow;
use crate::popover::PopoverPlacement;
use crate::theme::{TypographyExt as _, color, palette, theme};

type Handler = Rc<dyn Fn(&bool, &mut Window, &mut App)>;

struct State {
    bounds: Rc<Cell<Bounds<Pixels>>>,
    focus: FocusHandle,
    /// Tells the focus in the card from the focus on the trigger.
    surface: FocusHandle,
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

/// Moves the focus from `from` along the tab order until `accept` holds, and says whether it
/// did: where no stop is accepted the focus goes back to where it was. GPUI moves along the tab
/// order but does not list it, and only the focus left at the end is seen by the next frame.
pub(crate) fn seek(
    from: &FocusHandle,
    advance: fn(&mut Window, &mut App),
    accept: impl Fn(&Window, &App) -> bool,
    window: &mut Window,
    cx: &mut App,
) -> bool {
    let origin = window.focused(cx);
    from.focus(window, cx);
    let mut seen = Vec::new();
    loop {
        advance(window, cx);
        // A dialog that holds the card keeps the focus inside itself.
        if accept(window, cx)
            && active_focus_trap(window, cx).is_none_or(|trap| trap.contains_focused(window, cx))
        {
            return true;
        }
        let stop = window.focused(cx);
        if stop.is_none() || seen.contains(&stop) {
            break;
        }
        seen.push(stop);
    }
    match origin {
        Some(origin) => origin.focus(window, cx),
        None => window.blur(cx),
    }
    false
}

/// The way along the tab order: Tab's, or back, Shift and Tab's.
pub(crate) fn ahead(back: bool) -> fn(&mut Window, &mut App) {
    if back {
        Window::focus_prev
    } else {
        Window::focus_next
    }
}

/// Whether the focus is on something the card holds.
fn inside(surface: &FocusHandle, window: &Window, cx: &App) -> bool {
    surface.contains_focused(window, cx) && !surface.is_focused(window)
}

/// Puts the focus on the trigger: the first stop of the card's root that the card does not hold.
fn focus_trigger(
    root: &FocusHandle,
    surface: &FocusHandle,
    window: &mut Window,
    cx: &mut App,
) -> bool {
    seek(
        root,
        ahead(false),
        |window, cx| root.contains_focused(window, cx) && !surface.contains_focused(window, cx),
        window,
        cx,
    )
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
                surface: cx.focus_handle(),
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
        let (open, bounds, focus, inner) = state.update(cx, |state, _| {
            state.controlled = self.open.is_some();
            state.open = self.open.unwrap_or(state.open);
            state.open_delay = self.open_delay.unwrap_or(t.motion.duration_tooltip_delay);
            state.close_delay = self.close_delay.unwrap_or(t.motion.duration_fast);
            state.change = self.change;
            (
                state.open,
                state.bounds.clone(),
                state.focus.clone(),
                state.surface.clone(),
            )
        });
        // The card is drawn after the page, which is where GPUI's tab order puts what it holds:
        // after every control of the page. The keys that move the focus are bound to these
        // actions of the window's root, so the trigger and the card answer them first and keep
        // the card next to its trigger in the order.
        let tab = cx.build_action("root::Tab", None).ok();
        let tab_back = cx.build_action("root::TabPrev", None).ok();
        let trigger = div()
            .id((self.id.clone(), "trigger"))
            .flex()
            .flex_none()
            .on_hover(track_hover(state.clone(), 0))
            .when_some(tab.as_deref().filter(|_| open), |trigger, tab| {
                let inner = inner.clone();
                trigger.on_boxed_action(tab, move |_, window, cx| {
                    // A card that holds nothing to focus is passed by.
                    if !seek(
                        &inner,
                        ahead(false),
                        |window, cx| inside(&inner, window, cx),
                        window,
                        cx,
                    ) {
                        cx.propagate();
                    }
                })
            })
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
            .track_focus(&inner)
            .when_some(tab.as_deref(), |surface, tab| {
                let (root, inner) = (focus.clone(), inner.clone());
                surface.on_boxed_action(tab, move |_, window, cx| {
                    let origin = window.focused(cx);
                    window.focus_next(cx);
                    if inside(&inner, window, cx) {
                        return;
                    }
                    // Past the card's last control the focus goes on from the trigger.
                    if let Some(origin) = origin {
                        origin.focus(window, cx);
                    }
                    let onward = |window: &Window, cx: &App| !root.contains_focused(window, cx);
                    if !seek(&root, ahead(false), onward, window, cx) {
                        cx.propagate();
                    }
                })
            })
            .when_some(tab_back.as_deref(), |surface, tab_back| {
                let (root, inner) = (focus.clone(), inner.clone());
                surface.on_boxed_action(tab_back, move |_, window, cx| {
                    let origin = window.focused(cx);
                    window.focus_prev(cx);
                    if inside(&inner, window, cx) {
                        return;
                    }
                    // Back from the card's first control is its trigger.
                    if let Some(origin) = origin {
                        origin.focus(window, cx);
                    }
                    if !focus_trigger(&root, &inner, window, cx) {
                        cx.propagate();
                    }
                })
            })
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
        let state = state.downgrade();
        root.on_key_down(move |event: &KeyDownEvent, window, cx| {
            if event.keystroke.key != "escape" {
                return;
            }
            cx.stop_propagation();
            // The focus does not stay in a card that is gone.
            if inner.contains_focused(window, cx) {
                focus_trigger(&focus, &inner, window, cx);
            }
            let _ = state.update(cx, |state, cx| {
                state.timer = None;
                state.hovered[1] = false;
                // The focus the trigger still has was answered by the dismissal: it opens the
                // card again only by leaving and coming back.
                state.focused = false;
                state.request(false, window, cx);
            });
        })
        .child(deferred(placed).with_priority(100))
    }
}
