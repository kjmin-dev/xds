//! Status and feedback components:
//! [`Badge`], [`CountBadge`], [`Banner`], [`Spinner`], [`ProgressBar`], [`ProgressRing`],
//! [`Toast`], [`ToastQueue`].

use std::f32::consts::{FRAC_PI_2, TAU};
use std::rc::Rc;
use std::time::Duration;

use acme_tokens as tokens;
use nsh_core::canvas::LineCap;
use nsh_core::element::StyleRefinement;
use nsh_core::prelude::*;

use crate::a11y::{apply_style, styled_root};
use crate::components::media::{IconSize, icon};
use crate::defaults::defaults;
use crate::direction::direction;
use crate::labels::labels;
use crate::theme::{
    TypographyExt as _, active_hsla, motion_tokens, reduced_motion, theme, token_color,
};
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
                    .child(badge.absolute().top(px(-6.0)).end(px(-6.0))),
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

impl BannerTone {
    /// The mark of the tone, in a [`Banner`] and in a [`Toast`]: each has its own, so the tone
    /// does not depend on color.
    const fn mark(self) -> tokens::Icon {
        match self {
            Self::Info => tokens::Icon::Info,
            Self::Success => tokens::Icon::CircleCheck,
            Self::Warning => tokens::Icon::TriangleAlert,
            Self::Danger => tokens::Icon::CircleAlert,
        }
    }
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

