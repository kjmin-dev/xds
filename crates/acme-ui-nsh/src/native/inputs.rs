use nsh_core::prelude::*;

use super::{PinInputType, TagInputSize, UploadFile, controlled};
use crate::components::inputs as c;

/// The props of [`Fieldset`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct FieldsetProps {
    /// What the group is called.
    pub legend: Prop<Option<SharedString>>,
    /// A line of help under it.
    pub description: Prop<Option<SharedString>>,
    /// What is wrong with what it holds, said under it in the danger color.
    pub error: Prop<Option<SharedString>>,
    /// It takes no input, and is drawn dimmed.
    pub disabled: Prop<Option<bool>>,
    /// What it holds.
    pub children: Prop<Option<Slot>>,
}

/// Groups related form controls under a shared legend, optional helper description, error message, and disabled state.
#[component]
pub fn Fieldset(props: FieldsetProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::Fieldset::new();
        if let Some(value) = props.legend.get() {
            it = it.legend(value);
        }
        if let Some(value) = props.description.get() {
            it = it.description(value);
        }
        if let Some(value) = props.error.get() {
            it = it.error(value);
        }
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        if let Some(value) = props.children.get() {
            it = it.child(value.element());
        }
        it.into_element()
    })
}

/// The props of [`FileUpload`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct FileUploadProps {
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// The files in it. The app keeps them: `onFilesChange` reports the next ones.
    pub files: Prop<Option<Vec<UploadFile>>>,
    /// The kinds of file it takes, as an HTML `accept` list (`".pdf, .png"`).
    pub accept: Prop<Option<SharedString>>,
    /// More than one file can be picked.
    pub multiple: Prop<Option<bool>>,
    /// The most files it takes.
    pub max_files: Prop<Option<usize>>,
    /// The largest file it takes, in bytes.
    pub max_file_size: Prop<Option<f64>>,
    /// A line of help under it.
    pub description: Prop<Option<SharedString>>,
    /// What is wrong with what it holds, said under it in the danger color.
    pub error: Prop<Option<SharedString>>,
    /// It takes no input, and is drawn dimmed.
    pub disabled: Prop<Option<bool>>,
    /// What its browse action says.
    pub browse_label: Prop<Option<SharedString>>,
    /// What its drop zone says.
    pub drop_label: Prop<Option<SharedString>>,
    /// What a screen reader calls the action that removes one.
    pub remove_label: Prop<Option<SharedString>>,
    /// The app picks the files itself: `onPick` asks it to, and it adds what it picked to
    /// `files`. Without it the system's picker opens.
    pub own_picker: Prop<Option<bool>>,
}

/// The events of a [`FileUpload`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum FileUploadEvent {
    /// The user added or removed files: the next ones.
    FilesChange(Vec<UploadFile>),
    /// The user asked for files, and `ownPicker` is set.
    Pick,
}

/// Picks files, from the system's picker or by a drop under a pointer, and lists them.
#[component]
pub fn FileUpload(props: FileUploadProps, cx: Scope<FileUploadEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::FileUpload::new();
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        // Read in the upload itself, so that a step of a file does not make it again.
        it = it.files(move || props.files.get().unwrap_or_default());
        if let Some(value) = props.accept.get() {
            it = it.accept(value);
        }
        if let Some(value) = props.multiple.get() {
            it = it.multiple(value);
        }
        if let Some(value) = props.max_files.get() {
            it = it.max_files(value);
        }
        if let Some(value) = props.max_file_size.get() {
            it = it.max_file_size(value as u64);
        }
        if let Some(value) = props.description.get() {
            it = it.description(value);
        }
        if let Some(value) = props.error.get() {
            it = it.error(value);
        }
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        if let Some(value) = props.browse_label.get() {
            it = it.browse_label(value);
        }
        if let Some(value) = props.drop_label.get() {
            it = it.drop_label(value);
        }
        if let Some(value) = props.remove_label.get() {
            it = it.remove_label(value);
        }
        it = it.on_files_change(move |value| cx.emit(FileUploadEvent::FilesChange(value)));
        if props.own_picker.get() == Some(true) {
            // What adds the files is not taken: a TSX app adds them to `files`.
            it = it.on_pick(move |_| cx.emit(FileUploadEvent::Pick));
        }
        it.into_element()
    })
}

