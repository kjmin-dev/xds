//! Accessibility helpers for properties GPUI's builder API does not expose directly, plus
//! deterministic frame-scoped element IDs for components that take no caller-supplied ID.

use std::collections::{HashMap, HashSet};
use std::panic::Location;

use gpui_kit::{
    AnyElement, AnyWindowHandle, App, Bounds, Div, Element, ElementId, Global, GlobalElementId,
    InspectorElementId, InteractiveElement as _, IntoElement, LayoutId, ParentElement as _, Pixels,
    Role, SharedString, Stateful, StatefulInteractiveElement as _, StyleRefinement, Styled, Window,
    accesskit,
};

/// AccessKit properties written onto an element's accessibility node when GPUI's own element
/// methods have no setter for them.
#[derive(Debug, Clone, Default)]
pub(crate) struct NodeFlags {
    pub(crate) disabled: bool,
    pub(crate) multiselectable: bool,
    pub(crate) live: Option<accesskit::Live>,
    pub(crate) current: Option<accesskit::AriaCurrent>,
    /// The order of the rows, on the header of the column a table is sorted by.
    pub(crate) sort: Option<accesskit::SortDirection>,
    pub(crate) invalid: bool,
    pub(crate) has_popup: Option<accesskit::HasPopup>,
    pub(crate) expanded: Option<bool>,
    pub(crate) modal: bool,
    pub(crate) busy: bool,
    pub(crate) column_span: Option<usize>,
    /// Label override for elements (such as `TooltipPopup`) that do not expose `.aria_label()`.
    pub(crate) label: Option<SharedString>,
    /// Value override for elements whose AccessKit node needs an explicit value (for example,
    /// macOS live-region announcements read `node.value()`).
    pub(crate) value: Option<SharedString>,
}

/// An element with [`NodeFlags`] written onto its node. It adds no layout node, focus stop or
/// node of its own.
pub(crate) struct Flagged<E> {
    inner: E,
    flags: NodeFlags,
}

pub(crate) const fn a11y_flags<E: Element>(inner: E, flags: NodeFlags) -> Flagged<E> {
    Flagged { inner, flags }
}

pub(crate) fn a11y_disabled<E: Element>(inner: E, disabled: bool) -> Flagged<E> {
    a11y_flags(
        inner,
        NodeFlags {
            disabled,
            ..NodeFlags::default()
        },
    )
}

pub(crate) fn a11y_live<E: Element>(inner: E, live: accesskit::Live) -> Flagged<E> {
    a11y_flags(
        inner,
        NodeFlags {
            live: Some(live),
            ..NodeFlags::default()
        },
    )
}

impl<E: Element> IntoElement for Flagged<E> {
    type Element = Self;

    fn into_element(self) -> Self {
        self
    }
}

impl<E: Element + Styled> Styled for Flagged<E> {
    fn style(&mut self) -> &mut StyleRefinement {
        self.inner.style()
    }
}

impl<E: Element> Element for Flagged<E> {
    type RequestLayoutState = E::RequestLayoutState;
    type PrepaintState = E::PrepaintState;

    fn id(&self) -> Option<ElementId> {
        self.inner.id()
    }

    fn source_location(&self) -> Option<&'static Location<'static>> {
        self.inner.source_location()
    }

    fn request_layout(
        &mut self,
        id: Option<&GlobalElementId>,
        inspector: Option<&InspectorElementId>,
        window: &mut Window,
        cx: &mut App,
    ) -> (LayoutId, Self::RequestLayoutState) {
        self.inner.request_layout(id, inspector, window, cx)
    }

    fn prepaint(
        &mut self,
        id: Option<&GlobalElementId>,
        inspector: Option<&InspectorElementId>,
        bounds: Bounds<Pixels>,
        layout: &mut Self::RequestLayoutState,
        window: &mut Window,
        cx: &mut App,
    ) -> Self::PrepaintState {
        self.inner
            .prepaint(id, inspector, bounds, layout, window, cx)
    }

