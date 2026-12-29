use nsh_core::prelude::*;

use super::{
    BadgeTone, BannerTone, IconName, MeterTone, ProgressRingSize, QueuedToast, SparklineTone,
    SparklineVariant, SpinnerSize, StatusDotSize, StatusDotTone, ToastTone,
};
use crate::components::feedback as c;

/// The props of [`Badge`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct BadgeProps {
    /// Its text.
    pub children: Prop<SharedString>,
    /// The meaning its color carries.
    pub tone: Prop<Option<BadgeTone>>,
    /// A dot before its text.
    pub dot: Prop<Option<bool>>,
    /// Its icon.
    pub icon: Prop<Option<IconName>>,
}

/// A short status or category. The words carry the meaning; the color reinforces it.
#[component]
pub fn Badge(props: BadgeProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::Badge::new(props.children.get());
        if let Some(value) = props.tone.get() {
            it = it.tone(value);
        }
        if let Some(value) = props.dot.get() {
            it = it.dot(value);
        }
        if let Some(value) = props.icon.get() {
            it = it.icon(value.0);
        }
        it.into_element()
    })
}

/// The props of [`Banner`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct BannerProps {
    /// Its message.
    pub children: Prop<SharedString>,
    /// The meaning its color carries.
    pub tone: Prop<Option<BannerTone>>,
    /// Its title.
    pub title: Prop<Option<SharedString>>,
    /// An action at its end: a button.
    pub action: Prop<Option<Slot>>,
    /// What a screen reader calls its dismiss action.
    pub dismiss_label: Prop<Option<SharedString>>,
}

/// The events of a [`Banner`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum BannerEvent {
    /// Its dismiss action was pressed.
    Dismiss,
}

/// A message about the whole view or a section of it.
#[component]
pub fn Banner(props: BannerProps, cx: Scope<BannerEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::Banner::new(props.children.get());
        if let Some(value) = props.tone.get() {
            it = it.tone(value);
        }
        if let Some(value) = props.title.get() {
            it = it.title(value);
        }
        if let Some(value) = props.action.get() {
            it = it.action(value.element());
        }
        if let Some(value) = props.dismiss_label.get() {
            it = it.dismiss_label(value);
        }
        it = it.on_dismiss(move || cx.emit(BannerEvent::Dismiss));
        it.into_element()
    })
}

/// The props of [`CountBadge`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct CountBadgeProps {
    /// The number it shows.
    #[prop(default)]
    pub count: Prop<u32>,
    /// The count over which it shows this number and a plus.
    pub max: Prop<Option<u32>>,
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// What the count sits on a corner of.
    pub children: Prop<Option<Slot>>,
}

/// A count on an icon, an avatar or a button: unread messages, items in a cart. A count of zero draws nothing.
#[component]
pub fn CountBadge(props: CountBadgeProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::CountBadge::new(props.count.get());
        if let Some(value) = props.max.get() {
            it = it.max(value);
        }
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = props.children.get() {
            it = it.child(value.element());
        }
        it.into_element()
    })
}

/// The props of [`ProgressBar`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct ProgressBarProps {
    /// How much is done, from 0 to 1. Without one the work is of unknown length: a part of the bar
    /// goes across it.
    pub value: Prop<Option<f32>>,
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
}

/// How far along something is, from 0 to 1.
#[component]
pub fn ProgressBar(props: ProgressBarProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::ProgressBar::new(props.value.get());
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        it.into_element()
    })
}

/// The props of [`ProgressRing`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct ProgressRingProps {
    /// How much is done, from 0 to 1.
    #[prop(default)]
    pub value: Prop<f32>,
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// How large it is.
    pub size: Prop<Option<ProgressRingSize>>,
    /// It shows its value as text.
    pub show_value: Prop<Option<bool>>,
}

/// A determinate circular progress indicator, from 0 to 1, for uploads, downloads and timers.
#[component]
pub fn ProgressRing(props: ProgressRingProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::ProgressRing::new(props.value.get());
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = props.size.get() {
            it = it.ring_size(value);
        }
        if let Some(value) = props.show_value.get() {
            it = it.show_value(value);
        }
        it.into_element()
    })
}

/// The props of [`Spinner`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct SpinnerProps {
    /// How large it is.
    pub size: Prop<Option<SpinnerSize>>,
    /// What a screen reader says is under way.
    pub label: Prop<Option<SharedString>>,
    /// A color of its own, as a style's (`"#5b5bd6"`), in place of the accent.
    pub color: Prop<Option<Hsla>>,
}

/// A ring that turns while something of unknown length is under way.
#[component]
pub fn Spinner(props: SpinnerProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::spinner();
        if let Some(value) = props.size.get() {
            it = it.spinner_size(value);
        }
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = props.color.get() {
            it = it.color(value);
        }
        it.into_element()
    })
}

/// The props of [`Toast`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct ToastProps {
    /// Whether it shows. The app keeps it, and closes it on `onClose`.
    pub open: Prop<Option<bool>>,
    /// What it says.
    pub message: Prop<SharedString>,
    /// What it reports: each tone but `neutral` puts its own mark before the message.
    pub tone: Prop<Option<ToastTone>>,
    /// An action at its end: a button.
    pub action: Prop<Option<Slot>>,
    /// How long it shows, in milliseconds.
    pub duration: Prop<Option<u64>>,
}

