//! Native TSX bindings for Tier 4 components: [`AppShell`], [`AspectRatio`], [`Fab`],
//! [`FormWizard`], [`Lightbox`], [`Menubar`], [`NativeSelect`], [`PullToRefresh`],
//! [`ScrollArea`], [`SortableList`], [`Spoiler`], [`Stack`], [`SwipeableRow`], [`Toolbar`],
//! [`Tour`], and [`WheelPicker`].

use nsh_core::prelude::*;

use super::{IconName, slot};
use crate::components::buttons::ControlSize;
use crate::components::tier4 as c;

pub use c::{
    AppShellSizeClass, AspectRatioPreset, FabSize, FabTone, FormWizardStep, HapticKind,
    LightboxItem, MenubarItem, MenubarMenu, NativeSelectOption, ScrollOrientation, SizeClass,
    SortableListItem, StackAlign, StackGap, StackJustify, StackLayout, SwipeActionTone,
    ToolbarOrientation, TourStep, WheelOption,
};

/// A secondary speed-dial action inside [`Fab`].
#[derive(Debug, Clone, Default, PartialEq, Eq, JsObject)]
pub struct FabAction {
    /// Identifier reported by `onAction`.
    pub id: SharedString,
    /// Accessible label for the speed-dial action.
    pub label: SharedString,
    /// Optional icon name for the speed-dial action.
    pub icon: Option<IconName>,
}

impl From<FabAction> for c::FabAction {
    fn from(action: FabAction) -> Self {
        Self {
            id: action.id,
            label: action.label,
            icon: action.icon.map(|icon| icon.0),
        }
    }
}

/// A contextual action revealed by a [`SwipeableRow`].
#[derive(Debug, Clone, Default, PartialEq, Eq, JsObject)]
pub struct SwipeAction {
    /// Identifier reported by `onAction`.
    pub id: SharedString,
    /// Visible label for the swipe action.
    pub label: SharedString,
    /// An icon over the label.
    pub icon: Option<IconName>,
    /// Visual tone (`"accent"` or `"danger"`).
    #[prop(default)]
    pub tone: SwipeActionTone,
}

impl From<SwipeAction> for c::SwipeAction {
    fn from(action: SwipeAction) -> Self {
        Self {
            id: action.id,
            label: action.label,
            icon: action.icon.map(|icon| icon.0),
            tone: action.tone,
        }
    }
}

// ---------------------------------------------------------------------------
// AppShell
// ---------------------------------------------------------------------------

/// The props of [`AppShell`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct AppShellProps {
    /// The size class it shows, whatever its width is: `"auto"` unless set.
    pub size_class: Prop<Option<AppShellSizeClass>>,
    /// Optional application title rendered when no custom `topBar` is supplied.
    pub title: Prop<Option<SharedString>>,
    /// Optional top application bar slot.
    pub top_bar: Prop<Option<Slot>>,
    /// Optional persistent desktop sidebar slot.
    pub sidebar: Prop<Option<Slot>>,
    /// Optional compact navigation rail slot.
    pub navigation_rail: Prop<Option<Slot>>,
    /// Optional bottom tab bar slot.
    pub tab_bar: Prop<Option<Slot>>,
    /// Optional slide-over drawer slot.
    pub drawer: Prop<Option<Slot>>,
    /// Whether the slide-over drawer is open.
    pub drawer_open: Prop<Option<bool>>,
    /// Primary page content rendered inside the main region.
    pub children: Prop<Option<Slot>>,
}

/// The events of [`AppShell`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum AppShellEvent {
    /// Fired when the shell requests opening or closing its drawer.
    DrawerOpenChange(bool),
    /// Fired with the size class of its width, once it is laid out and then as it changes.
    SizeClassChange(SizeClass),
}

