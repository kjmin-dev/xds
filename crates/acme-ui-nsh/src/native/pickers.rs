use nsh_core::prelude::*;

use super::{DateTimePickerSize, Day, DayRange, SelectOption, controlled};
use crate::components::pickers as c;

/// The props of [`ColorPicker`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct ColorPickerProps {
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// Its value. The app keeps it: `onChange` reports the next one, to give back here.
    pub value: Prop<SharedString>,
    /// Colors offered to choose from.
    pub swatches: Prop<Option<Vec<SharedString>>>,
    /// A line of help under it.
    pub description: Prop<Option<SharedString>>,
    /// What is wrong with what it holds, said under it in the danger color.
    pub error: Prop<Option<SharedString>>,
    /// It takes no input, and is drawn dimmed.
    pub disabled: Prop<Option<bool>>,
}

/// The events of a [`ColorPicker`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum ColorPickerEvent {
    /// The user changed its value: the next one.
    Change(SharedString),
    /// The user finished a change: the value it ended on.
    Commit(SharedString),
}

/// Choose an opaque sRGB color using saturation, brightness, hue, swatches or hex input.
#[component]
pub fn ColorPicker(props: ColorPickerProps, cx: Scope<ColorPickerEvent>) -> impl IntoElement {
    let held_value = controlled(props.value);
    dynamic(move || {
        let mut it = c::ColorPicker::new(held_value.get());
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = props.swatches.get() {
            it = it.swatches(value);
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
            held_value.said(value.clone());
            cx.emit(ColorPickerEvent::Change(value));
        });
        it = it.on_commit(move |value| cx.emit(ColorPickerEvent::Commit(value)));
        it.into_element()
    })
}

/// The props of [`Combobox`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct ComboboxProps {
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// What can be chosen.
    #[prop(default)]
    pub options: Prop<Vec<SelectOption>>,
    /// Its value. The app keeps it: `onChange` reports the next one, to give back here.
    pub value: Prop<Option<SharedString>>,
    /// The chosen values. The app keeps them: `onValuesChange` reports the next ones.
    pub values: Prop<Option<Vec<SharedString>>>,
    /// What shows in its place while it is empty.
    pub placeholder: Prop<Option<SharedString>>,
    /// A line of help under it.
    pub description: Prop<Option<SharedString>>,
    /// What is wrong with what it holds, said under it in the danger color.
    pub error: Prop<Option<SharedString>>,
    /// What it says while nothing matches.
    pub empty_label: Prop<Option<SharedString>>,
    /// It takes no input, and is drawn dimmed.
    pub disabled: Prop<Option<bool>>,
    /// It shows a control that takes the choice away while there is one, and `onClear` reports it.
    pub clearable: Prop<Option<bool>>,
    /// Off, it lists what the app gives, whatever is typed: for an app that searches by itself,
    /// as `onQueryChange` tells it what is typed.
    pub filter: Prop<Option<bool>>,
    /// The app is getting them: an empty list says so, in place of saying that nothing matches.
    pub loading: Prop<Option<bool>>,
    /// More than one can be chosen: `values` holds them, not `value`.
    pub multiple: Prop<Option<bool>>,
    /// While no option has the name that is typed, a row after those that match offers to create
    /// one, and `onCreate` reports it.
    pub creatable: Prop<Option<bool>>,
}

/// The events of a [`Combobox`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum ComboboxEvent {
    /// The user changed its value: the next one.
    Change(SharedString),
    /// The user changed what is chosen: the next values.
    ValuesChange(Vec<SharedString>),
    /// The user took the choice away.
    Clear,
    /// What is typed changed: the text, or an empty one once the list closes.
    QueryChange(SharedString),
    /// The user chose to create an option of what is typed: its name, for the app to add to
    /// `options` and to choose.
    Create(SharedString),
}

