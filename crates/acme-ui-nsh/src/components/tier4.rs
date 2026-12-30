//! Tier 4 application shell, layout, media, navigation, and touch-first primitives:
//! [`AppShell`], [`AspectRatio`], [`Fab`], [`FormWizard`], [`Lightbox`], [`Menubar`],
//! [`NativeSelect`], [`PullToRefresh`], [`ScrollArea`], [`SortableList`], [`Spoiler`],
//! [`Stack`], [`SwipeableRow`], [`Toolbar`], [`Tour`], and [`WheelPicker`],
//! plus semantic [`HapticKind`] / [`trigger_haptic`].

use std::rc::Rc;

use acme_tokens as tokens;
use nsh_core::element::StyleRefinement;
use nsh_core::prelude::*;

use crate::a11y::{Said, apply_style, styled_root};
use crate::components::buttons::{ButtonVariant, ControlSize, button};
use crate::components::media::{IconSize, icon};
use crate::components::tier3::Items;
use crate::defaults::defaults;
use crate::labels::labels;
use crate::theme::{Input, TypographyExt as _, input, sizes, theme, token_color};

// keep-sorted start
mod layer;
mod lightbox;
mod menubar;
mod pull;
mod scroll_area;
mod shell;
mod sortable;
mod swipe;
mod toolbar;
mod tour;
mod wheel;
mod wizard;
// keep-sorted end

pub(crate) use layer::focus_in;
pub use tour::tour_target;

// ---------------------------------------------------------------------------
// HapticFeedback helper
// ---------------------------------------------------------------------------

/// Semantic haptic feedback categories for touch interactions.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PropEnum)]
pub enum HapticKind {
    /// Light selection tick (e.g., wheel picker step, reorder).
    Selection,
    /// Light impact feedback (e.g., FAB press, swipe action trigger).
    ImpactLight,
    /// Success notification feedback (e.g., pull-to-refresh or wizard completion).
    NotificationSuccess,
}

impl HapticKind {
    const fn feedback(self) -> Haptic {
        match self {
            Self::Selection => Haptic::Selection,
            Self::ImpactLight => Haptic::Impact(HapticImpact::Light),
            Self::NotificationSuccess => Haptic::Notification(HapticNotification::Success),
        }
    }
}

/// Plays the device's own feedback for `kind`, where a finger is there to feel it. A device
/// that has none, or whose user turned it off, stays still.
pub fn trigger_haptic(kind: HapticKind) {
    if input() == Input::Touch {
        haptic(kind.feedback());
    }
}

// ---------------------------------------------------------------------------
// AppShell
// ---------------------------------------------------------------------------

/// How much room an [`AppShell`] has across, by its own width and not its window's.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PropEnum)]
pub enum SizeClass {
    /// Under 600 points: the tab bar.
    Compact,
    /// Under 840 points: the navigation rail.
    Medium,
    /// The sidebar.
    Expanded,
}

impl SizeClass {
    fn of(width: f32) -> Self {
        if width < 600.0 {
            Self::Compact
        } else if width < 840.0 {
            Self::Medium
        } else {
            Self::Expanded
        }
    }
}

/// The size class an [`AppShell`] shows: one the app fixes, or the one of its width.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum AppShellSizeClass {
    #[default]
    Auto,
    Compact,
    Medium,
    Expanded,
}

nsh_core::static_reactive!(AppShellSizeClass: AppShellSizeClass);

impl AppShellSizeClass {
    const fn fixed(self) -> Option<SizeClass> {
        match self {
            Self::Auto => None,
            Self::Compact => Some(SizeClass::Compact),
            Self::Medium => Some(SizeClass::Medium),
            Self::Expanded => Some(SizeClass::Expanded),
        }
    }
}

/// What draws a part that is not always there.
type Part = Rc<dyn Fn() -> AnyElement>;

/// Adaptive application shell composing top bar, sidebar or navigation rail, tab bar, drawer,
/// and safe-area main content region.
pub struct AppShell {
    size_class: Reactive<AppShellSizeClass>,
    on_size_class_change: Option<Rc<dyn Fn(SizeClass)>>,
    title: Option<SharedString>,
    top_bar: Option<AnyElement>,
    sidebar: Option<Part>,
    navigation_rail: Option<AnyElement>,
    tab_bar: Option<AnyElement>,
    drawer: Option<Part>,
    drawer_open: Reactive<bool>,
    children: Vec<AnyElement>,
    on_drawer_open_change: Option<Rc<dyn Fn(bool)>>,
    style: StyleRefinement,
}

impl AppShell {
    #[must_use]
    pub fn new() -> Self {
        Self {
            size_class: Reactive::Static(AppShellSizeClass::Auto),
            on_size_class_change: None,
            title: None,
            top_bar: None,
            sidebar: None,
            navigation_rail: None,
            tab_bar: None,
            drawer: None,
            drawer_open: Reactive::Static(false),
            children: Vec::new(),
            on_drawer_open_change: None,
            style: StyleRefinement::default(),
        }
    }

    /// The size class it shows, whatever its width is.
    pub fn size_class(mut self, size_class: impl IntoReactive<AppShellSizeClass>) -> Self {
        self.size_class = size_class.into_reactive();
        self
    }

    /// Hears the size class of its width, once it is laid out and then as it changes, also
    /// where the app fixes the one it shows.
    pub fn on_size_class_change(mut self, handler: impl Fn(SizeClass) + 'static) -> Self {
        self.on_size_class_change = Some(Rc::new(handler));
        self
    }

    pub fn title(mut self, title: impl Into<SharedString>) -> Self {
        self.title = Some(title.into());
        self
    }

    pub fn top_bar(mut self, top_bar: impl IntoElement) -> Self {
        self.top_bar = Some(top_bar.into_element());
        self
    }

    /// What draws the sidebar: beside the page, or in the drawer of a compact shell that has
    /// neither a tab bar nor a drawer of the app's own.
    pub fn sidebar<E: IntoElement>(mut self, sidebar: impl Fn() -> E + 'static) -> Self {
        self.sidebar = Some(Rc::new(move || sidebar().into_element()));
        self
    }

    pub fn navigation_rail(mut self, rail: impl IntoElement) -> Self {
        self.navigation_rail = Some(rail.into_element());
        self
    }

