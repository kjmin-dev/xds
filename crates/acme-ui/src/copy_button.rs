//! Clipboard copy button with icon/label feedback using GPUI's native clipboard.

use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::{
    App, ClipboardItem, ElementId, IntoElement, ParentElement as _, Refineable as _, RenderOnce,
    SharedString, StyleRefinement, Styled, Window, div,
};

use crate::defaults::defaults;
use crate::labels::labels;
use crate::{ButtonVariant, ControlSize, button};

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum CopyButtonVariant {
    #[default]
    Secondary,
    Ghost,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum CopyButtonSize {
    Sm,
    #[default]
    Md,
}

type CopyHandler = Rc<dyn Fn(&SharedString, &mut Window, &mut App)>;

#[derive(IntoElement)]
pub struct CopyButton {
    id: ElementId,
    value: SharedString,
    label: Option<SharedString>,
    copied_label: Option<SharedString>,
    variant: Option<CopyButtonVariant>,
    size: Option<CopyButtonSize>,
    disabled: bool,
    copied_duration: u64,
    on_copy: Option<CopyHandler>,
    style: StyleRefinement,
}

impl CopyButton {
    pub fn new(id: impl Into<ElementId>, value: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            value: value.into(),
            label: None,
            copied_label: None,
            variant: None,
            size: None,
            disabled: false,
            copied_duration: 2000,
            on_copy: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn value(mut self, value: impl Into<SharedString>) -> Self {
        self.value = value.into();
        self
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub fn copied_label(mut self, label: impl Into<SharedString>) -> Self {
        self.copied_label = Some(label.into());
        self
    }

    pub const fn variant(mut self, variant: CopyButtonVariant) -> Self {
        self.variant = Some(variant);
        self
    }

    pub const fn size(mut self, size: CopyButtonSize) -> Self {
        self.size = Some(size);
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub const fn copied_duration(mut self, ms: u64) -> Self {
        self.copied_duration = ms;
        self
    }

    pub fn on_copy(
        mut self,
        handler: impl Fn(&SharedString, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_copy = Some(Rc::new(handler));
        self
    }
}

impl Styled for CopyButton {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for CopyButton {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        let d = defaults(cx).copy_button;
        let l = labels(cx);
        let variant = match self.variant.or(d.variant).unwrap_or_default() {
            CopyButtonVariant::Secondary => ButtonVariant::Secondary,
            CopyButtonVariant::Ghost => ButtonVariant::Ghost,
        };
        let size = match self.size.or(d.size).unwrap_or_default() {
            CopyButtonSize::Sm => ControlSize::Sm,
            CopyButtonSize::Md => ControlSize::Md,
        };
        let text = self.label.unwrap_or(l.copy);
        let value = self.value;
        let on_copy = self.on_copy;

        let btn = button(self.id, text)
            .variant(variant)
            .control_size(size)
            .icon_start(tokens::Icon::Copy)
            .disabled(self.disabled)
            .on_click(move |_, window, cx| {
                cx.write_to_clipboard(ClipboardItem::new_string(value.to_string()));
                if let Some(cb) = &on_copy {
                    cb(&value, window, cx);
                }
            });

        let mut wrap = div().child(btn);
        wrap.style().refine(&self.style);
        wrap
    }
}