/// A field for choosing one option, or with `multiple` any number of them shown as removable tags, from a long list by typing part of its name: the options whose label holds what was typed open under it, those that start with it first. Only an option can be chosen; text that names none goes back to the chosen option's label (or clears the search query with `multiple`) when the field is left.
#[component]
pub fn Combobox(props: ComboboxProps, cx: Scope<ComboboxEvent>) -> impl IntoElement {
    let held_value = controlled(props.value);
    let held_values = controlled(props.values);
    let multiple = computed(move || {
        let given = props.multiple.get();
        given.unwrap_or_else(|| props.values.with(Option::is_some))
    });
    dynamic(move || {
        let multiple = multiple.get();
        // An answer to a search and a choice the app makes, as of an option it has just created,
        // change the one field: made again, it would close and lose what is typed.
        let mut it = c::Combobox::new([])
            .options(props.options)
            .multiple(multiple)
            .chosen(move || {
                if multiple {
                    held_values.get().unwrap_or_default()
                } else {
                    held_value.get().into_iter().collect::<Vec<_>>()
                }
            })
            .loading(move || props.loading.get() == Some(true));
        if let Some(value) = props.label.get() {
            it = it.label(value);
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
        if let Some(value) = props.empty_label.get() {
            it = it.empty_label(value);
        }
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        if let Some(value) = props.clearable.get() {
            it = it.clearable(value);
        }
        if let Some(value) = props.filter.get() {
            it = it.filter(value);
        }
        if props.creatable.get() == Some(true) {
            it = it.on_create(move |name| cx.emit(ComboboxEvent::Create(name)));
        }
        it = it.on_change(move |value| {
            held_value.said(Some(value.clone()));
            cx.emit(ComboboxEvent::Change(value));
        });
        it = it.on_values_change(move |value| {
            held_values.said(Some(value.clone()));
            cx.emit(ComboboxEvent::ValuesChange(value));
        });
        it = it.on_query_change(move |value| cx.emit(ComboboxEvent::QueryChange(value)));
        it = it.on_clear(move || {
            // The values are reported as they go.
            if !multiple {
                held_value.said(None);
            }
            cx.emit(ComboboxEvent::Clear);
        });
        it.into_element()
    })
}

/// The props of [`DatePicker`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct DatePickerProps {
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// The chosen day, as `"2026-06-15"`. The app keeps it.
    pub value: Prop<Option<Day>>,
    /// The first day that can be chosen.
    pub min: Prop<Option<Day>>,
    /// The last day that can be chosen.
    pub max: Prop<Option<Day>>,
    /// The days between `min` and `max` that cannot be chosen.
    pub unavailable_dates: Prop<Option<Vec<Day>>>,
    /// What shows in its place while it is empty.
    pub placeholder: Prop<Option<SharedString>>,
    /// A line of help under it.
    pub description: Prop<Option<SharedString>>,
    /// What is wrong with what it holds, said under it in the danger color.
    pub error: Prop<Option<SharedString>>,
    /// What a screen reader calls the action to the previous one.
    pub previous_label: Prop<Option<SharedString>>,
    /// What a screen reader calls the action to the next one.
    pub next_label: Prop<Option<SharedString>>,
    /// It takes no input, and is drawn dimmed.
    pub disabled: Prop<Option<bool>>,
    /// It shows a control that takes the choice away while there is one, and `onClear` reports it.
    pub clearable: Prop<Option<bool>>,
}

/// The events of a [`DatePicker`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum DatePickerEvent {
    /// The user changed its value: the next one.
    Change(Option<Day>),
    /// The user took the choice away.
    Clear,
}

/// A field for choosing one day. Closed, it looks like a Select. Pressed, it opens a calendar of one month: a popup where a pointer is used, a bottom sheet where fingers are.
#[component]
pub fn DatePicker(props: DatePickerProps, cx: Scope<DatePickerEvent>) -> impl IntoElement {
    let held_value = controlled(props.value);
    dynamic(move || {
        let mut it = c::DatePicker::new();
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = held_value.get() {
            it = it.value(Some(value.0));
        }
        if let Some(value) = props.min.get() {
            it = it.min(value.0);
        }
        if let Some(value) = props.max.get() {
            it = it.max(value.0);
        }
        if let Some(days) = props.unavailable_dates.get() {
            it = it.is_date_unavailable(move |day| days.contains(&Day(day)));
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
        if let Some(value) = props.previous_label.get() {
            it = it.previous_label(value);
        }
        if let Some(value) = props.next_label.get() {
            it = it.next_label(value);
        }
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        if let Some(value) = props.clearable.get() {
            it = it.clearable(value);
        }
        it = it.on_change(move |value| {
            let value = value.map(Day);
            held_value.said(value);
            cx.emit(DatePickerEvent::Change(value));
        });
        it = it.on_clear(move || {
            held_value.said(None);
            cx.emit(DatePickerEvent::Clear);
        });
        it.into_element()
    })
}

/// The props of [`DateRangePicker`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct DateRangePickerProps {
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// The chosen range of days. The app keeps it.
    pub value: Prop<Option<DayRange>>,
    /// The first day that can be chosen.
    pub min: Prop<Option<Day>>,
    /// The last day that can be chosen.
    pub max: Prop<Option<Day>>,
    /// The days between `min` and `max` that cannot be chosen.
    pub unavailable_dates: Prop<Option<Vec<Day>>>,
    /// The fewest days a range has.
    pub min_length: Prop<Option<u32>>,
    /// The most days a range has.
    pub max_length: Prop<Option<u32>>,
    /// What shows in its place while it is empty.
    pub placeholder: Prop<Option<SharedString>>,
    /// A line of help under it.
    pub description: Prop<Option<SharedString>>,
    /// What is wrong with what it holds, said under it in the danger color.
    pub error: Prop<Option<SharedString>>,
    /// What the field of the first day is called.
    pub start_label: Prop<Option<SharedString>>,
    /// What the field of the last day is called.
    pub end_label: Prop<Option<SharedString>>,
    /// What a screen reader calls the action to the previous one.
    pub previous_label: Prop<Option<SharedString>>,
    /// What a screen reader calls the action to the next one.
    pub next_label: Prop<Option<SharedString>>,
    /// What its done action says.
    pub done_label: Prop<Option<SharedString>>,
    /// It takes no input, and is drawn dimmed.
    pub disabled: Prop<Option<bool>>,
    /// It shows a control that takes the choice away while there is one, and `onClear` reports it.
    pub clearable: Prop<Option<bool>>,
}

