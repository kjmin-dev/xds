//! The popover: details or a short task beside the control that opens it, plus the shared
//! anchored-overlay primitive used by `Popover`, `Menu`, `Select`, and the date pickers.

use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::base::actions::{Cancel, Confirm};
use gpui_kit::base::{DeferredPopover, GlobalState, Popup};
use gpui_kit::component::Selectable;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    Anchor, AnyElement, App, Context, DismissEvent, ElementId, EventEmitter, FocusHandle,
    Focusable, InteractiveElement as _, IntoElement, MouseButton, ParentElement, Pixels, Point,
    Refineable as _, Render, RenderOnce, Role, SharedString, StatefulInteractiveElement as _,
    StyleRefinement, Styled, Subscription, Window, accesskit, div, px,
};

use crate::a11y::trigger_a11y;
use crate::components::{ButtonVariant, ControlSize, icon_button, shadow};
use crate::direction::{Direction, DirectionalExt as _, direction};
use crate::labels::labels;
use crate::theme::{TypographyExt as _, color, palette, theme};

type OpenHandler = Rc<dyn Fn(&bool, &mut Window, &mut App)>;
type Holds = Rc<dyn Fn(Point<Pixels>, &App) -> bool>;
type TriggerBuilder = Box<dyn FnOnce(bool, &Window, &App) -> AnyElement>;
type ContentBuilder = Box<
    dyn FnOnce(
        &mut AnchoredPopoverState,
        &mut Window,
        &mut Context<AnchoredPopoverState>,
    ) -> AnyElement,
>;

const POPOVER_CONTEXT: &str = "Popover";
const POPOVER_CONTENT_CONTEXT: &str = "PopoverContent";

/// State and focus lifecycle for an anchored overlay (`Popover`, `Menu`, `Select`, `DatePicker`,
/// `DateRangePicker`). Unlike `gpui_base::Popover`, its content container adds no unnamed
/// `Role::Dialog` wrapper around the caller's own accessible surface.
pub struct AnchoredPopoverState {
    focus_handle: FocusHandle,
    tracked_focus_handle: Option<FocusHandle>,
    previous_focus_handle: Option<FocusHandle>,
    open: bool,
    on_open_change: Option<OpenHandler>,
    dismiss_subscription: Option<Subscription>,
    deferred_context: Option<DeferredPopover>,
    also_holds: Option<Holds>,
}

impl AnchoredPopoverState {
    fn new(default_open: bool, cx: &mut App) -> Self {
        Self {
            focus_handle: cx.focus_handle(),
            tracked_focus_handle: None,
            previous_focus_handle: None,
            open: default_open,
            on_open_change: None,
            dismiss_subscription: None,
            deferred_context: None,
            also_holds: None,
        }
    }

    /// What is a part of the overlay and drawn outside its bounds: a press there is not one outside
    /// it. Said by the content each time it is built.
    pub fn also_holds(&mut self, holds: impl Fn(Point<Pixels>, &App) -> bool + 'static) {
        self.also_holds = Some(Rc::new(holds));
    }

    pub fn dismiss(&mut self, window: &mut Window, cx: &mut Context<Self>) {
        if self.open {
            self.toggle_open(window, cx);
        }
    }

    fn set_open(&mut self, open: bool, cx: &mut Context<Self>) {
        self.open = open;
        self.deferred_context = open.then(|| GlobalState::register_deferred_popover(cx));
    }

    fn sync_open(&mut self, open: bool, window: &mut Window, cx: &mut Context<Self>) {
        self.transition_to(open, false, window, cx);
    }

    fn toggle_open(&mut self, window: &mut Window, cx: &mut Context<Self>) {
        self.transition_to(!self.open, true, window, cx);
    }

