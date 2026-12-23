//! Grouping bar for related action controls with horizontal or vertical orientation.

use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnyElement, App, Context, ElementId, FocusHandle, InteractiveElement as _, IntoElement,
    KeyDownEvent, Keystroke, ParentElement, Refineable as _, RenderOnce, Role, SharedString,
    StatefulInteractiveElement as _, StyleRefinement, Styled, Subscription, WeakFocusHandle,
    Window, accesskit, div, px,
};

use crate::DirectionalExt as _;
use crate::color;
use crate::direction;
use crate::direction::along_line_key;
use crate::hover_card::{ahead, seek};
use crate::palette;
use crate::theme;

/// Layout axis for [`Toolbar`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum ToolbarOrientation {
    #[default]
    Horizontal,
    Vertical,
}

/// Accessible toolbar container for grouping related action buttons and controls. Its controls
/// are one stop of the tab order, on the one focused last: the arrow keys along its line, Home
/// and End move between those that are not disabled. The controls need not know of it.
#[derive(IntoElement)]
pub struct Toolbar {
    id: ElementId,
    label: SharedString,
    orientation: ToolbarOrientation,
    children: Vec<AnyElement>,
    style: StyleRefinement,
}

impl Toolbar {
    pub fn new(id: impl Into<ElementId>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            orientation: ToolbarOrientation::default(),
            children: Vec::new(),
            style: StyleRefinement::default(),
        }
    }

    pub const fn orientation(mut self, orientation: ToolbarOrientation) -> Self {
        self.orientation = orientation;
        self
    }
}

impl ParentElement for Toolbar {
    fn extend(&mut self, elements: impl IntoIterator<Item = AnyElement>) {
        self.children.extend(elements);
    }
}

impl Styled for Toolbar {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

/// What the toolbar keeps from frame to frame.
struct Roving {
    /// The toolbar itself, which holds the focus of every control in it.
    focus: FocusHandle,
    last: Option<WeakFocusHandle>,
    _tab: Subscription,
}

impl Roving {
    fn new(window: &mut Window, cx: &mut Context<Self>) -> Self {
        let (state, home) = (cx.weak_entity(), window.window_handle());
        // The controls are tab stops of their own, which a container cannot change. So the key is
        // watched for: once it has moved the focus, a focus that came in from outside is put
        // where the toolbar's one stop is.
        let tab = cx.intercept_keystrokes(move |event, window, cx| {
            let Keystroke { key, modifiers, .. } = &event.keystroke;
            let shift = modifiers.shift && modifiers.number_of_modifiers() == 1;
            if key != "tab" || (modifiers.modified() && !shift) || window.window_handle() != home {
                return;
            }
            let Some(state) = state.upgrade() else {
                return;
            };
            // As it is before the key moves the focus: a frame may be drawn in between.
            let Self { focus, last, .. } = state.read(cx);
            let (toolbar, last) = (focus.clone(), last.clone());
            if toolbar.contains_focused(window, cx) {
                return;
            }
            window.defer(cx, move |window, cx| {
                if within(&toolbar, window, cx) {
                    let last = last.as_ref().and_then(WeakFocusHandle::upgrade);
                    enter(&toolbar, last.as_ref(), window, cx);
                }
            });
        });
        Self {
            focus: cx.focus_handle(),
            last: None,
            _tab: tab,
        }
    }
}

/// Whether the focus is on one of the toolbar's controls.
fn within(toolbar: &FocusHandle, window: &Window, cx: &App) -> bool {
    toolbar.contains_focused(window, cx) && !toolbar.is_focused(window)
}

/// After Tab brought the focus from outside to the toolbar's nearest control, moves it to the
/// one focused last, or to the first where none was or that one is gone or disabled.
fn enter(toolbar: &FocusHandle, last: Option<&FocusHandle>, window: &mut Window, cx: &mut App) {
    let found = last.is_some_and(|last| {
        let is_last =
            |window: &Window, cx: &App| last.is_focused(window) && within(toolbar, window, cx);
        seek(toolbar, ahead(false), is_last, window, cx)
    });
    if !found {
        let first = |window: &Window, cx: &App| within(toolbar, window, cx);
        seek(toolbar, ahead(false), first, window, cx);
    }
}

impl RenderOnce for Toolbar {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let vertical = self.orientation == ToolbarOrientation::Vertical;

        let state = window.use_keyed_state((self.id.clone(), "roving"), cx, Roving::new);
        let toolbar = state.read(cx).focus.clone();
        if within(&toolbar, window, cx) {
            let focused = window.focused(cx).map(|focused| focused.downgrade());
            state.update(cx, |state, _| state.last = focused);
        }

        let mut root = div()
            .id(self.id)
            .role(Role::Toolbar)
            .aria_label(self.label)
            .aria_orientation(if vertical {
                accesskit::Orientation::Vertical
            } else {
                accesskit::Orientation::Horizontal
            })
            .track_focus(&toolbar)
            .flex()
            .map(|el| match self.orientation {
                ToolbarOrientation::Horizontal => el.flex_row_in(dir).items_center(),
                ToolbarOrientation::Vertical => el.flex_col().items_start_in(dir),
            })
            .gap(px(t.space.s1))
            .p(px(t.space.s1))
            .rounded(px(t.radius.md))
            .border(px(t.border.width_thin))
            .border_color(color(c.border_default))
            .bg(color(c.background_surface))
            // A control that uses a key for itself, as a text field does the arrows, keeps it
            // from getting here.
            .on_key_down({
                let toolbar = toolbar.clone();
                move |event: &KeyDownEvent, window, cx| {
                    let key = &event.keystroke;
                    if key.modifiers.modified() {
                        return;
                    }
                    let key = if vertical {
                        key.key.as_str()
                    } else {
                        along_line_key(&key.key, dir)
                    };
                    let focused = window.focused(cx).filter(|_| within(&toolbar, window, cx));
                    let (from, back) = match (key, vertical) {
                        ("home", _) => (Some(toolbar.clone()), false),
                        // Back from the toolbar is the control before it, and round the window
                        // the last of its own.
                        ("end", _) => (Some(toolbar.clone()), true),
                        ("left", false) | ("up", true) => (focused, true),
                        ("right", false) | ("down", true) => (focused, false),
                        _ => return,
                    };
                    let Some(from) = from else {
                        return;
                    };
                    let inside = |window: &Window, cx: &App| within(&toolbar, window, cx);
                    if seek(&from, ahead(back), inside, window, cx) {
                        cx.stop_propagation();
                    }
                }
            });
        // Tab leaves from any control, past the others.
        for (action, back) in [("root::Tab", false), ("root::TabPrev", true)] {
            let Ok(action) = cx.build_action(action, None) else {
                continue;
            };
            let toolbar = toolbar.clone();
            root = root.on_boxed_action(&*action, move |_, window, cx| {
                let Some(focused) = window.focused(cx) else {
                    cx.propagate();
                    return;
                };
                let outside = |window: &Window, cx: &App| !toolbar.contains_focused(window, cx);
                if !seek(&focused, ahead(back), outside, window, cx) {
                    // Where nothing else takes the focus, or a menu open in the toolbar keeps
                    // it to itself.
                    cx.propagate();
                }
            });
        }
        let mut root = root.children(self.children);

        root.style().refine(&self.style);
        root
    }
}
