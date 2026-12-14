use nsh_core::prelude::*;

use super::{IconName, TextTone, TextVariant, small};
use crate::components::typography as c;

/// The props of [`CodeBlock`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct CodeBlockProps {
    /// The code.
    pub code: Prop<SharedString>,
    /// The language it is written in, named beside the title.
    pub language: Prop<Option<SharedString>>,
    /// Its title.
    pub title: Prop<Option<SharedString>>,
    /// Each line has its number.
    pub show_line_numbers: Prop<Option<bool>>,
    /// It has an action that copies the code.
    pub copyable: Prop<Option<bool>>,
    /// What a screen reader calls its copy action.
    pub copy_label: Prop<Option<SharedString>>,
    /// What it says once it has copied.
    pub copied_label: Prop<Option<SharedString>>,
}

/// The events of a [`CodeBlock`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum CodeBlockEvent {
    /// It copied.
    Copy,
}

/// Displays formatted monospace code with optional title, language label, line numbers, and one-tap copy button.
#[component]
pub fn CodeBlock(props: CodeBlockProps, cx: Scope<CodeBlockEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::CodeBlock::new(props.code.get());
        if let Some(value) = props.language.get() {
            it = it.language(value);
        }
        if let Some(value) = props.title.get() {
            it = it.title(value);
        }
        if let Some(value) = props.show_line_numbers.get() {
            it = it.show_line_numbers(value);
        }
        if let Some(value) = props.copyable.get() {
            it = it.copyable(value);
        }
        if let Some(value) = props.copy_label.get() {
            it = it.copy_label(value);
        }
        if let Some(value) = props.copied_label.get() {
            it = it.copied_label(value);
        }
        it = it.on_copy(move || cx.emit(CodeBlockEvent::Copy));
        it.into_element()
    })
}

/// The props of [`Divider`].
#[expect(
    clippy::empty_structs_with_brackets,
    reason = "`Props` is derived for a struct of named fields, also when it has none"
)]
#[derive(Debug, Clone, PartialEq, Props)]
pub struct DividerProps {}

/// A hairline between rows or sections.
#[component]
pub fn Divider(props: DividerProps) -> impl IntoElement {
    dynamic(move || c::divider().into_element())
}

/// The props of [`EmptyState`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct EmptyStateProps {
    /// Its icon.
    pub icon: Prop<Option<IconName>>,
    /// Its title.
    pub title: Prop<SharedString>,
    /// A line of help under it.
    pub description: Prop<Option<SharedString>>,
    /// An action at its end: a button.
    pub action: Prop<Option<Slot>>,
}

/// What a screen says when it has nothing to show, and the one thing to do about it.
#[component]
pub fn EmptyState(props: EmptyStateProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::EmptyState::new(props.title.get());
        if let Some(value) = props.icon.get() {
            it = it.icon(value.0);
        }
        if let Some(value) = props.description.get() {
            it = it.description(value);
        }
        if let Some(value) = props.action.get() {
            it = it.action(value.element());
        }
        it.into_element()
    })
}

/// The props of [`Kbd`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct KbdProps {
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<SharedString>,
}

/// A key or key combination written as a keyboard shortcut.
#[component]
pub fn Kbd(props: KbdProps) -> impl IntoElement {
    dynamic(move || c::Kbd::new(props.label.get()).into_element())
}

/// The props of [`Link`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct LinkProps {
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<SharedString>,
    /// The address it opens.
    pub href: Prop<Option<SharedString>>,
    /// It opens outside the app, and is marked so.
    pub external: Prop<Option<bool>>,
    /// It takes no input, and is drawn dimmed.
    pub disabled: Prop<Option<bool>>,
}

/// The events of a [`Link`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum LinkEvent {
    /// It was pressed.
    Press,
}

/// Text that takes the person somewhere: another view of the app, a page or a site. In a sentence or on its own; underlined in the accent color, so it does not depend on color alone.
#[component]
pub fn Link(props: LinkProps, cx: Scope<LinkEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::Link::new(props.label.get());
        if let Some(value) = props.href.get() {
            it = it.href(value);
        }
        if let Some(value) = props.external.get() {
            it = it.external(value);
        }
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        it = it.on_press(move || cx.emit(LinkEvent::Press));
        it.into_element()
    })
}

/// The props of [`SectionHeader`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct SectionHeaderProps {
    /// Its title.
    pub title: Prop<SharedString>,
    /// A line of help under it.
    pub description: Prop<Option<SharedString>>,
    /// Its icon.
    pub icon: Prop<Option<IconName>>,
    /// An action at its end: a button.
    pub action: Prop<Option<Slot>>,
    /// Its heading level for a screen reader, from 1.
    pub level: Prop<Option<u32>>,
}

/// The title row of a group of content, with an optional description and an action such as "See all".
#[component]
pub fn SectionHeader(props: SectionHeaderProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::SectionHeader::new(props.title.get());
        if let Some(value) = props.description.get() {
            it = it.description(value);
        }
        if let Some(value) = props.icon.get() {
            it = it.icon(value.0);
        }
        if let Some(value) = props.action.get() {
            it = it.action(value.element());
        }
        if let Some(value) = props.level.get() {
            it = it.level(small(value));
        }
        it.into_element()
    })
}

/// The props of [`Text`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct TextProps {
    /// The text.
    pub children: Prop<SharedString>,
    /// Which of its looks it takes.
    pub variant: Prop<Option<TextVariant>>,
    /// The meaning its color carries.
    pub tone: Prop<Option<TextTone>>,
    /// It is a heading for a screen reader.
    pub heading: Prop<Option<bool>>,
    /// The most lines it shows before it is cut short.
    pub max_lines: Prop<Option<u32>>,
}

/// Text in one of the type roles.
#[component]
pub fn Text(props: TextProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::text(props.children.get());
        if let Some(value) = props.variant.get() {
            it = it.variant(value);
        }
        if let Some(value) = props.tone.get() {
            it = it.tone(value);
        }
        if let Some(value) = props.heading.get() {
            it = it.heading(value);
        }
        if let Some(value) = props.max_lines.get() {
            it = it.max_lines(value);
        }
        it.into_element()
    })
}
