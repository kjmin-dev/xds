use nsh_core::prelude::*;

use super::{NavigationRailItem, Surface, TabBarItem};
use crate::components::navigation as c;

/// The props of [`NavigationRail`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct NavigationRailProps {
    /// Its places.
    #[prop(default)]
    pub items: Prop<Vec<NavigationRailItem>>,
    /// The current place. The app keeps it: `onChange` reports the next one.
    pub value: Prop<SharedString>,
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// What sits over its places.
    pub header: Prop<Option<Slot>>,
    /// What sits under its places.
    pub footer: Prop<Option<Slot>>,
    /// What it is drawn on: its own opaque background, or glass.
    pub surface: Prop<Option<Surface>>,
}

/// The events of a [`NavigationRail`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum NavigationRailEvent {
    /// The user changed its value: the next one.
    Change(SharedString),
}

/// Vertical top-level navigation along the leading edge of a tablet or unfolded foldable screen, between `TabBar` on phones and `Sidebar` where there is more room. Touch clients only.
#[component]
pub fn NavigationRail(
    props: NavigationRailProps,
    cx: Scope<NavigationRailEvent>,
) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::NavigationRail::new(
            props.items.get().into_iter().map(Into::into),
            props.value.get(),
        );
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = props.header.get() {
            it = it.header(value.element());
        }
        if let Some(value) = props.footer.get() {
            it = it.footer(value.element());
        }
        if let Some(value) = props.surface.get() {
            it = it.surface(value);
        }
        it = it.on_change(move |value| cx.emit(NavigationRailEvent::Change(value)));
        it.into_element()
    })
}

/// The props of [`TabBar`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct TabBarProps {
    /// Its places.
    #[prop(default)]
    pub items: Prop<Vec<TabBarItem>>,
    /// The current place. The app keeps it: `onChange` reports the next one.
    pub value: Prop<SharedString>,
    /// What it is drawn on: its own opaque background, or glass.
    pub surface: Prop<Option<Surface>>,
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
}

/// The events of a [`TabBar`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum TabBarEvent {
    /// The user changed its value: the next one.
    Change(SharedString),
}

/// Switches between the three to five top-level places of an app.
#[component]
pub fn TabBar(props: TabBarProps, cx: Scope<TabBarEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::TabBar::new(
            props.items.get().into_iter().map(Into::into),
            props.value.get(),
        );
        if let Some(value) = props.surface.get() {
            it = it.surface(value);
        }
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        it = it.on_change(move |value| cx.emit(TabBarEvent::Change(value)));
        it.into_element()
    })
}

/// The props of [`TopBar`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct TopBarProps {
    /// Its title.
    pub title: Prop<SharedString>,
    /// What a screen reader calls its back action.
    pub back_label: Prop<Option<SharedString>>,
    /// What sits at its end.
    pub trailing: Prop<Option<Slot>>,
    /// What it is drawn on: its own opaque background, or glass.
    pub surface: Prop<Option<Surface>>,
}

/// The events of a [`TopBar`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum TopBarEvent {
    /// Its back action was pressed.
    Back,
}

/// The bar at the top of a screen: a title, a back action and a trailing action.
#[component]
pub fn TopBar(props: TopBarProps, cx: Scope<TopBarEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::TopBar::new(props.title.get());
        if let Some(value) = props.back_label.get() {
            it = it.back_label(value);
        }
        if let Some(value) = props.trailing.get() {
            it = it.trailing(value.element());
        }
        if let Some(value) = props.surface.get() {
            it = it.surface(value);
        }
        it = it.on_back(move || cx.emit(TopBarEvent::Back));
        it.into_element()
    })
}
