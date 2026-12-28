use nsh_core::prelude::*;

use super::{CardVariant, ChipVariant, IconName, StatCardDeltaTone, controlled, rendered};
use crate::components::surfaces as c;

/// An item of an [`Accordion`]: its header. `renderItem` draws what it holds.
#[derive(Debug, Clone, Default, PartialEq, Eq, JsObject)]
pub struct AccordionItem {
    /// Names the item in `expanded`.
    pub value: SharedString,
    /// What its header says.
    pub title: SharedString,
    /// A line under the title, shown whether the item is open or not.
    pub description: Option<SharedString>,
}

/// The props of [`Accordion`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct AccordionProps {
    /// Its items: their headers.
    #[prop(default)]
    pub items: Prop<Vec<AccordionItem>>,
    /// Draws what the item of this `value` holds, once the item is open.
    pub render_item: Prop<Option<Renderer<SharedString>>>,
    /// The `value`s of the open items. The app keeps them.
    pub expanded: Prop<Option<Vec<SharedString>>>,
    /// More than one item can be open.
    pub multiple: Prop<Option<bool>>,
}

/// The events of an [`Accordion`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum AccordionEvent {
    /// The user opened or closed an item: the `value`s of the open ones.
    Change(Vec<SharedString>),
}

/// A stack of headers that each open and close a body of their own.
#[component]
pub fn Accordion(props: AccordionProps, cx: Scope<AccordionEvent>) -> impl IntoElement {
    let held_expanded = controlled(props.expanded);
    dynamic(move || {
        let render = props.render_item.get();
        let items = props.items.get().into_iter().map(|item| {
            let body = rendered(render.as_ref(), item.value.clone(), item.value.clone());
            let mut it = c::AccordionItem::new(item.value, item.title, body);
            if let Some(description) = item.description {
                it = it.description(description);
            }
            it
        });
        let mut it = c::Accordion::new(items);
        if let Some(value) = held_expanded.get() {
            it = it.expanded(value);
        }
        if let Some(value) = props.multiple.get() {
            it = it.multiple(value);
        }
        it = it.on_change(move |value| {
            held_expanded.said(Some(value.clone()));
            cx.emit(AccordionEvent::Change(value));
        });
        it.into_element()
    })
}

/// The props of [`Card`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct CardProps {
    /// Which of its looks it takes.
    pub variant: Prop<Option<CardVariant>>,
    /// A picture over what it holds.
    pub media: Prop<Option<Slot>>,
    /// What it holds.
    pub children: Prop<Option<Slot>>,
    /// It is the chosen one of its neighbours.
    pub selected: Prop<Option<bool>>,
}

/// The events of a [`Card`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum CardEvent {
    /// It was pressed.
    Press,
}

/// A surface that groups related content, with an optional picture, title, description and actions. With `onPress` the whole card is one button.
#[component]
pub fn Card(props: CardProps, cx: Scope<CardEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::card();
        if let Some(value) = props.variant.get() {
            it = it.variant(value);
        }
        if let Some(value) = props.media.get() {
            it = it.media(value.element());
        }
        if let Some(value) = props.children.get() {
            it = it.child(value.element());
        }
        if let Some(value) = props.selected.get() {
            it = it.selected(value);
        }
        it = it.on_press(move || cx.emit(CardEvent::Press));
        it.into_element()
    })
}

/// The props of [`Chip`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct ChipProps {
    /// Which of its looks it takes.
    pub variant: Prop<Option<ChipVariant>>,
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<SharedString>,
    /// An icon before its text.
    pub icon_start: Prop<Option<IconName>>,
    /// It is the current choice.
    pub selected: Prop<Option<bool>>,
    /// It takes no input, and is drawn dimmed.
    pub disabled: Prop<Option<bool>>,
}

/// The events of a [`Chip`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum ChipEvent {
    /// It was pressed.
    Press,
}

/// A choice that filters what is shown. Unlike a Badge it is pressed; a selected chip is tinted, outlined and marked with a check.
#[component]
pub fn Chip(props: ChipProps, cx: Scope<ChipEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::Chip::new(props.label.get());
        if let Some(value) = props.variant.get() {
            it = it.variant(value);
        }
        if let Some(value) = props.icon_start.get() {
            it = it.icon_start(value.0);
        }
        if let Some(value) = props.selected.get() {
            it = it.selected(value);
        }
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        it = it.on_press(move || cx.emit(ChipEvent::Press));
        it.into_element()
    })
}

/// The props of [`ChipBar`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct ChipBarProps {
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// What it holds.
    pub children: Prop<Option<Slot>>,
}

