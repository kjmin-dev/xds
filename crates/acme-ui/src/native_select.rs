//! Lightweight single-select control with label, size, placeholder, and error state.

use std::cell::Cell;
use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::base::ElementExt as _;
use gpui_kit::component::{Selectable, ThemeStyled as _};
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, ElementId, InteractiveElement as _, IntoElement, ParentElement as _, Pixels,
    Refineable as _, RenderOnce, Role, SharedString, StatefulInteractiveElement as _,
    StyleRefinement, Styled, Window, accesskit, div, px,
};

use crate::DirectionalExt as _;
use crate::IconSize;
use crate::SelectOption;
use crate::TypographyExt as _;
use crate::a11y::NodeFlags;
use crate::a11y::a11y_flags;
use crate::color;
use crate::controls::focus_handle;
use crate::defaults;
use crate::direction;
use crate::icon;
use crate::labels;
use crate::overlays::OptionList;
use crate::overlays::field_width;
use crate::palette;
use crate::theme;

/// Size scale for [`NativeSelect`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum NativeSelectSize {
    Sm,
    #[default]
    Md,
    Lg,
}

/// One option in a [`NativeSelect`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct NativeSelectOption {
    pub value: SharedString,
    pub label: SharedString,
    pub disabled: bool,
}

impl NativeSelectOption {
    pub fn new(value: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            value: value.into(),
            label: label.into(),
            disabled: false,
        }
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }
}

type ChangeHandler = Rc<dyn Fn(&SharedString, &mut Window, &mut App)>;

/// Single-select dropdown control with label and optional validation error.
#[derive(IntoElement)]
pub struct NativeSelect {
    id: ElementId,
    label: SharedString,
    options: Vec<NativeSelectOption>,
    value: Option<SharedString>,
    placeholder: Option<SharedString>,
    size: Option<NativeSelectSize>,
    disabled: bool,
    error: Option<SharedString>,
    on_change: Option<ChangeHandler>,
    style: StyleRefinement,
}

impl NativeSelect {
    pub fn new(
        id: impl Into<ElementId>,
        label: impl Into<SharedString>,
        options: impl IntoIterator<Item = NativeSelectOption>,
    ) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            options: options.into_iter().collect(),
            value: None,
            placeholder: None,
            size: None,
            disabled: false,
            error: None,
            on_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn value(mut self, value: impl Into<SharedString>) -> Self {
        self.value = Some(value.into());
        self
    }

    pub fn placeholder(mut self, placeholder: impl Into<SharedString>) -> Self {
        self.placeholder = Some(placeholder.into());
        self
    }

