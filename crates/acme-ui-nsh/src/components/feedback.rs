//! Status and feedback components:
//! [`Badge`], [`CountBadge`], [`Banner`], [`Spinner`], [`ProgressBar`], [`ProgressRing`],
//! [`Toast`], [`ToastQueue`].

use std::f32::consts::{FRAC_PI_2, TAU};
use std::rc::Rc;

use acme_tokens as tokens;
use nsh_core::canvas::LineCap;
use nsh_core::element::StyleRefinement;
use nsh_core::prelude::*;

use crate::a11y::{apply_style, styled_root};
use crate::components::media::{IconSize, icon};
use crate::defaults::defaults;
use crate::labels::labels;
use crate::theme::{TypographyExt as _, active_hsla, reduced_motion, theme, token_color};
use crate::variants::{BadgeToneStyle, BannerToneStyle};

/// Semantic tone for [`Badge`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum BadgeTone {
    #[default]
    Neutral,
    Accent,
    Success,
    Warning,
    Danger,
}

/// Compact status pill with optional leading dot or icon.
pub struct Badge {
    label: SharedString,
    tone: Option<BadgeToneStyle>,
    dot: bool,
    icon: Option<tokens::Icon>,
    style: StyleRefinement,
}

impl Badge {
    pub fn new(label: impl Into<SharedString>) -> Self {
        Self {
            label: label.into(),
            tone: None,
            dot: false,
            icon: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn tone(mut self, tone: impl Into<BadgeToneStyle>) -> Self {
        self.tone = Some(tone.into());
        self
    }

    pub const fn dot(mut self, dot: bool) -> Self {
        self.dot = dot;
        self
    }

    pub const fn icon(mut self, icon: tokens::Icon) -> Self {
        self.icon = Some(icon);
        self
    }
}

styled_root!(Badge);

impl IntoElement for Badge {
    fn into_element(self) -> AnyElement {
        let tone = self
            .tone
            .or_else(|| defaults().badge.resolved_tone())
            .unwrap_or(BadgeToneStyle::BuiltIn(BadgeTone::Neutral));
        let t = theme();

        let (bg, fg, dot_c) = match tone {
            BadgeToneStyle::BuiltIn(BadgeTone::Neutral) => (
                token_color(|c| c.badge_neutral_background),
                token_color(|c| c.badge_neutral_text),
                token_color(|c| c.text_secondary),
            ),
            BadgeToneStyle::BuiltIn(BadgeTone::Accent) => (
                token_color(|c| c.badge_accent_background),
                token_color(|c| c.badge_accent_text),
                token_color(|c| c.accent_default),
            ),
            BadgeToneStyle::BuiltIn(BadgeTone::Success) => (
                token_color(|c| c.badge_success_background),
                token_color(|c| c.badge_success_text),
                token_color(|c| c.status_success),
            ),
            BadgeToneStyle::BuiltIn(BadgeTone::Warning) => (
                token_color(|c| c.badge_warning_background),
                token_color(|c| c.badge_warning_text),
                token_color(|c| c.status_warning),
            ),
            BadgeToneStyle::BuiltIn(BadgeTone::Danger) => (
                token_color(|c| c.badge_danger_background),
                token_color(|c| c.badge_danger_text),
                token_color(|c| c.status_danger),
            ),
            BadgeToneStyle::Custom(custom) => (
                custom.appearance.background.resolve(),
                custom.appearance.foreground.resolve(),
                custom.appearance.dot.resolve(),
            ),
        };

        let mut pill = view()
            .flex_row()
            .items_center()
            .gap(px(t.space.s1))
            .px(px(t.space.s2))
            .py(px(2.0))
            .rounded(px(t.radius.full))
            .bg(bg);

        if self.dot {
            pill = pill.child(view().size(px(6.0)).rounded(px(t.radius.full)).bg(dot_c));
        }
        if let Some(ic) = self.icon {
            pill = pill.child(icon(ic).icon_size(IconSize::Sm).text_color(fg));
        }
        apply_style(
            pill.child(
                text(self.label)
                    .typography(t.typography.footnote)
                    .text_color(fg),
            ),
            self.style,
        )
        .into_element()
    }
}

/// Numeric counter badge, standalone or anchored to a child element.
pub struct CountBadge {
    count: u32,
    max: u32,
    label: Option<SharedString>,
    child: Option<AnyElement>,
    style: StyleRefinement,
}

impl CountBadge {
    pub fn new(count: u32) -> Self {
        Self {
            count,
            max: 99,
            label: None,
            child: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn max(mut self, max: u32) -> Self {
        self.max = max;
        self
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub fn child(mut self, child: impl IntoElement) -> Self {
        self.child = Some(child.into_element());
        self
    }
}

styled_root!(CountBadge);

impl IntoElement for CountBadge {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let text_val = if self.count > self.max {
            SharedString::from(format!("{}+", self.max))
        } else {
            SharedString::from(self.count.to_string())
        };
        let mut badge = view()
            .min_w(px(18.0))
            .h(px(18.0))
            .px(px(5.0))
            .rounded(px(t.radius.full))
            .items_center()
            .justify_center()
            .bg(token_color(|c| c.danger_default))
            .child(
                text(text_val)
                    .typography(t.typography.footnote)
                    .text_color(token_color(|c| c.text_on_danger)),
            );
        if let Some(lbl) = self.label {
            badge = badge.label(lbl);
        }
        if let Some(child) = self.child {
            apply_style(
                view()
                    .relative()
                    .child(child)
                    .child(badge.absolute().top(px(-6.0)).right(px(-6.0))),
                self.style,
            )
            .into_element()
        } else {
            apply_style(badge, self.style).into_element()
        }
    }
}

/// Semantic tone for [`Banner`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum BannerTone {
    #[default]
    Info,
    Success,
    Warning,
    Danger,
}

/// Full-width inline callout banner with optional title, action, and dismiss button.
pub struct Banner {
    message: SharedString,
    tone: Option<BannerToneStyle>,
    title: Option<SharedString>,
    action: Option<AnyElement>,
    dismiss_label: Option<SharedString>,
    on_dismiss: Option<Rc<dyn Fn()>>,
    style: StyleRefinement,
}

impl Banner {
    pub fn new(message: impl Into<SharedString>) -> Self {
        Self {
            message: message.into(),
            tone: None,
            title: None,
            action: None,
            dismiss_label: None,
            on_dismiss: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn tone(mut self, tone: impl Into<BannerToneStyle>) -> Self {
        self.tone = Some(tone.into());
        self
    }

    pub fn title(mut self, title: impl Into<SharedString>) -> Self {
        self.title = Some(title.into());
        self
    }

    pub fn action(mut self, action: impl IntoElement) -> Self {
        self.action = Some(action.into_element());
        self
    }

    pub fn dismiss_label(mut self, label: impl Into<SharedString>) -> Self {
        self.dismiss_label = Some(label.into());
        self
    }

    pub fn on_dismiss(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_dismiss = Some(Rc::new(handler));
        self
    }
}

styled_root!(Banner);

impl IntoElement for Banner {
    fn into_element(self) -> AnyElement {
        let tone = self
            .tone
            .or_else(|| defaults().banner.resolved_tone())
            .unwrap_or(BannerToneStyle::BuiltIn(BannerTone::Info));
        let t = theme();
        let l = labels();

        let (bg, border, accent, ic) = match tone {
            BannerToneStyle::BuiltIn(BannerTone::Info) => (
                token_color(|c| c.banner_info_background),
                token_color(|c| c.banner_info_accent),
                token_color(|c| c.banner_info_accent),
                tokens::Icon::Info,
            ),
            BannerToneStyle::BuiltIn(BannerTone::Success) => (
                token_color(|c| c.banner_success_background),
                token_color(|c| c.banner_success_accent),
                token_color(|c| c.banner_success_accent),
                tokens::Icon::CircleCheck,
            ),
            BannerToneStyle::BuiltIn(BannerTone::Warning) => (
                token_color(|c| c.banner_warning_background),
                token_color(|c| c.banner_warning_accent),
                token_color(|c| c.banner_warning_accent),
                tokens::Icon::TriangleAlert,
            ),
            BannerToneStyle::BuiltIn(BannerTone::Danger) => (
                token_color(|c| c.banner_danger_background),
                token_color(|c| c.banner_danger_accent),
                token_color(|c| c.banner_danger_accent),
                tokens::Icon::CircleAlert,
            ),
            BannerToneStyle::Custom(custom) => (
                custom.appearance.background.resolve(),
                custom.appearance.border.resolve(),
                custom.appearance.accent.resolve(),
                tokens::Icon::Info,
            ),
        };

        let mut text_col = view().flex_col().flex_1().gap(px(t.space.s1));
        if let Some(title) = self.title {
            text_col = text_col.child(
                text(title)
                    .typography(t.typography.label)
                    .text_color(token_color(|c| c.text_primary)),
            );
        }
        text_col = text_col.child(
            text(self.message)
                .typography(t.typography.body)
                .text_color(token_color(|c| c.text_secondary)),
        );

        let mut row = view()
            .flex_row()
            .items_start()
            .gap(px(t.space.s3))
            .p(px(t.space.s3))
            .rounded(px(t.radius.md))
            .bg(bg)
            .border_1()
            .border_color(border)
            .role(AccessibilityRole::Alert)
            .child(icon(ic).icon_size(IconSize::Md).text_color(accent))
            .child(text_col);

        if let Some(action) = self.action {
            row = row.child(action);
        }
        if let Some(cb) = self.on_dismiss {
            let dismiss_lbl = self.dismiss_label.unwrap_or(l.dismiss);
            row = row.child(
                nsh_base::button()
                    .accessibility_label(Some(dismiss_lbl))
                    .size(px(24.0))
                    .items_center()
                    .justify_center()
                    .rounded(px(t.radius.sm))
                    .hover(|s| s.bg(token_color(|c| c.control_hover)))
                    .on_press(move |(): &()| cb())
                    .child(
                        icon(tokens::Icon::X)
                            .icon_size(IconSize::Sm)
                            .text_color(token_color(|c| c.text_secondary)),
                    ),
            );
        }

        apply_style(row, self.style).into_element()
    }
}

/// Size token for [`Spinner`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum SpinnerSize {
    Sm,
    #[default]
    Md,
    Lg,
}

impl SpinnerSize {
    #[must_use]
    pub const fn pixels(self) -> f32 {
        match self {
            Self::Sm => 14.0,
            Self::Md => 20.0,
            Self::Lg => 28.0,
        }
    }
}

/// Indeterminate loading spinner drawn on a native canvas (respects Reduce Motion).
pub struct Spinner {
    size: Option<SpinnerSize>,
    label: Option<SharedString>,
    color: Option<AdaptiveColor>,
    style: StyleRefinement,
}

/// Creates a [`Spinner`].
pub fn spinner() -> Spinner {
    Spinner {
        size: None,
        label: None,
        color: None,
        style: StyleRefinement::default(),
    }
}

impl Spinner {
    pub const fn spinner_size(mut self, size: SpinnerSize) -> Self {
        self.size = Some(size);
        self
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub fn color(mut self, color: impl Into<AdaptiveColor>) -> Self {
        self.color = Some(color.into());
        self
    }
}

styled_root!(Spinner);

impl IntoElement for Spinner {
    fn into_element(self) -> AnyElement {
        let sz = self
            .size
            .or_else(|| defaults().spinner.size)
            .unwrap_or_default();
        let dim = sz.pixels();
        let stroke = (dim * 0.12).max(2.0);
        let radius = (dim - stroke) * 0.5;
        let center = dim * 0.5;
        let arc_color = self
            .color
            .unwrap_or_else(|| token_color(|c| c.accent_default));
        let track_color = token_color(|c| c.border_default);

        let painter = move || {
            let fg = color(arc_color);
            let bg = color(track_color);
            Painter::new()
                .stroke_color(bg)
                .line_width(stroke)
                .begin_path()
                .arc(center, center, radius, 0.0, TAU)
                .stroke()
                .stroke_color(fg)
                .line_width(stroke)
                .line_cap(LineCap::Round)
                .begin_path()
                .arc(center, center, radius, -FRAC_PI_2, FRAC_PI_2)
                .stroke()
        };

        let mut host = view()
            .size(px(dim))
            .items_center()
            .justify_center()
            .role(AccessibilityRole::Progressbar)
            .child(canvas(painter).size(px(dim)));

        if let Some(lbl) = self.label {
            host = host.label(lbl);
        }
        let _reduced = reduced_motion();
        apply_style(host, self.style).into_element()
    }
}

/// Linear progress bar (`0.0..=1.0` determinate, or `None` indeterminate).
pub struct ProgressBar {
    value: Option<f32>,
    label: Option<SharedString>,
    style: StyleRefinement,
}

impl ProgressBar {
    pub fn new(value: Option<f32>) -> Self {
        Self {
            value,
            label: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }
}

styled_root!(ProgressBar);

impl IntoElement for ProgressBar {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let pct = self.value.map_or(0.35, |v| v.clamp(0.0, 1.0));
        let mut bar = nsh_base::progress()
            .value(self.value.map_or(0.0, |v| v.clamp(0.0, 1.0)))
            .indeterminate(self.value.is_none())
            .w_full()
            .h(px(6.0))
            .rounded(px(t.radius.full))
            .overflow_hidden()
            .bg(token_color(|c| c.progress_track))
            .child(
                view()
                    .h_full()
                    .w(percentage(pct))
                    .rounded(px(t.radius.full))
                    .bg(token_color(|c| c.progress_fill)),
            );
        if let Some(lbl) = self.label {
            bar = bar.accessibility_label(Some(lbl));
        }
        apply_style(view().w_full().child(bar), self.style).into_element()
    }
}

/// Size token for [`ProgressRing`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum ProgressRingSize {
    Sm,
    #[default]
    Md,
    Lg,
}

impl ProgressRingSize {
    #[must_use]
    pub const fn pixels(self) -> f32 {
        match self {
            Self::Sm => 32.0,
            Self::Md => 48.0,
            Self::Lg => 64.0,
        }
    }
}

/// Circular determinate progress ring drawn on a native canvas.
pub struct ProgressRing {
    value: f32,
    label: Option<SharedString>,
    ring_size: Option<ProgressRingSize>,
    show_value: bool,
    style: StyleRefinement,
}

impl ProgressRing {
    pub fn new(value: f32) -> Self {
        Self {
            value,
            label: None,
            ring_size: None,
            show_value: false,
            style: StyleRefinement::default(),
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub const fn ring_size(mut self, size: ProgressRingSize) -> Self {
        self.ring_size = Some(size);
        self
    }

    pub const fn show_value(mut self, show: bool) -> Self {
        self.show_value = show;
        self
    }
}

styled_root!(ProgressRing);

impl IntoElement for ProgressRing {
    fn into_element(self) -> AnyElement {
        let sz = self
            .ring_size
            .or_else(|| defaults().progress_ring.size)
            .unwrap_or_default();
        let dim = sz.pixels();
        let stroke = (dim * 0.1).max(3.0);
        let radius = (dim - stroke) * 0.5;
        let center = dim * 0.5;
        let clamped = self.value.clamp(0.0, 1.0);
        let t = theme();

        let painter = move || {
            let track = active_hsla(|c| c.progress_track);
            let fill = active_hsla(|c| c.progress_fill);
            let mut p = Painter::new()
                .stroke_color(track)
                .line_width(stroke)
                .begin_path()
                .arc(center, center, radius, 0.0, TAU)
                .stroke();
            if clamped > 0.0 {
                p = p
                    .stroke_color(fill)
                    .line_width(stroke)
                    .line_cap(LineCap::Round)
                    .begin_path()
                    .arc(
                        center,
                        center,
                        radius,
                        -FRAC_PI_2,
                        -FRAC_PI_2 + clamped * TAU,
                    )
                    .stroke();
            }
            p
        };

        let mut host = view()
            .relative()
            .size(px(dim))
            .items_center()
            .justify_center()
            .role(AccessibilityRole::Progressbar)
            .child(canvas(painter).size(px(dim)));

        if let Some(lbl) = self.label {
            host = host.label(lbl);
        }
        if self.show_value {
            let pct_label = SharedString::from(format!("{}%", (clamped * 100.0).round() as u32));
            host = host.child(
                view()
                    .absolute()
                    .inset_0()
                    .items_center()
                    .justify_center()
                    .child(
                        text(pct_label)
                            .typography(t.typography.footnote)
                            .text_color(token_color(|c| c.text_primary)),
                    ),
            );
        }

        apply_style(host, self.style).into_element()
    }
}

/// Transient notification bar (`Toast`).
pub struct Toast {
    open: bool,
    message: SharedString,
    action: Option<AnyElement>,
    duration: u64,
    on_close: Option<Rc<dyn Fn()>>,
    style: StyleRefinement,
}

impl Toast {
    pub fn new(message: impl Into<SharedString>) -> Self {
        Self {
            open: true,
            message: message.into(),
            action: None,
            duration: 4000,
            on_close: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn open(mut self, open: bool) -> Self {
        self.open = open;
        self
    }

    pub fn action(mut self, action: impl IntoElement) -> Self {
        self.action = Some(action.into_element());
        self
    }

    pub const fn duration(mut self, millis: u64) -> Self {
        self.duration = millis;
        self
    }

    pub fn on_close(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_close = Some(Rc::new(handler));
        self
    }
}

styled_root!(Toast);

impl IntoElement for Toast {
    fn into_element(self) -> AnyElement {
        if !self.open {
            return view().into_element();
        }
        let t = theme();
        let l = labels();
        let _dur = self.duration;
        let mut row = view()
            .flex_row()
            .items_center()
            .gap(px(t.space.s3))
            .px(px(t.space.s4))
            .py(px(t.space.s3))
            .rounded(px(t.radius.md))
            .bg(token_color(|c| c.toast_background))
            .role(AccessibilityRole::Alert)
            .child(
                text(self.message)
                    .flex_1()
                    .typography(t.typography.body)
                    .text_color(token_color(|c| c.toast_text)),
            );

        if let Some(action) = self.action {
            row = row.child(action);
        }
        if let Some(cb) = self.on_close {
            row = row.child(
                nsh_base::button()
                    .accessibility_label(Some(l.close))
                    .size(px(22.0))
                    .items_center()
                    .justify_center()
                    .rounded(px(t.radius.sm))
                    .on_press(move |(): &()| cb())
                    .child(
                        icon(tokens::Icon::X)
                            .icon_size(IconSize::Sm)
                            .text_color(token_color(|c| c.toast_text)),
                    ),
            );
        }
        apply_style(row, self.style).into_element()
    }
}

/// Entry stored inside a [`ToastQueue`].
#[derive(Debug, Clone, PartialEq, Eq, Default, JsObject)]
pub struct QueuedToast {
    pub id: SharedString,
    pub message: SharedString,
}

impl QueuedToast {
    pub fn new(id: impl Into<SharedString>, message: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            message: message.into(),
        }
    }
}

/// Stack of queued [`Toast`] notifications.
pub struct ToastQueue {
    toasts: Vec<QueuedToast>,
    on_close: Option<Rc<dyn Fn(SharedString)>>,
    style: StyleRefinement,
}

impl ToastQueue {
    pub fn new(toasts: impl IntoIterator<Item = QueuedToast>) -> Self {
        Self {
            toasts: toasts.into_iter().collect(),
            on_close: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn on_close(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_close = Some(Rc::new(handler));
        self
    }
}

styled_root!(ToastQueue);

impl IntoElement for ToastQueue {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let on_close = self.on_close;
        let mut stack = view().flex_col().gap(px(t.space.s2));
        for item in self.toasts {
            let mut toast = Toast::new(item.message);
            if let Some(cb) = &on_close {
                let cb = cb.clone();
                let id = item.id;
                toast = toast.on_close(move || cb(id.clone()));
            }
            stack = stack.child(toast);
        }
        apply_style(stack, self.style).into_element()
    }
}
