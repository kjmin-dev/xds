use crate::ButtonVariant;
use crate::ControlSize;
use crate::DirectionalExt as _;
use crate::IconSize;
use crate::TextTone;
use crate::TextVariant;
use crate::TypographyExt as _;
use crate::a11y::NodeFlags;
use crate::a11y::a11y_flags;
use crate::button;
use crate::color;
use crate::defaults;
use crate::direction;
use crate::icon;
use crate::labels;
use crate::palette;
use crate::text;
use crate::theme;
use crate::tokens;
use gpui_kit::App;
use gpui_kit::ElementId;
use gpui_kit::InteractiveElement as _;
use gpui_kit::IntoElement;
use gpui_kit::ParentElement as _;
use gpui_kit::Refineable as _;
use gpui_kit::RenderOnce;
use gpui_kit::Role;
use gpui_kit::SharedString;
use gpui_kit::StatefulInteractiveElement as _;
use gpui_kit::StyleRefinement;
use gpui_kit::Styled;
use gpui_kit::Window;
use gpui_kit::div;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::px;
use std::rc::Rc;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum StepsLayout {
    #[default]
    Horizontal,
    Vertical,
}
#[derive(Clone)]
pub struct StepItem {
    value: SharedString,
    label: SharedString,
    description: Option<SharedString>,
    completed: bool,
    disabled: bool,
    error: Option<SharedString>,
}
impl StepItem {
    pub fn new(value: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            value: value.into(),
            label: label.into(),
            description: None,
            completed: false,
            disabled: false,
            error: None,
        }
    }
    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }
    pub const fn completed(mut self, completed: bool) -> Self {
        self.completed = completed;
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
}
type StepHandler = Rc<dyn Fn(&SharedString, &mut Window, &mut App)>;
#[derive(IntoElement)]
pub struct Steps {
    id: ElementId,
    label: SharedString,
    items: Vec<StepItem>,
    value: Option<SharedString>,
    layout: Option<StepsLayout>,
    completed_label: Option<SharedString>,
    on_change: Option<StepHandler>,
    style: StyleRefinement,
}
impl Steps {
    pub fn new(
        id: impl Into<ElementId>,
        label: impl Into<SharedString>,
        steps: impl IntoIterator<Item = StepItem>,
    ) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            items: steps.into_iter().collect(),
            value: None,
            layout: None,
            completed_label: None,
            on_change: None,
            style: StyleRefinement::default(),
        }
    }
    pub fn value(mut self, value: Option<impl Into<SharedString>>) -> Self {
        self.value = value.map(Into::into);
        self
    }
    pub const fn layout(mut self, layout: StepsLayout) -> Self {
        self.layout = Some(layout);
        self
    }
    pub fn completed_label(mut self, label: impl Into<SharedString>) -> Self {
        self.completed_label = Some(label.into());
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
impl Styled for Steps {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}
impl RenderOnce for Steps {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        debug_assert!(
            self.items
                .iter()
                .map(|item| &item.value)
                .collect::<std::collections::HashSet<_>>()
                .len()
                == self.items.len(),
            "Steps values must be unique"
        );
        debug_assert!(
            self.value
                .as_ref()
                .is_none_or(|value| self.items.iter().any(|item| &item.value == value)),
            "Steps value must name an item"
        );
        let mut seen = std::collections::HashSet::with_capacity(self.items.len());
        let items: Vec<StepItem> = self
            .items
            .into_iter()
            .filter(|item| seen.insert(item.value.clone()))
            .collect();
        let active = self
            .value
            .filter(|value| items.iter().any(|item| &item.value == value));
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let layout = self
            .layout
            .or_else(|| defaults(cx).steps.layout)
            .unwrap_or_default();
        let completed = self
            .completed_label
            .unwrap_or_else(|| labels(cx).step_completed);
        let mut root = div()
            .id(self.id.clone())
            .role(Role::List)
            .aria_label(self.label)
            .flex()
            .gap(px(t.space.s4))
            .when(layout == StepsLayout::Vertical, |root| root.flex_col())
            .when(layout == StepsLayout::Horizontal, |root| {
                root.flex_row_in(dir).flex_wrap()
            });
        for (index, item) in items.into_iter().enumerate() {
            let current = active.as_ref() == Some(&item.value);
            let has_error = item.error.is_some();
            let mut words = div()
                .flex()
                .flex_col()
                .items_start_in(dir)
                .text_start_in(dir)
                .gap(px(t.space.s1));
            if let Some(handler) = self.on_change.clone() {
                let value = item.value.clone();
                words = words.child(
                    button((self.id.clone(), index.to_string()), item.label)
                        .variant(ButtonVariant::Ghost)
                        .control_size(ControlSize::Md)
                        .justify_start_in(dir)
                        .px(px(0.0))
                        .disabled(item.disabled)
                        .on_click(move |_, window, cx| handler(&value, window, cx)),
                );
            } else {
                words = words.child(
                    div()
                        .typography(t.typography.label)
                        .text_color(color(if item.disabled {
                            c.text_disabled
                        } else {
                            c.text_primary
                        }))
                        .child(item.label),
                );
            }
            if item.completed && !has_error {
                words = words.child(
                    text(completed.clone())
                        .variant(TextVariant::Detail)
                        .tone(TextTone::Secondary),
                );
            }
            if let Some(description) = item.description {
                words = words.child(
                    text(description)
                        .variant(TextVariant::Detail)
                        .tone(TextTone::Secondary),
                );
            }
            if let Some(error) = item.error {
                words = words.child(
                    text(error)
                        .variant(TextVariant::Detail)
                        .tone(TextTone::Danger),
                );
            }
            let badge_color = if has_error {
                c.status_danger
            } else if item.disabled {
                c.text_disabled
            } else {
                c.text_primary
            };
            let list_item = div()
                .id((self.id.clone(), format!("item-{index}")))
                .role(Role::ListItem)
                .aria_selected(current)
                .flex()
                .flex_row_in(dir)
                .gap(px(t.space.s2))
                .child(
                    div()
                        .flex()
                        .items_center()
                        .justify_center()
                        .typography(t.typography.body)
                        .text_color(color(badge_color))
                        .size(px(t.pointer.control_md))
                        .rounded(px(t.radius.full))
                        .border(px(if current {
                            t.border.width_thick
                        } else {
                            t.border.width_thin
                        }))
                        .border_color(color(if has_error {
                            c.status_danger
                        } else if current {
                            c.border_focus
                        } else {
                            c.border_strong
                        }))
                        .child(if item.completed && !has_error {
                            icon(tokens::Icon::Check)
                                .icon_size(IconSize::Sm)
                                .into_any_element()
                        } else if has_error {
                            text("!")
                                .variant(TextVariant::Body)
                                .tone(TextTone::Danger)
                                .into_any_element()
                        } else {
                            div()
                                .typography(t.typography.body)
                                .text_color(color(badge_color))
                                .child((index + 1).to_string())
                                .into_any_element()
                        }),
                )
                .child(words);
            root = root.child(a11y_flags(
                list_item,
                NodeFlags {
                    disabled: item.disabled,
                    invalid: has_error,
                    ..NodeFlags::default()
                },
            ));
        }
        root.style().refine(&self.style);
        root
    }
}