    pub fn tab_bar(mut self, tab_bar: impl IntoElement) -> Self {
        self.tab_bar = Some(tab_bar.into_element());
        self
    }

    /// What draws the drawer, each time it opens.
    pub fn drawer<E: IntoElement>(mut self, drawer: impl Fn() -> E + 'static) -> Self {
        self.drawer = Some(Rc::new(move || drawer().into_element()));
        self
    }

    /// Whether the drawer is open: a value, or a signal of it, which leaves the page as it is.
    pub fn drawer_open(mut self, open: impl IntoReactive<bool>) -> Self {
        self.drawer_open = open.into_reactive();
        self
    }

    pub fn child(mut self, child: impl IntoElement) -> Self {
        self.children.push(child.into_element());
        self
    }

    pub fn on_drawer_open_change(mut self, handler: impl Fn(bool) + 'static) -> Self {
        self.on_drawer_open_change = Some(Rc::new(handler));
        self
    }
}

impl Default for AppShell {
    fn default() -> Self {
        Self::new()
    }
}

styled_root!(AppShell);

// ---------------------------------------------------------------------------
// AspectRatio
// ---------------------------------------------------------------------------

/// Semantic aspect ratio preset for [`AspectRatio`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum AspectRatioPreset {
    /// 1:1 square.
    #[prop(rename = "1:1")]
    Square,
    /// 4:3 classic media.
    #[prop(rename = "4:3")]
    FourThree,
    /// 16:9 widescreen.
    #[prop(rename = "16:9")]
    #[default]
    SixteenNine,
    /// 21:9 ultrawide.
    #[prop(rename = "21:9")]
    TwentyOneNine,
    /// 3:4 portrait.
    #[prop(rename = "3:4")]
    ThreeFour,
}

impl AspectRatioPreset {
    #[must_use]
    pub const fn factor(self) -> f32 {
        match self {
            Self::Square => 1.0,
            Self::FourThree => 4.0 / 3.0,
            Self::SixteenNine => 16.0 / 9.0,
            Self::TwentyOneNine => 21.0 / 9.0,
            Self::ThreeFour => 3.0 / 4.0,
        }
    }
}

/// Constrains child media or layout content to a semantic aspect ratio.
pub struct AspectRatio {
    ratio: Option<AspectRatioPreset>,
    children: Vec<AnyElement>,
    style: StyleRefinement,
}

impl AspectRatio {
    #[must_use]
    pub fn new() -> Self {
        Self {
            ratio: None,
            children: Vec::new(),
            style: StyleRefinement::default(),
        }
    }

    pub const fn ratio(mut self, ratio: AspectRatioPreset) -> Self {
        self.ratio = Some(ratio);
        self
    }

    pub fn child(mut self, child: impl IntoElement) -> Self {
        self.children.push(child.into_element());
        self
    }
}

impl Default for AspectRatio {
    fn default() -> Self {
        Self::new()
    }
}

styled_root!(AspectRatio);

impl IntoElement for AspectRatio {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let ratio = self
            .ratio
            .or_else(|| defaults().aspect_ratio.ratio)
            .unwrap_or_default();
        let root = view()
            .w_full()
            .aspect_ratio(ratio.factor())
            .rounded(px(t.radius.md))
            .overflow_hidden()
            .children(self.children);
        apply_style(root, self.style).into_element()
    }
}

// ---------------------------------------------------------------------------
// Fab
// ---------------------------------------------------------------------------

/// Size token for [`Fab`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum FabSize {
    /// Standard floating action button.
    #[default]
    Md,
    /// Large floating action button.
    Lg,
}

/// Visual tone for [`Fab`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum FabTone {
    /// High-emphasis accent surface.
    #[default]
    Accent,
    /// Neutral elevated surface.
    Neutral,
}

/// Secondary speed-dial action inside a [`Fab`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FabAction {
    pub id: SharedString,
    pub label: SharedString,
    pub icon: Option<tokens::Icon>,
}

impl FabAction {
    pub fn new(id: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            icon: None,
        }
    }

    pub const fn icon(mut self, icon: tokens::Icon) -> Self {
        self.icon = Some(icon);
        self
    }
}

/// Touch-oriented floating action button with optional speed-dial secondary actions.
pub struct Fab {
    icon: tokens::Icon,
    label: SharedString,
    size: Option<FabSize>,
    tone: Option<FabTone>,
    actions: Vec<FabAction>,
    open: bool,
    on_press: Option<Rc<dyn Fn()>>,
    on_open_change: Option<Rc<dyn Fn(bool)>>,
    on_action: Option<Rc<dyn Fn(SharedString)>>,
    style: StyleRefinement,
}