        let (bg, border, accent, base_tone) = match tone {
            BannerToneStyle::BuiltIn(BannerTone::Info) => (
                token_color(|c| c.banner_info_background),
                token_color(|c| c.banner_info_accent),
                token_color(|c| c.banner_info_accent),
                BannerTone::Info,
            ),
            BannerToneStyle::BuiltIn(BannerTone::Success) => (
                token_color(|c| c.banner_success_background),
                token_color(|c| c.banner_success_accent),
                token_color(|c| c.banner_success_accent),
                BannerTone::Success,
            ),
            BannerToneStyle::BuiltIn(BannerTone::Warning) => (
                token_color(|c| c.banner_warning_background),
                token_color(|c| c.banner_warning_accent),
                token_color(|c| c.banner_warning_accent),
                BannerTone::Warning,
            ),
            BannerToneStyle::BuiltIn(BannerTone::Danger) => (
                token_color(|c| c.banner_danger_background),
                token_color(|c| c.banner_danger_accent),
                token_color(|c| c.banner_danger_accent),
                BannerTone::Danger,
            ),
            BannerToneStyle::Custom(custom) => (
                custom.appearance.background.resolve(),
                custom.appearance.border.resolve(),
                custom.appearance.accent.resolve(),
                custom.base,
            ),
        };
        let role = match base_tone {
            BannerTone::Info | BannerTone::Success => AccessibilityRole::Status,
            BannerTone::Warning | BannerTone::Danger => AccessibilityRole::Alert,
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
            .role(role)
            .child(
                icon(base_tone.mark())
                    .icon_size(IconSize::Md)
                    .text_color(accent),
            )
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

/// How much of the bar the part is that goes across one of unknown length.
const PASSING_PART: f32 = 2.0 / 5.0;

/// The part that comes in at the start of a bar of unknown length and leaves at its end, over and
/// over. Where the user asked for less motion nothing goes across: the whole bar has a paler fill.
fn passing_fill() -> AnyElement {
    let t = theme();
    dynamic(move || {
        let part = view()
            .h_full()
            .rounded(px(t.radius.full))
            .bg(token_color(|c| c.progress_fill));
        if reduced_motion() {
            return part.w_full().opacity(0.5).into_element();
        }
        let motion = motion_tokens();
        let [x1, y1, x2, y2] = motion.easing_standard;
        let along = animated_value(0.0);
        // A part is moved by points, not by a share of what it is in.
        let width = animated_value(0.0);
        let places = if direction().is_rtl() {
            [1.0, -PASSING_PART]
        } else {
            [-PASSING_PART, 1.0]
        };
        let at = along.interpolate(&[0.0, 1.0], &places).mul(&width);
        let beat = Timing::new(
            motion.duration_pulse.as_secs_f32() * 1000.0,
            Easing::Bezier(x1, y1, x2, y2),
        );
        drop(Animation::timing(&along, 1.0, beat).looped(None).start());
        view()
            .absolute()
            .inset_0()
            .on_layout(move |at: &Bounds<Points>| width.set(at.size.width.0))
            .child(
                part.absolute()
                    .left_0()
                    .w(percentage(PASSING_PART))
                    .bind_translate_x(&at),
            )
            .into_element()
    })
    .into_element()
}

/// How far along something is (`0.0..=1.0`), or that it goes on where nobody knows how far
/// (`None`): a part of the bar goes across it, and assistive technology hears no percentage.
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
        let value = self.value.map(|value| value.clamp(0.0, 1.0));
        let mut bar = nsh_base::progress()
            // A percentage, as it is read.
            .value(value.map_or(0.0, |value| (value * 100.0).round()))
            .indeterminate(self.value.is_none())
            .w_full()
            .h(px(6.0))
            .rounded(px(t.radius.full))
            .overflow_hidden()
            .bg(token_color(|c| c.progress_track))
            .child(value.map_or_else(passing_fill, |value| {
                view()
                    .h_full()
                    .w(percentage(value))
                    .rounded(px(t.radius.full))
                    .bg(token_color(|c| c.progress_fill))
                    .into_element()
            }));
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

/// What a [`Toast`] reports: something that went well, that went wrong, or neither.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum ToastTone {
    #[default]
    Neutral,
    Info,
    Success,
    Warning,
    Danger,
}

/// Transient notification bar (`Toast`), which leaves on its own after `duration`.
pub struct Toast {
    open: bool,
    message: SharedString,
    tone: Option<ToastTone>,
    action: Option<AnyElement>,
    duration: Option<u64>,
    on_close: Option<Rc<dyn Fn()>>,
    style: StyleRefinement,
}

impl Toast {
    pub fn new(message: impl Into<SharedString>) -> Self {
        Self {
            open: true,
            message: message.into(),
            tone: None,
            action: None,
            duration: None,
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

    /// What it reports: each tone but `Neutral` puts its own mark before the message. Assistive
    /// technology reads the message alone, so say there what went wrong.
    pub const fn tone(mut self, tone: ToastTone) -> Self {
        self.tone = Some(tone);
        self
    }

    /// How long it stays, in milliseconds: `motion.duration.toast` unless set, and zero keeps it
    /// until it is closed.
    pub const fn duration(mut self, millis: u64) -> Self {
        self.duration = Some(millis);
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
        let shown = signal(true);
        let closable = self.on_close.is_some();
        let on_close = self.on_close;
        let leave = move || {
            shown.set(false);
            if let Some(on_close) = &on_close {
                on_close();
            }
        };
        let stay = self
            .duration
            .map_or_else(|| motion_tokens().duration_toast, Duration::from_millis);
        if !stay.is_zero() {
            let leave = leave.clone();
            set_timeout(stay, move || {
                // Closed by hand before its time, it has said so already.
                if shown.get_untracked() {
                    leave();
                }
            });
        }
        let mark = match self
            .tone
            .or_else(|| defaults().toast.tone)
            .unwrap_or_default()
        {
            ToastTone::Neutral => None,
            ToastTone::Info => Some((BannerTone::Info, token_color(|c| c.toast_info))),
            ToastTone::Success => Some((BannerTone::Success, token_color(|c| c.toast_success))),
            ToastTone::Warning => Some((BannerTone::Warning, token_color(|c| c.toast_warning))),
            ToastTone::Danger => Some((BannerTone::Danger, token_color(|c| c.toast_danger))),
        };
        let mut row =
            view()
                .flex_row()
                .items_center()
                .gap(px(t.space.s3))
                .px(px(t.space.s4))
                .py(px(t.space.s3))
                .rounded(px(t.radius.md))
                .bg(token_color(|c| c.toast_background))
                .role(AccessibilityRole::Status)
                .style_when(move || !shown.get(), |st| st.hidden())
                .children(mark.map(|(tone, color)| {
                    icon(tone.mark()).icon_size(IconSize::Md).text_color(color)
                }))
                .child(
                    text(self.message)
                        .flex_1()
                        .typography(t.typography.body)
                        .text_color(token_color(|c| c.toast_text)),
                );

        if let Some(action) = self.action {
            row = row.child(action);
        }
        if closable {
            row = row.child(
                nsh_base::button()
                    .accessibility_label(Some(l.close))
                    .size(px(22.0))
                    .items_center()
                    .justify_center()
                    .rounded(px(t.radius.sm))
                    .on_press(move |(): &()| leave())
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
    /// What it reports, as a [`Toast`]'s `tone`.
    #[prop(default)]
    pub tone: ToastTone,
}

impl QueuedToast {
    pub fn new(id: impl Into<SharedString>, message: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            message: message.into(),
            tone: ToastTone::Neutral,
        }
    }

    pub const fn tone(mut self, tone: ToastTone) -> Self {
        self.tone = tone;
        self
    }
}

/// The app's [`Toast`]s one at a time, in the order they were raised: the next comes
/// `motion.duration.normal` after the last has gone.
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
        let gap = motion_tokens().duration_normal;
        let on_close = self.on_close;
        let toasts = self.toasts;
        let at = signal(0_usize);
        let shown = dynamic(move || {
            let index = at.get();
            let Some(item) = toasts.get(index) else {
                return view().into_element();
            };
            let id = item.id.clone();
            let on_close = on_close.clone();
            Toast::new(item.message.clone())
                .tone(item.tone)
                .on_close(move || {
                    set_timeout(gap, move || at.set(index + 1));
                    // An app that takes the toast from its list makes the queue again, from the
                    // next one.
                    if let Some(on_close) = &on_close {
                        on_close(id.clone());
                    }
                })
                .into_element()
        });
        apply_style(view().child(shown), self.style).into_element()
    }
}

/// Fill color tone of a [`Meter`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum MeterTone {
    /// Derives success, warning, or danger from `low`, `high`, and `optimum`.
    #[default]
    Auto,
    /// Accent fill tone.
    Accent,
    /// Positive / healthy fill tone.
    Success,
    /// Cautionary fill tone.
    Warning,
    /// Critical / danger fill tone.
    Danger,
}

/// Displays a scalar measurement within a known range with optional threshold coloring.
pub struct Meter {
    value: f32,
    label: SharedString,
    min: f32,
    max: f32,
    low: Option<f32>,
    high: Option<f32>,
    optimum: Option<f32>,
    value_label: Option<SharedString>,
    tone: Option<MeterTone>,
    style: StyleRefinement,
}

impl Meter {
    pub fn new(value: f32, label: impl Into<SharedString>) -> Self {
        Self {
            value,
            label: label.into(),
            min: 0.0,
            max: 100.0,
            low: None,
            high: None,
            optimum: None,
            value_label: None,
            tone: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn min(mut self, min: f32) -> Self {
        self.min = min;
        self
    }

    pub const fn max(mut self, max: f32) -> Self {
        self.max = max;
        self
    }

    pub const fn low(mut self, low: f32) -> Self {
        self.low = Some(low);
        self
    }

    pub const fn high(mut self, high: f32) -> Self {
        self.high = Some(high);
        self
    }

    pub const fn optimum(mut self, optimum: f32) -> Self {
        self.optimum = Some(optimum);
        self
    }

    pub fn value_label(mut self, value_label: impl Into<SharedString>) -> Self {
        self.value_label = Some(value_label.into());
        self
    }

    pub const fn tone(mut self, tone: MeterTone) -> Self {
        self.tone = Some(tone);
        self
    }
}

styled_root!(Meter);

fn resolve_meter_tone(
    value: f32,
    min: f32,
    max: f32,
    low: Option<f32>,
    high: Option<f32>,
    optimum: Option<f32>,
    tone: MeterTone,
) -> MeterTone {
    if tone != MeterTone::Auto {
        return tone;
    }
    if low.is_none() && high.is_none() {
        return MeterTone::Accent;
    }
    let clamped = value.clamp(min, max);
    let lo = low.unwrap_or(min);
    let hi = high.unwrap_or(max);
    let opt = optimum.unwrap_or_else(|| f32::midpoint(min, max));
    let region = |n: f32| -> i32 {
        if n < lo {
            0
        } else if n > hi {
            2
        } else {
            1
        }
    };
    match (region(clamped) - region(opt)).abs() {
        0 => MeterTone::Success,
        1 => MeterTone::Warning,
        _ => MeterTone::Danger,
    }
}

impl IntoElement for Meter {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let requested = self
            .tone
            .or_else(|| defaults().meter.tone)
            .unwrap_or_default();
        let resolved = resolve_meter_tone(
            self.value,
            self.min,
            self.max,
            self.low,
            self.high,
            self.optimum,
            requested,
        );
        let span = self.max - self.min;
        let fraction = if span.is_finite() && span > 0.0 {
            ((self.value.clamp(self.min, self.max) - self.min) / span).clamp(0.0, 1.0)
        } else {
            0.0
        };
        let fill_color = match resolved {
            MeterTone::Auto | MeterTone::Accent => token_color(|c| c.progress_fill),
            MeterTone::Success => token_color(|c| c.status_success),
            MeterTone::Warning => token_color(|c| c.status_warning),
            MeterTone::Danger => token_color(|c| c.status_danger),
        };

        let mut header = view()
            .w_full()
            .flex_row()
            .items_baseline()
            .justify_between()
            .gap(px(t.space.s2))
            .child(
                text(self.label.clone())
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.text_primary)),
            );
        if let Some(readout) = self.value_label {
            header = header.child(
                text(readout)
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.text_secondary)),
            );
        }