/// The events of a [`DateRangePicker`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum DateRangePickerEvent {
    /// The user changed its value: the next one.
    Change(Option<DayRange>),
    /// The user took the choice away.
    Clear,
}

/// A field for choosing a range of days, a start and an end, as for a stay or a trip. Closed, it looks like a `DatePicker` and shows both days. Pressed, it opens a calendar where the first day pressed starts the range and the second ends it: a popup of two months side by side where a pointer is used, a tall bottom sheet of months scrolling down where fingers are.
#[component]
pub fn DateRangePicker(
    props: DateRangePickerProps,
    cx: Scope<DateRangePickerEvent>,
) -> impl IntoElement {
    let held_value = controlled(props.value);
    dynamic(move || {
        let mut it = c::DateRangePicker::new();
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = held_value.get() {
            it = it.value(Some(value.into()));
        }
        if let Some(value) = props.min.get() {
            it = it.min(value.0);
        }
        if let Some(value) = props.max.get() {
            it = it.max(value.0);
        }
        if let Some(days) = props.unavailable_dates.get() {
            it = it.is_date_unavailable(move |day| days.contains(&Day(day)));
        }
        if let Some(value) = props.min_length.get() {
            it = it.min_length(value);
        }
        if let Some(value) = props.max_length.get() {
            it = it.max_length(value);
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
        if let Some(value) = props.start_label.get() {
            it = it.start_label(value);
        }
        if let Some(value) = props.end_label.get() {
            it = it.end_label(value);
        }
        if let Some(value) = props.previous_label.get() {
            it = it.previous_label(value);
        }
        if let Some(value) = props.next_label.get() {
            it = it.next_label(value);
        }
        if let Some(value) = props.done_label.get() {
            it = it.done_label(value);
        }
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        if let Some(value) = props.clearable.get() {
            it = it.clearable(value);
        }
        it = it.on_change(move |value| {
            let value = value.map(Into::into);
            held_value.said(value);
            cx.emit(DateRangePickerEvent::Change(value));
        });
        it = it.on_clear(move || {
            held_value.said(None);
            cx.emit(DateRangePickerEvent::Clear);
        });
        it.into_element()
    })
}

/// The props of [`DateTimePicker`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct DateTimePickerProps {
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// Its value. The app keeps it: `onChange` reports the next one, to give back here.
    pub value: Prop<Option<SharedString>>,
    /// The value it starts with, where the app does not keep it.
    pub default_value: Prop<Option<SharedString>>,
    /// The earliest that can be chosen.
    pub min: Prop<Option<SharedString>>,
    /// The latest that can be chosen.
    pub max: Prop<Option<SharedString>>,
    /// The days between `min` and `max` that cannot be chosen.
    pub unavailable_dates: Prop<Option<Vec<Day>>>,
    /// The minutes between two times that can be chosen.
    pub step: Prop<Option<u32>>,
    /// It writes the hours from 0 to 23.
    pub use24_hour: Prop<Option<bool>>,
    /// What shows in its place while it is empty.
    pub placeholder: Prop<Option<SharedString>>,
    /// A line of help under it.
    pub description: Prop<Option<SharedString>>,
    /// What is wrong with what it holds, said under it in the danger color.
    pub error: Prop<Option<SharedString>>,
    /// It takes no input, and is drawn dimmed.
    pub disabled: Prop<Option<bool>>,
    /// It shows a control in the field of the day that takes the day and the time away while there is a day, and `onClear` reports it.
    pub clearable: Prop<Option<bool>>,
    /// How large it is.
    pub size: Prop<Option<DateTimePickerSize>>,
}