impl Fab {
    pub fn new(icon: tokens::Icon, label: impl Into<SharedString>) -> Self {
        Self {
            icon,
            label: label.into(),
            size: None,
            tone: None,
            actions: Vec::new(),
            open: false,
            on_press: None,
            on_open_change: None,
            on_action: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn size(mut self, size: FabSize) -> Self {
        self.size = Some(size);
        self
    }

    pub const fn tone(mut self, tone: FabTone) -> Self {
        self.tone = Some(tone);
        self
    }

    pub fn actions(mut self, actions: impl IntoIterator<Item = FabAction>) -> Self {
        self.actions = actions.into_iter().collect();
        self
    }

    pub const fn open(mut self, open: bool) -> Self {
        self.open = open;
        self
    }

    pub fn on_press(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_press = Some(Rc::new(handler));
        self
    }

    pub fn on_open_change(mut self, handler: impl Fn(bool) + 'static) -> Self {
        self.on_open_change = Some(Rc::new(handler));
        self
    }

    pub fn on_action(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_action = Some(Rc::new(handler));
        self
    }
}

styled_root!(Fab);

impl IntoElement for Fab {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let spec = defaults().fab;
        let size = self.size.or(spec.size).unwrap_or_default();
        let tone = self.tone.or(spec.tone).unwrap_or_default();

        let dim = match size {
            FabSize::Md => 56.0_f32,
            FabSize::Lg => 64.0_f32,
        };
        let (bg, fg) = match tone {
            FabTone::Accent => (
                token_color(|c| c.fab_background),
                token_color(|c| c.fab_text),
            ),
            FabTone::Neutral => (
                token_color(|c| c.fab_neutral_background),
                token_color(|c| c.fab_neutral_text),
            ),
        };

        let has_actions = !self.actions.is_empty();
        let mut container = view().flex_col().items_end().gap(px(t.space.s2));

        if self.open && has_actions {
            let mut menu = view().flex_col().items_end().gap(px(t.space.s2));
            for action in self.actions {
                let id = action.id.clone();
                let on_action = self.on_action.clone();
                let on_open_change = self.on_open_change.clone();
                let mut row = view()
                    .flex_row()
                    .items_center()
                    .gap(px(t.space.s2))
                    .px(px(t.space.s3))
                    .py(px(t.space.s2))
                    .rounded(px(t.radius.full))
                    .bg(token_color(|c| c.fab_neutral_background))
                    .border_1()
                    .border_color(token_color(|c| c.border_default));

                if let Some(action_icon) = action.icon {
                    row = row.child(
                        icon(action_icon)
                            .icon_size(IconSize::Sm)
                            .color(token_color(|c| c.fab_neutral_text)),
                    );
                }
                row = row.child(
                    text(action.label)
                        .typography(t.typography.label)
                        .text_color(token_color(|c| c.fab_neutral_text)),
                );
                let action_btn = nsh_base::button().child(row).on_press(move || {
                    trigger_haptic(HapticKind::ImpactLight);
                    if let Some(cb) = &on_action {
                        cb(id.clone());
                    }
                    if let Some(cb) = &on_open_change {
                        cb(false);
                    }
                });
                menu = menu.child(action_btn);
            }
            container = container.child(menu);
        }

        let is_open = self.open;
        let on_press = self.on_press;
        let on_open_change = self.on_open_change;
        let main_btn = nsh_base::button()
            .child(
                view()
                    .w(px(dim))
                    .h(px(dim))
                    .rounded(px(t.radius.full))
                    .bg(bg)
                    .items_center()
                    .justify_center()
                    .child(
                        icon(self.icon)
                            .icon_size(match size {
                                FabSize::Md => IconSize::Md,
                                FabSize::Lg => IconSize::Lg,
                            })
                            .color(fg)
                            .label(self.label),
                    ),
            )
            .on_press(move || {
                trigger_haptic(HapticKind::ImpactLight);
                if has_actions && let Some(cb) = &on_open_change {
                    cb(!is_open);
                }
                if let Some(cb) = &on_press {
                    cb();
                }
            });

        container = container.child(main_btn);
        apply_style(container, self.style).into_element()
    }
}

// ---------------------------------------------------------------------------
// FormWizard
// ---------------------------------------------------------------------------

/// A step inside a [`FormWizard`].
#[derive(Debug, Clone, Default, PartialEq, Eq, JsObject)]
pub struct FormWizardStep {
    /// Unique step identifier.
    pub id: SharedString,
    /// Step title shown in the progress header.
    pub title: SharedString,
    /// Optional supporting description for the step.
    pub description: Option<SharedString>,
    /// Whether the step may be left as it is, which its title is said and shown with.
    #[prop(default)]
    pub optional: bool,
}

impl FormWizardStep {
    pub fn new(id: impl Into<SharedString>, title: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            title: title.into(),
            description: None,
            optional: false,
        }
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    pub const fn optional(mut self, optional: bool) -> Self {
        self.optional = optional;
        self
    }
}

/// Multi-step guided form orchestrator composing step progress, validation-gated navigation,
/// and summary review.
pub struct FormWizard {
    label: SharedString,
    steps: Vec<FormWizardStep>,
    current_step: Reactive<usize>,
    can_advance: Reactive<bool>,
    previous_label: Option<SharedString>,
    next_label: Option<SharedString>,
    complete_label: Option<SharedString>,
    summary: Option<SharedString>,
    children: Vec<AnyElement>,
    on_step_change: Option<Rc<dyn Fn(usize)>>,
    on_complete: Option<Rc<dyn Fn()>>,
    style: StyleRefinement,
}

impl FormWizard {
    pub fn new(
        label: impl Into<SharedString>,
        steps: impl IntoIterator<Item = FormWizardStep>,
        current_step: impl IntoReactive<usize>,
    ) -> Self {
        Self {
            label: label.into(),
            steps: steps.into_iter().collect(),
            current_step: current_step.into_reactive(),
            can_advance: Reactive::Static(true),
            previous_label: None,
            next_label: None,
            complete_label: None,
            summary: None,
            children: Vec::new(),
            on_step_change: None,
            on_complete: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn can_advance(mut self, can_advance: impl IntoReactive<bool>) -> Self {
        self.can_advance = can_advance.into_reactive();
        self
    }

    pub fn previous_label(mut self, label: impl Into<SharedString>) -> Self {
        self.previous_label = Some(label.into());
        self
    }

    pub fn next_label(mut self, label: impl Into<SharedString>) -> Self {
        self.next_label = Some(label.into());
        self
    }

    pub fn complete_label(mut self, label: impl Into<SharedString>) -> Self {
        self.complete_label = Some(label.into());
        self
    }

    pub fn summary(mut self, summary: impl Into<SharedString>) -> Self {
        self.summary = Some(summary.into());
        self
    }

    pub fn child(mut self, child: impl IntoElement) -> Self {
        self.children.push(child.into_element());
        self
    }

    pub fn on_step_change(mut self, handler: impl Fn(usize) + 'static) -> Self {
        self.on_step_change = Some(Rc::new(handler));
        self
    }

    pub fn on_complete(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_complete = Some(Rc::new(handler));
        self
    }
}

styled_root!(FormWizard);

// ---------------------------------------------------------------------------
// Lightbox
// ---------------------------------------------------------------------------

/// A media item inside a [`Lightbox`].
#[derive(Debug, Clone, Default, PartialEq, Eq, JsObject)]
pub struct LightboxItem {
    /// Unique item identifier.
    pub id: SharedString,
    /// Media source URI or path. Without one, and while it cannot be loaded, `alt` stands in.
    pub src: Option<SharedString>,
    /// Accessible alternative text for the media.
    pub alt: SharedString,
    /// Optional caption displayed beneath the media.
    pub caption: Option<SharedString>,
}

impl LightboxItem {
    pub fn new(id: impl Into<SharedString>, alt: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            src: None,
            alt: alt.into(),
            caption: None,
        }
    }

    pub fn src(mut self, src: impl Into<SharedString>) -> Self {
        self.src = Some(src.into());
        self
    }

    pub fn caption(mut self, caption: impl Into<SharedString>) -> Self {
        self.caption = Some(caption.into());
        self
    }
}

/// Full-screen media viewer modal with keyboard/swipe navigation, zoom toggle, and caption
/// display.
pub struct Lightbox {
    open: Reactive<bool>,
    items: Items<LightboxItem>,
    pub(crate) index: Option<Reactive<usize>>,
    close_label: Option<SharedString>,
    previous_label: Option<SharedString>,
    next_label: Option<SharedString>,
    on_index_change: Option<Rc<dyn Fn(usize)>>,
    on_open_change: Option<Rc<dyn Fn(bool)>>,
    style: StyleRefinement,
}

impl Lightbox {
    /// The viewer of `items`, open while `open` holds. Both take a value or a signal of it; a
    /// signal leaves the viewer in place as it changes.
    pub fn new(open: impl IntoReactive<bool>, items: impl Into<Items<LightboxItem>>) -> Self {
        Self {
            open: open.into_reactive(),
            items: items.into(),
            index: None,
            close_label: None,
            previous_label: None,
            next_label: None,
            on_index_change: None,
            on_open_change: None,
            style: StyleRefinement::default(),
        }
    }