        let track = view()
            .label(self.label)
            .w_full()
            .h(px(t.space.s2))
            .rounded(px(t.radius.full))
            .bg(token_color(|c| c.progress_track))
            .overflow_hidden()
            .child(
                view()
                    .h_full()
                    .w(percentage(fraction))
                    .rounded(px(t.radius.full))
                    .bg(fill_color),
            );

        let host = view()
            .w_full()
            .flex_col()
            .gap(px(t.space.s1))
            .child(header)
            .child(track);

        apply_style(host, self.style).into_element()
    }
}

/// Visual style of a [`Sparkline`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum SparklineVariant {
    /// Connected trend line.
    #[default]
    Line,
    /// Vertical bar chart.
    Bar,
}

/// Color tone of a [`Sparkline`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum SparklineTone {
    /// Accent brand color.
    #[default]
    Accent,
    /// Positive / upward trend color.
    Success,
    /// Negative / downward trend color.
    Danger,
    /// Muted neutral color.
    Neutral,
}

/// Compact inline trend visualization (line or bar) without axes.
pub struct Sparkline {
    data: Vec<f32>,
    label: SharedString,
    variant: Option<SparklineVariant>,
    tone: Option<SparklineTone>,
    width: f32,
    height: f32,
    style: StyleRefinement,
}