/// The events of a [`DateTimePicker`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum DateTimePickerEvent {
    /// The user changed its value: the next one.
    ValueChange(SharedString),
    /// The user took the day and the time away.
    Clear,
}

/// Picks a calendar date and a time of day together as a single local ISO datetime value (`YYYY-MM-DDTHH:mm`).
#[component]
pub fn DateTimePicker(
    props: DateTimePickerProps,
    cx: Scope<DateTimePickerEvent>,
) -> impl IntoElement {
    let held_value = controlled(props.value);
    dynamic(move || {
        let mut it = c::DateTimePicker::new();
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = held_value.get() {
            it = it.value(value);
        }
        if let Some(value) = props.default_value.get() {
            it = it.default_value(value);
        }
        if let Some(value) = props.min.get() {
            it = it.min(value);
        }
        if let Some(value) = props.max.get() {
            it = it.max(value);
        }
        if let Some(days) = props.unavailable_dates.get() {
            it = it.is_date_unavailable(move |day| days.contains(&Day(day)));
        }
        if let Some(value) = props.step.get() {
            it = it.step(value);
        }
        if let Some(value) = props.use24_hour.get() {
            it = it.use24_hour(value);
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
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        if let Some(value) = props.size.get() {
            it = it.size(value);
        }
        if let Some(value) = props.clearable.get() {
            it = it.clearable(value);
        }
        it = it.on_value_change(move |value| {
            held_value.said(Some(value.clone()));
            cx.emit(DateTimePickerEvent::ValueChange(value));
        });
        it = it.on_clear(move || {
            // An app that keeps the value gives none back, or an empty one.
            held_value.said(Some(SharedString::from("")));
            held_value.said(None);
            cx.emit(DateTimePickerEvent::Clear);
        });
        it.into_element()
    })
}

/// The props of [`Select`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct SelectProps {
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// What can be chosen.
    #[prop(default)]
    pub options: Prop<Vec<SelectOption>>,
    /// Its value. The app keeps it: `onChange` reports the next one, to give back here.
    pub value: Prop<Option<SharedString>>,
    /// The chosen values. The app keeps them: `onValuesChange` reports the next ones.
    pub values: Prop<Option<Vec<SharedString>>>,
    /// What shows in its place while it is empty.
    pub placeholder: Prop<Option<SharedString>>,
    /// A line of help under it.
    pub description: Prop<Option<SharedString>>,
    /// What is wrong with what it holds, said under it in the danger color.
    pub error: Prop<Option<SharedString>>,
    /// It takes no input, and is drawn dimmed.
    pub disabled: Prop<Option<bool>>,
    /// It shows a control that takes the choice away while there is one, and `onClear` reports it.
    pub clearable: Prop<Option<bool>>,
    /// More than one can be chosen: `values` holds them, not `value`.
    pub multiple: Prop<Option<bool>>,
}

/// The events of a [`Select`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum SelectEvent {
    /// The user changed its value: the next one.
    Change(SharedString),
    /// The user changed what is chosen: the next values.
    ValuesChange(Vec<SharedString>),
    /// The user took the choice away.
    Clear,
}

