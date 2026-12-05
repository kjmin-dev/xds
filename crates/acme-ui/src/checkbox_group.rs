use std::rc::Rc;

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
use gpui_kit::component::Disableable as _;
use gpui_kit::div;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::px;

use crate::TextTone;
use crate::TextVariant;
use crate::checkbox;
use crate::text;
use crate::theme;

/// An independent choice within a labelled group.
#[derive(Clone)]
pub struct CheckboxOption {
    value: SharedString,
    label: SharedString,
    description: Option<SharedString>,
    disabled: bool,
}

impl CheckboxOption {
    pub fn new(value: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            value: value.into(),
            label: label.into(),
            description: None,
            disabled: false,
        }
    }
    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }
    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }
}

type ChangeHandler = Rc<dyn Fn(&Vec<SharedString>, &mut Window, &mut App)>;

#[derive(IntoElement)]
pub struct CheckboxGroup {
    id: ElementId,
    label: SharedString,
    options: Vec<CheckboxOption>,
    values: Vec<SharedString>,
    description: Option<SharedString>,
    error: Option<SharedString>,
    disabled: bool,
    on_values_change: Option<ChangeHandler>,
    style: StyleRefinement,
}

impl CheckboxGroup {
    pub fn new(
        id: impl Into<ElementId>,
        label: impl Into<SharedString>,
        options: impl IntoIterator<Item = CheckboxOption>,
    ) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            options: options.into_iter().collect(),
            values: Vec::new(),
            description: None,
            error: None,
            disabled: false,
            on_values_change: None,
            style: StyleRefinement::default(),
        }
    }
    pub fn values(mut self, values: impl IntoIterator<Item = impl Into<SharedString>>) -> Self {
        self.values = values.into_iter().map(Into::into).collect();
        self
    }
    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }
    pub fn error(mut self, error: Option<impl Into<SharedString>>) -> Self {
        self.error = error.map(Into::into);
        self
    }
    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }
    pub fn on_values_change(
        mut self,
        handler: impl Fn(&Vec<SharedString>, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_values_change = Some(Rc::new(handler));
        self
    }
}

impl Styled for CheckboxGroup {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for CheckboxGroup {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        let space = theme(cx).space;
        let mut root = div()
            .id(self.id.clone())
            .role(Role::Group)
            .aria_label(self.label.clone())
            .flex()
            .flex_col()
            .gap(px(space.s2))
            .child(
                text(self.label)
                    .variant(TextVariant::Label)
                    .tone(TextTone::Primary),
            );
        for (index, option) in self.options.iter().enumerate() {
            let value = option.value.clone();
            let options = self.options.clone();
            let values = self.values.clone();
            let handler = self.on_values_change.clone();
            let mut row = div().flex().flex_col().gap(px(space.s1)).child(
                checkbox(
                    (self.id.clone(), index.to_string()),
                    self.values.contains(&option.value),
                )
                .label(option.label.clone())
                .disabled(self.disabled || option.disabled)
                .on_click(move |checked, window, cx| {
                    let mut selected = values.clone();
                    selected.retain(|item| item != &value);
                    if *checked {
                        selected.push(value.clone());
                    }
                    let mut next = Vec::new();
                    for item in &options {
                        if selected.contains(&item.value) && !next.contains(&item.value) {
                            next.push(item.value.clone());
                        }
                    }
                    if let Some(handler) = &handler {
                        handler(&next, window, cx);
                    }
                }),
            );
            if let Some(description) = &option.description {
                row = row.child(
                    text(description.clone())
                        .variant(TextVariant::Detail)
                        .tone(TextTone::Secondary),
                );
            }
            root = root.child(row);
        }
        root = root.when_some(self.error.clone().or(self.description), |root, help| {
            root.child(
                text(help)
                    .variant(TextVariant::Detail)
                    .tone(if self.error.is_some() {
                        TextTone::Danger
                    } else {
                        TextTone::Secondary
                    }),
            )
        });
        root.style().refine(&self.style);
        root
    }
}
