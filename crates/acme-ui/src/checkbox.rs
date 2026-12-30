//! The checkbox. GPUI Component draws it unchecked and checked, with its keys and its role for
//! assistive technology. It has no form for a mixed one, which is drawn here to stand beside them.

use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::base::{Checkbox as BaseCheckbox, CheckboxState};
use gpui_kit::component::checkbox::Checkbox as KitCheckbox;
use gpui_kit::component::tooltip::Tooltip;
use gpui_kit::component::{
    ActiveTheme as _, Disableable, Sizable, Size, StyleSized as _, ThemeStyled as _,
};
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnyElement, App, ElementId, InteractiveElement, Interactivity, IntoElement, MouseButton,
    ParentElement, Refineable as _, RenderOnce, SharedString, StatefulInteractiveElement,
    StyleRefinement, Styled, Window, div, px, relative, rems,
};

use crate::controls::{IconSize, focus_handle, icon};

type CheckedHandler = Rc<dyn Fn(&bool, &mut Window, &mut App)>;

/// A choice that is applied later, with the form it belongs to: add `.label`, `.on_click`,
/// `.disabled` or `.indeterminate` to it.
pub fn checkbox(id: impl Into<ElementId>, checked: bool) -> Checkbox {
    let id = id.into();
    Checkbox {
        kit: KitCheckbox::new(id.clone()),
        id,
        checked,
        indeterminate: false,
        disabled: false,
        label: None,
        accessibility_label: None,
        size: Size::default(),
        on_click: None,
        children: Vec::new(),
        tooltip: None,
        tab_index: 0,
        tab_stop: true,
    }
}

/// What [`checkbox`] makes.
#[derive(IntoElement)]
pub struct Checkbox {
    id: ElementId,
    /// Draws every state but the mixed one, and holds the style and the listeners an app adds.
    kit: KitCheckbox,
    checked: bool,
    indeterminate: bool,
    disabled: bool,
    label: Option<SharedString>,
    accessibility_label: Option<SharedString>,
    size: Size,
    on_click: Option<CheckedHandler>,
    children: Vec<AnyElement>,
    tooltip: Option<SharedString>,
    tab_index: isize,
    tab_stop: bool,
}

impl Checkbox {
    /// Drawn beside the box, and names it for assistive technology.
    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    /// The name assistive technology says, for a checkbox without a visible label.
    pub fn accessibility_label(mut self, label: impl Into<SharedString>) -> Self {
        self.accessibility_label = Some(label.into());
        self
    }

