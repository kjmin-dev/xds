use nsh_core::prelude::*;

use super::{CheckboxOption, ControlSize, RadioOption, controlled, pair, small};
use crate::components::controls as c;

/// The props of [`Checkbox`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct CheckboxProps {
    /// Whether it is on. The app keeps it: `onChange` reports the next state.
    #[prop(default)]
    pub checked: Prop<bool>,
    /// Neither on nor off: some of what it stands for is chosen.
    pub indeterminate: Prop<Option<bool>>,
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// It takes no input, and is drawn dimmed.
    pub disabled: Prop<Option<bool>>,
}

/// The events of a [`Checkbox`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum CheckboxEvent {
    /// The user changed its value: the next one.
    Change(bool),
}

/// A choice that is applied later, with the form it belongs to.
#[component]
pub fn Checkbox(props: CheckboxProps, cx: Scope<CheckboxEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::checkbox(props.checked.get());
        if let Some(value) = props.indeterminate.get() {
            it = it.indeterminate(value);
        }
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        it = it.on_change(move |value| cx.emit(CheckboxEvent::Change(value)));
        it.into_element()
    })
}

/// The props of [`CheckboxGroup`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct CheckboxGroupProps {
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// What can be chosen.
    #[prop(default)]
    pub options: Prop<Vec<CheckboxOption>>,
    /// The chosen values. The app keeps them: `onValuesChange` reports the next ones.
    pub values: Prop<Option<Vec<SharedString>>>,
    /// A line of help under it.
    pub description: Prop<Option<SharedString>>,
    /// What is wrong with what it holds, said under it in the danger color.
    pub error: Prop<Option<SharedString>>,
    /// It takes no input, and is drawn dimmed.
    pub disabled: Prop<Option<bool>>,
}

/// The events of a [`CheckboxGroup`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum CheckboxGroupEvent {
    /// The user changed what is chosen: the next values.
    ValuesChange(Vec<SharedString>),
}

/// Independent choices with a shared legend, help and error. Changes follow the order of the options.
#[component]
pub fn CheckboxGroup(props: CheckboxGroupProps, cx: Scope<CheckboxGroupEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::CheckboxGroup::new(props.options.get());
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = props.values.get() {
            it = it.values(value);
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
        it = it.on_values_change(move |value| cx.emit(CheckboxGroupEvent::ValuesChange(value)));
        it.into_element()
    })
}

/// The props of [`RadioGroup`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct RadioGroupProps {
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// What can be chosen.
    #[prop(default)]
    pub options: Prop<Vec<RadioOption>>,
    /// Its value. The app keeps it: `onChange` reports the next one, to give back here.
    pub value: Prop<Option<SharedString>>,
    /// What is wrong with what it holds, said under it in the danger color.
    pub error: Prop<Option<SharedString>>,
    /// It takes no input, and is drawn dimmed.
    pub disabled: Prop<Option<bool>>,
}

/// The events of a [`RadioGroup`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum RadioGroupEvent {
    /// The user changed its value: the next one.
    Change(SharedString),
}

/// One choice among a few, applied later with the form it belongs to. For a choice that takes effect at once, a `SegmentedControl` is the usual pick.
#[component]
pub fn RadioGroup(props: RadioGroupProps, cx: Scope<RadioGroupEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::RadioGroup::new(props.options.get());
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = props.value.get() {
            it = it.value(value);
        }
        if let Some(value) = props.error.get() {
            it = it.error(value);
        }
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        it = it.on_change(move |value| cx.emit(RadioGroupEvent::Change(value)));
        it.into_element()
    })
}

/// The props of [`Rating`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct RatingProps {
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// Its value. The app keeps it: `onChange` reports the next one, to give back here.
    #[prop(default)]
    pub value: Prop<f32>,
    /// How many stars it has.
    pub max: Prop<Option<u32>>,
    /// Half a star can be chosen.
    pub allow_half: Prop<Option<bool>>,
    /// How large it is.
    pub size: Prop<Option<ControlSize>>,
    /// It shows its value and takes no change.
    pub read_only: Prop<Option<bool>>,
    /// It takes no input, and is drawn dimmed.
    pub disabled: Prop<Option<bool>>,
}

/// The events of a [`Rating`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum RatingEvent {
    /// The user changed its value: the next one.
    Change(f32),
}