    /// The item shown, for an app that keeps it: without one the viewer keeps its own.
    pub fn index(mut self, index: impl IntoReactive<usize>) -> Self {
        self.index = Some(index.into_reactive());
        self
    }

    pub fn close_label(mut self, label: impl Into<SharedString>) -> Self {
        self.close_label = Some(label.into());
        self
    }

    pub fn previous_label(mut self, label: impl Into<SharedString>) -> Self {
        self.previous_label = Some(label.into());
        self
    }

    pub fn next_label(mut self, label: impl Into<SharedString>) -> Self {
        self.next_label = Some(label.into());
        self
    }

    pub fn on_index_change(mut self, handler: impl Fn(usize) + 'static) -> Self {
        self.on_index_change = Some(Rc::new(handler));
        self
    }

    pub fn on_open_change(mut self, handler: impl Fn(bool) + 'static) -> Self {
        self.on_open_change = Some(Rc::new(handler));
        self
    }
}

styled_root!(Lightbox);

// ---------------------------------------------------------------------------
// Menubar
// ---------------------------------------------------------------------------

/// A selectable action inside a [`MenubarMenu`].
#[derive(Debug, Clone, Default, PartialEq, Eq, JsObject)]
pub struct MenubarItem {
    /// Identifier reported by `onSelect`.
    pub id: SharedString,
    /// Visible label for the menu item.
    pub label: SharedString,
    /// Optional keyboard shortcut hint.
    pub shortcut: Option<SharedString>,
    /// Whether the item is disabled.
    #[prop(default)]
    pub disabled: bool,
    /// Whether choosing it destroys something.
    #[prop(default)]
    pub danger: bool,
    /// A line between groups of items rather than an item: nothing else of it shows.
    #[prop(default)]
    pub separator: bool,
    /// Items that open beside this one, each of which may have items again. It is not chosen itself
    /// then, and has no shortcut and no danger color.
    #[prop(default)]
    pub items: Vec<Self>,
}

impl MenubarItem {
    pub fn new(id: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            shortcut: None,
            disabled: false,
            danger: false,
            separator: false,
            items: Vec::new(),
        }
    }

    pub fn shortcut(mut self, shortcut: impl Into<SharedString>) -> Self {
        self.shortcut = Some(shortcut.into());
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub const fn danger(mut self, danger: bool) -> Self {
        self.danger = danger;
        self
    }

    /// Makes it the line between two groups of items.
    pub const fn separator(mut self, separator: bool) -> Self {
        self.separator = separator;
        self
    }

    /// Items that open beside this one, in place of choosing it.
    pub fn items(mut self, items: impl IntoIterator<Item = Self>) -> Self {
        self.items = items.into_iter().collect();
        self
    }
}

/// A top-level menu inside a [`Menubar`].
#[derive(Debug, Clone, Default, PartialEq, Eq, JsObject)]
pub struct MenubarMenu {
    /// Unique menu identifier.
    pub id: SharedString,
    /// Top-level trigger label.
    pub label: SharedString,
    /// Menu items shown when this menu is open.
    #[prop(default)]
    pub items: Vec<MenubarItem>,
}

impl MenubarMenu {
    pub fn new(
        id: impl Into<SharedString>,
        label: impl Into<SharedString>,
        items: impl IntoIterator<Item = MenubarItem>,
    ) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            items: items.into_iter().collect(),
        }
    }
}

/// Pointer-oriented horizontal desktop menu bar with top-level menus, keyboard navigation, and
/// nested items.
pub struct Menubar {
    label: SharedString,
    menus: Vec<MenubarMenu>,
    on_select: Option<Rc<dyn Fn(SharedString)>>,
    style: StyleRefinement,
}