    fn transition_to(
        &mut self,
        opening: bool,
        announce: bool,
        window: &mut Window,
        cx: &mut Context<Self>,
    ) {
        if self.open == opening {
            return;
        }
        if opening {
            self.previous_focus_handle = window.focused(cx);
        }
        self.set_open(opening, cx);

        if self.open {
            let state = cx.entity().downgrade();
            self.tracked_focus_handle
                .clone()
                .unwrap_or_else(|| self.focus_handle.clone())
                .focus(window, cx);

            self.dismiss_subscription =
                Some(
                    window.subscribe(&cx.entity(), cx, move |_, _: &DismissEvent, window, cx| {
                        _ = state.update(cx, |state, cx| state.dismiss(window, cx));
                        window.refresh();
                    }),
                );
        } else {
            self.dismiss_subscription = None;
            let previous = self.previous_focus_handle.take();
            if self.focus_handle.contains_focused(window, cx) {
                match previous {
                    Some(previous) => previous.focus(window, cx),
                    None => window.blur(cx),
                }
            }
        }

        if announce && let Some(callback) = self.on_open_change.as_ref() {
            callback(&opening, window, cx);
        }
        cx.notify();
    }

    fn on_action_cancel(&mut self, _: &Cancel, window: &mut Window, cx: &mut Context<Self>) {
        self.dismiss(window, cx);
    }
}

impl Focusable for AnchoredPopoverState {
    fn focus_handle(&self, _: &App) -> FocusHandle {
        self.focus_handle.clone()
    }
}

impl Render for AnchoredPopoverState {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        div()
    }
}

impl EventEmitter<DismissEvent> for AnchoredPopoverState {}

#[derive(IntoElement)]
pub struct AnchoredPopover {
    id: ElementId,
    style: StyleRefinement,
    trigger_style: Option<StyleRefinement>,
    anchor: Anchor,
    offset: Pixels,
    mouse_button: MouseButton,
    default_open: bool,
    open: Option<bool>,
    tracked_focus_handle: Option<FocusHandle>,
    trigger: Option<TriggerBuilder>,
    content: Option<ContentBuilder>,
    child: Option<AnyElement>,
    on_open_change: Option<OpenHandler>,
}

impl AnchoredPopover {
    pub fn new(id: impl Into<ElementId>) -> Self {
        Self {
            id: id.into(),
            style: StyleRefinement::default(),
            trigger_style: None,
            anchor: Anchor::TopLeft,
            offset: px(0.0),
            mouse_button: MouseButton::Left,
            default_open: false,
            open: None,
            tracked_focus_handle: None,
            trigger: None,
            content: None,
            child: None,
            on_open_change: None,
        }
    }

    pub const fn anchor(mut self, anchor: Anchor) -> Self {
        self.anchor = anchor;
        self
    }

    pub const fn offset(mut self, offset: Pixels) -> Self {
        self.offset = offset;
        self
    }

    pub const fn mouse_button(mut self, button: MouseButton) -> Self {
        self.mouse_button = button;
        self
    }

    pub const fn default_open(mut self, open: bool) -> Self {
        self.default_open = open;
        self
    }

    pub const fn open(mut self, open: bool) -> Self {
        self.open = Some(open);
        self
    }

    pub fn trigger_style(mut self, style: StyleRefinement) -> Self {
        self.trigger_style = Some(style);
        self
    }

    pub fn track_focus(mut self, handle: &FocusHandle) -> Self {
        self.tracked_focus_handle = Some(handle.clone());
        self
    }

    pub fn on_open_change(
        mut self,
        handler: impl Fn(&bool, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_open_change = Some(Rc::new(handler));
        self
    }

    pub fn trigger<T: Selectable + IntoElement + 'static>(mut self, trigger: T) -> Self {
        self.trigger = Some(Box::new(|is_open, _, _| {
            let selected = trigger.is_selected();
            trigger.selected(selected || is_open).into_any_element()
        }));
        self
    }

    pub fn content<F, E>(mut self, content: F) -> Self
    where
        E: IntoElement,
        F: FnOnce(&mut AnchoredPopoverState, &mut Window, &mut Context<AnchoredPopoverState>) -> E
            + 'static,
    {
        self.content = Some(Box::new(move |state, window, cx| {
            content(state, window, cx).into_any_element()
        }));
        self
    }

    pub fn child(mut self, element: impl IntoElement) -> Self {
        self.child = Some(element.into_any_element());
        self
    }
}

impl Styled for AnchoredPopover {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for AnchoredPopover {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let state = window.use_keyed_state(self.id.clone(), cx, |_, cx| {
            AnchoredPopoverState::new(self.default_open, cx)
        });
        state.update(cx, |state, cx| {
            state.tracked_focus_handle = self.tracked_focus_handle;
            state.on_open_change = self.on_open_change;
            if let Some(open) = self.open {
                state.sync_open(open, window, cx);
            }
        });