/// The props of [`FormField`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct FormFieldProps {
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<SharedString>,
    /// A line of help under it.
    pub description: Prop<Option<SharedString>>,
    /// What is wrong with what it holds, said under it in the danger color.
    pub error: Prop<Option<SharedString>>,
    /// It must be filled in: marked beside its label.
    pub required: Prop<Option<bool>>,
    /// It takes no input, and is drawn dimmed.
    pub disabled: Prop<Option<bool>>,
    /// What it holds.
    pub children: Prop<Option<Slot>>,
}

/// Wraps any standard or custom input control with consistent label, required marker, helper description, error text, and accessibility associations.
#[component]
pub fn FormField(props: FormFieldProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::FormField::new(props.label.get());
        if let Some(value) = props.description.get() {
            it = it.description(value);
        }
        if let Some(value) = props.error.get() {
            it = it.error(value);
        }
        if let Some(value) = props.required.get() {
            it = it.required(value);
        }
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        if let Some(value) = props.children.get() {
            it = it.child(value.element());
        }
        it.into_element()
    })
}

/// The props of [`NumberField`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct NumberFieldProps {
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// Its value. The app keeps it: `onChange` reports the next one, to give back here.
    #[prop(default)]
    pub value: Prop<f64>,
    /// The smallest value it takes.
    pub min: Prop<Option<f64>>,
    /// The largest value it takes.
    pub max: Prop<Option<f64>>,
    /// How far apart the values it takes are.
    pub step: Prop<Option<f64>>,
    /// The BCP 47 tag of the language it writes numbers and times in.
    pub locale: Prop<Option<SharedString>>,
    /// A line of help under it.
    pub description: Prop<Option<SharedString>>,
    /// What is wrong with what it holds, said under it in the danger color.
    pub error: Prop<Option<SharedString>>,
    /// It takes no input, and is drawn dimmed.
    pub disabled: Prop<Option<bool>>,
    /// What a screen reader calls the action that adds a step.
    pub increment_label: Prop<Option<SharedString>>,
    /// What a screen reader calls the action that takes a step away.
    pub decrement_label: Prop<Option<SharedString>>,
}

/// The events of a [`NumberField`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum NumberFieldEvent {
    /// The user changed its value: the next one.
    Change(f64),
    /// The user finished a change: the value it ended on.
    Commit(f64),
}

/// A numeric field with increment and decrement actions. Empty is null; editing preserves incomplete text until blur or Enter commits a bounded number.
#[component]
pub fn NumberField(props: NumberFieldProps, cx: Scope<NumberFieldEvent>) -> impl IntoElement {
    let held_value = controlled(props.value);
    dynamic(move || {
        let mut it = c::NumberField::new(held_value.get());
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = props.min.get() {
            it = it.min(value);
        }
        if let Some(value) = props.max.get() {
            it = it.max(value);
        }
        if let Some(value) = props.step.get() {
            it = it.step(value);
        }
        if let Some(value) = props.locale.get() {
            it = it.locale(value);
        }
        if let Some(value) = props.description.get() {
            it = it.description(value);
        }
        if let Some(value) = props.error.get() {
            it = it.error(value);
        }
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        if let Some(value) = props.increment_label.get() {
            it = it.increment_label(value);
        }
        if let Some(value) = props.decrement_label.get() {
            it = it.decrement_label(value);
        }
        it = it.on_change(move |value| {
            held_value.said(value);
            cx.emit(NumberFieldEvent::Change(value));
        });
        it = it.on_commit(move |value| cx.emit(NumberFieldEvent::Commit(value)));
        it.into_element()
    })
}

/// The props of [`PinInput`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct PinInputProps {
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// Its value. The app keeps it: `onChange` reports the next one, to give back here.
    pub value: Prop<Option<SharedString>>,
    /// How many characters the code has: 6 unless set.
    #[prop(default = 6)]
    pub length: Prop<usize>,
    /// The characters it takes.
    #[prop(rename = "type")]
    pub kind: Prop<Option<PinInputType>>,
    /// It hides what is typed.
    pub mask: Prop<Option<bool>>,
    /// A line of help under it.
    pub description: Prop<Option<SharedString>>,
    /// What is wrong with what it holds, said under it in the danger color.
    pub error: Prop<Option<SharedString>>,
    /// It takes no input, and is drawn dimmed.
    pub disabled: Prop<Option<bool>>,
}

/// The events of a [`PinInput`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum PinInputEvent {
    /// The user changed its value: the next one.
    Change(SharedString),
    /// Every character of the code is in.
    Complete(SharedString),
}