impl Menubar {
    pub fn new(
        label: impl Into<SharedString>,
        menus: impl IntoIterator<Item = MenubarMenu>,
    ) -> Self {
        Self {
            label: label.into(),
            menus: menus.into_iter().collect(),
            on_select: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn on_select(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_select = Some(Rc::new(handler));
        self
    }
}

styled_root!(Menubar);

// ---------------------------------------------------------------------------
// NativeSelect
// ---------------------------------------------------------------------------

/// An option inside a [`NativeSelect`].
#[derive(Debug, Clone, Default, PartialEq, Eq, JsObject)]
pub struct NativeSelectOption {
    /// Option value reported by `onChange`.
    pub value: SharedString,
    /// Visible option label.
    pub label: SharedString,
    /// Whether the option cannot be chosen.
    #[prop(default)]
    pub disabled: bool,
}

impl NativeSelectOption {
    pub fn new(value: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            value: value.into(),
            label: label.into(),
            disabled: false,
        }
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }
}

/// Lightweight single-choice dropdown backed by the platform's native select or picker control.
pub struct NativeSelect {
    label: SharedString,
    options: Vec<NativeSelectOption>,
    value: Option<SharedString>,
    placeholder: Option<SharedString>,
    size: Option<ControlSize>,
    disabled: bool,
    error: Option<SharedString>,
    on_change: Option<Rc<dyn Fn(SharedString)>>,
    style: StyleRefinement,
}

impl NativeSelect {
    pub fn new(
        label: impl Into<SharedString>,
        options: impl IntoIterator<Item = NativeSelectOption>,
    ) -> Self {
        Self {
            label: label.into(),
            options: options.into_iter().collect(),
            value: None,
            placeholder: None,
            size: None,
            disabled: false,
            error: None,
            on_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn value(mut self, value: impl Into<SharedString>) -> Self {
        self.value = Some(value.into());
        self
    }

    pub fn placeholder(mut self, placeholder: impl Into<SharedString>) -> Self {
        self.placeholder = Some(placeholder.into());
        self
    }

    pub const fn size(mut self, size: ControlSize) -> Self {
        self.size = Some(size);
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub fn error(mut self, error: impl Into<SharedString>) -> Self {
        self.error = Some(error.into());
        self
    }

    pub fn on_change(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }
}

styled_root!(NativeSelect);

impl IntoElement for NativeSelect {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let sz = sizes();
        let size = self
            .size
            .or_else(|| defaults().native_select.size)
            .unwrap_or_default();
        let height = match size {
            ControlSize::Sm => sz.control_sm,
            ControlSize::Md => sz.control_md,
            ControlSize::Lg => sz.control_lg,
        };
        let open = signal(false);
        let selected_label = self
            .value
            .as_ref()
            .and_then(|val| self.options.iter().find(|opt| &opt.value == val))
            .map(|opt| opt.label.clone());
        let display_text = selected_label
            .clone()
            .or_else(|| self.placeholder.clone())
            .unwrap_or_else(|| labels().choose);
        let has_error = self.error.is_some();

        let shown = display_text.clone();
        let trigger = Said::of(Some(&self.label), None, self.error.as_ref())
            .on_button(nsh_base::button(), move || shown.clone())
            .disabled(self.disabled)
            .expanded(move || Some(open.get()))
            .has_popup(true)
            .child(
                view()
                    .flex_row()
                    .items_center()
                    .justify_between()
                    .w_full()
                    .min_h(px(height))
                    .px(px(t.space.s3))
                    .rounded(px(t.radius.md))
                    .bg(token_color(|c| c.field_background))
                    .border_1()
                    .border_color(if has_error {
                        token_color(|c| c.status_danger)
                    } else {
                        token_color(|c| c.field_border)
                    })
                    .child(text(display_text).typography(t.typography.body).text_color(
                        if selected_label.is_some() {
                            token_color(|c| c.text_primary)
                        } else {
                            token_color(|c| c.field_placeholder)
                        },
                    ))
                    .child(
                        icon(tokens::Icon::ChevronDown)
                            .icon_size(IconSize::Sm)
                            .color(token_color(|c| c.text_secondary)),
                    ),
            )
            .on_press(move || {
                open.set(!open.get());
            });

        let options = Rc::new(self.options);
        let current_value = self.value;
        let on_change = self.on_change;
        let list_panel = dynamic(move || {
            if !open.get() {
                return view().into_element();
            }
            let mut panel = view()
                .flex_col()
                .w_full()
                .p(px(t.space.s1))
                .gap(px(2.0))
                .rounded(px(t.radius.md))
                .bg(token_color(|c| c.menu_background))
                .border_1()
                .border_color(token_color(|c| c.menu_border));
            for opt in options.iter() {
                let val = opt.value.clone();
                let is_selected = current_value.as_ref() == Some(&opt.value);
                let cb = on_change.clone();
                let row = nsh_base::button()
                    .disabled(opt.disabled)
                    .child(
                        view()
                            .flex_row()
                            .items_center()
                            .justify_between()
                            .px(px(t.space.s2))
                            .py(px(t.space.s1))
                            .rounded(px(t.radius.sm))
                            .bg(if is_selected {
                                token_color(|c| c.menu_item_background_hover)
                            } else {
                                token_color(|c| c.menu_background)
                            })
                            .child(
                                text(opt.label.clone())
                                    .typography(t.typography.body)
                                    .text_color(if opt.disabled {
                                        token_color(|c| c.menu_text_disabled)
                                    } else {
                                        token_color(|c| c.menu_text)
                                    }),
                            ),
                    )
                    .on_press(move || {
                        open.set(false);
                        if let Some(handler) = &cb {
                            handler(val.clone());
                        }
                    });
                panel = panel.child(row);
            }
            panel.into_element()
        });

        let mut root = view()
            .flex_col()
            .w_full()
            .gap(px(t.space.s1))
            .child(
                text(self.label)
                    .typography(t.typography.label)
                    .text_color(token_color(|c| c.text_primary)),
            )
            .child(trigger)
            .child(list_panel);

        if let Some(err) = self.error {
            root = root.child(
                text(err)
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.status_danger)),
            );
        }

        apply_style(root, self.style).into_element()
    }
}

// ---------------------------------------------------------------------------
// PullToRefresh
// ---------------------------------------------------------------------------

/// A scroll view that refreshes when its content is pulled down from its top past the height of
/// the indicator the pull draws out. It takes the room its parent gives it, or as much as its
/// content needs.
pub struct PullToRefresh {
    refreshing: Reactive<bool>,
    label: Option<SharedString>,
    children: Vec<AnyElement>,
    on_refresh: Option<Rc<dyn Fn()>>,
    style: StyleRefinement,
}

impl PullToRefresh {
    /// Refreshes while `refreshing` holds: a value, or a signal of it, which leaves the content
    /// where it is scrolled to.
    pub fn new(refreshing: impl IntoReactive<bool>) -> Self {
        Self {
            refreshing: refreshing.into_reactive(),
            label: None,
            children: Vec::new(),
            on_refresh: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub fn child(mut self, child: impl IntoElement) -> Self {
        self.children.push(child.into_element());
        self
    }

    pub fn on_refresh(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_refresh = Some(Rc::new(handler));
        self
    }
}

styled_root!(PullToRefresh);

// ---------------------------------------------------------------------------
// ScrollArea
// ---------------------------------------------------------------------------

/// Scroll axis for [`ScrollArea`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum ScrollOrientation {
    /// Scroll vertically.
    #[default]
    Vertical,
    /// Scroll horizontally.
    Horizontal,
    /// Scroll on both axes.
    Both,
}

/// Pointer-oriented styled scroll container with custom scrollbars and optional edge fades.
pub struct ScrollArea {
    label: SharedString,
    orientation: ScrollOrientation,
    fade_edges: bool,
    max_height: Option<f32>,
    children: Vec<AnyElement>,
    style: StyleRefinement,
}

impl ScrollArea {
    pub fn new(label: impl Into<SharedString>) -> Self {
        Self {
            label: label.into(),
            orientation: ScrollOrientation::Vertical,
            fade_edges: false,
            max_height: None,
            children: Vec::new(),
            style: StyleRefinement::default(),
        }
    }