        let open = state.read(cx).open;
        let focus_handle = state.read(cx).focus_handle(cx);
        let Some(trigger) = self.trigger else {
            return div().id("empty").into_any_element();
        };
        let parent_view_id = window.current_view();
        let mut popup = Popup::new(self.id, trigger(open, window, cx))
            .anchor(self.anchor)
            .offset(self.offset)
            .key_context(POPOVER_CONTEXT)
            .on_action({
                let state = state.clone();
                move |_: &Confirm, window, cx| {
                    state.update(cx, |state, cx| state.toggle_open(window, cx));
                    cx.notify(parent_view_id);
                }
            })
            .on_mouse_down(self.mouse_button, {
                let state = state.clone();
                move |_, window, cx| {
                    cx.stop_propagation();
                    state.update(cx, |state, cx| {
                        if state.open == open {
                            state.toggle_open(window, cx);
                        }
                    });
                    cx.notify(parent_view_id);
                }
            });
        if let Some(trigger_style) = self.trigger_style {
            popup.style().refine(&trigger_style);
        } else {
            popup.style().refine(&self.style);
        }
        if !open {
            return popup.into_any_element();
        }

        let body = if let Some(content) = self.content {
            Some(state.update(cx, |state, cx| content(state, window, cx)))
        } else {
            self.child
        };
        let content = div()
            .id("content")
            .occlude()
            .tab_group()
            .track_focus(&focus_handle)
            .key_context(POPOVER_CONTENT_CONTEXT)
            .on_action(window.listener_for(&state, AnchoredPopoverState::on_action_cancel))
            .on_mouse_down_out({
                let state = state.clone();
                move |event, window, cx| {
                    let holds = state.read(cx).also_holds.clone();
                    if holds.is_some_and(|holds| holds(event.position, cx)) {
                        return;
                    }
                    state.update(cx, |state, cx| state.dismiss(window, cx));
                    cx.notify(parent_view_id);
                }
            })
            .children(body);
        popup.content(content).into_any_element()
    }
}

/// The side of its trigger a [`Popover`] opens on, where there is room.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum PopoverPlacement {
    #[default]
    Bottom,
    Top,
}

/// Details or a short task that do not need the whole window, on a surface beside the control
/// that opens it: a few lines of text, a short form, an action or two. It is a dialog named by
/// its title, with a close button named by `close` from the registered labels unless it is
/// given `.close_label`, and it is not modal. The app keeps whether it is open and changes it
/// in `.on_open_change`: the trigger opens it, and a press outside, Escape and the close button
/// close it, after which the focus goes back to the trigger. What it holds is its children.
#[derive(IntoElement)]
pub struct Popover {
    id: ElementId,
    style: StyleRefinement,
    title: SharedString,
    trigger: Option<AnyElement>,
    children: Vec<AnyElement>,
    placement: PopoverPlacement,
    close_label: Option<SharedString>,
    open: bool,
    on_open_change: Option<OpenHandler>,
}

impl Popover {
    pub fn new(id: impl Into<ElementId>, title: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            style: StyleRefinement::default(),
            title: title.into(),
            trigger: None,
            children: Vec::new(),
            placement: PopoverPlacement::default(),
            close_label: None,
            open: false,
            on_open_change: None,
        }
    }

    /// The control that opens it: usually a button or an icon button. The popover takes the
    /// press, so the control needs no handler of its own.
    pub fn trigger(mut self, trigger: impl IntoElement) -> Self {
        self.trigger = Some(trigger.into_any_element());
        self
    }

    pub const fn placement(mut self, placement: PopoverPlacement) -> Self {
        self.placement = placement;
        self
    }

    /// Names the close button, in place of `close` from the labels.
    pub fn close_label(mut self, label: impl Into<SharedString>) -> Self {
        self.close_label = Some(label.into());
        self
    }

    /// Whether it is open.
    pub const fn open(mut self, open: bool) -> Self {
        self.open = open;
        self
    }

    /// Called with whether it is to be open: `true` from its trigger, `false` from a press
    /// outside, Escape or its close button. Takes a reference, like the handlers of GPUI
    /// Component, so `cx.listener` fits.
    pub fn on_open_change(
        mut self,
        handler: impl Fn(&bool, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_open_change = Some(Rc::new(handler));
        self
    }
}

