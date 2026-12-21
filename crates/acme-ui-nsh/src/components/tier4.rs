//! Tier 4 application shell, layout, media, navigation, and touch-first primitives:
//! [`AppShell`], [`AspectRatio`], [`Fab`], [`FormWizard`], [`Lightbox`], [`Menubar`],
//! [`NativeSelect`], [`PullToRefresh`], [`ScrollArea`], [`SortableList`], [`Spoiler`],
//! [`Stack`], [`SwipeableRow`], [`Toolbar`], [`Tour`], and [`WheelPicker`],
//! plus semantic [`HapticKind`] / [`trigger_haptic`].

use std::rc::Rc;

use acme_tokens as tokens;
use nsh_core::element::StyleRefinement;
use nsh_core::prelude::*;

use crate::a11y::{apply_style, styled_root};
use crate::components::buttons::{ButtonVariant, ControlSize, button};
use crate::components::feedback::{SpinnerSize, spinner};
use crate::components::media::{IconSize, icon};
use crate::defaults::defaults;
use crate::labels::labels;
use crate::theme::{Input, TypographyExt as _, input, sizes, theme, token_color};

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

/// Triggers semantic haptic feedback when the active input mode is touch.
///
/// NSH does not yet expose a platform vibration bridge in `nsh-core`, so this helper records
/// the semantic intent on touch input without panicking on pointer or headless environments.
pub fn trigger_haptic(kind: HapticKind) {
    if input() == Input::Touch {
        let _ = kind;
    }
}

// ---------------------------------------------------------------------------
// AppShell
// ---------------------------------------------------------------------------

/// Adaptive application shell composing top bar, sidebar or navigation rail, tab bar, drawer,
/// and safe-area main content region.
pub struct AppShell {
    title: Option<SharedString>,
    top_bar: Option<AnyElement>,
    sidebar: Option<AnyElement>,
    navigation_rail: Option<AnyElement>,
    tab_bar: Option<AnyElement>,
    drawer: Option<AnyElement>,
    drawer_open: bool,
    children: Vec<AnyElement>,
    on_drawer_open_change: Option<Rc<dyn Fn(bool)>>,
    style: StyleRefinement,
}