/// A row of chips that scrolls sideways when it does not fit, and never wraps.
#[component]
pub fn ChipBar(props: ChipBarProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::ChipBar::new();
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = props.children.get() {
            it = it.child(value.element());
        }
        it.into_element()
    })
}

/// The props of [`Collapsible`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct CollapsibleProps {
    /// Its title.
    pub title: Prop<SharedString>,
    /// Whether it is open. The app keeps it: `onOpenChange` reports the next state.
    pub open: Prop<Option<bool>>,
    /// It starts open.
    pub default_open: Prop<Option<bool>>,
    /// It takes no input, and is drawn dimmed.
    pub disabled: Prop<Option<bool>>,
    /// What opens under its title.
    pub children: Prop<Option<Slot>>,
}

/// The events of a [`Collapsible`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum CollapsibleEvent {
    /// It asks to open or to close: the next state.
    OpenChange(bool),
}

/// A lightweight single-region disclosure toggled by a header button, for showing or hiding optional details without a full Accordion.
#[component]
pub fn Collapsible(props: CollapsibleProps, cx: Scope<CollapsibleEvent>) -> impl IntoElement {
    let held_open = controlled(props.open);
    dynamic(move || {
        let mut it = c::Collapsible::new(props.title.get());
        if let Some(value) = held_open.get() {
            it = it.open(value);
        }
        if let Some(value) = props.default_open.get() {
            it = it.default_open(value);
        }
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        if let Some(value) = props.children.get() {
            it = it.child(value.element());
        }
        it = it.on_open_change(move |value| {
            held_open.said(Some(value));
            cx.emit(CollapsibleEvent::OpenChange(value));
        });
        it.into_element()
    })
}

/// The props of [`ListRow`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct ListRowProps {
    /// Its title.
    pub title: Prop<SharedString>,
    /// A line of help under it.
    pub description: Prop<Option<SharedString>>,
    /// What sits at its start.
    pub leading: Prop<Option<Slot>>,
    /// What sits at its end.
    pub trailing: Prop<Option<Slot>>,
    /// An arrow at its end: it leads somewhere.
    pub chevron: Prop<Option<bool>>,
    /// It takes no input, and is drawn dimmed.
    pub disabled: Prop<Option<bool>>,
    /// It is the current choice.
    pub selected: Prop<Option<bool>>,
    /// It takes less height.
    pub compact: Prop<Option<bool>>,
}

/// The events of a [`ListRow`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum ListRowEvent {
    /// It was pressed.
    Press,
}

/// One line of a list or a settings screen.
#[component]
pub fn ListRow(props: ListRowProps, cx: Scope<ListRowEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::ListRow::new(props.title.get());
        if let Some(value) = props.description.get() {
            it = it.description(value);
        }
        if let Some(value) = props.leading.get() {
            it = it.leading(value.element());
        }
        if let Some(value) = props.trailing.get() {
            it = it.trailing(value.element());
        }
        if let Some(value) = props.chevron.get() {
            it = it.chevron(value);
        }
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        if let Some(value) = props.selected.get() {
            it = it.selected(value);
        }
        if let Some(value) = props.compact.get() {
            it = it.compact(value);
        }
        it = it.on_press(move || cx.emit(ListRowEvent::Press));
        it.into_element()
    })
}

/// The props of [`StatCard`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct StatCardProps {
    /// Metric title or label.
    pub label: Prop<SharedString>,
    /// Formatted primary metric value.
    pub value: Prop<SharedString>,
    /// Optional change indicator text (e.g. `"+12.4%"`).
    pub delta: Prop<Option<SharedString>>,
    /// Semantic tone for the delta badge and sparkline.
    pub delta_tone: Prop<Option<StatCardDeltaTone>>,
    /// Optional supporting context below the value.
    pub description: Prop<Option<SharedString>>,
    /// Optional inline sparkline series.
    pub sparkline: Prop<Option<Vec<f32>>>,
}

/// Displays a key metric with label, formatted value, optional delta badge, description, and sparkline.
#[component]
pub fn StatCard(props: StatCardProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::StatCard::new(props.label.get(), props.value.get());
        if let Some(value) = props.delta.get() {
            it = it.delta(value);
        }
        if let Some(value) = props.delta_tone.get() {
            it = it.delta_tone(value);
        }
        if let Some(value) = props.description.get() {
            it = it.description(value);
        }
        if let Some(value) = props.sparkline.get() {
            it = it.sparkline(value);
        }
        it.into_element()
    })
}