/// Adaptive application shell composing top bar, sidebar or navigation rail, tab bar, drawer,
/// and safe-area main content region.
#[component]
pub fn AppShell(props: AppShellProps, cx: Scope<AppShellEvent>) -> impl IntoElement {
    // Which parts there are, which what they hold does not change.
    let has = |part: Prop<Option<Slot>>| computed(move || part.get().is_some());
    let (top_bar, sidebar) = (has(props.top_bar), has(props.sidebar));
    let (rail, tab_bar) = (has(props.navigation_rail), has(props.tab_bar));
    let drawer = has(props.drawer);
    dynamic(move || {
        let mut it = c::AppShell::new()
            .size_class(move || props.size_class.get().unwrap_or_default())
            .drawer_open(move || props.drawer_open.get().unwrap_or_default())
            .child(slot(props.children));
        if let Some(value) = props.title.get() {
            it = it.title(value);
        }
        if top_bar.get() {
            it = it.top_bar(slot(props.top_bar));
        }
        if sidebar.get() {
            it = it.sidebar(move || slot(props.sidebar));
        }
        if rail.get() {
            it = it.navigation_rail(slot(props.navigation_rail));
        }
        if tab_bar.get() {
            it = it.tab_bar(slot(props.tab_bar));
        }
        if drawer.get() {
            it = it.drawer(move || slot(props.drawer));
        }
        it = it.on_drawer_open_change(move |open| cx.emit(AppShellEvent::DrawerOpenChange(open)));
        it = it.on_size_class_change(move |class| cx.emit(AppShellEvent::SizeClassChange(class)));
        it.into_element()
    })
}

// ---------------------------------------------------------------------------
// AspectRatio
// ---------------------------------------------------------------------------

/// The props of [`AspectRatio`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct AspectRatioProps {
    /// Semantic aspect ratio (`"1:1"`, `"4:3"`, `"16:9"`, `"21:9"`, or `"3:4"`).
    pub ratio: Prop<Option<AspectRatioPreset>>,
    /// Child media or layout content constrained to the ratio.
    pub children: Prop<Option<Slot>>,
}

/// Constrains child media or layout content to a semantic aspect ratio.
#[component]
pub fn AspectRatio(props: AspectRatioProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::AspectRatio::new();
        if let Some(value) = props.ratio.get() {
            it = it.ratio(value);
        }
        if let Some(value) = props.children.get() {
            it = it.child(value.element());
        }
        it.into_element()
    })
}

// ---------------------------------------------------------------------------
// Fab
// ---------------------------------------------------------------------------

/// The props of [`Fab`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct FabProps {
    /// Icon rendered inside the floating action button.
    pub icon: Prop<IconName>,
    /// Accessible name for the primary action.
    pub label: Prop<SharedString>,
    /// Floating action button size (`"md"` or `"lg"`).
    pub size: Prop<Option<FabSize>>,
    /// Floating action button tone (`"accent"` or `"neutral"`).
    pub tone: Prop<Option<FabTone>>,
    /// Optional speed-dial secondary actions.
    #[prop(default)]
    pub actions: Prop<Vec<FabAction>>,
    /// Whether the speed-dial action list is expanded.
    pub open: Prop<Option<bool>>,
}

/// The events of [`Fab`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum FabEvent {
    /// Fired when the primary floating action button is pressed.
    Press,
    /// Fired when the speed-dial menu toggles open or closed.
    OpenChange(bool),
    /// Fired when a speed-dial secondary action is selected, with its `id`.
    Action(SharedString),
}

/// Touch-oriented floating action button with optional speed-dial secondary actions.
#[component]
pub fn Fab(props: FabProps, cx: Scope<FabEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::Fab::new(props.icon.get().0, props.label.get());
        if let Some(value) = props.size.get() {
            it = it.size(value);
        }
        if let Some(value) = props.tone.get() {
            it = it.tone(value);
        }
        let actions: Vec<c::FabAction> = props.actions.get().into_iter().map(Into::into).collect();
        if !actions.is_empty() {
            it = it.actions(actions);
        }
        if let Some(value) = props.open.get() {
            it = it.open(value);
        }
        it = it.on_press(move || cx.emit(FabEvent::Press));
        it = it.on_open_change(move |open| cx.emit(FabEvent::OpenChange(open)));
        it = it.on_action(move |id| cx.emit(FabEvent::Action(id)));
        it.into_element()
    })
}