impl Sparkline {
    pub fn new(data: impl IntoIterator<Item = f32>, label: impl Into<SharedString>) -> Self {
        Self {
            data: data.into_iter().filter(|v| v.is_finite()).collect(),
            label: label.into(),
            variant: None,
            tone: None,
            width: 80.0,
            height: 24.0,
            style: StyleRefinement::default(),
        }
    }

    pub const fn variant(mut self, variant: SparklineVariant) -> Self {
        self.variant = Some(variant);
        self
    }

    pub const fn tone(mut self, tone: SparklineTone) -> Self {
        self.tone = Some(tone);
        self
    }

    pub const fn width(mut self, width: f32) -> Self {
        self.width = width;
        self
    }

    pub const fn height(mut self, height: f32) -> Self {
        self.height = height;
        self
    }
}

styled_root!(Sparkline);

impl IntoElement for Sparkline {
    fn into_element(self) -> AnyElement {
        let tokens = theme();
        let spec = defaults().sparkline;
        let variant = self.variant.or(spec.variant).unwrap_or_default();
        let tone = self.tone.or(spec.tone).unwrap_or_default();
        let width = self.width.max(16.0);
        let height = self.height.max(8.0);
        let data = self.data;

        let mut host = view()
            .label(self.label)
            .w(px(width))
            .h(px(height))
            .items_end();

        if !data.is_empty() {
            let min = data.iter().copied().fold(f32::INFINITY, f32::min);
            let max = data.iter().copied().fold(f32::NEG_INFINITY, f32::max);
            let span = (max - min).max(f32::EPSILON);

            match variant {
                SparklineVariant::Bar => {
                    let bar_color = match tone {
                        SparklineTone::Accent => token_color(|c| c.accent_default),
                        SparklineTone::Success => token_color(|c| c.status_success),
                        SparklineTone::Danger => token_color(|c| c.status_danger),
                        SparklineTone::Neutral => token_color(|c| c.text_secondary),
                    };
                    let gap = if data.len() > 1 { 2.0 } else { 0.0 };
                    let mut bars = view().w_full().h_full().flex_row().items_end().gap(px(gap));
                    for val in data {
                        let norm = if (max - min).abs() < f32::EPSILON {
                            0.5
                        } else {
                            ((val - min) / span).clamp(0.0, 1.0)
                        };
                        let bar_h = (norm * (height - 2.0)).max(2.0);
                        bars = bars.child(
                            view()
                                .flex_1()
                                .h(px(bar_h))
                                .rounded(px(tokens.radius.sm))
                                .bg(bar_color),
                        );
                    }
                    host = host.child(bars);
                }
                SparklineVariant::Line => {
                    let painter = move || {
                        let stroke = match tone {
                            SparklineTone::Accent => active_hsla(|c| c.accent_default),
                            SparklineTone::Success => active_hsla(|c| c.status_success),
                            SparklineTone::Danger => active_hsla(|c| c.status_danger),
                            SparklineTone::Neutral => active_hsla(|c| c.text_secondary),
                        };
                        let pad = 2.0_f32;
                        let inner_w = (width - pad * 2.0).max(1.0);
                        let inner_h = (height - pad * 2.0).max(1.0);
                        let denom = (data.len().saturating_sub(1)).max(1) as f32;
                        let mut p = Painter::new()
                            .stroke_color(stroke)
                            .line_width(1.5)
                            .line_cap(LineCap::Round)
                            .begin_path();
                        for (index, &val) in data.iter().enumerate() {
                            let px_x = pad + (index as f32 / denom) * inner_w;
                            let norm = if (max - min).abs() < f32::EPSILON {
                                0.5
                            } else {
                                ((val - min) / span).clamp(0.0, 1.0)
                            };
                            let px_y = pad + (1.0 - norm) * inner_h;
                            if index == 0 {
                                p = p.move_to(px_x, px_y);
                                if data.len() == 1 {
                                    p = p.line_to(px_x + inner_w, px_y);
                                }
                            } else {
                                p = p.line_to(px_x, px_y);
                            }
                        }
                        p.stroke()
                    };
                    host = host.child(canvas(painter).w(px(width)).h(px(height)));
                }
            }
        }

        apply_style(host, self.style).into_element()
    }
}

