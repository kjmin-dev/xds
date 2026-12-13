use nsh_core::prelude::*;

use super::{Surface, held, place};
use crate::components::sheet as c;

/// The props of [`BottomSheet`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct BottomSheetProps {
    /// Whether it shows. The app keeps it, and closes it when the component asks.
    #[prop(default)]
    pub open: Prop<bool>,
    /// Its title.
    pub title: Prop<Option<SharedString>>,
    /// What it holds.
    #[prop(lazy)]
    pub children: Prop<Children>,
    /// What it is drawn on: its own opaque background, or glass.
    pub surface: Prop<Option<Surface>>,
    /// What a screen reader calls its close action.
    pub close_label: Prop<Option<SharedString>>,
}

/// The events of a [`BottomSheet`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum BottomSheetEvent {
    /// It asks to be closed: the app sets `open` to false.
    Close,
}

/// A panel that slides up over the screen for a short task or a set of choices.
#[component]
pub fn BottomSheet(props: BottomSheetProps, cx: Scope<BottomSheetEvent>) -> impl IntoElement {
    let children = held(props.children);
    dynamic(move || {
        let mut it = c::BottomSheet::new();
        it = it.open(move || props.open.get());
        if let Some(value) = props.title.get() {
            it = it.title(value);
        }
        it = it.child(place(&children));
        if let Some(value) = props.surface.get() {
            it = it.surface(value);
        }
        if let Some(value) = props.close_label.get() {
            it = it.close_label(value);
        }
        it = it.on_close(move || cx.emit(BottomSheetEvent::Close));
        it.into_element()
    })
}