// ---------------------------------------------------------------------------
// FormWizard
// ---------------------------------------------------------------------------

/// The props of [`FormWizard`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct FormWizardProps {
    /// Accessible heading naming the wizard.
    pub label: Prop<SharedString>,
    /// Ordered steps displayed in the progress indicator.
    #[prop(default)]
    pub steps: Prop<Vec<FormWizardStep>>,
    /// Zero-based index of the active step.
    pub current_step: Prop<usize>,
    /// Whether the user can advance or complete the current step.
    pub can_advance: Prop<Option<bool>>,
    /// Custom label for the previous-step button.
    pub previous_label: Prop<Option<SharedString>>,
    /// Custom label for the next-step button.
    pub next_label: Prop<Option<SharedString>>,
    /// Custom label for the final completion button.
    pub complete_label: Prop<Option<SharedString>>,
    /// Optional summary text shown for review.
    pub summary: Prop<Option<SharedString>>,
    /// Active step form content.
    pub children: Prop<Option<Slot>>,
}

/// The events of [`FormWizard`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum FormWizardEvent {
    /// Fired when the user navigates to another step, with its zero-based index.
    StepChange(usize),
    /// Fired when the user completes the final step.
    Complete,
}

/// Multi-step guided form orchestrator composing step progress, validation-gated navigation,
/// and summary review.
#[component]
pub fn FormWizard(props: FormWizardProps, cx: Scope<FormWizardEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::FormWizard::new(props.label.get(), props.steps.get(), move || {
            props.current_step.get()
        })
        .can_advance(move || props.can_advance.get().unwrap_or(true))
        .child(slot(props.children));
        if let Some(value) = props.previous_label.get() {
            it = it.previous_label(value);
        }
        if let Some(value) = props.next_label.get() {
            it = it.next_label(value);
        }
        if let Some(value) = props.complete_label.get() {
            it = it.complete_label(value);
        }
        if let Some(value) = props.summary.get() {
            it = it.summary(value);
        }
        it = it.on_step_change(move |step| cx.emit(FormWizardEvent::StepChange(step)));
        it = it.on_complete(move || cx.emit(FormWizardEvent::Complete));
        it.into_element()
    })
}

// ---------------------------------------------------------------------------
// Lightbox
// ---------------------------------------------------------------------------

/// The props of [`Lightbox`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct LightboxProps {
    /// Whether the lightbox modal is open.
    pub open: Prop<bool>,
    /// Media items available in the viewer.
    #[prop(default)]
    pub items: Prop<Vec<LightboxItem>>,
    /// Zero-based index of the active media item.
    pub index: Prop<Option<usize>>,
    /// Custom label for the close button.
    pub close_label: Prop<Option<SharedString>>,
    /// Custom label for the previous-item button.
    pub previous_label: Prop<Option<SharedString>>,
    /// Custom label for the next-item button.
    pub next_label: Prop<Option<SharedString>>,
}

/// The events of [`Lightbox`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum LightboxEvent {
    /// Fired when the active item index changes.
    IndexChange(usize),
    /// Fired when the lightbox requests opening or closing.
    OpenChange(bool),
}

/// Full-screen media viewer modal with keyboard/swipe navigation, zoom toggle, and caption
/// display.
#[component]
pub fn Lightbox(props: LightboxProps, cx: Scope<LightboxEvent>) -> impl IntoElement {
    // Whether the app keeps the index, which its changes do not.
    let kept = computed(move || props.index.get().is_some());
    dynamic(move || {
        let mut it = c::Lightbox::new(move || props.open.get(), move || props.items.get());
        if kept.get() {
            it = it.index(move || props.index.get().unwrap_or_default());
        }
        if let Some(value) = props.close_label.get() {
            it = it.close_label(value);
        }
        if let Some(value) = props.previous_label.get() {
            it = it.previous_label(value);
        }
        if let Some(value) = props.next_label.get() {
            it = it.next_label(value);
        }
        it = it.on_index_change(move |idx| cx.emit(LightboxEvent::IndexChange(idx)));
        it = it.on_open_change(move |open| cx.emit(LightboxEvent::OpenChange(open)));
        it.into_element()
    })
}

