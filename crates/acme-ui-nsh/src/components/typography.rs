//! Typography and structural display components:
//! [`Text`], [`Kbd`], [`Link`], [`CodeBlock`], [`Divider`], [`SectionHeader`], [`EmptyState`].

use std::rc::Rc;

use acme_tokens as tokens;
use acme_tokens::{CodeTokenKind, code_tokens};
use nsh_core::element::StyleRefinement;
use nsh_core::prelude::*;

use crate::a11y::{apply_style, styled_root};
use crate::components::media::{IconSize, icon};
use crate::defaults::defaults;
use crate::labels::labels;
use crate::theme::{TypographyExt as _, sizes, theme, token_color};
use crate::variants::TextVariantStyle;

/// Typographic role for [`Text`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum TextVariant {
    Display,
    Title,
    Heading,
    #[default]
    Body,
    #[prop(rename = "body-strong")]
    BodyStrong,
    Label,
    Detail,
    Footnote,
}

impl TextVariant {
    #[must_use]
    pub const fn typography(self, t: &tokens::Theme) -> tokens::Typography {
        match self {
            Self::Display => t.typography.display,
            Self::Title => t.typography.title,
            Self::Heading => t.typography.heading,
            Self::Body => t.typography.body,
            Self::BodyStrong => t.typography.body_strong,
            Self::Label => t.typography.label,
            Self::Detail => t.typography.detail,
            Self::Footnote => t.typography.footnote,
        }
    }
}

/// Semantic color tone for [`Text`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum TextTone {
    #[default]
    Primary,
    Secondary,
    Tertiary,
    Accent,
    Danger,
    Success,
    Warning,
}

impl TextTone {
    #[must_use]
    pub fn color(self) -> AdaptiveColor {
        match self {
            Self::Primary => token_color(|c| c.text_primary),
            Self::Secondary => token_color(|c| c.text_secondary),
            Self::Tertiary => token_color(|c| c.text_tertiary),
            Self::Accent => token_color(|c| c.text_accent),
            Self::Danger => token_color(|c| c.status_danger),
            Self::Success => token_color(|c| c.status_success),
            Self::Warning => token_color(|c| c.status_warning),
        }
    }
}

/// Text styled by typographic role and semantic tone.
pub struct Text {
    content: SharedString,
    variant: Option<TextVariantStyle>,
    tone: Option<TextTone>,
    max_lines: Option<u32>,
    heading: bool,
    style: StyleRefinement,
}

/// Creates a [`Text`] element.
pub fn text(content: impl Into<SharedString>) -> Text {
    Text {
        content: content.into(),
        variant: None,
        tone: None,
        max_lines: None,
        heading: false,
        style: StyleRefinement::default(),
    }
}

impl Text {
    pub fn variant(mut self, variant: impl Into<TextVariantStyle>) -> Self {
        self.variant = Some(variant.into());
        self
    }

    pub const fn tone(mut self, tone: TextTone) -> Self {
        self.tone = Some(tone);
        self
    }

    pub const fn max_lines(mut self, lines: u32) -> Self {
        self.max_lines = Some(lines);
        self
    }

    pub const fn heading(mut self, heading: bool) -> Self {
        self.heading = heading;
        self
    }
}

styled_root!(Text);

impl IntoElement for Text {
    fn into_element(self) -> AnyElement {
        let d = defaults().text;
        let variant = self
            .variant
            .or_else(|| d.resolved_variant())
            .unwrap_or(TextVariantStyle::BuiltIn(TextVariant::Body));
        let tone = self.tone.or(d.tone).unwrap_or(TextTone::Primary);
        let t = theme();

        let typo = match variant {
            TextVariantStyle::BuiltIn(v) => v.typography(t),
            TextVariantStyle::Custom(c) => c.base.typography(t),
        };
        let fg = match variant {
            TextVariantStyle::BuiltIn(_) => tone.color(),
            TextVariantStyle::Custom(c) => {
                crate::variants::resolve_text_color_ref(c.appearance.color)
                    .unwrap_or_else(|| tone.color())
            }
        };

        let mut el = nsh_core::prelude::text(self.content)
            .typography(typo)
            .text_color(fg);
        if let Some(lines) = self.max_lines {
            el = el.number_of_lines(lines);
        }
        if self.heading {
            el = el.role(AccessibilityRole::Header);
        }
        apply_style(el, self.style).into_element()
    }
}