    pub const fn orientation(mut self, orientation: ScrollOrientation) -> Self {
        self.orientation = orientation;
        self
    }

    pub const fn fade_edges(mut self, fade_edges: bool) -> Self {
        self.fade_edges = fade_edges;
        self
    }

    pub const fn max_height(mut self, max_height: f32) -> Self {
        self.max_height = Some(max_height);
        self
    }

    pub fn child(mut self, child: impl IntoElement) -> Self {
        self.children.push(child.into_element());
        self
    }
}

styled_root!(ScrollArea);

// ---------------------------------------------------------------------------
// SortableList
// ---------------------------------------------------------------------------

/// An item inside a [`SortableList`].
#[derive(Debug, Clone, Default, PartialEq, Eq, JsObject)]
pub struct SortableListItem {
    /// Unique item identifier.
    pub id: SharedString,
    /// Primary label for the item.
    pub label: SharedString,
    /// Optional secondary description.
    pub description: Option<SharedString>,
    /// Whether it keeps its place: the others go around it.
    #[prop(default)]
    pub disabled: bool,
}

impl SortableListItem {
    pub fn new(id: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            description: None,
            disabled: false,
        }
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }
}

/// Reorderable list supporting drag handles and accessible keyboard/button move-up and
/// move-down controls.
pub struct SortableList {
    label: SharedString,
    items: Items<SortableListItem>,
    disabled: bool,
    move_up_label: Option<SharedString>,
    move_down_label: Option<SharedString>,
    on_reorder: Option<Rc<dyn Fn(Vec<SharedString>)>>,
    style: StyleRefinement,
}

impl SortableList {
    /// The rows of `items`, in their order: values, or a signal of them, which leaves the
    /// keyboard focus with the row that moved.
    pub fn new(label: impl Into<SharedString>, items: impl Into<Items<SortableListItem>>) -> Self {
        Self {
            label: label.into(),
            items: items.into(),
            disabled: false,
            move_up_label: None,
            move_down_label: None,
            on_reorder: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub fn move_up_label(mut self, label: impl Into<SharedString>) -> Self {
        self.move_up_label = Some(label.into());
        self
    }

    pub fn move_down_label(mut self, label: impl Into<SharedString>) -> Self {
        self.move_down_label = Some(label.into());
        self
    }

    pub fn on_reorder(mut self, handler: impl Fn(Vec<SharedString>) + 'static) -> Self {
        self.on_reorder = Some(Rc::new(handler));
        self
    }
}

styled_root!(SortableList);

// ---------------------------------------------------------------------------
// Spoiler
// ---------------------------------------------------------------------------

/// Truncates long prose or structured content with an expandable Show more / Show less toggle.
pub struct Spoiler {
    label: SharedString,
    max_lines: u32,
    expanded: Option<bool>,
    default_expanded: bool,
    expand_label: Option<SharedString>,
    collapse_label: Option<SharedString>,
    children: Vec<AnyElement>,
    on_expanded_change: Option<Rc<dyn Fn(bool)>>,
    style: StyleRefinement,
}

impl Spoiler {
    pub fn new(label: impl Into<SharedString>) -> Self {
        Self {
            label: label.into(),
            max_lines: 3,
            expanded: None,
            default_expanded: false,
            expand_label: None,
            collapse_label: None,
            children: Vec::new(),
            on_expanded_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn max_lines(mut self, max_lines: u32) -> Self {
        self.max_lines = max_lines;
        self
    }

    pub const fn expanded(mut self, expanded: bool) -> Self {
        self.expanded = Some(expanded);
        self
    }

    pub const fn default_expanded(mut self, default_expanded: bool) -> Self {
        self.default_expanded = default_expanded;
        self
    }

    pub fn expand_label(mut self, label: impl Into<SharedString>) -> Self {
        self.expand_label = Some(label.into());
        self
    }

    pub fn collapse_label(mut self, label: impl Into<SharedString>) -> Self {
        self.collapse_label = Some(label.into());
        self
    }

    pub fn child(mut self, child: impl IntoElement) -> Self {
        self.children.push(child.into_element());
        self
    }

    pub fn on_expanded_change(mut self, handler: impl Fn(bool) + 'static) -> Self {
        self.on_expanded_change = Some(Rc::new(handler));
        self
    }
}

styled_root!(Spoiler);

impl IntoElement for Spoiler {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let lbl = labels();
        let expand_text = self.expand_label.unwrap_or(lbl.show_more);
        let collapse_text = self.collapse_label.unwrap_or(lbl.show_less);
        let controlled_expanded = self.expanded;
        let local_expanded = signal(self.expanded.unwrap_or(self.default_expanded));
        let max_h = (self.max_lines.max(1) as f32) * 20.0;
        let on_change = self.on_expanded_change;

        let content_box = view()
            .flex_col()
            .w_full()
            .overflow_hidden()
            .max_h(px(
                if controlled_expanded.unwrap_or(self.default_expanded) {
                    10_000.0
                } else {
                    max_h
                },
            ))
            .children(self.children);

        let toggle = dynamic(move || {
            let is_open = controlled_expanded.unwrap_or_else(|| local_expanded.get());
            let cb = on_change.clone();
            button(if is_open {
                collapse_text.clone()
            } else {
                expand_text.clone()
            })
            .variant(ButtonVariant::Ghost)
            .control_size(ControlSize::Sm)
            .on_press(move || {
                let next = !is_open;
                if controlled_expanded.is_none() {
                    local_expanded.set(next);
                }
                if let Some(handler) = &cb {
                    handler(next);
                }
            })
            .into_element()
        });

        let root = view()
            .role(AccessibilityRole::Group)
            .label(self.label)
            .flex_col()
            .w_full()
            .gap(px(t.space.s2))
            .child(content_box)
            .child(view().flex_row().child(toggle));
        apply_style(root, self.style).into_element()
    }
}

// ---------------------------------------------------------------------------
// Stack
// ---------------------------------------------------------------------------

/// Axis orientation for [`Stack`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum StackLayout {
    /// Stack children vertically.
    #[default]
    Vertical,
    /// Stack children horizontally.
    Horizontal,
}

/// Tokenized gap scale for [`Stack`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum StackGap {
    /// Zero spacing.
    None,
    /// Extra-small spacing (`space.s1`).
    Xs,
    /// Small spacing (`space.s2`).
    Sm,
    /// Medium spacing (`space.s3`).
    #[default]
    Md,
    /// Large spacing (`space.s4`).
    Lg,
    /// Extra-large spacing (`space.s6`).
    Xl,
}

/// Cross-axis alignment for [`Stack`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum StackAlign {
    /// Align to the start edge.
    Start,
    /// Center on the cross axis.
    Center,
    /// Align to the end edge.
    End,
    /// Stretch across the cross axis.
    #[default]
    Stretch,
}

/// Main-axis distribution for [`Stack`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum StackJustify {
    /// Pack items toward the start.
    #[default]
    Start,
    /// Center items along the main axis.
    Center,
    /// Pack items toward the end.
    End,
    /// Distribute space between items.
    Between,
}