// ---------------------------------------------------------------------------
// Menubar
// ---------------------------------------------------------------------------

/// The props of [`Menubar`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct MenubarProps {
    /// Accessible name for the menu bar.
    pub label: Prop<SharedString>,
    /// Top-level menus and their items.
    #[prop(default)]
    pub menus: Prop<Vec<MenubarMenu>>,
}

/// The events of [`Menubar`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum MenubarEvent {
    /// Fired when a menu item is selected, with its `id`.
    Select(SharedString),
}

/// Pointer-oriented horizontal desktop menu bar with top-level menus, keyboard navigation, and
/// nested items.
#[component]
pub fn Menubar(props: MenubarProps, cx: Scope<MenubarEvent>) -> impl IntoElement {
    dynamic(move || {
        c::Menubar::new(props.label.get(), props.menus.get())
            .on_select(move |id| cx.emit(MenubarEvent::Select(id)))
            .into_element()
    })
}

// ---------------------------------------------------------------------------
// NativeSelect
// ---------------------------------------------------------------------------

/// The props of [`NativeSelect`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct NativeSelectProps {
    /// Visible and accessible label for the select control.
    pub label: Prop<SharedString>,
    /// Selectable options.
    #[prop(default)]
    pub options: Prop<Vec<NativeSelectOption>>,
    /// Currently selected option value.
    pub value: Prop<Option<SharedString>>,
    /// Placeholder text shown when no value is selected.
    pub placeholder: Prop<Option<SharedString>>,
    /// Control size (`"sm"`, `"md"`, or `"lg"`).
    pub size: Prop<Option<ControlSize>>,
    /// Whether the control is disabled.
    pub disabled: Prop<Option<bool>>,
    /// Optional validation error message.
    pub error: Prop<Option<SharedString>>,
}

/// The events of [`NativeSelect`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum NativeSelectEvent {
    /// Fired when the user chooses an option, with its `value`.
    Change(SharedString),
}

/// Lightweight single-choice dropdown backed by the platform's native select or picker control.
#[component]
pub fn NativeSelect(props: NativeSelectProps, cx: Scope<NativeSelectEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::NativeSelect::new(props.label.get(), props.options.get());
        if let Some(value) = props.value.get() {
            it = it.value(value);
        }
        if let Some(value) = props.placeholder.get() {
            it = it.placeholder(value);
        }
        if let Some(value) = props.size.get() {
            it = it.size(value);
        }
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        if let Some(value) = props.error.get() {
            it = it.error(value);
        }
        it = it.on_change(move |value| cx.emit(NativeSelectEvent::Change(value)));
        it.into_element()
    })
}

// ---------------------------------------------------------------------------
// PullToRefresh
// ---------------------------------------------------------------------------

/// The props of [`PullToRefresh`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct PullToRefreshProps {
    /// Whether a refresh is currently in progress.
    pub refreshing: Prop<bool>,
    /// Custom accessible label for the refresh indicator/action.
    pub label: Prop<Option<SharedString>>,
    /// Refreshable content.
    pub children: Prop<Option<Slot>>,
}

/// The events of [`PullToRefresh`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum PullToRefreshEvent {
    /// Fired when the user triggers a refresh.
    Refresh,
}

/// A scroll view that refreshes when its content is pulled down from its top.
#[component]
pub fn PullToRefresh(props: PullToRefreshProps, cx: Scope<PullToRefreshEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::PullToRefresh::new(move || props.refreshing.get())
            .child(slot(props.children))
            .on_refresh(move || cx.emit(PullToRefreshEvent::Refresh));
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        it.into_element()
    })
}

// ---------------------------------------------------------------------------
// ScrollArea
// ---------------------------------------------------------------------------