/// A keyboard shortcut cap (`Kbd`).
pub struct Kbd {
    label: SharedString,
    style: StyleRefinement,
}

impl Kbd {
    pub fn new(label: impl Into<SharedString>) -> Self {
        Self {
            label: label.into(),
            style: StyleRefinement::default(),
        }
    }
}

styled_root!(Kbd);

impl IntoElement for Kbd {
    fn into_element(self) -> AnyElement {
        let t = theme();
        apply_style(
            view()
                .flex_row()
                .items_center()
                .justify_center()
                .min_w(px(20.0))
                .h(px(20.0))
                .px(px(t.space.s1 + 2.0))
                .rounded(px(t.radius.sm))
                .bg(token_color(|c| c.kbd_background))
                .border_1()
                .border_color(token_color(|c| c.kbd_border))
                .child(
                    nsh_core::prelude::text(self.label)
                        .typography(t.typography.footnote)
                        .text_color(token_color(|c| c.kbd_text)),
                ),
            self.style,
        )
        .into_element()
    }
}

/// An inline or standalone navigation link.
pub struct Link {
    label: SharedString,
    href: Option<SharedString>,
    external: bool,
    disabled: bool,
    on_press: Option<Rc<dyn Fn()>>,
    style: StyleRefinement,
}

impl Link {
    pub fn new(label: impl Into<SharedString>) -> Self {
        Self {
            label: label.into(),
            href: None,
            external: false,
            disabled: false,
            on_press: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn href(mut self, href: impl Into<SharedString>) -> Self {
        self.href = Some(href.into());
        self
    }

    pub const fn external(mut self, external: bool) -> Self {
        self.external = external;
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub fn on_press(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_press = Some(Rc::new(handler));
        self
    }
}

styled_root!(Link);

impl IntoElement for Link {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let fg = if self.disabled {
            token_color(|c| c.link_disabled_text)
        } else {
            token_color(|c| c.link_text)
        };
        let hover_fg = token_color(|c| c.link_text_hover);
        let pressed_fg = token_color(|c| c.link_text_pressed);

        let mut base = nsh_base::link()
            .disabled(self.disabled)
            .underline()
            .flex_row()
            .items_center()
            .gap(px(t.space.s1))
            .text_color(fg)
            .hover(move |s| s.text_color(hover_fg))
            .active(move |s| s.text_color(pressed_fg))
            .focus_visible(|s| s.border_2().border_color(token_color(|c| c.border_focus)))
            .child(
                nsh_core::prelude::text(self.label)
                    .typography(t.typography.body)
                    .text_color(fg),
            );
        if let Some(href) = self.href {
            base = base.href(href);
        }
        if self.external {
            base = base.child(
                icon(tokens::Icon::ExternalLink)
                    .icon_size(IconSize::Sm)
                    .text_color(fg),
            );
        }
        if let Some(cb) = self.on_press {
            base = base.on_press(move |(): &()| cb());
        }
        apply_style(base, self.style).into_element()
    }
}

/// A monospace code block with optional title, line numbers, and copy button.
pub struct CodeBlock {
    code: SharedString,
    language: Option<SharedString>,
    title: Option<SharedString>,
    show_line_numbers: bool,
    copyable: bool,
    copy_label: Option<SharedString>,
    copied_label: Option<SharedString>,
    on_copy: Option<Rc<dyn Fn()>>,
    style: StyleRefinement,
}

impl CodeBlock {
    pub fn new(code: impl Into<SharedString>) -> Self {
        Self {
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

    pub fn on_copy(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_copy = Some(Rc::new(handler));
        self
    }
}

styled_root!(CodeBlock);

pub(crate) fn mono_font() -> SharedString {
    SharedString::from(
        theme()
            .font
            .family_mono
            .first()
            .copied()
            .unwrap_or("monospace"),
    )
}

/// The code in pieces, those that are colored in their color.
fn code_spans(code: &str, language: Option<&SharedString>) -> Vec<nsh_core::element::Text> {
    let mut spans = Vec::new();
    let mut at = 0;
    let plain = |part: &str| nsh_core::prelude::text(SharedString::from(part.to_owned()));
    for (range, kind) in language.map_or_else(Vec::new, |language| code_tokens(code, language)) {
        if range.start > at {
            spans.push(plain(&code[at..range.start]));
        }
        at = range.end;
        let part = plain(&code[range]);
        spans.push(match kind {
            CodeTokenKind::Comment => part.text_color(token_color(|c| c.code_block_comment)),
            CodeTokenKind::Keyword => part.text_color(token_color(|c| c.code_block_keyword)),
            CodeTokenKind::Number => part.text_color(token_color(|c| c.code_block_number)),
            CodeTokenKind::String => part.text_color(token_color(|c| c.code_block_string)),
        });
    }
    if at < code.len() {
        spans.push(plain(&code[at..]));
    }
    spans
}

impl IntoElement for CodeBlock {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let l = labels();
        let copied = signal(false);
        let code_for_copy = self.code.clone();
        let on_copy = self.on_copy;
        let copy_text = self.copy_label.unwrap_or(l.copy);
        let copied_text = self.copied_label.unwrap_or(l.copied);

        let has_header = self.title.is_some() || self.language.is_some() || self.copyable;

        let mut container = view()
            .flex_col()
            .rounded(px(t.radius.md))
            .border_1()
            .border_color(token_color(|c| c.border_default))
            .bg(token_color(|c| c.background_surface))
            .overflow_hidden();

        if has_header {
            let mut header = view()
                // In a message whose texts are selected together, only the code is one of them.
                .select_none()
                .flex_row()
                .items_center()
                .justify_between()
                .px(px(t.space.s3))
                .py(px(t.space.s2))
                .bg(token_color(|c| c.control_default))
                .border_b_1()
                .border_color(token_color(|c| c.border_default));

            let mut names = view().flex_row().items_center().gap(px(t.space.s2));
            if let Some(title) = self.title {
                names = names.child(
                    nsh_core::prelude::text(title)
                        .typography(t.typography.label)
                        .text_color(token_color(|c| c.text_primary)),
                );
            }
            if let Some(language) = &self.language {
                names = names.child(
                    nsh_core::prelude::text(SharedString::from(language.to_uppercase()))
                        .typography(t.typography.footnote)
                        .font_family(mono_font())
                        .text_color(token_color(|c| c.text_secondary)),
                );
            }
            header = header.child(names);

            if self.copyable {
                let btn_label = move || {
                    if copied.get() {
                        copied_text.clone()
                    } else {
                        copy_text.clone()
                    }
                };
                header = header.child(
                    nsh_base::button()
                        .px(px(t.space.s2))
                        .py(px(t.space.s1))
                        .rounded(px(t.radius.sm))
                        .hover(|s| s.bg(token_color(|c| c.control_hover)))
                        .on_press(move |(): &()| {
                            drop(set_clipboard_text(code_for_copy.as_str()));
                            copied.set(true);
                            if let Some(cb) = &on_copy {
                                cb();
                            }
                        })
                        .child(
                            nsh_core::prelude::text(btn_label)
                                .typography(t.typography.detail)
                                .text_color(token_color(|c| c.text_secondary)),
                        ),
                );
            }
            container = container.child(header);
        }

        let code = self.code.replace("\r\n", "\n").replace('\r', "\n");
        let mut body = view().flex_row().p(px(t.space.s3)).gap(px(t.space.s3));
        // The numbers are a text of their own beside the code, which is selected without them. No
        // line wraps, so each stays beside its own.
        if self.show_line_numbers {
            let numbers: Vec<String> = (1..=code.split('\n').count())
                .map(|line| line.to_string())
                .collect();
            body = body.child(
                nsh_core::prelude::text(SharedString::from(numbers.join("\n")))
                    .select_none()
                    .min_w(px(t.space.s6))
                    .text_right()
                    .typography(t.typography.detail)
                    .font_family(mono_font())
                    .text_color(token_color(|c| c.text_secondary)),
            );
        }
        body = body.child(
            nsh_core::prelude::text("")
                .children(code_spans(&code, self.language.as_ref()))
                .select_text()
                .whitespace_nowrap()
                .typography(t.typography.detail)
                .font_family(mono_font())
                .text_color(token_color(|c| c.text_primary)),
        );
        let body = scroll().horizontal().w_full().child(body);

        apply_style(container.child(body), self.style).into_element()
    }
}

/// A 1px horizontal divider line.
pub struct Divider {
    style: StyleRefinement,
}

/// Creates a [`Divider`].
pub fn divider() -> Divider {
    Divider {
        style: StyleRefinement::default(),
    }
}

styled_root!(Divider);

impl IntoElement for Divider {
    fn into_element(self) -> AnyElement {
        apply_style(
            view()
                .w_full()
                .h(px(theme().border.width_thin))
                .bg(token_color(|c| c.border_default)),
            self.style,
        )
        .into_element()
    }
}

/// A section heading with optional icon, description, and trailing action.
pub struct SectionHeader {
    title: SharedString,
    description: Option<SharedString>,
    icon: Option<tokens::Icon>,
    action: Option<AnyElement>,
    level: u8,
    style: StyleRefinement,
}

impl SectionHeader {
    pub fn new(title: impl Into<SharedString>) -> Self {
        Self {
            title: title.into(),
            description: None,
            icon: None,
            action: None,
            level: 2,
            style: StyleRefinement::default(),
        }
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    pub const fn icon(mut self, icon: tokens::Icon) -> Self {
        self.icon = Some(icon);
        self
    }

    pub fn action(mut self, action: impl IntoElement) -> Self {
        self.action = Some(action.into_element());
        self
    }

    pub const fn level(mut self, level: u8) -> Self {
        self.level = level;
        self
    }
}

styled_root!(SectionHeader);

impl IntoElement for SectionHeader {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let title_variant = match self.level {
            1 => TextVariant::Title,
            2 => TextVariant::Heading,
            _ => TextVariant::BodyStrong,
        };
        let mut left = view().flex_col().flex_1().gap(px(t.space.s1));
        let mut title_row = view().flex_row().items_center().gap(px(t.space.s2));
        if let Some(ic) = self.icon {
            title_row = title_row.child(
                icon(ic)
                    .icon_size(IconSize::Md)
                    .text_color(token_color(|c| c.text_secondary)),
            );
        }
        title_row = title_row.child(
            text(self.title)
                .variant(title_variant)
                .tone(TextTone::Primary)
                .heading(true),
        );
        left = left.child(title_row);
        if let Some(desc) = self.description {
            left = left.child(
                text(desc)
                    .variant(TextVariant::Detail)
                    .tone(TextTone::Secondary),
            );
        }
        let mut row = view()
            .flex_row()
            .items_center()
            .justify_between()
            .gap(px(t.space.s3))
            .child(left);
        if let Some(action) = self.action {
            row = row.child(action);
        }
        apply_style(row, self.style).into_element()
    }
}

/// Centered placeholder when a list or view has no content.
pub struct EmptyState {
    icon: Option<tokens::Icon>,
    title: SharedString,
    description: Option<SharedString>,
    action: Option<AnyElement>,
    style: StyleRefinement,
}

impl EmptyState {
    pub fn new(title: impl Into<SharedString>) -> Self {
        Self {
            icon: None,
            title: title.into(),
            description: None,
            action: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn icon(mut self, icon: tokens::Icon) -> Self {
        self.icon = Some(icon);
        self
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    pub fn action(mut self, action: impl IntoElement) -> Self {
        self.action = Some(action.into_element());
        self
    }
}

styled_root!(EmptyState);

impl IntoElement for EmptyState {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let s = sizes();
        let mut col = view()
            .flex_col()
            .items_center()
            .justify_center()
            .gap(px(t.space.s3))
            .p(px(t.space.s8));
        if let Some(ic) = self.icon {
            col = col.child(
                view()
                    .size(px(s.control_lg))
                    .rounded(px(t.radius.full))
                    .bg(token_color(|c| c.control_default))
                    .items_center()
                    .justify_center()
                    .child(
                        icon(ic)
                            .icon_size(IconSize::Lg)
                            .text_color(token_color(|c| c.text_secondary)),
                    ),
            );
        }
        col = col.child(
            text(self.title)
                .variant(TextVariant::Heading)
                .tone(TextTone::Primary),
        );
        if let Some(desc) = self.description {
            col = col.child(
                text(desc)
                    .variant(TextVariant::Body)
                    .tone(TextTone::Secondary),
            );
        }
        if let Some(action) = self.action {
            col = col.child(action);
        }
        apply_style(col, self.style).into_element()
    }
}
