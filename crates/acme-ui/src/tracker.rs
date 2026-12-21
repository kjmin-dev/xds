//! Compact horizontal strip of status blocks showing uptime, health, or discrete interval states.

use std::panic::Location;

use gpui_kit::{
    App, InteractiveElement as _, IntoElement, ParentElement as _, Refineable as _, RenderOnce,
    Role, SharedString, StatefulInteractiveElement as _, StyleRefinement, Styled, Window, div, px,
};

use crate::a11y::caller_id;
use crate::color;
use crate::defaults;
use crate::direction::{DirectionalExt as _, direction};
use crate::palette;
use crate::theme::theme;

/// Semantic status tone of a [`TrackerSegment`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum TrackerTone {
    Success,
    Warning,
    Danger,
    Info,
    #[default]
    Empty,
}

impl TrackerTone {
    const fn default_label(self) -> &'static str {
        match self {
            Self::Success => "Operational",
            Self::Warning => "Degraded",
            Self::Danger => "Outage",
            Self::Info => "Maintenance",
            Self::Empty => "No data",
        }
    }
}

/// Height size of a [`Tracker`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum TrackerSize {
    Sm,
    #[default]
    Md,
    Lg,
}

/// One interval block in a [`Tracker`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TrackerSegment {
    pub id: SharedString,
    pub tone: TrackerTone,
    pub label: Option<SharedString>,
}

impl TrackerSegment {
    pub fn new(id: impl Into<SharedString>, tone: TrackerTone) -> Self {
        Self {
            id: id.into(),
            tone,
            label: None,
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }
}

/// Compact horizontal strip of status blocks showing uptime, health, or discrete interval states.
#[derive(IntoElement)]
pub struct Tracker {
    label: SharedString,
    segments: Vec<TrackerSegment>,
    size: Option<TrackerSize>,
    style: StyleRefinement,
    caller: &'static Location<'static>,
}

impl Tracker {
    #[track_caller]
    pub fn new(
        label: impl Into<SharedString>,
        segments: impl IntoIterator<Item = TrackerSegment>,
    ) -> Self {
        Self {
            label: label.into(),
            segments: segments.into_iter().collect(),
            size: None,
            style: StyleRefinement::default(),
            caller: Location::caller(),
        }
    }

    pub const fn size(mut self, size: TrackerSize) -> Self {
        self.size = Some(size);
        self
    }
}

impl Styled for Tracker {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for Tracker {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let spec = defaults(cx).tracker;
        let size = self.size.or(spec.size).unwrap_or_default();
        let tracker_id = caller_id(self.caller, window, cx);

        let height = match size {
            TrackerSize::Sm => 16.0,
            TrackerSize::Md => 24.0,
            TrackerSize::Lg => 32.0,
        };

        let mut root = div()
            .id(tracker_id.clone())
            .role(Role::Group)
            .aria_label(self.label)
            .flex()
            .flex_row_in(dir)
            .items_center()
            .w_full()
            .h(px(height))
            .gap(px(2.0));

        for (index, segment) in self.segments.into_iter().enumerate() {
            let bg = color(match segment.tone {
                TrackerTone::Success => c.tracker_success,
                TrackerTone::Warning => c.tracker_warning,
                TrackerTone::Danger => c.tracker_danger,
                TrackerTone::Info => c.tracker_info,
                TrackerTone::Empty => c.tracker_empty,
            });
            let seg_label = segment
                .label
                .unwrap_or_else(|| SharedString::from(segment.tone.default_label()));
            root = root.child(
                div()
                    .id((tracker_id.clone(), format!("seg-{index}")))
                    .aria_label(seg_label)
                    .flex_1()
                    .h_full()
                    .rounded(px(t.radius.sm))
                    .bg(bg),
            );
        }

        root.style().refine(&self.style);
        root
    }
}
