//! Multi-chip tag entry field with removable tags and optional suggestions.

use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, ElementId, InteractiveElement as _, IntoElement, ParentElement as _, Refineable as _,
    RenderOnce, Role, SharedString, StatefulInteractiveElement as _, StyleRefinement, Styled,
    Window, div, px,
};

use crate::ChipVariant;
use crate::controls::Chip;
use crate::defaults::defaults;
use crate::labels::labels;
use crate::theme::{TypographyExt as _, color, palette, theme};

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum TagInputSize {
    Sm,
    #[default]
    Md,
}

type ValuesChangeHandler = Rc<dyn Fn(&[SharedString], &mut Window, &mut App)>;

#[derive(IntoElement)]
pub struct TagInput {
    id: ElementId,
    label: SharedString,
    values: Vec<SharedString>,
    default_values: Vec<SharedString>,
    suggestions: Vec<SharedString>,
    placeholder: Option<SharedString>,
    description: Option<SharedString>,
    error: Option<SharedString>,
    max_tags: Option<usize>,
    allow_duplicates: bool,
    disabled: bool,
    size: Option<TagInputSize>,
    remove_label: Option<SharedString>,
    on_values_change: Option<ValuesChangeHandler>,
    style: StyleRefinement,
}

impl TagInput {
    pub fn new(id: impl Into<ElementId>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            values: Vec::new(),
            default_values: Vec::new(),
            suggestions: Vec::new(),
            placeholder: None,
            description: None,
            error: None,
            max_tags: None,
            allow_duplicates: false,
            disabled: false,
            size: None,
            remove_label: None,
            on_values_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = label.into();
        self
    }

    pub fn values(mut self, values: impl IntoIterator<Item = impl Into<SharedString>>) -> Self {
        self.values = values.into_iter().map(Into::into).collect();
        self
    }

    pub fn default_values(
        mut self,
        values: impl IntoIterator<Item = impl Into<SharedString>>,
    ) -> Self {
        self.default_values = values.into_iter().map(Into::into).collect();
        self
    }

    pub fn suggestions(
        mut self,
        suggestions: impl IntoIterator<Item = impl Into<SharedString>>,
    ) -> Self {
        self.suggestions = suggestions.into_iter().map(Into::into).collect();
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

    pub const fn max_tags(mut self, max_tags: usize) -> Self {
        self.max_tags = Some(max_tags);
        self
    }

    pub const fn allow_duplicates(mut self, allow: bool) -> Self {
        self.allow_duplicates = allow;
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub const fn size(mut self, size: TagInputSize) -> Self {
        self.size = Some(size);
        self
    }

    pub fn remove_label(mut self, label: impl Into<SharedString>) -> Self {
        self.remove_label = Some(label.into());
        self
    }

    pub fn on_values_change(
        mut self,
        handler: impl Fn(&[SharedString], &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_values_change = Some(Rc::new(handler));
        self
    }
}

impl Styled for TagInput {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for TagInput {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let _l = labels(cx);
        let size = self
            .size
            .or_else(|| defaults(cx).tag_input.size)
            .unwrap_or_default();
        let min_h = match size {
            TagInputSize::Sm => t.pointer.control_sm,
            TagInputSize::Md => t.pointer.control_md,
        };
        let border_col = if self.error.is_some() {
            c.field_border_invalid
        } else {
            c.field_border
        };
        let active_values = if self.values.is_empty() {
            self.default_values
        } else {
            self.values
        };
        let disabled = self.disabled;
        let on_values_change = self.on_values_change;

        let mut tags_box = div()
            .flex()
            .flex_wrap()
            .items_center()
            .gap(px(t.space.s1))
            .min_h(px(min_h))
            .px(px(t.space.s2))
            .py(px(t.space.s1))
            .rounded(px(t.radius.md))
            .border(px(t.border.width_thin))
            .border_color(color(border_col))
            .bg(color(c.field_background))
            .when(disabled, |el| el.opacity(0.5));

        for (index, tag) in active_values.iter().enumerate() {
            let next_values: Vec<SharedString> = active_values
                .iter()
                .enumerate()
                .filter(|(i, _)| *i != index)
                .map(|(_, v)| v.clone())
                .collect();
            let cb = on_values_change.clone();
            tags_box = tags_box.child(
                Chip::new((self.id.clone(), format!("tag-{index}")), tag.clone())
                    .variant(ChipVariant::Standard)
                    .icon_start(tokens::Icon::X)
                    .disabled(disabled)
                    .on_click(move |_, window, cx| {
                        if let Some(handler) = &cb {
                            handler(&next_values, window, cx);
                        }
                    }),
            );
        }

        if active_values.is_empty()
            && let Some(ph) = self.placeholder
        {
            tags_box = tags_box.child(
                div()
                    .typography(t.typography.body)
                    .text_color(color(c.field_placeholder))
                    .child(ph),
            );
        }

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
            .child(tags_box)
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
