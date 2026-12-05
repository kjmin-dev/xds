//! The popover: details or a short task beside the control that opens it.

use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::component::{Selectable, popover::Popover as KitPopover};
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    Anchor, AnyElement, App, ElementId, InteractiveElement as _, IntoElement, ParentElement,
    Refineable as _, RenderOnce, Role, SharedString, StatefulInteractiveElement as _,
    StyleRefinement, Styled, Window, accesskit, div, px,
};

use crate::a11y::{NodeFlags, a11y_flags};
use crate::components::{ButtonVariant, ControlSize, icon_button, shadow};
use crate::direction::{Direction, DirectionalExt as _, direction};
use crate::labels::labels;
use crate::theme::{TypographyExt as _, color, palette, theme};

type OpenHandler = Rc<dyn Fn(&bool, &mut Window, &mut App)>;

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

/// Wraps the trigger so that it tells assistive technology whether the popover is open. GPUI
/// Component's popover asks this of its trigger through `Selectable`.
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
        a11y_flags(
            div()
                .id(self.id)
                .role(Role::Group)
                .aria_label(self.label)
                .aria_expanded(self.open)
                .flex()
                .flex_none()
                .children(self.element),
            NodeFlags {
                has_popup: Some(accesskit::HasPopup::Dialog),
                ..NodeFlags::default()
            },
        )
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
        KitPopover::new(id.clone())
            // The surface is drawn here, from the popover's own tokens.
            .appearance(false)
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