/// The props of [`ScrollArea`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct ScrollAreaProps {
    /// Accessible name for the scrollable region.
    pub label: Prop<SharedString>,
    /// Scroll axis (`"vertical"`, `"horizontal"`, or `"both"`).
    pub orientation: Prop<Option<ScrollOrientation>>,
    /// Whether to emphasize scrollable edges.
    pub fade_edges: Prop<Option<bool>>,
    /// Optional maximum height in logical pixels.
    pub max_height: Prop<Option<f32>>,
    /// Scrollable content.
    pub children: Prop<Option<Slot>>,
}

/// Pointer-oriented styled scroll container with custom scrollbars and optional edge fades.
#[component]
pub fn ScrollArea(props: ScrollAreaProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::ScrollArea::new(props.label.get());
        if let Some(value) = props.orientation.get() {
            it = it.orientation(value);
        }
        if let Some(value) = props.fade_edges.get() {
            it = it.fade_edges(value);
        }
        if let Some(value) = props.max_height.get() {
            it = it.max_height(value);
        }
        if let Some(value) = props.children.get() {
            it = it.child(value.element());
        }
        it.into_element()
    })
}

// ---------------------------------------------------------------------------
// SortableList
// ---------------------------------------------------------------------------

/// The props of [`SortableList`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct SortableListProps {
    /// Accessible name for the reorderable list.
    pub label: Prop<SharedString>,
    /// Ordered items displayed in the list.
    #[prop(default)]
    pub items: Prop<Vec<SortableListItem>>,
    /// Whether reordering controls are disabled.
    pub disabled: Prop<Option<bool>>,
    /// Custom label for the move-up action.
    pub move_up_label: Prop<Option<SharedString>>,
    /// Custom label for the move-down action.
    pub move_down_label: Prop<Option<SharedString>>,
}

/// The events of [`SortableList`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum SortableListEvent {
    /// Fired when items are reordered, with the updated list of item `id`s.
    Reorder(Vec<SharedString>),
}

/// Reorderable list supporting drag handles and accessible keyboard/button move-up and
/// move-down controls.
#[component]
pub fn SortableList(props: SortableListProps, cx: Scope<SortableListEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::SortableList::new(props.label.get(), move || props.items.get());
        if let Some(value) = props.disabled.get() {
            it = it.disabled(value);
        }
        if let Some(value) = props.move_up_label.get() {
            it = it.move_up_label(value);
        }
        if let Some(value) = props.move_down_label.get() {
            it = it.move_down_label(value);
        }
        it = it.on_reorder(move |ids| cx.emit(SortableListEvent::Reorder(ids)));
        it.into_element()
    })
}

// ---------------------------------------------------------------------------
// Spoiler
// ---------------------------------------------------------------------------

/// The props of [`Spoiler`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct SpoilerProps {
    /// Accessible name for the expandable content region.
    pub label: Prop<SharedString>,
    /// Maximum visible lines when collapsed.
    pub max_lines: Prop<Option<u32>>,
    /// Controlled expanded state.
    pub expanded: Prop<Option<bool>>,
    /// Initial expanded state when uncontrolled.
    pub default_expanded: Prop<Option<bool>>,
    /// Custom label for the expand action.
    pub expand_label: Prop<Option<SharedString>>,
    /// Custom label for the collapse action.
    pub collapse_label: Prop<Option<SharedString>>,
    /// Truncated content rendered inside the spoiler.
    pub children: Prop<Option<Slot>>,
}

/// The events of [`Spoiler`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum SpoilerEvent {
    /// Fired when the expanded state toggles.
    ExpandedChange(bool),
}

/// Truncates long prose or structured content with an expandable Show more / Show less toggle.
#[component]
pub fn Spoiler(props: SpoilerProps, cx: Scope<SpoilerEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::Spoiler::new(props.label.get());
        if let Some(value) = props.max_lines.get() {
            it = it.max_lines(value);
        }
        if let Some(value) = props.expanded.get() {
            it = it.expanded(value);
        }
        if let Some(value) = props.default_expanded.get() {
            it = it.default_expanded(value);
        }
        if let Some(value) = props.expand_label.get() {
            it = it.expand_label(value);
        }
        if let Some(value) = props.collapse_label.get() {
            it = it.collapse_label(value);
        }
        if let Some(value) = props.children.get() {
            it = it.child(value.element());
        }
        it = it.on_expanded_change(move |open| cx.emit(SpoilerEvent::ExpandedChange(open)));
        it.into_element()
    })
}