impl ParentElement for Popover {
    fn extend(&mut self, elements: impl IntoIterator<Item = AnyElement>) {
        self.children.extend(elements);
    }
}

impl Styled for Popover {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

/// Wraps the trigger so that it forwards `expanded` and `has_popup` directly onto the trigger
/// button (falling back to a named `Role::Group` for custom non-button triggers).
#[derive(IntoElement)]
struct PopoverTrigger {
    id: ElementId,
    label: SharedString,
    element: Option<AnyElement>,
    open: bool,
}

impl Selectable for PopoverTrigger {
    fn selected(mut self, selected: bool) -> Self {
        self.open = selected;
        self
    }

    fn is_selected(&self) -> bool {
        self.open
    }
}

impl RenderOnce for PopoverTrigger {
    fn render(self, _window: &mut Window, _cx: &mut App) -> impl IntoElement {
        div()
            .id(self.id)
            .flex()
            .flex_none()
            .children(self.element.map(|element| {
                trigger_a11y(self.label, self.open, accesskit::HasPopup::Dialog, element)
            }))
    }
}

impl RenderOnce for Popover {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let dir = direction(cx);
        let c = palette(cx);
        let id = self.id;
        let on_open_change = self.on_open_change;
        let close_label = self.close_label.unwrap_or_else(|| labels(cx).close);
        let close = on_open_change.clone();
        let mut surface = div()
            .id((id.clone(), "surface"))
            .role(Role::Dialog)
            .aria_label(self.title.clone())
            .flex()
            .flex_col()
            .gap(px(t.space.s2))
            // Six times `space.12`: room for a short form or a few lines of text.
            .w(px(t.space.s12 * 6.0))
            .p(px(t.space.s4))
            .rounded(px(t.radius.lg))
            .border(px(t.border.width_thin))
            .border_color(color(c.popover_border))
            .bg(color(c.popover_background))
            .shadow(shadow(t.shadow.raised))
            .typography(t.typography.body)
            .text_color(color(c.popover_text))
            .text_start_in(dir)
            .child(
                div()
                    .flex()
                    .flex_row_in(dir)
                    .items_center()
                    .gap(px(t.space.s2))
                    // The close button's own room around its icon reaches into the padding, so
                    // its icon lines up with the edge and the title with the body, as on the web.
                    .me_in(dir, px(-t.space.s2))
                    .my(px(-t.space.s1))
                    .child(
                        div()
                            .id((id.clone(), "title"))
                            .flex_1()
                            .min_w_0()
                            .role(Role::Heading)
                            .aria_level(2)
                            .aria_label(self.title.clone())
                            .aria_value(self.title.clone())
                            .typography(t.typography.heading)
                            .text_color(color(c.popover_title))
                            .child(self.title.clone()),
                    )
                    .child(
                        icon_button((id.clone(), "close"), tokens::Icon::X, close_label)
                            .variant(ButtonVariant::Ghost)
                            .control_size(ControlSize::Sm)
                            .when_some(close, |button, close| {
                                button.on_click(move |_, window, cx| close(&false, window, cx))
                            }),
                    ),
            )
            .when(!self.children.is_empty(), |surface| {
                surface.child(
                    div()
                        .flex()
                        .flex_col()
                        .gap(px(t.space.s3))
                        .children(self.children),
                )
            });
        surface.style().refine(&self.style);
        AnchoredPopover::new(id.clone())
            // The corner of the surface that meets the trigger: under it or above it, at its
            // start.
            .anchor(match (self.placement, dir) {
                (PopoverPlacement::Bottom, Direction::Ltr) => Anchor::TopLeft,
                (PopoverPlacement::Bottom, Direction::Rtl) => Anchor::TopRight,
                (PopoverPlacement::Top, Direction::Ltr) => Anchor::BottomLeft,
                (PopoverPlacement::Top, Direction::Rtl) => Anchor::BottomRight,
            })
            .offset(px(t.space.s1))
            .open(self.open)
            .when_some(on_open_change, |popover, handler| {
                popover.on_open_change(move |open, window, cx| handler(open, window, cx))
            })
            .trigger(PopoverTrigger {
                id: (id, "trigger").into(),
                label: self.title,
                element: self.trigger,
                open: false,
            })
            .child(surface)
    }
}