/// The events of a [`Toast`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum ToastEvent {
    /// It asks to be closed: the app sets `open` to false.
    Close,
}

/// A short message about what just happened, which leaves on its own. It can offer one action, such as Undo.
#[component]
pub fn Toast(props: ToastProps, cx: Scope<ToastEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::Toast::new(props.message.get());
        if let Some(value) = props.open.get() {
            it = it.open(value);
        }
        if let Some(value) = props.tone.get() {
            it = it.tone(value);
        }
        if let Some(value) = props.action.get() {
            it = it.action(value.element());
        }
        if let Some(value) = props.duration.get() {
            it = it.duration(value);
        }
        it = it.on_close(move || cx.emit(ToastEvent::Close));
        it.into_element()
    })
}

/// The props of [`ToastQueue`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct ToastQueueProps {
    /// The toasts that wait, the first of them showing.
    #[prop(default)]
    pub toasts: Prop<Vec<QueuedToast>>,
}

/// The events of a [`ToastQueue`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum ToastQueueEvent {
    /// A toast asks to be closed: its id.
    Close(SharedString),
}

/// Shows the app's toasts one at a time, in the order they were raised, so that toasts raised together are each read and none covers another.
#[component]
pub fn ToastQueue(props: ToastQueueProps, cx: Scope<ToastQueueEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::ToastQueue::new(props.toasts.get());
        it = it.on_close(move |value| cx.emit(ToastQueueEvent::Close(value)));
        it.into_element()
    })
}

/// The props of [`Meter`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct MeterProps {
    /// Current scalar value.
    pub value: Prop<f32>,
    /// Visible and accessible label naming what is measured.
    pub label: Prop<SharedString>,
    /// Lower bound of the range.
    pub min: Prop<Option<f32>>,
    /// Upper bound of the range.
    pub max: Prop<Option<f32>>,
    /// Lower threshold below which values are considered low.
    pub low: Prop<Option<f32>>,
    /// Upper threshold above which values are considered high.
    pub high: Prop<Option<f32>>,
    /// Optimal value inside `[min, max]` used when `tone` is `"auto"`.
    pub optimum: Prop<Option<f32>>,
    /// Formatted value readout shown beside the label.
    pub value_label: Prop<Option<SharedString>>,
    /// Fill color tone.
    pub tone: Prop<Option<MeterTone>>,
}

/// Displays a scalar measurement within a known range with optional threshold coloring.
#[component]
pub fn Meter(props: MeterProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::Meter::new(props.value.get(), props.label.get());
        if let Some(value) = props.min.get() {
            it = it.min(value);
        }
        if let Some(value) = props.max.get() {
            it = it.max(value);
        }
        if let Some(value) = props.low.get() {
            it = it.low(value);
        }
        if let Some(value) = props.high.get() {
            it = it.high(value);
        }
        if let Some(value) = props.optimum.get() {
            it = it.optimum(value);
        }
        if let Some(value) = props.value_label.get() {
            it = it.value_label(value);
        }
        if let Some(value) = props.tone.get() {
            it = it.tone(value);
        }
        it.into_element()
    })
}

/// The props of [`Sparkline`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct SparklineProps {
    /// Numeric data series to visualize.
    pub data: Prop<Vec<f32>>,
    /// Accessible label describing the trend.
    pub label: Prop<SharedString>,
    /// Visual style (`"line"` or `"bar"`).
    pub variant: Prop<Option<SparklineVariant>>,
    /// Stroke or bar color tone.
    pub tone: Prop<Option<SparklineTone>>,
    /// Width in pixels.
    pub width: Prop<Option<f32>>,
    /// Height in pixels.
    pub height: Prop<Option<f32>>,
}

/// Compact inline trend visualization (line or bar) without axes.
#[component]
pub fn Sparkline(props: SparklineProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::Sparkline::new(props.data.get(), props.label.get());
        if let Some(value) = props.variant.get() {
            it = it.variant(value);
        }
        if let Some(value) = props.tone.get() {
            it = it.tone(value);
        }
        if let Some(value) = props.width.get() {
            it = it.width(value);
        }
        if let Some(value) = props.height.get() {
            it = it.height(value);
        }
        it.into_element()
    })
}

/// The props of [`StatusDot`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct StatusDotProps {
    /// Semantic color tone of the dot.
    pub tone: Prop<Option<StatusDotTone>>,
    /// Diameter of the dot.
    pub size: Prop<Option<StatusDotSize>>,
    /// Adds subtle pulse emphasis around the dot.
    pub pulse: Prop<Option<bool>>,
    /// Optional visible status label beside the dot.
    pub label: Prop<Option<SharedString>>,
}

/// Compact semantic status indicator dot with optional pulse emphasis and accessible label.
#[component]
pub fn StatusDot(props: StatusDotProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::StatusDot::new();
        if let Some(value) = props.tone.get() {
            it = it.tone(value);
        }
        if let Some(value) = props.size.get() {
            it = it.size(value);
        }
        if let Some(value) = props.pulse.get() {
            it = it.pulse(value);
        }
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        it.into_element()
    })
}