// ---------------------------------------------------------------------------
// Stack
// ---------------------------------------------------------------------------

/// The props of [`Stack`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct StackProps {
    /// Axis orientation (`"vertical"` or `"horizontal"`).
    pub layout: Prop<Option<StackLayout>>,
    /// Tokenized spacing between children (`"none"`, `"xs"`, `"sm"`, `"md"`, `"lg"`, `"xl"`).
    pub gap: Prop<Option<StackGap>>,
    /// Cross-axis alignment (`"start"`, `"center"`, `"end"`, `"stretch"`).
    pub align: Prop<Option<StackAlign>>,
    /// Main-axis distribution (`"start"`, `"center"`, `"end"`, `"between"`).
    pub justify: Prop<Option<StackJustify>>,
    /// Whether children may wrap onto multiple lines.
    pub wrap: Prop<Option<bool>>,
    /// Child elements arranged by the stack.
    pub children: Prop<Option<Slot>>,
}

/// Tokenized flex layout primitive arranging children vertically or horizontally with semantic
/// gap, alignment, and wrap options.
#[component]
pub fn Stack(props: StackProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::Stack::new();
        if let Some(value) = props.layout.get() {
            it = it.layout(value);
        }
        if let Some(value) = props.gap.get() {
            it = it.gap(value);
        }
        if let Some(value) = props.align.get() {
            it = it.align(value);
        }
        if let Some(value) = props.justify.get() {
            it = it.justify(value);
        }
        if let Some(value) = props.wrap.get() {
            it = it.wrap(value);
        }
        if let Some(value) = props.children.get() {
            it = it.child(value.element());
        }
        it.into_element()
    })
}

// ---------------------------------------------------------------------------
// SwipeableRow
// ---------------------------------------------------------------------------

/// The props of [`SwipeableRow`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct SwipeableRowProps {
    /// Accessible name for the swipeable row.
    pub label: Prop<SharedString>,
    /// Actions revealed on the leading edge.
    #[prop(default)]
    pub leading_actions: Prop<Vec<SwipeAction>>,
    /// Actions revealed on the trailing edge.
    #[prop(default)]
    pub trailing_actions: Prop<Vec<SwipeAction>>,
    /// Primary row content.
    pub children: Prop<Option<Slot>>,
}

/// The events of [`SwipeableRow`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum SwipeableRowEvent {
    /// Fired when a leading or trailing swipe action is triggered, with its `id`.
    Action(SharedString),
}

/// Touch-oriented list row revealing contextual leading and trailing swipe actions.
#[component]
pub fn SwipeableRow(props: SwipeableRowProps, cx: Scope<SwipeableRowEvent>) -> impl IntoElement {
    dynamic(move || {
        c::SwipeableRow::new(props.label.get())
            .leading_actions(props.leading_actions.get().into_iter().map(Into::into))
            .trailing_actions(props.trailing_actions.get().into_iter().map(Into::into))
            .child(slot(props.children))
            .on_action(move |id| cx.emit(SwipeableRowEvent::Action(id)))
            .into_element()
    })
}

// ---------------------------------------------------------------------------
// Toolbar
// ---------------------------------------------------------------------------

/// The props of [`Toolbar`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct ToolbarProps {
    /// Accessible name for the toolbar.
    pub label: Prop<SharedString>,
    /// Layout orientation (`"horizontal"` or `"vertical"`).
    pub orientation: Prop<Option<ToolbarOrientation>>,
    /// Action controls arranged inside the toolbar.
    pub children: Prop<Option<Slot>>,
}

/// Pointer-oriented horizontal or vertical action toolbar with roving keyboard focus.
#[component]
pub fn Toolbar(props: ToolbarProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::Toolbar::new(props.label.get());
        if let Some(value) = props.orientation.get() {
            it = it.orientation(value);
        }
        if let Some(value) = props.children.get() {
            it = it.child(value.element());
        }
        it.into_element()
    })
}

