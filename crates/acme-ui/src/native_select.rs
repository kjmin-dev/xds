//! Lightweight single-select control with label, size, placeholder, and error state.

use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, ElementId, InteractiveElement as _, IntoElement, MouseButton, ParentElement as _,
    Refineable as _, RenderOnce, Role, SharedString, StatefulInteractiveElement as _,
    StyleRefinement, Styled, Window, div, px,
};

use crate::DirectionalExt as _;
use crate::IconSize;
use crate::TypographyExt as _;
use crate::color;
use crate::defaults;
use crate::direction;
use crate::icon;
use crate::labels;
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

impl RenderOnce for NativeSelect {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let size = self
            .size
            .or_else(|| defaults(cx).native_select.size)
            .unwrap_or_default();

        let height = match size {
            NativeSelectSize::Sm => t.pointer.control_sm,
            NativeSelectSize::Md => t.pointer.control_md,
            NativeSelectSize::Lg => t.pointer.control_lg,
        };

        let open_state = window.use_keyed_state((self.id.clone(), "open"), cx, |_, _| false);
        let is_open = !self.disabled && *open_state.read(cx);

        let selected_label = self.value.as_ref().and_then(|val| {
            self.options
                .iter()
                .find(|opt| opt.value == *val)
                .map(|opt| opt.label.clone())
        });
        let display_text = selected_label
            .clone()
            .or(self.placeholder)
            .unwrap_or_else(|| labels(cx).choose);
        let is_placeholder = selected_label.is_none();

        let border_color = if self.error.is_some() {
            c.status_danger
        } else {
            c.border_default
        };

        let trigger_open = open_state.clone();
        let trigger = div()
            .id((self.id.clone(), "trigger"))
            .role(Role::ComboBox)
            .aria_label(self.label.clone())
            .aria_value(display_text.clone())
            .flex()
            .flex_row_in(dir)
            .items_center()
            .justify_between()
            .gap(px(t.space.s2))
            .min_h(px(height))
            .px(px(t.space.s3))
            .rounded(px(t.radius.md))
            .border(px(t.border.width_thin))
            .border_color(color(border_color))
            .bg(color(if self.disabled {
                c.background_disabled
            } else {
                c.background_surface
            }))
            .when(!self.disabled, |el| {
                el.cursor_pointer()
                    .on_mouse_down(MouseButton::Left, move |_, _, cx| {
                        trigger_open.update(cx, |open, cx| {
                            *open = !*open;
                            cx.notify();
                        });
                    })
            })
            .child(
                div()
                    .typography(t.typography.body)
                    .text_color(color(if self.disabled {
                        c.text_disabled
                    } else if is_placeholder {
                        c.text_secondary
                    } else {
                        c.text_primary
                    }))
                    .child(display_text),
            )
            .child(
                icon(tokens::Icon::ChevronDown)
                    .icon_size(IconSize::Sm)
                    .text_color(color(c.text_secondary)),
            );

        let mut list = div()
            .id((self.id.clone(), "listbox"))
            .role(Role::ListBox)
            .flex()
            .flex_col()
            .p(px(t.space.s1))
            .rounded(px(t.radius.md))
            .border(px(t.border.width_thin))
            .border_color(color(c.border_default))
            .bg(color(c.background_surface));

        if is_open {
            for (index, opt) in self.options.into_iter().enumerate() {
                let is_selected = self.value.as_ref() == Some(&opt.value);
                let opt_value = opt.value;
                let on_change = self.on_change.clone();
                let close_state = open_state.clone();
                let opt_id =
                    ElementId::NamedInteger(format!("{}-opt", self.id).into(), index as u64);

                list = list.child(
                    div()
                        .id(opt_id)
                        .role(Role::ListBoxOption)
                        .flex()
                        .flex_row_in(dir)
                        .items_center()
                        .justify_between()
                        .px(px(t.space.s2))
                        .py(px(t.space.s1))
                        .rounded(px(t.radius.sm))
                        .when(is_selected, |el| el.bg(color(c.accent_subtle)))
                        .typography(t.typography.body)
                        .text_color(color(if opt.disabled {
                            c.text_disabled
                        } else {
                            c.text_primary
                        }))
                        .when(!opt.disabled, |el| {
                            el.cursor_pointer().on_mouse_down(
                                MouseButton::Left,
                                move |_, window, cx| {
                                    close_state.update(cx, |open, cx| {
                                        *open = false;
                                        cx.notify();
                                    });
                                    if let Some(cb) = &on_change {
                                        cb(&opt_value, window, cx);
                                    }
                                },
                            )
                        })
                        .child(opt.label),
                );
            }
        }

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
            .child(trigger)
            .when(is_open, |el| el.child(list))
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
