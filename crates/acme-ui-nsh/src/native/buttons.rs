use nsh_core::prelude::*;

use super::{
    ButtonGroupOrientation, ButtonVariant, ControlSize, CopyButtonSize, CopyButtonVariant,
    IconName, SplitButtonItem, SplitButtonVariant, ToggleGroupOption,
};
use crate::components::buttons as c;

/// The props of [`Button`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct ButtonProps {
    /// Its text.
    pub children: Prop<SharedString>,
    /// Which of its looks it takes.
    pub variant: Prop<Option<ButtonVariant>>,
    /// How large it is.
    pub size: Prop<Option<ControlSize>>,
    /// It takes no input, and is drawn dimmed.
    pub disabled: Prop<Option<bool>>,
    /// Something is under way: it shows a spinner and takes no press.
    pub loading: Prop<Option<bool>>,
    /// It is the current choice.
    pub selected: Prop<Option<bool>>,
    /// An icon before its text.
    pub icon_start: Prop<Option<IconName>>,
    /// An icon after its text.
    pub icon_end: Prop<Option<IconName>>,
}

/// The events of a [`Button`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum ButtonEvent {
    /// It was pressed.
    Press,
}

/// An action. Use `primary` once per view, `secondary` for other actions, `ghost` for actions that stay out of the way, and `danger` for ones that destroy. With `selected` it is a toggle that stays pressed.
#[component]
pub fn Button(props: ButtonProps, cx: Scope<ButtonEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::button(props.children.get());
        if let Some(value) = props.variant.get() {
            it = it.variant(value);
        }
        if let Some(value) = props.size.get() {
            it = it.control_size(value);
        }
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        if let Some(value) = props.loading.get() {
            it = it.loading(value);
        }
        if let Some(value) = props.selected.get() {
            it = it.selected(value);
        }
        if let Some(value) = props.icon_start.get() {
            it = it.icon_start(value.0);
        }
        if let Some(value) = props.icon_end.get() {
            it = it.icon_end(value.0);
        }
        it = it.on_press(move || cx.emit(ButtonEvent::Press));
        it.into_element()
    })
}

/// The props of [`CopyButton`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct CopyButtonProps {
    /// The text it copies.
    pub value: Prop<SharedString>,
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// What it says once it has copied.
    pub copied_label: Prop<Option<SharedString>>,
    /// Which of its looks it takes.
    pub variant: Prop<Option<CopyButtonVariant>>,
    /// How large it is.
    pub size: Prop<Option<CopyButtonSize>>,
    /// It takes no input, and is drawn dimmed.
    pub disabled: Prop<Option<bool>>,
    /// How long it says it has copied, in milliseconds.
    pub copied_duration: Prop<Option<u64>>,
}

/// The events of a [`CopyButton`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum CopyButtonEvent {
    /// It copied.
    Copy,
}

/// Copies a string value to the clipboard, temporarily switching its icon and label and announcing completion to assistive technology.
#[component]
pub fn CopyButton(props: CopyButtonProps, cx: Scope<CopyButtonEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::CopyButton::new(props.value.get());
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = props.copied_label.get() {
            it = it.copied_label(value);
        }
        if let Some(value) = props.variant.get() {
            it = it.variant(value);
        }
        if let Some(value) = props.size.get() {
            it = it.size(value);
        }
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        if let Some(value) = props.copied_duration.get() {
            it = it.copied_duration(value);
        }
        it = it.on_copy(move || cx.emit(CopyButtonEvent::Copy));
        it.into_element()
    })
}

/// The props of [`IconButton`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct IconButtonProps {
    /// Its icon.
    pub icon: Prop<IconName>,
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<SharedString>,
    /// Which of its looks it takes.
    pub variant: Prop<Option<ButtonVariant>>,
    /// How large it is.
    pub size: Prop<Option<ControlSize>>,
    /// It is the current choice.
    pub selected: Prop<Option<bool>>,
    /// It takes no input, and is drawn dimmed.
    pub disabled: Prop<Option<bool>>,
    /// Something is under way: it shows a spinner and takes no press.
    pub loading: Prop<Option<bool>>,
}

/// The events of a [`IconButton`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum IconButtonEvent {
    /// It was pressed.
    Press,
}