/// Semantic tone of a [`StatusDot`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum StatusDotTone {
    /// Neutral default status.
    #[default]
    Neutral,
    /// Accent status.
    Accent,
    /// Healthy / operational status.
    Success,
    /// Degraded / warning status.
    Warning,
    /// Critical / outage status.
    Danger,
}

/// Diameter of a [`StatusDot`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum StatusDotSize {
    /// Small 6px dot.
    Sm,
    /// Medium 8px dot.
    #[default]
    Md,
    /// Large 10px dot.
    Lg,
}

/// Compact semantic status indicator dot with optional pulse emphasis and accessible label.
pub struct StatusDot {
    tone: Option<StatusDotTone>,
    size: Option<StatusDotSize>,
    pulse: bool,
    label: Option<SharedString>,
    style: StyleRefinement,
}

impl Default for StatusDot {
    fn default() -> Self {
        Self::new()
    }
}

impl StatusDot {
    #[must_use]
    pub fn new() -> Self {
        Self {
            tone: None,
            size: None,
            pulse: false,
            label: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn tone(mut self, tone: StatusDotTone) -> Self {
        self.tone = Some(tone);
        self
    }

    pub const fn size(mut self, size: StatusDotSize) -> Self {
        self.size = Some(size);
        self
    }

    pub const fn pulse(mut self, pulse: bool) -> Self {
        self.pulse = pulse;
        self
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }
}

styled_root!(StatusDot);

impl IntoElement for StatusDot {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let d = defaults().status_dot;
        let tone = self.tone.or(d.tone).unwrap_or_default();
        let size = self.size.or(d.size).unwrap_or_default();

        let (dot_c, halo_c) = match tone {
            StatusDotTone::Neutral => (
                token_color(|c| c.text_tertiary),
                token_color(|c| c.border_default),
            ),
            StatusDotTone::Accent => (
                token_color(|c| c.accent_default),
                token_color(|c| c.accent_subtle),
            ),
            StatusDotTone::Success => (
                token_color(|c| c.status_success),
                token_color(|c| c.status_success_subtle),
            ),
            StatusDotTone::Warning => (
                token_color(|c| c.status_warning),
                token_color(|c| c.status_warning_subtle),
            ),
            StatusDotTone::Danger => (
                token_color(|c| c.status_danger),
                token_color(|c| c.status_danger_subtle),
            ),
        };

        let diameter = match size {
            StatusDotSize::Sm => 6.0,
            StatusDotSize::Md => 8.0,
            StatusDotSize::Lg => 10.0,
        };

        let dot = view()
            .size(px(diameter))
            .rounded(px(t.radius.full))
            .bg(dot_c);

        let indicator = if self.pulse && !reduced_motion() {
            view()
                .size(px(diameter + 6.0))
                .items_center()
                .justify_center()
                .rounded(px(t.radius.full))
                .bg(halo_c)
                .child(dot)
        } else {
            dot
        };

        let mut host = view()
            .flex_row()
            .items_center()
            .gap(px(t.space.s2))
            .child(indicator);

        if let Some(lbl) = self.label {
            host = host.child(
                text(lbl)
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.text_primary)),
            );
        }

        apply_style(host, self.style).into_element()
    }
}