// ---------------------------------------------------------------------------
// Tour
// ---------------------------------------------------------------------------

/// The props of [`Tour`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct TourProps {
    /// Whether the guided tour overlay is open.
    pub open: Prop<bool>,
    /// Ordered walkthrough steps.
    #[prop(default)]
    pub steps: Prop<Vec<TourStep>>,
    /// Zero-based index of the active step.
    pub current_step: Prop<Option<usize>>,
    /// Custom label for the skip action.
    pub skip_label: Prop<Option<SharedString>>,
    /// Custom label for the previous-step action.
    pub previous_label: Prop<Option<SharedString>>,
    /// Custom label for the next-step action.
    pub next_label: Prop<Option<SharedString>>,
    /// Custom label for the final finish action.
    pub finish_label: Prop<Option<SharedString>>,
}

/// The events of [`Tour`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum TourEvent {
    /// Fired when the active step index changes.
    StepChange(usize),
    /// Fired when the tour requests opening or closing.
    OpenChange(bool),
    /// Fired when the user finishes the final step.
    Complete,
}

/// Guided multi-step feature walkthrough displaying coachmark steps with progress, Skip, Back,
/// Next, and Finish controls.
#[component]
pub fn Tour(props: TourProps, cx: Scope<TourEvent>) -> impl IntoElement {
    // Whether the app keeps the step, which its changes do not.
    let kept = computed(move || props.current_step.get().is_some());
    dynamic(move || {
        let mut it = c::Tour::new(move || props.open.get(), move || props.steps.get());
        if kept.get() {
            it = it.current_step(move || props.current_step.get().unwrap_or_default());
        }
        if let Some(value) = props.skip_label.get() {
            it = it.skip_label(value);
        }
        if let Some(value) = props.previous_label.get() {
            it = it.previous_label(value);
        }
        if let Some(value) = props.next_label.get() {
            it = it.next_label(value);
        }
        if let Some(value) = props.finish_label.get() {
            it = it.finish_label(value);
        }
        it = it.on_step_change(move |step| cx.emit(TourEvent::StepChange(step)));
        it = it.on_open_change(move |open| cx.emit(TourEvent::OpenChange(open)));
        it = it.on_complete(move || cx.emit(TourEvent::Complete));
        it.into_element()
    })
}

/// The props of [`TourTarget`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct TourTargetProps {
    /// The name the steps of a tour call it by, in their `target`.
    pub name: Prop<SharedString>,
    /// The part of the screen a step is about.
    pub children: Prop<Option<Slot>>,
}

/// Names a part of the screen for the steps of a [`Tour`] whose `target` is its name.
#[component]
pub fn TourTarget(props: TourTargetProps) -> impl IntoElement {
    c::tour_target(move || props.name.get(), slot(props.children))
}

// ---------------------------------------------------------------------------
// WheelPicker
// ---------------------------------------------------------------------------

/// The props of [`WheelPicker`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct WheelPickerProps {
    /// Visible and accessible label for the wheel picker.
    pub label: Prop<SharedString>,
    /// Ordered list of selectable options.
    #[prop(default)]
    pub options: Prop<Vec<WheelOption>>,
    /// Currently selected option value.
    pub value: Prop<SharedString>,
    /// Whether the picker is disabled.
    pub disabled: Prop<Option<bool>>,
}

/// The events of [`WheelPicker`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum WheelPickerEvent {
    /// Fired when the selected value changes.
    Change(SharedString),
}

/// A wheel that turns under the finger and comes to rest on one of an ordered list of options.
#[component]
pub fn WheelPicker(props: WheelPickerProps, cx: Scope<WheelPickerEvent>) -> impl IntoElement {
    dynamic(move || {
        c::WheelPicker::new(props.label.get(), props.options.get(), move || {
            props.value.get()
        })
        .disabled(props.disabled.get().unwrap_or_default())
        .on_change(move |val| cx.emit(WheelPickerEvent::Change(val)))
        .into_element()
    })
}