    fn paint(
        &mut self,
        id: Option<&GlobalElementId>,
        inspector: Option<&InspectorElementId>,
        bounds: Bounds<Pixels>,
        layout: &mut Self::RequestLayoutState,
        prepaint: &mut Self::PrepaintState,
        window: &mut Window,
        cx: &mut App,
    ) {
        self.inner
            .paint(id, inspector, bounds, layout, prepaint, window, cx);
    }

    fn a11y_role(&self) -> Option<Role> {
        self.inner.a11y_role()
    }

    fn write_a11y_info(&self, node: &mut accesskit::Node) {
        self.inner.write_a11y_info(node);
        if self.flags.disabled {
            node.set_disabled();
        }
        if self.flags.multiselectable {
            node.set_multiselectable();
        }
        if let Some(live) = self.flags.live {
            node.set_live(live);
        }
        if let Some(current) = self.flags.current {
            node.set_aria_current(current);
        }
        if let Some(sort) = self.flags.sort {
            node.set_sort_direction(sort);
        }
        if self.flags.invalid {
            node.set_invalid(accesskit::Invalid::True);
        }
        if let Some(popup) = self.flags.has_popup {
            node.set_has_popup(popup);
        }
        if let Some(expanded) = self.flags.expanded {
            node.set_expanded(expanded);
        }
        if self.flags.modal {
            node.set_modal();
        }
        if self.flags.busy {
            node.set_busy();
        }
        if let Some(span) = self.flags.column_span {
            node.set_column_span(span);
        }
        if let Some(label) = &self.flags.label {
            node.set_label(label.as_ref());
        }
        if let Some(value) = &self.flags.value {
            node.set_value(value.as_ref());
        }
    }

    fn a11y_synthetic_children(
        &mut self,
        prepaint: &mut Self::PrepaintState,
        builder: &mut gpui_kit::A11ySubtreeBuilder,
    ) {
        self.inner.a11y_synthetic_children(prepaint, builder);
    }
}

/// `line` holding `text`, which assistive technology reads: GPUI keeps the text of a plain `div`
/// to itself. The text is the node's value too, which is what macOS says of a live region.
pub(crate) fn readable(
    id: impl Into<ElementId>,
    text: impl Into<SharedString>,
    line: Div,
) -> Stateful<Div> {
    let text = text.into();
    line.id(id)
        .role(Role::Label)
        .aria_label(text.clone())
        .aria_value(text.clone())
        .child(text)
}

/// Counts occurrences of each caller source location within the current draw pass of a window so
/// repeated components in a loop receive distinct, frame-stable AccessKit node IDs.
#[derive(Default)]
struct FrameCallerIds {
    counts: HashMap<(AnyWindowHandle, &'static Location<'static>), usize>,
    scheduled: HashSet<AnyWindowHandle>,
}

impl Global for FrameCallerIds {}

/// Returns a deterministic [`ElementId`] unique within the current frame for `caller`.
///
/// Using `cx.defer` resets the per-window counters at the end of the current draw pass without
/// scheduling another animation frame, so stable call sites keep index `0` and loop iterations keep
/// `0, 1, 2, …` across frames without colliding on AccessKit `NodeId`.
pub(crate) fn caller_id(
    caller: &'static Location<'static>,
    window: &Window,
    cx: &mut App,
) -> ElementId {
    let handle = window.window_handle();
    let (index, schedule) = {
        let state = cx.default_global::<FrameCallerIds>();
        let count = state.counts.entry((handle, caller)).or_insert(0);
        let index = *count;
        *count += 1;
        let schedule = state.scheduled.insert(handle);
        (index, schedule)
    };
    if schedule {
        cx.defer(move |cx| {
            if cx.has_global::<FrameCallerIds>() {
                let state = cx.global_mut::<FrameCallerIds>();
                state
                    .counts
                    .retain(|(window_id, _), _| *window_id != handle);
                state.scheduled.remove(&handle);
            }
        });
    }
    (ElementId::CodeLocation(*caller), index.to_string()).into()
}