/// A button that holds only an icon, in Button's variants, sizes and states. Use it where the icon is familiar and room is short.
#[component]
pub fn IconButton(props: IconButtonProps, cx: Scope<IconButtonEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::icon_button(props.icon.get().0, props.label.get());
        if let Some(value) = props.variant.get() {
            it = it.variant(value);
        }
        if let Some(value) = props.size.get() {
            it = it.control_size(value);
        }
        if let Some(value) = props.selected.get() {
            it = it.selected(value);
        }
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        if let Some(value) = props.loading.get() {
            it = it.loading(value);
        }
        it = it.on_press(move || cx.emit(IconButtonEvent::Press));
        it.into_element()
    })
}

/// The props of [`ToggleGroup`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct ToggleGroupProps {
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// What can be chosen.
    #[prop(default)]
    pub options: Prop<Vec<ToggleGroupOption>>,
    /// The chosen values. The app keeps them: `onValuesChange` reports the next ones.
    pub values: Prop<Option<Vec<SharedString>>>,
    /// More than one can be on.
    pub multiple: Prop<Option<bool>>,
    /// How large it is.
    pub size: Prop<Option<ControlSize>>,
    /// It takes no input, and is drawn dimmed.
    pub disabled: Prop<Option<bool>>,
}

/// The events of a [`ToggleGroup`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum ToggleGroupEvent {
    /// The user changed what is chosen: the next values.
    ValuesChange(Vec<SharedString>),
}

/// A group of related toggle buttons with roving focus, for formatting toolbars and view toggles. Unlike `SegmentedControl`, which is a single-choice radio pill where one view is always chosen, `ToggleGroup` supports deselecting all items, multiple active choices, optional icons and per-item disabled states.
#[component]
pub fn ToggleGroup(props: ToggleGroupProps, cx: Scope<ToggleGroupEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::ToggleGroup::new(props.options.get().into_iter().map(Into::into));
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = props.values.get() {
            it = it.values(value);
        }
        if let Some(value) = props.multiple.get() {
            it = it.multiple(value);
        }
        if let Some(value) = props.size.get() {
            it = it.control_size(value);
        }
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        it = it.on_values_change(move |value| cx.emit(ToggleGroupEvent::ValuesChange(value)));
        it.into_element()
    })
}

/// The props of [`ButtonGroup`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct ButtonGroupProps {
    /// Accessible label naming the group.
    pub label: Prop<Option<SharedString>>,
    /// Layout axis of the grouped buttons.
    pub orientation: Prop<Option<ButtonGroupOrientation>>,
    /// Whether the buttons are visually joined together.
    pub attached: Prop<Option<bool>>,
    /// Grouped buttons.
    pub children: Prop<Option<Slot>>,
}

/// Groups related buttons in a row or column with shared spacing or joined borders.
#[component]
pub fn ButtonGroup(props: ButtonGroupProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::ButtonGroup::new();
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = props.orientation.get() {
            it = it.orientation(value);
        }
        if let Some(value) = props.attached.get() {
            it = it.attached(value);
        }
        if let Some(value) = props.children.get() {
            it = it.child(value.element());
        }
        it.into_element()
    })
}

/// The props of [`SplitButton`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct SplitButtonProps {
    /// Label of the primary action button.
    pub label: Prop<SharedString>,
    /// Secondary actions shown in the attached dropdown menu.
    pub items: Prop<Vec<SplitButtonItem>>,
    /// Visual variant shared by both halves.
    pub variant: Prop<Option<SplitButtonVariant>>,
    /// Control size shared by both halves.
    pub size: Prop<Option<ControlSize>>,
    /// Disables both the primary button and menu trigger.
    pub disabled: Prop<Option<bool>>,
    /// Accessible label for the menu trigger half.
    pub menu_label: Prop<Option<SharedString>>,
}

/// The events of [`SplitButton`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum SplitButtonEvent {
    /// The primary action button was pressed.
    Press,
    /// A secondary menu item was selected: its id.
    Select(SharedString),
}

/// Primary action button paired with an attached menu trigger for related secondary actions.
#[component]
pub fn SplitButton(props: SplitButtonProps, cx: Scope<SplitButtonEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::SplitButton::new(props.label.get(), props.items.get());
        if let Some(value) = props.variant.get() {
            it = it.variant(value);
        }
        if let Some(value) = props.size.get() {
            it = it.size(value);
        }
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        if let Some(value) = props.menu_label.get() {
            it = it.menu_label(value);
        }
        it = it.on_press(move || cx.emit(SplitButtonEvent::Press));
        it = it.on_select(move |id| cx.emit(SplitButtonEvent::Select(id)));
        it.into_element()
    })
}
