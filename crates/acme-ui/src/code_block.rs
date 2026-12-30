//! Formatted monospace code viewer with optional header, line numbers, and copy button.

use std::ops::Range;
use std::rc::Rc;

use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, ElementId, HighlightStyle, InteractiveElement as _, IntoElement, ParentElement as _,
    Refineable as _, RenderOnce, Role, SharedString, StatefulInteractiveElement as _,
    StyleRefinement, Styled, Window, div, px,
};

use crate::copy_button::{CopyButton, CopyButtonSize, CopyButtonVariant};
use crate::selectable_text::SelectableText;
use crate::theme::{TypographyExt as _, color, mono_family, palette, theme};
use acme_tokens as tokens;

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

/// The colors of the parts of code, by where they are in it.
fn code_highlights(
    code: &str,
    language: Option<&SharedString>,
    c: &tokens::Colors,
) -> Vec<(Range<usize>, HighlightStyle)> {
    language.map_or_else(Vec::new, |language| {
        tokens::code_tokens(code, language)
            .into_iter()
            .map(|(range, kind)| {
                let part = match kind {
                    tokens::CodeTokenKind::Comment => c.code_block_comment,
                    tokens::CodeTokenKind::Keyword => c.code_block_keyword,
                    tokens::CodeTokenKind::Number => c.code_block_number,
                    tokens::CodeTokenKind::String => c.code_block_string,
                };
                (range, HighlightStyle::color(color(part)))
            })
            .collect()
    })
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
                            .when_some(self.language.clone(), |el, lang| {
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

        // The text system breaks a line at a line feed alone.
        let code: SharedString = if self.code.contains('\r') {
            self.code.replace("\r\n", "\n").replace('\r', "\n").into()
        } else {
            self.code
        };
        let highlights = code_highlights(&code, self.language.as_ref(), c);
        let numbers = self.show_line_numbers.then(|| {
            let count = code.split('\n').count();
            SharedString::from(
                (1..=count)
                    .map(|line| line.to_string())
                    .collect::<Vec<_>>()
                    .join("\n"),
            )
        });
        // The numbers are a text of their own beside the code, which is selected without them. No
        // line wraps, so each stays beside its own.
        let body = div()
            .id((self.id.clone(), "code"))
            .overflow_x_scroll()
            .child(
                div()
                    .flex()
                    .flex_none()
                    .gap(px(t.space.s3))
                    .p(px(t.space.s3))
                    .typography(t.typography.detail)
                    .font_family(mono)
                    .whitespace_nowrap()
                    .when_some(numbers, |el, numbers| {
                        el.child(
                            div()
                                .flex_none()
                                .min_w(px(t.space.s6))
                                .text_right()
                                .text_color(color(c.text_secondary))
                                .child(numbers),
                        )
                    })
                    .child(div().flex_none().child(
                        SelectableText::new((self.id, "text"), code).highlights(highlights),
                    )),
            );

        root = root.child(body);
        root.style().refine(&self.style);
        root
    }
}

#[cfg(test)]
mod tests {
    use std::{fs, path::PathBuf};

    use super::*;

    #[test]
    fn the_parts_of_code_are_found_as_in_the_cases_every_client_is_held_to() {
        // behavior: CodeBlock.highlightsCode
        let file =
            PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../design/language-cases.json");
        let file: serde_json::Value =
            serde_json::from_str(&fs::read_to_string(file).expect("the cases are there"))
                .expect("the cases are JSON");
        let c = tokens::DEFAULT_THEME.colors(tokens::Mode::Light);
        let drawn = |kind: &str| {
            HighlightStyle::color(color(match kind {
                "comment" => c.code_block_comment,
                "keyword" => c.code_block_keyword,
                "number" => c.code_block_number,
                _ => c.code_block_string,
            }))
        };
        for case in file["cases"].as_array().expect("a list") {
            let text = |key: &str| case[key].as_str().expect("a text").to_owned();
            let (code, language) = (text("code"), SharedString::from(text("language")));
            let found: Vec<_> = code_highlights(&code, Some(&language), c)
                .into_iter()
                .map(|(range, style)| (code[range].to_owned(), style))
                .collect();
            let expected: Vec<_> = case["tokens"]
                .as_array()
                .expect("a list")
                .iter()
                .map(|token| {
                    let part = |at: usize| token[at].as_str().expect("a text");
                    (part(1).to_owned(), drawn(part(0)))
                })
                .collect();
            assert_eq!(found, expected, "{language}: {code}");
        }
    }
}