/// Collects text rendered inside a pressable [`Card`](crate::Card) so its `Role::Button` node
/// receives an accessible name without requiring callers to pass a separate label prop.
#[derive(Default)]
struct LabelCollector(Option<Vec<SharedString>>);

impl Global for LabelCollector {}

/// Records `text` for the enclosing pressable card if one is currently laying out its children,
/// returning `true` when the text was absorbed into the card's button label.
pub(crate) fn collect_card_text(text: &SharedString, cx: &mut App) -> bool {
    if !cx.has_global::<LabelCollector>() {
        return false;
    }
    let Some(parts) = cx.global_mut::<LabelCollector>().0.as_mut() else {
        return false;
    };
    if !text.is_empty() {
        parts.push(text.clone());
    }
    true
}

/// Wraps a pressable element so that any [`crate::Text`] children rendered during its layout
/// contribute their text to its AccessKit label when the element has no label of its own.
pub(crate) struct LabelledFromText<E> {
    inner: E,
    label: Option<SharedString>,
}

pub(crate) const fn labelled_from_text<E: Element>(inner: E) -> LabelledFromText<E> {
    LabelledFromText { inner, label: None }
}

impl<E: Element> IntoElement for LabelledFromText<E> {
    type Element = Self;

    fn into_element(self) -> Self {
        self
    }
}

impl<E: Element> Element for LabelledFromText<E> {
    type RequestLayoutState = E::RequestLayoutState;
    type PrepaintState = E::PrepaintState;

    fn id(&self) -> Option<ElementId> {
        self.inner.id()
    }

    fn source_location(&self) -> Option<&'static Location<'static>> {
        self.inner.source_location()
    }

    fn request_layout(
        &mut self,
        id: Option<&GlobalElementId>,
        inspector: Option<&InspectorElementId>,
        window: &mut Window,
        cx: &mut App,
    ) -> (LayoutId, Self::RequestLayoutState) {
        let outer = cx.default_global::<LabelCollector>().0.replace(Vec::new());
        let layout = self.inner.request_layout(id, inspector, window, cx);
        let collected = cx
            .global_mut::<LabelCollector>()
            .0
            .take()
            .unwrap_or_default();
        cx.global_mut::<LabelCollector>().0 = outer;
        if !collected.is_empty() {
            self.label = Some(
                collected
                    .iter()
                    .map(SharedString::as_ref)
                    .collect::<Vec<_>>()
                    .join(", ")
                    .into(),
            );
        }
        layout
    }

    fn prepaint(
        &mut self,
        id: Option<&GlobalElementId>,
        inspector: Option<&InspectorElementId>,
        bounds: Bounds<Pixels>,
        layout: &mut Self::RequestLayoutState,
        window: &mut Window,
        cx: &mut App,
    ) -> Self::PrepaintState {
        self.inner
            .prepaint(id, inspector, bounds, layout, window, cx)
    }

    fn paint(
        &mut self,
        id: Option<&GlobalElementId>,
        inspector: Option<&InspectorElementId>,
        bounds: Bounds<Pixels>,
        layout: &mut Self::RequestLayoutState,
        prepaint: &mut Self::PrepaintState,
        window: &mut Window,
        cx: &mut App,
    ) {
        self.inner
            .paint(id, inspector, bounds, layout, prepaint, window, cx);
    }

    fn a11y_role(&self) -> Option<Role> {
        self.inner.a11y_role()
    }

    fn write_a11y_info(&self, node: &mut accesskit::Node) {
        self.inner.write_a11y_info(node);
        if node.label().is_none()
            && let Some(label) = &self.label
        {
            node.set_label(label.as_ref());
        }
    }