/// A fixed-length code kept as text, including leading zeroes. Supports paste, masking and optional one-time-code autofill hints; completing the code requests no submission on its own.
#[component]
pub fn PinInput(props: PinInputProps, cx: Scope<PinInputEvent>) -> impl IntoElement {
    let held_value = controlled(props.value);
    dynamic(move || {
        let mut it = c::PinInput::new(props.length.get());
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = held_value.get() {
            it = it.value(value);
        }
        if let Some(value) = props.kind.get() {
            it = it.input_type(value);
        }
        if let Some(value) = props.mask.get() {
            it = it.mask(value);
        }
        if let Some(value) = props.description.get() {
            it = it.description(value);
        }
        if let Some(value) = props.error.get() {
            it = it.error(value);
        }
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        it = it.on_change(move |value| {
            held_value.said(Some(value.clone()));
            cx.emit(PinInputEvent::Change(value));
        });
        it = it.on_complete(move |value| cx.emit(PinInputEvent::Complete(value)));
        it.into_element()
    })
}

/// The props of [`SearchField`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct SearchFieldProps {
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// Its value. The app keeps it: `onChange` reports the next one, to give back here.
    pub value: Prop<Option<SharedString>>,
    /// What shows in its place while it is empty.
    pub placeholder: Prop<Option<SharedString>>,
    /// What a screen reader calls its clear action.
    pub clear_label: Prop<Option<SharedString>>,
    /// It takes no input, and is drawn dimmed.
    pub disabled: Prop<Option<bool>>,
    /// It shows its value and takes no change.
    pub read_only: Prop<Option<bool>>,
}

/// The events of a [`SearchField`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum SearchFieldEvent {
    /// The user changed its value: the next one.
    Change(SharedString),
    /// The user submitted what is in it.
    Submit(SharedString),
}

/// A text field for a query, with a search mark and a control that clears it.
#[component]
pub fn SearchField(props: SearchFieldProps, cx: Scope<SearchFieldEvent>) -> impl IntoElement {
    let held_value = controlled(props.value);
    dynamic(move || {
        let mut it = c::SearchField::new();
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = held_value.get() {
            it = it.value(value);
        }
        if let Some(value) = props.placeholder.get() {
            it = it.placeholder(value);
        }
        if let Some(value) = props.clear_label.get() {
            it = it.clear_label(value);
        }
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        if let Some(value) = props.read_only.get() {
            it = it.read_only(value);
        }
        it = it.on_change(move |value| {
            held_value.said(Some(value.clone()));
            cx.emit(SearchFieldEvent::Change(value));
        });
        it = it.on_submit(move |value| cx.emit(SearchFieldEvent::Submit(value)));
        it.into_element()
    })
}

/// The props of [`TagInput`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct TagInputProps {
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// The tags in it. The app keeps them: `onValuesChange` reports the next ones.
    pub values: Prop<Option<Vec<SharedString>>>,
    /// The values it starts with, where the app does not keep them.
    pub default_values: Prop<Option<Vec<SharedString>>>,
    /// Tags offered while typing.
    pub suggestions: Prop<Option<Vec<SharedString>>>,
    /// What shows in its place while it is empty.
    pub placeholder: Prop<Option<SharedString>>,
    /// A line of help under it.
    pub description: Prop<Option<SharedString>>,
    /// What is wrong with what it holds, said under it in the danger color.
    pub error: Prop<Option<SharedString>>,
    /// The most tags it takes.
    pub max_tags: Prop<Option<usize>>,
    /// The same tag can be in it twice.
    pub allow_duplicates: Prop<Option<bool>>,
    /// It takes no input, and is drawn dimmed.
    pub disabled: Prop<Option<bool>>,
    /// How large it is.
    pub size: Prop<Option<TagInputSize>>,
    /// What a screen reader calls the action that removes one.
    pub remove_label: Prop<Option<SharedString>>,
}

/// The events of a [`TagInput`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum TagInputEvent {
    /// The user changed what is chosen: the next values.
    ValuesChange(Vec<SharedString>),
}

/// Enters and edits multiple tags as removable chips inside a field, with optional suggestion filtering and tag count limits.
#[component]
pub fn TagInput(props: TagInputProps, cx: Scope<TagInputEvent>) -> impl IntoElement {
    let held_values = controlled(props.values);
    dynamic(move || {
        let mut it = c::TagInput::new();
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = held_values.get() {
            it = it.values(value);
        }
        if let Some(value) = props.default_values.get() {
            it = it.default_values(value);
        }
        if let Some(value) = props.suggestions.get() {
            it = it.suggestions(value);
        }
        if let Some(value) = props.placeholder.get() {
            it = it.placeholder(value);
        }
        if let Some(value) = props.description.get() {
            it = it.description(value);
        }
        if let Some(value) = props.error.get() {
            it = it.error(value);
        }
        if let Some(value) = props.max_tags.get() {
            it = it.max_tags(value);
        }
        if let Some(value) = props.allow_duplicates.get() {
            it = it.allow_duplicates(value);
        }
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        if let Some(value) = props.size.get() {
            it = it.size(value);
        }
        if let Some(value) = props.remove_label.get() {
            it = it.remove_label(value);
        }
        it = it.on_values_change(move |value| {
            held_values.said(Some(value.clone()));
            cx.emit(TagInputEvent::ValuesChange(value));
        });
        it.into_element()
    })
}