    /// Some of what the checkbox stands for is checked: it has a dash in place of the check, and
    /// is reported as mixed, whatever `checked` is. A press asks for the opposite of `checked` as
    /// ever, and the app clears this.
    pub const fn indeterminate(mut self, indeterminate: bool) -> Self {
        self.indeterminate = indeterminate;
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    /// Called with whether the person asks for it to be checked. The checkbox does not change by
    /// itself: the handler decides. Takes a reference, so `cx.listener` fits.
    pub fn on_click(mut self, handler: impl Fn(&bool, &mut Window, &mut App) + 'static) -> Self {
        self.on_click = Some(Rc::new(handler));
        self
    }

    /// [`Self::on_click`] under GPUI Component's other name for it: the last of the two counts.
    pub fn on_change(self, handler: impl Fn(&bool, &mut Window, &mut App) + 'static) -> Self {
        self.on_click(handler)
    }

    /// Shown while the pointer rests on the checkbox.
    pub fn tooltip(mut self, text: impl Into<SharedString>) -> Self {
        self.tooltip = Some(text.into());
        self
    }

    /// Where the Tab key comes to it among the others of the window, 0 without it.
    pub const fn tab_index(mut self, tab_index: isize) -> Self {
        self.tab_index = tab_index;
        self
    }

    /// Whether the Tab key stops at it, which it does without this.
    pub const fn tab_stop(mut self, tab_stop: bool) -> Self {
        self.tab_stop = tab_stop;
        self
    }

    /// The mixed form, with the measures and the colors GPUI Component gives a checked one.
    fn mixed(mut self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        // GPUI Component keeps it under the same id.
        let focus = focus_handle(&self.id, window, cx);
        let focused = focus.is_focused(window);
        let theme = cx.theme();
        let box_size = rems(match self.size {
            Size::XSmall => 0.75,
            Size::Small => 0.875,
            Size::Large => 1.125,
            _ => 1.0,
        });
        let has_content = self.label.is_some() || !self.children.is_empty();
        let faded = if self.disabled { 0.5 } else { 1.0 };
        let fill = theme.primary.opacity(faded);
        let text = if self.disabled {
            theme.muted_foreground
        } else {
            theme.foreground
        };
        let mark = div()
            .flex()
            .flex_none()
            .items_center()
            .justify_center()
            .size(box_size)
            .when(has_content, |mark| mark.mt(box_size * 0.125))
            .rounded(theme.radius.min(px(4.0)))
            .border_1()
            .border_color(fill)
            .bg(fill)
            .text_color(theme.primary_foreground.opacity(faded))
            .child(icon(tokens::Icon::Minus).icon_size(IconSize::Xs));

        let mut base = BaseCheckbox::new(self.id);
        *base.interactivity() = std::mem::take(self.kit.interactivity());
        let checked = self.checked;
        let mut root = base
            .state(CheckboxState::Indeterminate)
            .disabled(self.disabled)
            .tab_index(self.tab_index)
            .tab_stop(self.tab_stop)
            .track_focus(&focus)
            .when_some(
                self.accessibility_label.or_else(|| self.label.clone()),
                BaseCheckbox::accessibility_label,
            )
            .when_some(self.on_click, |root, on_click| {
                root.on_change(move |_, _, window, cx| {
                    window.prevent_default();
                    on_click(&!checked, window, cx);
                })
            })
            .flex()
            .flex_row()
            .items_start()
            .gap_2()
            .line_height(relative(1.0))
            .text_color(text)
            .map(|root| match self.size {
                Size::Size(_) => root,
                size => root.input_text_size(size),
            })
            .rounded(theme.radius * 0.5)
            // As on the other checkboxes, a press does not move the focus.
            .on_mouse_down(MouseButton::Left, |_, window, _| window.prevent_default())
            .child(mark)
            .when(has_content, |root| {
                root.child(
                    div()
                        .flex()
                        .flex_col()
                        .flex_1()
                        .gap_1()
                        .overflow_hidden()
                        .line_height(relative(1.25))
                        .children(self.label)
                        .children(self.children),
                )
            })
            .when_some(self.tooltip, |root, text| {
                root.tooltip(move |window, cx| Tooltip::new(text.clone()).build(window, cx))
            })
            .when(focused, |root| root.focus_ring_style(window, cx));
        root.style().refine(self.kit.style());
        root
    }
}

impl Styled for Checkbox {
    fn style(&mut self) -> &mut StyleRefinement {
        self.kit.style()
    }
}

impl InteractiveElement for Checkbox {
    fn interactivity(&mut self) -> &mut Interactivity {
        self.kit.interactivity()
    }
}

impl StatefulInteractiveElement for Checkbox {}

impl ParentElement for Checkbox {
    fn extend(&mut self, elements: impl IntoIterator<Item = AnyElement>) {
        self.children.extend(elements);
    }
}

impl Disableable for Checkbox {
    fn disabled(self, disabled: bool) -> Self {
        Self::disabled(self, disabled)
    }
}

impl Sizable for Checkbox {
    fn with_size(mut self, size: impl Into<Size>) -> Self {
        self.size = size.into();
        self
    }
}

impl RenderOnce for Checkbox {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        if self.indeterminate {
            return self.mixed(window, cx).into_any_element();
        }
        let kit = self
            .kit
            .checked(self.checked)
            .disabled(self.disabled)
            .with_size(self.size)
            .tab_index(self.tab_index)
            .tab_stop(self.tab_stop)
            .children(self.children)
            .when_some(self.tooltip, KitCheckbox::tooltip)
            .when_some(self.label, KitCheckbox::label)
            .when_some(self.accessibility_label, KitCheckbox::accessibility_label)
            .when_some(self.on_click, |kit, on_click| {
                kit.on_click(move |checked, window, cx| on_click(checked, window, cx))
            });
        // Drawn as this checkbox and not as an element in it, so that GPUI keeps its focus where it
        // keeps the mixed one's, and the focus stays as the state changes.
        RenderOnce::render(kit, window, cx).into_any_element()
    }
}