/// Tokenized flex layout primitive arranging children vertically or horizontally with semantic
/// gap, alignment, and wrap options.
pub struct Stack {
    layout: Option<StackLayout>,
    gap: StackGap,
    align: StackAlign,
    justify: StackJustify,
    wrap: bool,
    children: Vec<AnyElement>,
    style: StyleRefinement,
}

impl Stack {
    #[must_use]
    pub fn new() -> Self {
        Self {
            layout: None,
            gap: StackGap::Md,
            align: StackAlign::Stretch,
            justify: StackJustify::Start,
            wrap: false,
            children: Vec::new(),
            style: StyleRefinement::default(),
        }
    }

    pub const fn layout(mut self, layout: StackLayout) -> Self {
        self.layout = Some(layout);
        self
    }

    pub const fn gap(mut self, gap: StackGap) -> Self {
        self.gap = gap;
        self
    }

    pub const fn align(mut self, align: StackAlign) -> Self {
        self.align = align;
        self
    }

    pub const fn justify(mut self, justify: StackJustify) -> Self {
        self.justify = justify;
        self
    }

    pub const fn wrap(mut self, wrap: bool) -> Self {
        self.wrap = wrap;
        self
    }

    pub fn child(mut self, child: impl IntoElement) -> Self {
        self.children.push(child.into_element());
        self
    }
}

impl Default for Stack {
    fn default() -> Self {
        Self::new()
    }
}

styled_root!(Stack);

impl IntoElement for Stack {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let layout = self
            .layout
            .or_else(|| defaults().stack.layout)
            .unwrap_or_default();
        let gap_px = match self.gap {
            StackGap::None => 0.0,
            StackGap::Xs => t.space.s1,
            StackGap::Sm => t.space.s2,
            StackGap::Md => t.space.s3,
            StackGap::Lg => t.space.s4,
            StackGap::Xl => t.space.s6,
        };

        let mut root = match layout {
            StackLayout::Vertical => view().flex_col(),
            StackLayout::Horizontal => view().flex_row(),
        };
        if self.wrap {
            root = root.flex_wrap();
        }
        root = match self.align {
            StackAlign::Start => root.items_start(),
            StackAlign::Center => root.items_center(),
            StackAlign::End => root.items_end(),
            StackAlign::Stretch => root.items_stretch(),
        };
        root = match self.justify {
            StackJustify::Start => root.justify_start(),
            StackJustify::Center => root.justify_center(),
            StackJustify::End => root.justify_end(),
            StackJustify::Between => root.justify_between(),
        };
        root = root.gap(px(gap_px)).children(self.children);
        apply_style(root, self.style).into_element()
    }
}

// ---------------------------------------------------------------------------
// SwipeableRow
// ---------------------------------------------------------------------------

/// Visual tone for a [`SwipeAction`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum SwipeActionTone {
    /// Positive / accent action.
    #[default]
    Accent,
    /// Destructive action.
    Danger,
}

/// A contextual action revealed by a [`SwipeableRow`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SwipeAction {
    /// Identifier reported by `onAction`.
    pub id: SharedString,
    /// Visible label for the swipe action.
    pub label: SharedString,
    /// An icon over the label.
    pub icon: Option<tokens::Icon>,
    /// Visual tone (`"accent"` or `"danger"`).
    pub tone: SwipeActionTone,
}

impl SwipeAction {
    pub fn new(id: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            icon: None,
            tone: SwipeActionTone::Accent,
        }
    }

    pub const fn icon(mut self, icon: tokens::Icon) -> Self {
        self.icon = Some(icon);
        self
    }

    pub const fn tone(mut self, tone: SwipeActionTone) -> Self {
        self.tone = tone;
        self
    }
}

/// Touch-oriented list row revealing contextual leading and trailing swipe actions.
pub struct SwipeableRow {
    label: SharedString,
    leading_actions: Vec<SwipeAction>,
    trailing_actions: Vec<SwipeAction>,
    children: Vec<AnyElement>,
    on_action: Option<Rc<dyn Fn(SharedString)>>,
    style: StyleRefinement,
}