/// An adjustable star rating with optional half steps.
#[component]
pub fn Rating(props: RatingProps, cx: Scope<RatingEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::Rating::new(props.value.get());
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = props.max.get() {
            it = it.max(small(value));
        }
        if let Some(value) = props.allow_half.get() {
            it = it.allow_half(value);
        }
        if let Some(value) = props.size.get() {
            it = it.control_size(value);
        }
        if let Some(value) = props.read_only.get() {
            it = it.read_only(value);
        }
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        it = it.on_change(move |value| cx.emit(RatingEvent::Change(value)));
        it.into_element()
    })
}

/// The props of [`SegmentedControl`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct SegmentedControlProps {
    /// What can be chosen.
    #[prop(default)]
    pub options: Prop<Vec<SharedString>>,
    /// Its value. The app keeps it: `onChange` reports the next one, to give back here.
    pub value: Prop<Option<usize>>,
    /// It takes the whole width it is given.
    pub full_width: Prop<Option<bool>>,
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
}

/// The events of a [`SegmentedControl`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum SegmentedControlEvent {
    /// The user changed its value: the next one.
    Change(usize),
}

/// A choice between a few views or modes, all visible at once.
#[component]
pub fn SegmentedControl(
    props: SegmentedControlProps,
    cx: Scope<SegmentedControlEvent>,
) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::SegmentedControl::new(props.options.get());
        if let Some(value) = props.value.get() {
            it = it.selected(value);
        }
        if let Some(value) = props.full_width.get() {
            it = it.full_width(value);
        }
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        it = it.on_change(move |value| cx.emit(SegmentedControlEvent::Change(value)));
        it.into_element()
    })
}

/// The props of [`Slider`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct SliderProps {
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// Its value. The app keeps it: `onChange` reports the next one, to give back here.
    #[prop(default)]
    pub value: Prop<f64>,
    /// Both ends of a range, the lower first. The app keeps them.
    pub values: Prop<Option<Vec<f64>>>,
    /// The smallest value it takes.
    pub min: Prop<Option<f64>>,
    /// The largest value it takes.
    pub max: Prop<Option<f64>>,
    /// How far apart the values it takes are.
    pub step: Prop<Option<f64>>,
    /// It takes no input, and is drawn dimmed.
    pub disabled: Prop<Option<bool>>,
    /// It shows its value as text.
    pub show_value: Prop<Option<bool>>,
    /// It has two thumbs, for both ends of a range: `values` holds them.
    pub range: Prop<Option<bool>>,
}

/// The events of a [`Slider`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum SliderEvent {
    /// The user changed its value: the next one.
    Change(f64),
    /// The user changed what is chosen: the next values.
    ValuesChange(Vec<f64>),
    /// The user is done with a change: the value it ended on.
    ChangeEnd(f64),
    /// The user is done with a change of the bounds: those it ended on.
    ValuesChangeEnd(Vec<f64>),
}

/// Picks a number, or with `range` a lower and upper bound with two thumbs, by dragging or with the arrow keys.
#[component]
pub fn Slider(props: SliderProps, cx: Scope<SliderEvent>) -> impl IntoElement {
    let held_value = controlled(props.value);
    let held_values = controlled(props.values);
    dynamic(move || {
        let mut it = c::Slider::new(held_value.get());
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = held_values.get() {
            it = it.values(pair(&value));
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
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        if let Some(value) = props.show_value.get() {
            it = it.show_value(value);
        }
        if let Some(value) = props.range.get() {
            it = it.range(value);
        }
        it = it.on_change(move |value| {
            held_value.said(value);
            cx.emit(SliderEvent::Change(value));
        });
        it = it.on_values_change(move |value| {
            let value = vec![value.0, value.1];
            held_values.said(Some(value.clone()));
            cx.emit(SliderEvent::ValuesChange(value));
        });
        it = it.on_change_end(move |value| cx.emit(SliderEvent::ChangeEnd(value)));
        it = it.on_values_change_end(move |(start, end)| {
            cx.emit(SliderEvent::ValuesChangeEnd(vec![start, end]));
        });
        it.into_element()
    })
}

/// The props of [`Switch`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct SwitchProps {
    /// Whether it is on. The app keeps it: `onChange` reports the next state.
    #[prop(default)]
    pub checked: Prop<bool>,
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// It takes no input, and is drawn dimmed.
    pub disabled: Prop<Option<bool>>,
}

/// The events of a [`Switch`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum SwitchEvent {
    /// The user changed its value: the next one.
    Change(bool),
}

/// Turns a setting on or off, taking effect at once.
#[component]
pub fn Switch(props: SwitchProps, cx: Scope<SwitchEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::switch(props.checked.get());
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        it = it.on_change(move |value| cx.emit(SwitchEvent::Change(value)));
        it.into_element()
    })
}
