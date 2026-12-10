//! Combined date and time picker producing a local ISO datetime (`YYYY-MM-DDTHH:mm`).

use std::rc::Rc;

use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, ElementId, InteractiveElement as _, IntoElement, ParentElement as _, Refineable as _,
    RenderOnce, Role, SharedString, StatefulInteractiveElement as _, StyleRefinement, Styled,
    Window, div, px,
};

use crate::defaults::defaults;
use crate::theme::{TypographyExt as _, color, palette, theme};

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum DateTimePickerSize {
    Sm,
    #[default]
    Md,
}

type ValueChangeHandler = Rc<dyn Fn(&SharedString, &mut Window, &mut App)>;

#[derive(IntoElement)]
pub struct DateTimePicker {
    id: ElementId,
    label: SharedString,
    value: Option<SharedString>,
    default_value: Option<SharedString>,
    min: Option<SharedString>,
    max: Option<SharedString>,
    step: u32,
    use_24_hour: bool,
    placeholder: Option<SharedString>,
    description: Option<SharedString>,
    error: Option<SharedString>,
    disabled: bool,
    size: Option<DateTimePickerSize>,
    on_value_change: Option<ValueChangeHandler>,
    style: StyleRefinement,
}

impl DateTimePicker {
    pub fn new(id: impl Into<ElementId>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            value: None,
            default_value: None,
            min: None,
            max: None,
            step: 30,
            use_24_hour: false,
            placeholder: None,
            description: None,
            error: None,
            disabled: false,
            size: None,
            on_value_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = label.into();
        self
    }

    pub fn value(mut self, value: impl Into<SharedString>) -> Self {
        self.value = Some(value.into());
        self
    }

    pub fn default_value(mut self, value: impl Into<SharedString>) -> Self {
        self.default_value = Some(value.into());
        self
    }

    pub fn min(mut self, min: impl Into<SharedString>) -> Self {
        self.min = Some(min.into());
        self
    }

    pub fn max(mut self, max: impl Into<SharedString>) -> Self {
        self.max = Some(max.into());
        self
    }

    pub const fn step(mut self, step: u32) -> Self {
        self.step = step;
        self
    }

    pub const fn use24_hour(mut self, use24_hour: bool) -> Self {
        self.use_24_hour = use24_hour;
        self
    }

    pub fn placeholder(mut self, placeholder: impl Into<SharedString>) -> Self {
        self.placeholder = Some(placeholder.into());
        self
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    pub fn error(mut self, error: impl Into<SharedString>) -> Self {
        self.error = Some(error.into());
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub const fn size(mut self, size: DateTimePickerSize) -> Self {
        self.size = Some(size);
        self
    }

    pub fn on_value_change(
        mut self,
        handler: impl Fn(&SharedString, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_value_change = Some(Rc::new(handler));
        self
    }
}

impl Styled for DateTimePicker {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for DateTimePicker {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let size = self
            .size
            .or_else(|| defaults(cx).date_time_picker.size)
            .unwrap_or_default();
        let height = match size {
            DateTimePickerSize::Sm => t.pointer.control_sm,
            DateTimePickerSize::Md => t.pointer.control_md,
        };
        let shown = self
            .value
            .or(self.default_value)
            .or(self.placeholder)
            .unwrap_or_else(|| "YYYY-MM-DD HH:mm".into());
        let border_col = if self.error.is_some() {
            c.field_border_invalid
        } else {
            c.field_border
        };

        let mut root = div()
            .id(self.id)
            .role(Role::Group)
            .aria_label(self.label.clone())
            .flex()
            .flex_col()
            .gap(px(t.space.s1))
            .child(
                div()
                    .typography(t.typography.label)
                    .text_color(color(c.text_primary))
                    .child(self.label),
            )
            .child(
                div()
                    .flex()
                    .items_center()
                    .min_h(px(height))
                    .px(px(t.space.s3))
                    .rounded(px(t.radius.md))
                    .border(px(t.border.width_thin))
                    .border_color(color(border_col))
                    .bg(color(c.field_background))
                    .text_color(color(c.field_text))
                    .typography(t.typography.body)
                    .child(shown),
            )
            .when_some(
                self.description.filter(|_| self.error.is_none()),
                |el, desc| {
                    el.child(
                        div()
                            .typography(t.typography.detail)
                            .text_color(color(c.text_secondary))
                            .child(desc),
                    )
                },
            )
            .when_some(self.error, |el, err| {
                el.child(
                    div()
                        .typography(t.typography.detail)
                        .text_color(color(c.status_danger))
                        .child(err),
                )
            });
        root.style().refine(&self.style);
        root
    }
}