impl SwipeableRow {
    pub fn new(label: impl Into<SharedString>) -> Self {
        Self {
            label: label.into(),
            leading_actions: Vec::new(),
            trailing_actions: Vec::new(),
            children: Vec::new(),
            on_action: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn leading_actions(mut self, actions: impl IntoIterator<Item = SwipeAction>) -> Self {
        self.leading_actions = actions.into_iter().collect();
        self
    }

    pub fn trailing_actions(mut self, actions: impl IntoIterator<Item = SwipeAction>) -> Self {
        self.trailing_actions = actions.into_iter().collect();
        self
    }

    pub fn child(mut self, child: impl IntoElement) -> Self {
        self.children.push(child.into_element());
        self
    }

    pub fn on_action(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_action = Some(Rc::new(handler));
        self
    }
}

styled_root!(SwipeableRow);

// ---------------------------------------------------------------------------
// Toolbar
// ---------------------------------------------------------------------------

/// Orientation for [`Toolbar`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum ToolbarOrientation {
    /// Arrange actions horizontally.
    #[default]
    Horizontal,
    /// Arrange actions vertically.
    Vertical,
}

/// Pointer-oriented horizontal or vertical action toolbar with roving keyboard focus.
pub struct Toolbar {
    label: SharedString,
    orientation: ToolbarOrientation,
    children: Vec<AnyElement>,
    style: StyleRefinement,
}

impl Toolbar {
    pub fn new(label: impl Into<SharedString>) -> Self {
        Self {
            label: label.into(),
            orientation: ToolbarOrientation::Horizontal,
            children: Vec::new(),
            style: StyleRefinement::default(),
        }
    }

    pub const fn orientation(mut self, orientation: ToolbarOrientation) -> Self {
        self.orientation = orientation;
        self
    }

    pub fn child(mut self, child: impl IntoElement) -> Self {
        self.children.push(child.into_element());
        self
    }
}

styled_root!(Toolbar);

// ---------------------------------------------------------------------------
// Tour
// ---------------------------------------------------------------------------

/// A step inside a [`Tour`].
#[derive(Debug, Clone, Default, PartialEq, Eq, JsObject)]
pub struct TourStep {
    /// Unique step identifier.
    pub id: SharedString,
    /// Coachmark heading.
    pub title: SharedString,
    /// Coachmark body description.
    pub description: SharedString,
    /// The name an app gave the part it is about with [`tour_target`]. Without one, or with one
    /// that is nowhere on the screen, the card is in the middle.
    pub target: Option<SharedString>,
}

impl TourStep {
    pub fn new(
        id: impl Into<SharedString>,
        title: impl Into<SharedString>,
        description: impl Into<SharedString>,
    ) -> Self {
        Self {
            id: id.into(),
            title: title.into(),
            description: description.into(),
            target: None,
        }
    }

    pub fn target(mut self, target: impl Into<SharedString>) -> Self {
        self.target = Some(target.into());
        self
    }
}

/// Guided multi-step feature walkthrough displaying coachmark steps with progress, Skip, Back,
/// Next, and Finish controls.
pub struct Tour {
    open: Reactive<bool>,
    steps: Items<TourStep>,
    pub(crate) current_step: Option<Reactive<usize>>,
    skip_label: Option<SharedString>,
    previous_label: Option<SharedString>,
    next_label: Option<SharedString>,
    finish_label: Option<SharedString>,
    on_step_change: Option<Rc<dyn Fn(usize)>>,
    on_open_change: Option<Rc<dyn Fn(bool)>>,
    on_complete: Option<Rc<dyn Fn()>>,
    style: StyleRefinement,
}

impl Tour {
    /// The tour through `steps`, up while `open` holds. Both take a value or a signal of it; a
    /// signal leaves the tour in place as it changes.
    pub fn new(open: impl IntoReactive<bool>, steps: impl Into<Items<TourStep>>) -> Self {
        Self {
            open: open.into_reactive(),
            steps: steps.into(),
            current_step: None,
            skip_label: None,
            previous_label: None,
            next_label: None,
            finish_label: None,
            on_step_change: None,
            on_open_change: None,
            on_complete: None,
            style: StyleRefinement::default(),
        }
    }

    /// The step shown, for an app that keeps it: without one the tour keeps its own, from the
    /// first at each opening.
    pub fn current_step(mut self, step: impl IntoReactive<usize>) -> Self {
        self.current_step = Some(step.into_reactive());
        self
    }

    pub fn skip_label(mut self, label: impl Into<SharedString>) -> Self {
        self.skip_label = Some(label.into());
        self
    }

    pub fn previous_label(mut self, label: impl Into<SharedString>) -> Self {
        self.previous_label = Some(label.into());
        self
    }

    pub fn next_label(mut self, label: impl Into<SharedString>) -> Self {
        self.next_label = Some(label.into());
        self
    }

    pub fn finish_label(mut self, label: impl Into<SharedString>) -> Self {
        self.finish_label = Some(label.into());
        self
    }

    pub fn on_step_change(mut self, handler: impl Fn(usize) + 'static) -> Self {
        self.on_step_change = Some(Rc::new(handler));
        self
    }

    pub fn on_open_change(mut self, handler: impl Fn(bool) + 'static) -> Self {
        self.on_open_change = Some(Rc::new(handler));
        self
    }

    pub fn on_complete(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_complete = Some(Rc::new(handler));
        self
    }
}

styled_root!(Tour);

// ---------------------------------------------------------------------------
// WheelPicker
// ---------------------------------------------------------------------------

/// An option inside a [`WheelPicker`].
#[derive(Debug, Clone, Default, PartialEq, Eq, JsObject)]
pub struct WheelOption {
    /// Option value reported by `onChange`.
    pub value: SharedString,
    /// Visible option label.
    pub label: SharedString,
    /// Whether the wheel passes it over.
    #[prop(default)]
    pub disabled: bool,
}

impl WheelOption {
    pub fn new(value: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            value: value.into(),
            label: label.into(),
            disabled: false,
        }
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }
}

/// A wheel that turns under the finger and comes to rest on one of an ordered list of options.
/// A signal of the value turns it to what the app sets.
pub struct WheelPicker {
    label: SharedString,
    options: Vec<WheelOption>,
    value: Reactive<SharedString>,
    disabled: bool,
    on_change: Option<Rc<dyn Fn(SharedString)>>,
    style: StyleRefinement,
}

impl WheelPicker {
    pub fn new(
        label: impl Into<SharedString>,
        options: impl IntoIterator<Item = WheelOption>,
        value: impl IntoReactive<SharedString>,
    ) -> Self {
        Self {
            label: label.into(),
            options: options.into_iter().collect(),
            value: value.into_reactive(),
            disabled: false,
            on_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub fn on_change(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }
}

styled_root!(WheelPicker);
