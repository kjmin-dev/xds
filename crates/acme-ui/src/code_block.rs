//! Formatted monospace code viewer with optional header, line numbers, and copy button.

use std::rc::Rc;

use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, ElementId, InteractiveElement as _, IntoElement, ParentElement as _, Refineable as _,
    RenderOnce, Role, SharedString, StatefulInteractiveElement as _, StyleRefinement, Styled,
    Window, div, px,
};

use crate::copy_button::{CopyButton, CopyButtonSize, CopyButtonVariant};
use crate::theme::{TypographyExt as _, color, mono_family, palette, theme};

type CopyHandler = Rc<dyn Fn(&SharedString, &mut Window, &mut App)>;

#[derive(IntoElement)]
pub struct CodeBlock {
    id: ElementId,
    code: SharedString,
    language: Option<SharedString>,
    title: Option<SharedString>,
    show_line_numbers: bool,
    copyable: bool,
    copy_label: Option<SharedString>,
    copied_label: Option<SharedString>,
    on_copy: Option<CopyHandler>,
    style: StyleRefinement,
}

impl CodeBlock {
    pub fn new(id: impl Into<ElementId>, code: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            code: code.into(),
            language: None,
            title: None,
            show_line_numbers: false,
            copyable: true,
            copy_label: None,
            copied_label: None,
            on_copy: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn code(mut self, code: impl Into<SharedString>) -> Self {
        self.code = code.into();
        self
    }

    pub fn language(mut self, language: impl Into<SharedString>) -> Self {
        self.language = Some(language.into());
        self
    }

    pub fn title(mut self, title: impl Into<SharedString>) -> Self {
        self.title = Some(title.into());
        self
    }

    pub const fn show_line_numbers(mut self, show: bool) -> Self {
        self.show_line_numbers = show;
        self
    }

    pub const fn copyable(mut self, copyable: bool) -> Self {
        self.copyable = copyable;
        self
    }

    pub fn copy_label(mut self, label: impl Into<SharedString>) -> Self {
        self.copy_label = Some(label.into());
        self
    }

    pub fn copied_label(mut self, label: impl Into<SharedString>) -> Self {
        self.copied_label = Some(label.into());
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

impl Styled for CodeBlock {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for CodeBlock {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let mono = mono_family(cx);
        let show_header = self.title.is_some() || self.language.is_some() || self.copyable;

        let mut root = div()
            .id(self.id.clone())
            .role(Role::Region)
            .flex()
            .flex_col()
            .rounded(px(t.radius.md))
            .border(px(t.border.width_thin))
            .border_color(color(c.border_default))
            .bg(color(c.kbd_background))
            .text_color(color(c.text_primary))
            .overflow_hidden();

        if show_header {
            let mut copy_btn = CopyButton::new((self.id.clone(), "copy"), self.code.clone())
                .variant(CopyButtonVariant::Ghost)
                .size(CopyButtonSize::Sm);
            if let Some(label) = self.copy_label {
                copy_btn = copy_btn.label(label);
            }
            if let Some(copied_label) = self.copied_label {
                copy_btn = copy_btn.copied_label(copied_label);
            }
            if let Some(on_copy) = self.on_copy {
                copy_btn = copy_btn.on_copy(move |val, window, cx| on_copy(val, window, cx));
            }
            root = root.child(
                div()
                    .flex()
                    .items_center()
                    .justify_between()
                    .gap(px(t.space.s2))
                    .px(px(t.space.s3))
                    .py(px(t.space.s2))
                    .border_b(px(t.border.width_thin))
                    .border_color(color(c.border_default))
                    .bg(color(c.background_surface))
                    .child(
                        div()
                            .flex()
                            .items_center()
                            .gap(px(t.space.s2))
                            .when_some(self.title, |el, title| {
                                el.child(div().typography(t.typography.label).child(title))
                            })
                            .when_some(self.language, |el, lang| {
                                el.child(
                                    div()
                                        .typography(t.typography.footnote)
                                        .font_family(mono)
                                        .text_color(color(c.text_secondary))
                                        .child(lang.to_uppercase()),
                                )
                            }),
                    )
                    .when(self.copyable, |el| el.child(copy_btn)),
            );
        }

        let mut body = div()
            .flex()
            .flex_col()
            .p(px(t.space.s3))
            .typography(t.typography.detail)
            .font_family(mono);

        if self.show_line_numbers {
            for (index, line) in self.code.lines().enumerate() {
                body = body.child(
                    div()
                        .flex()
                        .gap(px(t.space.s3))
                        .child(
                            div()
                                .w(px(24.0))
                                .text_color(color(c.text_secondary))
                                .child(format!("{}", index + 1)),
                        )
                        .child(div().child(line.to_owned())),
                );
            }
        } else {
            body = body.child(self.code);
        }

        root = root.child(body);
        root.style().refine(&self.style);
        root
    }
}