    fn a11y_synthetic_children(
        &mut self,
        prepaint: &mut Self::PrepaintState,
        builder: &mut gpui_kit::A11ySubtreeBuilder,
    ) {
        self.inner.a11y_synthetic_children(prepaint, builder);
    }
}

/// Expanded and popup metadata forwarded from an overlay trigger wrapper (`Menu`, `Popover`) to
/// the focusable trigger control (`Button`, `IconButton`) inside it so screen readers announce
/// `expanded`/`has_popup` on the focused button itself rather than an outer group.
#[derive(Debug, Clone, Copy)]
pub(crate) struct TriggerA11y {
    pub(crate) expanded: bool,
    pub(crate) has_popup: accesskit::HasPopup,
}

#[derive(Default)]
struct PendingTriggerA11y(Option<TriggerA11y>);

impl Global for PendingTriggerA11y {}

/// Takes the enclosing overlay trigger's accessibility metadata once, for the trigger control
/// currently being rendered.
pub(crate) fn take_trigger_a11y(cx: &mut App) -> Option<TriggerA11y> {
    cx.try_global::<PendingTriggerA11y>()?;
    cx.global_mut::<PendingTriggerA11y>().0.take()
}

/// Provides [`TriggerA11y`] while laying out `child`. If `child` does not consume it (e.g. a
/// caller-supplied custom trigger instead of `Button`/`IconButton`), this element falls back to
/// exposing `Role::Group` with the label, `expanded`, and `has_popup` itself.
pub(crate) struct TriggerA11yScope {
    info: TriggerA11y,
    label: SharedString,
    child: AnyElement,
    consumed: bool,
}

pub(crate) const fn trigger_a11y(
    label: SharedString,
    expanded: bool,
    has_popup: accesskit::HasPopup,
    child: AnyElement,
) -> TriggerA11yScope {
    TriggerA11yScope {
        info: TriggerA11y {
            expanded,
            has_popup,
        },
        label,
        child,
        consumed: false,
    }
}

impl IntoElement for TriggerA11yScope {
    type Element = Self;

    fn into_element(self) -> Self {
        self
    }
}

impl Element for TriggerA11yScope {
    type RequestLayoutState = ();
    type PrepaintState = ();

    fn id(&self) -> Option<ElementId> {
        None
    }

    fn source_location(&self) -> Option<&'static Location<'static>> {
        None
    }

    fn request_layout(
        &mut self,
        _: Option<&GlobalElementId>,
        _: Option<&InspectorElementId>,
        window: &mut Window,
        cx: &mut App,
    ) -> (LayoutId, ()) {
        let outer = cx
            .default_global::<PendingTriggerA11y>()
            .0
            .replace(self.info);
        let layout = self.child.request_layout(window, cx);
        self.consumed = cx.global_mut::<PendingTriggerA11y>().0.take().is_none();
        cx.global_mut::<PendingTriggerA11y>().0 = outer;
        (layout, ())
    }

    fn prepaint(
        &mut self,
        _: Option<&GlobalElementId>,
        _: Option<&InspectorElementId>,
        _: Bounds<Pixels>,
        (): &mut (),
        window: &mut Window,
        cx: &mut App,
    ) {
        self.child.prepaint(window, cx);
    }

    fn paint(
        &mut self,
        _: Option<&GlobalElementId>,
        _: Option<&InspectorElementId>,
        _: Bounds<Pixels>,
        (): &mut (),
        (): &mut (),
        window: &mut Window,
        cx: &mut App,
    ) {
        self.child.paint(window, cx);
    }

    fn a11y_role(&self) -> Option<Role> {
        (!self.consumed).then_some(Role::Group)
    }

    fn write_a11y_info(&self, node: &mut accesskit::Node) {
        if !self.consumed {
            node.set_label(self.label.as_ref());
            node.set_expanded(self.info.expanded);
            node.set_has_popup(self.info.has_popup);
        }
    }
}