/// The props of [`TextField`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct TextFieldProps {
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// Its value. The app keeps it: `onChange` reports the next one, to give back here.
    pub value: Prop<Option<SharedString>>,
    /// A line of help under it.
    pub description: Prop<Option<SharedString>>,
    /// What is wrong with what it holds, said under it in the danger color.
    pub error: Prop<Option<SharedString>>,
    /// What shows in its place while it is empty.
    pub placeholder: Prop<Option<SharedString>>,
    /// What sits at its start.
    pub leading: Prop<Option<Slot>>,
    /// What sits at its end.
    pub trailing: Prop<Option<Slot>>,
    /// It takes several lines.
    pub multiline: Prop<Option<bool>>,
    /// How many lines a multiline field shows.
    pub rows: Prop<Option<u32>>,
    /// The most characters it takes.
    pub max_length: Prop<Option<u32>>,
    /// It takes no input, and is drawn dimmed.
    pub disabled: Prop<Option<bool>>,
    /// It shows its value and takes no change.
    pub read_only: Prop<Option<bool>>,
    /// It hides what is typed: a password.
    pub secure: Prop<Option<bool>>,
}

/// The events of a [`TextField`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum TextFieldEvent {
    /// The user changed its value: the next one.
    Change(SharedString),
    /// The user submitted what is in it.
    Submit(SharedString),
}

/// A labelled text field with an optional description, error message, and password masking (`secure`). One line, or several with `multiline`.
#[component]
pub fn TextField(props: TextFieldProps, cx: Scope<TextFieldEvent>) -> impl IntoElement {
    let held_value = controlled(props.value);
    dynamic(move || {
        let mut it = c::TextField::new();
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = held_value.get() {
            it = it.value(value);
        }
        if let Some(value) = props.description.get() {
            it = it.description(value);
        }
        if let Some(value) = props.error.get() {
            it = it.error(value);
        }
        if let Some(value) = props.placeholder.get() {
            it = it.placeholder(value);
        }
        if let Some(value) = props.leading.get() {
            it = it.leading(value.element());
        }
        if let Some(value) = props.trailing.get() {
            it = it.trailing(value.element());
        }
        if let Some(value) = props.multiline.get() {
            it = it.multiline(value);
        }
        if let Some(value) = props.rows.get() {
            it = it.rows(value);
        }
        if let Some(value) = props.max_length.get() {
            it = it.max_length(value);
        }
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        if let Some(value) = props.read_only.get() {
            it = it.read_only(value);
        }
        if let Some(value) = props.secure.get() {
            it = it.secure(value);
        }
        it = it.on_change(move |value| {
            held_value.said(Some(value.clone()));
            cx.emit(TextFieldEvent::Change(value));
        });
        it = it.on_submit(move |value| cx.emit(TextFieldEvent::Submit(value)));
        it.into_element()
    })
}

/// The props of [`InputGroup`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct InputGroupProps {
    /// Leading addon text attached to the start edge.
    pub start_addon: Prop<Option<SharedString>>,
    /// Trailing addon text attached to the end edge.
    pub end_addon: Prop<Option<SharedString>>,
    /// Visually dims the group and addons.
    pub disabled: Prop<Option<bool>>,
    /// Highlights the group border with the invalid state color.
    pub invalid: Prop<Option<bool>>,
    /// The wrapped input control.
    pub children: Prop<Option<Slot>>,
}

/// Wraps an input control with attached leading and/or trailing text addons inside a shared border.
#[component]
pub fn InputGroup(props: InputGroupProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::InputGroup::new();
        if let Some(value) = props.start_addon.get() {
            it = it.start_addon(value);
        }
        if let Some(value) = props.end_addon.get() {
            it = it.end_addon(value);
        }
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        if let Some(value) = props.invalid.get() {
            it = it.invalid(value);
        }
        if let Some(value) = props.children.get() {
            it = it.child(value.element());
        }
        it.into_element()
    })
}