    pub const fn size(mut self, size: NativeSelectSize) -> Self {
        self.size = Some(size);
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub fn error(mut self, error: impl Into<SharedString>) -> Self {
        self.error = Some(error.into());
        self
    }

    pub fn on_change(
        mut self,
        handler: impl Fn(&SharedString, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }
}

impl Styled for NativeSelect {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

/// The box of a native select. The popover says through `Selectable` whether its list is open.
#[derive(IntoElement)]
struct NativeField {
    id: ElementId,
    label: SharedString,
    shown: SharedString,
    chosen: bool,
    height: f32,
    invalid: bool,
    disabled: bool,
    open: bool,
    /// Where the box was last drawn as wide, which is how wide the list is.
    width: Rc<Cell<Pixels>>,
}

impl Selectable for NativeField {
    fn selected(mut self, selected: bool) -> Self {
        self.open = selected;
        self
    }

    fn is_selected(&self) -> bool {
        self.open
    }
}

impl RenderOnce for NativeField {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let focus = focus_handle(&self.id, window, cx);
        let focused = !self.disabled && focus.is_focused(window);
        let field = div()
            .id(self.id)
            .role(Role::ComboBox)
            .aria_label(self.label)
            .aria_value(self.shown.clone())
            .aria_expanded(self.open)
            .flex()
            .flex_row_in(direction(cx))
            .items_center()
            .justify_between()
            .gap(px(t.space.s2))
            .min_h(px(self.height))
            .px(px(t.space.s3))
            .rounded(px(t.radius.md))
            .border(px(t.border.width_thin))
            .border_color(color(if self.invalid {
                c.status_danger
            } else {
                c.border_default
            }))
            .bg(color(if self.disabled {
                c.background_disabled
            } else {
                c.background_surface
            }))
            .when(focused, |field| {
                let field = field.focus_ring_style(window, cx);
                if self.invalid {
                    field
                } else {
                    field.border_color(color(c.field_border_focus))
                }
            })
            .when(!self.disabled, |field| {
                field
                    .cursor_pointer()
                    .track_focus(&focus.tab_index(0).tab_stop(true))
            })
            .child(
                div()
                    .typography(t.typography.body)
                    .text_color(color(if self.disabled {
                        c.text_disabled
                    } else if self.chosen {
                        c.text_primary
                    } else {
                        c.text_secondary
                    }))
                    .child(self.shown),
            )
            .child(
                icon(tokens::Icon::ChevronDown)
                    .icon_size(IconSize::Sm)
                    .text_color(color(c.text_secondary)),
            );
        let (width, open) = (self.width, self.open);
        div()
            .w_full()
            .child(a11y_flags(
                field,
                NodeFlags {
                    disabled: self.disabled,
                    invalid: self.invalid,
                    has_popup: Some(accesskit::HasPopup::Listbox),
                    ..NodeFlags::default()
                },
            ))
            .on_prepaint(move |bounds, window, _| {
                // The list was built before the box was laid out: build it again when the box
                // has changed width since.
                if width.replace(bounds.size.width) != bounds.size.width && open {
                    window.request_animation_frame();
                }
            })
    }
}

impl RenderOnce for NativeSelect {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let size = self
            .size
            .or_else(|| defaults(cx).native_select.size)
            .unwrap_or_default();
        let chosen = self
            .options
            .iter()
            .position(|option| self.value.as_ref() == Some(&option.value));
        let width = field_width(&self.id, window, cx);
        let field = NativeField {
            id: (self.id.clone(), "trigger").into(),
            label: self.label.clone(),
            shown: chosen
                .map(|index| self.options[index].label.clone())
                .or(self.placeholder)
                .unwrap_or_else(|| labels(cx).choose),
            chosen: chosen.is_some(),
            height: match size {
                NativeSelectSize::Sm => t.pointer.control_sm,
                NativeSelectSize::Md => t.pointer.control_md,
                NativeSelectSize::Lg => t.pointer.control_lg,
            },
            invalid: self.error.is_some(),
            disabled: self.disabled,
            open: false,
            width: width.clone(),
        };
        let control = if self.disabled {
            field.into_any_element()
        } else {
            OptionList {
                id: (self.id.clone(), "options").into(),
                label: self.label.clone(),
                disabled: self
                    .options
                    .iter()
                    .enumerate()
                    .filter_map(|(index, option)| option.disabled.then_some(index))
                    .collect(),
                options: self
                    .options
                    .into_iter()
                    .map(|option| SelectOption::new(option.value, option.label))
                    .collect(),
                picked: chosen.into_iter().collect(),
                values: Vec::new(),
                multiple: false,
                on_change: self.on_change,
                on_values_change: None,
                default_open: false,
                width,
            }
            .under(field, window, cx)
        };

        let mut root = div()
            .id(self.id)
            .flex()
            .flex_col()
            .gap(px(t.space.s1))
            .child(
                div()
                    .typography(t.typography.label)
                    .text_color(color(c.text_primary))
                    .child(self.label),
            )
            .child(control)
            .when_some(self.error, |el, error| {
                el.child(
                    div()
                        .typography(t.typography.footnote)
                        .text_color(color(c.status_danger))
                        .child(error),
                )
            });

        root.style().refine(&self.style);
        root
    }
}