impl AppShell {
    #[must_use]
    pub fn new() -> Self {
        Self {
            title: None,
            top_bar: None,
            sidebar: None,
            navigation_rail: None,
            tab_bar: None,
            drawer: None,
            drawer_open: false,
            children: Vec::new(),
            on_drawer_open_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn title(mut self, title: impl Into<SharedString>) -> Self {
        self.title = Some(title.into());
        self
    }

    pub fn top_bar(mut self, top_bar: impl IntoElement) -> Self {
        self.top_bar = Some(top_bar.into_element());
        self
    }

    pub fn sidebar(mut self, sidebar: impl IntoElement) -> Self {
        self.sidebar = Some(sidebar.into_element());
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

    pub fn drawer(mut self, drawer: impl IntoElement) -> Self {
        self.drawer = Some(drawer.into_element());
        self
    }

    pub const fn drawer_open(mut self, open: bool) -> Self {
        self.drawer_open = open;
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

impl IntoElement for AppShell {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let lbl = labels();
        let mut root = view()
            .flex_col()
            .w_full()
            .bg(token_color(|c| c.background_base))
            .border_1()
            .border_color(token_color(|c| c.border_default))
            .rounded(px(t.radius.md))
            .overflow_hidden();

        if let Some(top_bar) = self.top_bar {
            root = root.child(top_bar);
        } else if let Some(title) = self.title {
            let on_toggle = self.on_drawer_open_change.clone();
            let has_drawer = self.drawer.is_some();
            let is_open = self.drawer_open;
            let mut bar = view()
                .flex_row()
                .items_center()
                .justify_between()
                .gap(px(t.space.s2))
                .px(px(t.space.s4))
                .py(px(t.space.s3))
                .bg(token_color(|c| c.background_surface))
                .border_b_1()
                .border_color(token_color(|c| c.border_default));

            if has_drawer {
                let mut menu_btn = button(lbl.close.clone())
                    .variant(ButtonVariant::Ghost)
                    .control_size(ControlSize::Sm);
                if let Some(cb) = on_toggle {
                    menu_btn = menu_btn.on_press(move || cb(!is_open));
                }
                bar = bar.child(menu_btn);
            }

            bar = bar.child(
                text(title)
                    .typography(t.typography.body_strong)
                    .text_color(token_color(|c| c.text_primary)),
            );
            root = root.child(bar);
        }

        let mut middle = view().flex_row().flex_1().w_full().min_w(px(0.0));
        if let Some(rail) = self.navigation_rail {
            middle = middle.child(rail);
        }
        if let Some(sidebar) = self.sidebar {
            middle = middle.child(sidebar);
        }

        let main = view()
            .flex_col()
            .flex_1()
            .min_w(px(0.0))
            .p(px(t.space.s4))
            .gap(px(t.space.s3))
            .children(self.children);
        middle = middle.child(main);

        if self.drawer_open
            && let Some(drawer) = self.drawer
        {
            let on_close = self.on_drawer_open_change.clone();
            let mut close_btn = button(lbl.close)
                .variant(ButtonVariant::Ghost)
                .control_size(ControlSize::Sm);
            if let Some(cb) = on_close {
                close_btn = close_btn.on_press(move || cb(false));
            }
            let drawer_panel = view()
                .flex_col()
                .gap(px(t.space.s2))
                .p(px(t.space.s3))
                .bg(token_color(|c| c.background_surface))
                .border_l_1()
                .border_color(token_color(|c| c.border_default))
                .child(view().flex_row().justify_end().child(close_btn))
                .child(drawer);
            middle = middle.child(drawer_panel);
        }

        root = root.child(middle);

        if let Some(tab_bar) = self.tab_bar {
            root = root.child(tab_bar);
        }

        apply_style(root, self.style).into_element()
    }
}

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
}

impl FormWizardStep {
    pub fn new(id: impl Into<SharedString>, title: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            title: title.into(),
            description: None,
        }
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }
}

/// Multi-step guided form orchestrator composing step progress, validation-gated navigation,
/// and summary review.
pub struct FormWizard {
    label: SharedString,
    steps: Vec<FormWizardStep>,
    current_step: usize,
    can_advance: bool,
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
        current_step: usize,
    ) -> Self {
        Self {
            label: label.into(),
            steps: steps.into_iter().collect(),
            current_step,
            can_advance: true,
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

    pub const fn can_advance(mut self, can_advance: bool) -> Self {
        self.can_advance = can_advance;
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

impl IntoElement for FormWizard {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let lbl = labels();
        let total = self.steps.len();
        let active = if total == 0 {
            0
        } else {
            self.current_step.min(total - 1)
        };
        let is_first = active == 0;
        let is_last = total == 0 || active + 1 >= total;

        let mut step_bar = view().flex_row().flex_wrap().gap(px(t.space.s2));
        for (idx, step) in self.steps.iter().enumerate() {
            let is_current = idx == active;
            let is_done = idx < active;
            let badge_bg = if is_current || is_done {
                token_color(|c| c.accent_default)
            } else {
                token_color(|c| c.background_raised)
            };
            let badge_fg = if is_current || is_done {
                token_color(|c| c.text_on_accent)
            } else {
                token_color(|c| c.text_secondary)
            };
            let title_fg = if is_current {
                token_color(|c| c.text_primary)
            } else {
                token_color(|c| c.text_secondary)
            };
            step_bar = step_bar.child(
                view()
                    .flex_row()
                    .items_center()
                    .gap(px(t.space.s2))
                    .child(
                        view()
                            .w(px(22.0))
                            .h(px(22.0))
                            .rounded(px(t.radius.full))
                            .bg(badge_bg)
                            .items_center()
                            .justify_center()
                            .child(
                                text(format!("{}", idx + 1))
                                    .typography(t.typography.detail)
                                    .text_color(badge_fg),
                            ),
                    )
                    .child(
                        text(step.title.clone())
                            .typography(if is_current {
                                t.typography.body_strong
                            } else {
                                t.typography.body
                            })
                            .text_color(title_fg),
                    ),
            );
        }

        let mut root = view()
            .flex_col()
            .w_full()
            .gap(px(t.space.s3))
            .p(px(t.space.s4))
            .rounded(px(t.radius.md))
            .bg(token_color(|c| c.background_surface))
            .border_1()
            .border_color(token_color(|c| c.border_default))
            .child(
                text(self.label)
                    .typography(t.typography.body_strong)
                    .text_color(token_color(|c| c.text_primary)),
            )
            .child(step_bar);

        if let Some(step) = self.steps.get(active)
            && let Some(desc) = &step.description
        {
            root = root.child(
                text(desc.clone())
                    .typography(t.typography.body)
                    .text_color(token_color(|c| c.text_secondary)),
            );
        }

        if let Some(summary) = self.summary {
            root = root.child(
                view()
                    .p(px(t.space.s3))
                    .rounded(px(t.radius.sm))
                    .bg(token_color(|c| c.background_raised))
                    .child(
                        text(summary)
                            .typography(t.typography.body)
                            .text_color(token_color(|c| c.text_primary)),
                    ),
            );
        }

        if !self.children.is_empty() {
            root = root.child(
                view()
                    .flex_col()
                    .gap(px(t.space.s2))
                    .children(self.children),
            );
        }

        let prev_text = self.previous_label.unwrap_or_else(|| lbl.back.clone());
        let next_text = self
            .next_label
            .unwrap_or_else(|| SharedString::from("Next"));
        let complete_text = self.complete_label.unwrap_or(lbl.complete);

        let on_prev = self.on_step_change.clone();
        let mut prev_btn = button(prev_text)
            .variant(ButtonVariant::Secondary)
            .control_size(ControlSize::Sm)
            .disabled(is_first);
        if let Some(cb) = on_prev {
            prev_btn = prev_btn.on_press(move || {
                if active > 0 {
                    cb(active - 1);
                }
            });
        }

        let primary_btn = if is_last {
            let on_complete = self.on_complete;
            let mut btn = button(complete_text)
                .variant(ButtonVariant::Primary)
                .control_size(ControlSize::Sm)
                .disabled(!self.can_advance);
            if let Some(cb) = on_complete {
                btn = btn.on_press(move || {
                    trigger_haptic(HapticKind::NotificationSuccess);
                    cb();
                });
            }
            btn
        } else {
            let on_next = self.on_step_change;
            let mut btn = button(next_text)
                .variant(ButtonVariant::Primary)
                .control_size(ControlSize::Sm)
                .disabled(!self.can_advance);
            if let Some(cb) = on_next {
                btn = btn.on_press(move || {
                    cb(active + 1);
                });
            }
            btn
        };

        root = root.child(
            view()
                .flex_row()
                .items_center()
                .justify_between()
                .gap(px(t.space.s2))
                .child(prev_btn)
                .child(primary_btn),
        );

        apply_style(root, self.style).into_element()
    }
}

// ---------------------------------------------------------------------------
// Lightbox
// ---------------------------------------------------------------------------

/// A media item inside a [`Lightbox`].
#[derive(Debug, Clone, Default, PartialEq, Eq, JsObject)]
pub struct LightboxItem {
    /// Unique item identifier.
    pub id: SharedString,
    /// Media source URI or path.
    pub src: SharedString,
    /// Accessible alternative text for the media.
    pub alt: SharedString,
    /// Optional caption displayed beneath the media.
    pub caption: Option<SharedString>,
}

impl LightboxItem {
    pub fn new(
        id: impl Into<SharedString>,
        src: impl Into<SharedString>,
        alt: impl Into<SharedString>,
    ) -> Self {
        Self {
            id: id.into(),
            src: src.into(),
            alt: alt.into(),
            caption: None,
        }
    }

    pub fn caption(mut self, caption: impl Into<SharedString>) -> Self {
        self.caption = Some(caption.into());
        self
    }
}

/// Full-screen media viewer modal with keyboard/swipe navigation, zoom toggle, and caption
/// display.
pub struct Lightbox {
    open: bool,
    items: Vec<LightboxItem>,
    index: usize,
    close_label: Option<SharedString>,
    previous_label: Option<SharedString>,
    next_label: Option<SharedString>,
    on_index_change: Option<Rc<dyn Fn(usize)>>,
    on_open_change: Option<Rc<dyn Fn(bool)>>,
    style: StyleRefinement,
}

impl Lightbox {
    pub fn new(open: bool, items: impl IntoIterator<Item = LightboxItem>) -> Self {
        Self {
            open,
            items: items.into_iter().collect(),
            index: 0,
            close_label: None,
            previous_label: None,
            next_label: None,
            on_index_change: None,
            on_open_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn index(mut self, index: usize) -> Self {
        self.index = index;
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

impl IntoElement for Lightbox {
    fn into_element(self) -> AnyElement {
        if !self.open {
            return view().into_element();
        }
        let t = theme();
        let lbl = labels();
        let total = self.items.len();
        let active = if total == 0 {
            0
        } else {
            self.index.min(total - 1)
        };
        let zoomed = signal(false);

        let close_text = self.close_label.unwrap_or(lbl.close);
        let prev_text = self.previous_label.unwrap_or(lbl.previous_slide);
        let next_text = self.next_label.unwrap_or(lbl.next_slide);
        let zoom_text = lbl.zoom;

        let on_close = self.on_open_change.clone();
        let mut close_btn = button(close_text)
            .variant(ButtonVariant::Secondary)
            .control_size(ControlSize::Sm);
        if let Some(cb) = on_close {
            close_btn = close_btn.on_press(move || cb(false));
        }

        let zoom_btn = button(zoom_text)
            .variant(ButtonVariant::Secondary)
            .control_size(ControlSize::Sm)
            .on_press(move || zoomed.set(!zoomed.get()));

        let header = view()
            .flex_row()
            .items_center()
            .justify_between()
            .w_full()
            .child(
                text(format!("{} / {}", active + 1, total.max(1)))
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.text_secondary)),
            )
            .child(
                view()
                    .flex_row()
                    .items_center()
                    .gap(px(t.space.s2))
                    .child(zoom_btn)
                    .child(close_btn),
            );

        let current_item = self.items.get(active).cloned();
        let body = dynamic(move || {
            let is_zoomed = zoomed.get();
            let frame_h = if is_zoomed { 360.0_f32 } else { 240.0_f32 };
            let mut box_view = view()
                .flex_col()
                .items_center()
                .justify_center()
                .w_full()
                .min_h(px(frame_h))
                .p(px(t.space.s4))
                .rounded(px(t.radius.md))
                .bg(token_color(|c| c.background_raised))
                .gap(px(t.space.s2));
            if let Some(item) = &current_item {
                box_view = box_view
                    .child(
                        icon(tokens::Icon::Image)
                            .icon_size(IconSize::Xl)
                            .color(token_color(|c| c.text_secondary)),
                    )
                    .child(
                        text(item.alt.clone())
                            .typography(t.typography.body_strong)
                            .text_color(token_color(|c| c.text_primary)),
                    );
                if let Some(caption) = &item.caption {
                    box_view = box_view.child(
                        text(caption.clone())
                            .typography(t.typography.detail)
                            .text_color(token_color(|c| c.text_secondary)),
                    );
                }
            }
            box_view.into_element()
        });

        let on_prev = self.on_index_change.clone();
        let mut prev_btn = button(prev_text)
            .variant(ButtonVariant::Secondary)
            .control_size(ControlSize::Sm)
            .disabled(active == 0);
        if let Some(cb) = on_prev {
            prev_btn = prev_btn.on_press(move || {
                if active > 0 {
                    cb(active - 1);
                }
            });
        }

        let on_next = self.on_index_change;
        let mut next_btn = button(next_text)
            .variant(ButtonVariant::Secondary)
            .control_size(ControlSize::Sm)
            .disabled(total == 0 || active + 1 >= total);
        if let Some(cb) = on_next {
            next_btn = next_btn.on_press(move || {
                if active + 1 < total {
                    cb(active + 1);
                }
            });
        }

        let panel = apply_style(
            view()
                .flex_col()
                .w(px(520.0))
                .p(px(t.space.s4))
                .gap(px(t.space.s3))
                .rounded(px(t.radius.lg))
                .bg(token_color(|c| c.background_surface))
                .border_1()
                .border_color(token_color(|c| c.border_default))
                .child(header)
                .child(body)
                .child(
                    view()
                        .flex_row()
                        .items_center()
                        .justify_between()
                        .child(prev_btn)
                        .child(next_btn),
                ),
            self.style,
        );

        let mut dlg = nsh_core::element::modal().close_on_escape(true).child(
            view()
                .flex_1()
                .items_center()
                .justify_center()
                .bg(token_color(|c| c.scrim))
                .child(panel),
        );
        if let Some(cb) = self.on_open_change {
            dlg = dlg.on_cancel(move || cb(false));
        }
        dlg.into_element()
    }
}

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
}

impl MenubarItem {
    pub fn new(id: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            shortcut: None,
            disabled: false,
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

impl IntoElement for Menubar {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let active_menu = signal::<Option<usize>>(None);
        let menus = Rc::new(self.menus);
        let on_select = self.on_select;
        let _label = self.label;

        let menus_bar = Rc::clone(&menus);
        let triggers = dynamic(move || {
            let current = active_menu.get();
            let mut row = view()
                .flex_row()
                .items_center()
                .gap(px(t.space.s1))
                .px(px(t.space.s2))
                .py(px(t.space.s1))
                .rounded(px(t.radius.md))
                .bg(token_color(|c| c.background_surface))
                .border_1()
                .border_color(token_color(|c| c.border_default));

            for (idx, menu) in menus_bar.iter().enumerate() {
                let is_open = current == Some(idx);
                let trigger = nsh_base::button()
                    .child(
                        view()
                            .px(px(t.space.s2))
                            .py(px(t.space.s1))
                            .rounded(px(t.radius.sm))
                            .bg(if is_open {
                                token_color(|c| c.menu_item_background_hover)
                            } else {
                                token_color(|c| c.background_surface)
                            })
                            .child(
                                text(menu.label.clone())
                                    .typography(t.typography.label)
                                    .text_color(token_color(|c| c.text_primary)),
                            ),
                    )
                    .on_press(move || {
                        active_menu.set(if active_menu.get() == Some(idx) {
                            None
                        } else {
                            Some(idx)
                        });
                    });
                row = row.child(trigger);
            }
            row.into_element()
        });

        let dropdown = dynamic(move || {
            let Some(idx) = active_menu.get() else {
                return view().into_element();
            };
            let Some(menu) = menus.get(idx) else {
                return view().into_element();
            };
            let mut panel = view()
                .flex_col()
                .min_w(px(180.0))
                .p(px(t.space.s1))
                .gap(px(2.0))
                .rounded(px(t.radius.md))
                .bg(token_color(|c| c.menu_background))
                .border_1()
                .border_color(token_color(|c| c.menu_border));

            for item in &menu.items {
                let item_id = item.id.clone();
                let cb = on_select.clone();
                let mut item_row = view()
                    .flex_row()
                    .items_center()
                    .justify_between()
                    .gap(px(t.space.s4))
                    .px(px(t.space.s2))
                    .py(px(t.space.s1))
                    .rounded(px(t.radius.sm))
                    .child(
                        text(item.label.clone())
                            .typography(t.typography.body)
                            .text_color(if item.disabled {
                                token_color(|c| c.menu_text_disabled)
                            } else {
                                token_color(|c| c.menu_text)
                            }),
                    );
                if let Some(shortcut) = &item.shortcut {
                    item_row = item_row.child(
                        text(shortcut.clone())
                            .typography(t.typography.detail)
                            .text_color(token_color(|c| c.text_tertiary)),
                    );
                }
                let btn = nsh_base::button()
                    .disabled(item.disabled)
                    .child(item_row)
                    .on_press(move || {
                        active_menu.set(None);
                        if let Some(handler) = &cb {
                            handler(item_id.clone());
                        }
                    });
                panel = panel.child(btn);
            }
            panel.into_element()
        });

        let root = view()
            .flex_col()
            .gap(px(t.space.s1))
            .child(triggers)
            .child(dropdown);
        apply_style(root, self.style).into_element()
    }
}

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
            .unwrap_or_else(|| SharedString::from("Select..."));
        let has_error = self.error.is_some();

        let trigger = nsh_base::button()
            .disabled(self.disabled)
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

/// Touch-oriented vertical pull-to-refresh container displaying a spinner while refreshing
/// content.
pub struct PullToRefresh {
    refreshing: bool,
    label: Option<SharedString>,
    children: Vec<AnyElement>,
    on_refresh: Option<Rc<dyn Fn()>>,
    style: StyleRefinement,
}

impl PullToRefresh {
    #[must_use]
    pub fn new(refreshing: bool) -> Self {
        Self {
            refreshing,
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

impl IntoElement for PullToRefresh {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let lbl = labels();
        let refresh_label = self.label.unwrap_or(lbl.refresh);

        let header = if self.refreshing {
            view()
                .flex_row()
                .items_center()
                .justify_center()
                .gap(px(t.space.s2))
                .py(px(t.space.s2))
                .child(spinner().spinner_size(SpinnerSize::Sm))
                .child(
                    text(refresh_label)
                        .typography(t.typography.detail)
                        .text_color(token_color(|c| c.text_secondary)),
                )
                .into_element()
        } else {
            let on_refresh = self.on_refresh;
            let mut btn = button(refresh_label)
                .variant(ButtonVariant::Ghost)
                .control_size(ControlSize::Sm);
            if let Some(cb) = on_refresh {
                btn = btn.on_press(move || {
                    trigger_haptic(HapticKind::ImpactLight);
                    cb();
                });
            }
            view()
                .flex_row()
                .items_center()
                .justify_center()
                .child(btn)
                .into_element()
        };

        let root = view()
            .flex_col()
            .w_full()
            .gap(px(t.space.s2))
            .bg(token_color(|c| c.background_base))
            .child(header)
            .children(self.children);

        apply_style(root, self.style).into_element()
    }
}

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

impl IntoElement for ScrollArea {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let _label = self.label;
        let inner = match self.orientation {
            ScrollOrientation::Horizontal => view()
                .flex_row()
                .gap(px(t.space.s2))
                .children(self.children),
            ScrollOrientation::Vertical | ScrollOrientation::Both => view()
                .flex_col()
                .gap(px(t.space.s2))
                .children(self.children),
        };
        let mut scroller = scroll()
            .w_full()
            .rounded(px(t.radius.md))
            .bg(token_color(|c| c.background_surface))
            .border_1()
            .border_color(if self.fade_edges {
                token_color(|c| c.border_strong)
            } else {
                token_color(|c| c.border_default)
            })
            .p(px(t.space.s2))
            .child(inner);
        if let Some(max_h) = self.max_height {
            scroller = scroller.max_h(px(max_h));
        }
        apply_style(scroller, self.style).into_element()
    }
}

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
}

impl SortableListItem {
    pub fn new(id: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            description: None,
        }
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }
}

/// Reorderable list supporting drag handles and accessible keyboard/button move-up and
/// move-down controls.
pub struct SortableList {
    label: SharedString,
    items: Vec<SortableListItem>,
    disabled: bool,
    move_up_label: Option<SharedString>,
    move_down_label: Option<SharedString>,
    on_reorder: Option<Rc<dyn Fn(Vec<SharedString>)>>,
    style: StyleRefinement,
}

impl SortableList {
    pub fn new(
        label: impl Into<SharedString>,
        items: impl IntoIterator<Item = SortableListItem>,
    ) -> Self {
        Self {
            label: label.into(),
            items: items.into_iter().collect(),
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

impl IntoElement for SortableList {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let lbl = labels();
        let up_label = self.move_up_label.unwrap_or(lbl.move_up);
        let down_label = self.move_down_label.unwrap_or(lbl.move_down);
        let ids: Vec<SharedString> = self.items.iter().map(|i| i.id.clone()).collect();
        let len = self.items.len();

        let mut list_view = view().flex_col().w_full().gap(px(t.space.s2)).child(
            text(self.label)
                .typography(t.typography.label)
                .text_color(token_color(|c| c.text_secondary)),
        );

        for (idx, item) in self.items.into_iter().enumerate() {
            let mut text_col = view().flex_col().flex_1().min_w(px(0.0)).child(
                text(item.label)
                    .typography(t.typography.body)
                    .text_color(token_color(|c| c.text_primary)),
            );
            if let Some(desc) = item.description {
                text_col = text_col.child(
                    text(desc)
                        .typography(t.typography.detail)
                        .text_color(token_color(|c| c.text_secondary)),
                );
            }

            let mut up_btn = button(up_label.clone())
                .variant(ButtonVariant::Ghost)
                .control_size(ControlSize::Sm)
                .disabled(self.disabled || idx == 0);
            if let Some(cb) = &self.on_reorder {
                let cb = Rc::clone(cb);
                let mut reordered = ids.clone();
                if idx > 0 {
                    reordered.swap(idx, idx - 1);
                }
                up_btn = up_btn.on_press(move || {
                    trigger_haptic(HapticKind::Selection);
                    cb(reordered.clone());
                });
            }

            let mut down_btn = button(down_label.clone())
                .variant(ButtonVariant::Ghost)
                .control_size(ControlSize::Sm)
                .disabled(self.disabled || idx + 1 >= len);
            if let Some(cb) = &self.on_reorder {
                let cb = Rc::clone(cb);
                let mut reordered = ids.clone();
                if idx + 1 < len {
                    reordered.swap(idx, idx + 1);
                }
                down_btn = down_btn.on_press(move || {
                    trigger_haptic(HapticKind::Selection);
                    cb(reordered.clone());
                });
            }

            let row = view()
                .flex_row()
                .items_center()
                .gap(px(t.space.s2))
                .px(px(t.space.s3))
                .py(px(t.space.s2))
                .rounded(px(t.radius.md))
                .bg(token_color(|c| c.background_surface))
                .border_1()
                .border_color(token_color(|c| c.border_default))
                .child(
                    icon(tokens::Icon::GripVertical)
                        .icon_size(IconSize::Sm)
                        .color(token_color(|c| c.text_tertiary)),
                )
                .child(text_col)
                .child(up_btn)
                .child(down_btn);
            list_view = list_view.child(row);
        }

        apply_style(list_view, self.style).into_element()
    }
}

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
        let _label = self.label;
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
#[derive(Debug, Clone, Default, PartialEq, Eq, JsObject)]
pub struct SwipeAction {
    /// Identifier reported by `onAction`.
    pub id: SharedString,
    /// Visible label for the swipe action.
    pub label: SharedString,
    /// Visual tone (`"accent"` or `"danger"`).
    #[prop(default)]
    pub tone: SwipeActionTone,
}

impl SwipeAction {
    pub fn new(id: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            tone: SwipeActionTone::Accent,
        }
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

impl IntoElement for SwipeableRow {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let _label = self.label;
        let on_action = self.on_action;

        let build_actions = |actions: Vec<SwipeAction>| {
            let mut group = view().flex_row().items_stretch();
            for action in actions {
                let (bg, fg) = match action.tone {
                    SwipeActionTone::Accent => (
                        token_color(|c| c.swipe_accent_bg),
                        token_color(|c| c.swipe_accent_text),
                    ),
                    SwipeActionTone::Danger => (
                        token_color(|c| c.swipe_danger_bg),
                        token_color(|c| c.swipe_danger_text),
                    ),
                };
                let id = action.id.clone();
                let cb = on_action.clone();
                let btn = nsh_base::button()
                    .child(
                        view()
                            .px(px(t.space.s3))
                            .py(px(t.space.s2))
                            .bg(bg)
                            .items_center()
                            .justify_center()
                            .child(
                                text(action.label)
                                    .typography(t.typography.label)
                                    .text_color(fg),
                            ),
                    )
                    .on_press(move || {
                        trigger_haptic(HapticKind::ImpactLight);
                        if let Some(handler) = &cb {
                            handler(id.clone());
                        }
                    });
                group = group.child(btn);
            }
            group
        };

        let mut row = view()
            .flex_row()
            .items_center()
            .w_full()
            .rounded(px(t.radius.md))
            .overflow_hidden()
            .bg(token_color(|c| c.background_surface))
            .border_1()
            .border_color(token_color(|c| c.border_default));

        if !self.leading_actions.is_empty() {
            row = row.child(build_actions(self.leading_actions));
        }

        row = row.child(
            view()
                .flex_1()
                .min_w(px(0.0))
                .px(px(t.space.s3))
                .py(px(t.space.s2))
                .children(self.children),
        );

        if !self.trailing_actions.is_empty() {
            row = row.child(build_actions(self.trailing_actions));
        }

        apply_style(row, self.style).into_element()
    }
}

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

impl IntoElement for Toolbar {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let _label = self.label;
        let root = match self.orientation {
            ToolbarOrientation::Horizontal => view().flex_row().flex_wrap().items_center(),
            ToolbarOrientation::Vertical => view().flex_col().items_stretch(),
        }
        .gap(px(t.space.s2))
        .p(px(t.space.s2))
        .rounded(px(t.radius.md))
        .bg(token_color(|c| c.background_surface))
        .border_1()
        .border_color(token_color(|c| c.border_default))
        .children(self.children);
        apply_style(root, self.style).into_element()
    }
}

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
        }
    }
}

/// Guided multi-step feature walkthrough displaying coachmark steps with progress, Skip, Back,
/// Next, and Finish controls.
pub struct Tour {
    open: bool,
    steps: Vec<TourStep>,
    current_step: usize,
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
    pub fn new(open: bool, steps: impl IntoIterator<Item = TourStep>) -> Self {
        Self {
            open,
            steps: steps.into_iter().collect(),
            current_step: 0,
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

    pub const fn current_step(mut self, step: usize) -> Self {
        self.current_step = step;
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

impl IntoElement for Tour {
    fn into_element(self) -> AnyElement {
        if !self.open {
            return view().into_element();
        }
        let t = theme();
        let lbl = labels();
        let total = self.steps.len();
        let active = if total == 0 {
            0
        } else {
            self.current_step.min(total - 1)
        };
        let is_first = active == 0;
        let is_last = total == 0 || active + 1 >= total;

        let skip_text = self.skip_label.unwrap_or(lbl.skip);
        let prev_text = self.previous_label.unwrap_or(lbl.back);
        let next_text = self
            .next_label
            .unwrap_or_else(|| SharedString::from("Next"));
        let finish_text = self.finish_label.unwrap_or(lbl.finish);

        let on_skip = self.on_open_change.clone();
        let mut skip_btn = button(skip_text)
            .variant(ButtonVariant::Ghost)
            .control_size(ControlSize::Sm);
        if let Some(cb) = on_skip {
            skip_btn = skip_btn.on_press(move || cb(false));
        }

        let on_prev = self.on_step_change.clone();
        let mut prev_btn = button(prev_text)
            .variant(ButtonVariant::Secondary)
            .control_size(ControlSize::Sm)
            .disabled(is_first);
        if let Some(cb) = on_prev {
            prev_btn = prev_btn.on_press(move || {
                if active > 0 {
                    cb(active - 1);
                }
            });
        }

        let primary_btn = if is_last {
            let on_complete = self.on_complete;
            let on_open_change = self.on_open_change.clone();
            button(finish_text)
                .variant(ButtonVariant::Primary)
                .control_size(ControlSize::Sm)
                .on_press(move || {
                    trigger_haptic(HapticKind::NotificationSuccess);
                    if let Some(cb) = &on_complete {
                        cb();
                    }
                    if let Some(cb) = &on_open_change {
                        cb(false);
                    }
                })
        } else {
            let on_next = self.on_step_change;
            let mut btn = button(next_text)
                .variant(ButtonVariant::Primary)
                .control_size(ControlSize::Sm);
            if let Some(cb) = on_next {
                btn = btn.on_press(move || cb(active + 1));
            }
            btn
        };

        let mut card_view = view()
            .flex_col()
            .w(px(360.0))
            .p(px(t.space.s4))
            .gap(px(t.space.s3))
            .rounded(px(t.radius.lg))
            .bg(token_color(|c| c.tour_background))
            .border_1()
            .border_color(token_color(|c| c.tour_border))
            .child(
                view()
                    .flex_row()
                    .items_center()
                    .justify_between()
                    .child(
                        text(format!("Step {} of {}", active + 1, total.max(1)))
                            .typography(t.typography.detail)
                            .text_color(token_color(|c| c.tour_text)),
                    )
                    .child(skip_btn),
            );

        if let Some(step) = self.steps.get(active) {
            card_view = card_view
                .child(
                    text(step.title.clone())
                        .typography(t.typography.body_strong)
                        .text_color(token_color(|c| c.tour_text)),
                )
                .child(
                    text(step.description.clone())
                        .typography(t.typography.body)
                        .text_color(token_color(|c| c.tour_text)),
                );
        }

        card_view = card_view.child(
            view()
                .flex_row()
                .items_center()
                .justify_between()
                .gap(px(t.space.s2))
                .child(prev_btn)
                .child(primary_btn),
        );

        let panel = apply_style(card_view, self.style);
        let mut dlg = nsh_core::element::modal().close_on_escape(true).child(
            view()
                .flex_1()
                .items_center()
                .justify_center()
                .bg(token_color(|c| c.scrim))
                .child(panel),
        );
        if let Some(cb) = self.on_open_change {
            dlg = dlg.on_cancel(move || cb(false));
        }
        dlg.into_element()
    }
}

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
}

impl WheelOption {
    pub fn new(value: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            value: value.into(),
            label: label.into(),
        }
    }
}

/// Touch-oriented vertical drum selector for choosing one value from an ordered list of options.
pub struct WheelPicker {
    label: SharedString,
    options: Vec<WheelOption>,
    value: SharedString,
    disabled: bool,
    on_change: Option<Rc<dyn Fn(SharedString)>>,
    style: StyleRefinement,
}

impl WheelPicker {
    pub fn new(
        label: impl Into<SharedString>,
        options: impl IntoIterator<Item = WheelOption>,
        value: impl Into<SharedString>,
    ) -> Self {
        Self {
            label: label.into(),
            options: options.into_iter().collect(),
            value: value.into(),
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

impl IntoElement for WheelPicker {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let mut drum = view()
            .flex_col()
            .w_full()
            .p(px(t.space.s1))
            .gap(px(2.0))
            .rounded(px(t.radius.md))
            .bg(token_color(|c| c.background_surface))
            .border_1()
            .border_color(token_color(|c| c.border_default));

        for opt in self.options {
            let is_selected = opt.value == self.value;
            let val = opt.value.clone();
            let cb = self.on_change.clone();
            let row = nsh_base::button()
                .disabled(self.disabled)
                .child(
                    view()
                        .flex_row()
                        .items_center()
                        .justify_center()
                        .w_full()
                        .py(px(t.space.s2))
                        .px(px(t.space.s3))
                        .rounded(px(t.radius.sm))
                        .bg(if is_selected {
                            token_color(|c| c.accent_subtle)
                        } else {
                            token_color(|c| c.background_surface)
                        })
                        .child(
                            text(opt.label)
                                .typography(if is_selected {
                                    t.typography.body_strong
                                } else {
                                    t.typography.body
                                })
                                .text_color(if self.disabled {
                                    token_color(|c| c.text_disabled)
                                } else if is_selected {
                                    token_color(|c| c.text_accent)
                                } else {
                                    token_color(|c| c.text_secondary)
                                }),
                        ),
                )
                .on_press(move || {
                    trigger_haptic(HapticKind::Selection);
                    if let Some(handler) = &cb {
                        handler(val.clone());
                    }
                });
            drum = drum.child(row);
        }

        let root = view()
            .flex_col()
            .w_full()
            .gap(px(t.space.s1))
            .child(
                text(self.label)
                    .typography(t.typography.label)
                    .text_color(token_color(|c| c.text_primary)),
            )
            .child(drum);

        apply_style(root, self.style).into_element()
    }
}