/// A field for choosing one option, or with `multiple` any number of them, from a list too long to show at once. The list opens as a popup where a pointer is used and as a bottom sheet where fingers are.
#[component]
pub fn Select(props: SelectProps, cx: Scope<SelectEvent>) -> impl IntoElement {
    let held_value = controlled(props.value);
    let held_values = controlled(props.values);
    dynamic(move || {
        let mut it = c::Select::new(props.options.get());
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = held_value.get() {
            it = it.value(value);
        }
        if let Some(value) = held_values.get() {
            it = it.values(value);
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
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        if let Some(value) = props.clearable.get() {
            it = it.clearable(value);
        }
        if let Some(value) = props.multiple.get() {
            it = it.multiple(value);
        }
        it = it.on_change(move |value| {
            held_value.said(Some(value.clone()));
            cx.emit(SelectEvent::Change(value));
        });
        it = it.on_values_change(move |value| {
            held_values.said(Some(value.clone()));
            cx.emit(SelectEvent::ValuesChange(value));
        });
        it = it.on_clear(move || {
            // The values are reported as they go.
            if props.multiple.get_untracked() != Some(true) {
                held_value.said(None);
            }
            cx.emit(SelectEvent::Clear);
        });
        it.into_element()
    })
}

/// The props of [`TimePicker`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct TimePickerProps {
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// Its value. The app keeps it: `onChange` reports the next one, to give back here.
    pub value: Prop<Option<SharedString>>,
    /// The earliest time that can be chosen.
    pub min: Prop<Option<SharedString>>,
    /// The latest time that can be chosen.
    pub max: Prop<Option<SharedString>>,
    /// The minutes between two times that can be chosen.
    pub step: Prop<Option<u32>>,
    /// What shows in its place while it is empty.
    pub placeholder: Prop<Option<SharedString>>,
    /// A line of help under it.
    pub description: Prop<Option<SharedString>>,
    /// What is wrong with what it holds, said under it in the danger color.
    pub error: Prop<Option<SharedString>>,
    /// The BCP 47 tag of the language it writes numbers and times in.
    pub locale: Prop<Option<SharedString>>,
    /// It takes no input, and is drawn dimmed.
    pub disabled: Prop<Option<bool>>,
    /// It shows a control that takes the choice away while there is one, and `onClear` reports it.
    pub clearable: Prop<Option<bool>>,
}

/// The events of a [`TimePicker`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum TimePickerEvent {
    /// The user changed its value: the next one.
    Change(SharedString),
    /// The user took the choice away.
    Clear,
}

/// A field for choosing a time of day. Closed, it looks like a Select with a clock, the chosen time on the locale's own clock. Pressed, it opens the times from `min` to `max`, `step` minutes apart: a list under the field where a pointer is used, a bottom sheet where fingers are.
#[component]
pub fn TimePicker(props: TimePickerProps, cx: Scope<TimePickerEvent>) -> impl IntoElement {
    let held_value = controlled(props.value);
    dynamic(move || {
        let mut it = c::TimePicker::new();
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = held_value.get() {
            it = it.value(value);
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
        if let Some(value) = props.placeholder.get() {
            it = it.placeholder(value);
        }
        if let Some(value) = props.description.get() {
            it = it.description(value);
        }
        if let Some(value) = props.error.get() {
            it = it.error(value);
        }
        if let Some(value) = props.locale.get() {
            it = it.locale(value);
        }
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        if let Some(value) = props.clearable.get() {
            it = it.clearable(value);
        }
        it = it.on_change(move |value| {
            held_value.said(Some(value.clone()));
            cx.emit(TimePickerEvent::Change(value));
        });
        it = it.on_clear(move || {
            held_value.said(None);
            cx.emit(TimePickerEvent::Clear);
        });
        it.into_element()
    })
}

/// The props of [`Calendar`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct CalendarProps {
    /// Accessible label naming the calendar grid.
    pub label: Prop<SharedString>,
    /// Currently selected day (`YYYY-MM-DD`).
    pub value: Prop<Option<Day>>,
    /// Earliest selectable day (`YYYY-MM-DD`).
    pub min: Prop<Option<Day>>,
    /// Latest selectable day (`YYYY-MM-DD`).
    pub max: Prop<Option<Day>>,
    /// The days between `min` and `max` that cannot be chosen.
    pub unavailable_dates: Prop<Option<Vec<Day>>>,
    /// Disables all interaction on the calendar.
    pub disabled: Prop<Option<bool>>,
    /// Accessible label for the previous month button.
    pub previous_label: Prop<Option<SharedString>>,
    /// Accessible label for the next month button.
    pub next_label: Prop<Option<SharedString>>,
}

/// The events of [`Calendar`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum CalendarEvent {
    /// A day was chosen (`YYYY-MM-DD`).
    Change(Day),
}

/// Inline calendar grid for choosing a single day without opening a popup or sheet.
#[component]
pub fn Calendar(props: CalendarProps, cx: Scope<CalendarEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::Calendar::new(props.label.get());
        if let Some(value) = props.value.get() {
            it = it.value(Some(value.0));
        }
        if let Some(value) = props.min.get() {
            it = it.min(value.0);
        }
        if let Some(value) = props.max.get() {
            it = it.max(value.0);
        }
        if let Some(days) = props.unavailable_dates.get() {
            it = it.is_date_unavailable(move |day| days.contains(&Day(day)));
        }
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        if let Some(value) = props.previous_label.get() {
            it = it.previous_label(value);
        }
        if let Some(value) = props.next_label.get() {
            it = it.next_label(value);
        }
        it = it.on_change(move |day| cx.emit(CalendarEvent::Change(Day(day))));
        it.into_element()
    })
}
