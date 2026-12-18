//! Displays a chronological vertical list of events with status markers, connecting rails,
//! timestamps, and descriptions.

use std::panic::Location;

use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, InteractiveElement as _, IntoElement, ParentElement as _, Refineable as _, RenderOnce,
    Role, SharedString, StatefulInteractiveElement as _, StyleRefinement, Styled, Window, div, px,
};

use crate::DirectionalExt as _;
use crate::TypographyExt as _;
use crate::a11y::caller_id;
use crate::color;
use crate::direction;
use crate::palette;
use crate::theme;

/// Semantic tone of a [`TimelineItem`] marker dot.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum TimelineTone {
    #[default]
    Neutral,
    Accent,
    Success,
    Warning,
    Danger,
}

/// One chronological entry in a [`Timeline`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TimelineItem {
    pub id: SharedString,
    pub title: SharedString,
    pub description: Option<SharedString>,
    pub timestamp: Option<SharedString>,
    pub tone: TimelineTone,
}

impl TimelineItem {
    pub fn new(id: impl Into<SharedString>, title: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            title: title.into(),
            description: None,
            timestamp: None,
            tone: TimelineTone::Neutral,
        }
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    pub fn timestamp(mut self, timestamp: impl Into<SharedString>) -> Self {
        self.timestamp = Some(timestamp.into());
        self
    }

    pub const fn tone(mut self, tone: TimelineTone) -> Self {
        self.tone = tone;
        self
    }
}

#[derive(IntoElement)]
pub struct Timeline {
    items: Vec<TimelineItem>,
    style: StyleRefinement,
    caller: &'static Location<'static>,
}

impl Timeline {
    #[track_caller]
    pub fn new(items: impl IntoIterator<Item = TimelineItem>) -> Self {
        Self {
            items: items.into_iter().collect(),
            style: StyleRefinement::default(),
            caller: Location::caller(),
        }
    }
}

impl Styled for Timeline {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for Timeline {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let colors = palette(cx);
        let dir = direction(cx);
        let len = self.items.len();
        let list_id = caller_id(self.caller, window, cx);

        let mut root = div().id(list_id.clone()).role(Role::List).flex().flex_col();

        for (index, item) in self.items.into_iter().enumerate() {
            let is_last = index + 1 == len;
            let dot_color = match item.tone {
                TimelineTone::Neutral => colors.text_tertiary,
                TimelineTone::Accent => colors.accent_default,
                TimelineTone::Success => colors.status_success,
                TimelineTone::Warning => colors.status_warning,
                TimelineTone::Danger => colors.status_danger,
            };

            let rail = div()
                .flex_none()
                .w(px(16.0))
                .flex()
                .flex_col()
                .items_center()
                .child(
                    div()
                        .mt(px(5.0))
                        .w(px(8.0))
                        .h(px(8.0))
                        .rounded(px(t.radius.full))
                        .bg(color(dot_color)),
                )
                .when(!is_last, |el| {
                    el.child(
                        div()
                            .flex_1()
                            .w(px(1.5))
                            .mt(px(t.space.s1))
                            .bg(color(colors.border_default)),
                    )
                });

            let content = div()
                .flex_1()
                .min_w_0()
                .flex()
                .flex_col()
                .gap(px(t.space.s1))
                .when(!is_last, |el| el.pb(px(t.space.s4)))
                .child(
                    div()
                        .flex()
                        .flex_row_in(dir)
                        .items_baseline()
                        .justify_between()
                        .gap(px(t.space.s2))
                        .child(
                            div()
                                .typography(t.typography.body_strong)
                                .text_color(color(colors.text_primary))
                                .child(item.title),
                        )
                        .when_some(item.timestamp, |el, ts| {
                            el.child(
                                div()
                                    .flex_none()
                                    .typography(t.typography.detail)
                                    .text_color(color(colors.text_tertiary))
                                    .child(ts),
                            )
                        }),
                )
                .when_some(item.description, |el, desc| {
                    el.child(
                        div()
                            .typography(t.typography.detail)
                            .text_color(color(colors.text_secondary))
                            .child(desc),
                    )
                });

            root = root.child(
                div()
                    .id((list_id.clone(), item.id))
                    .role(Role::ListItem)
                    .flex()
                    .flex_row_in(dir)
                    .items_stretch()
                    .gap(px(t.space.s3))
                    .child(rail)
                    .child(content),
            );
        }

        root.style().refine(&self.style);
        root
    }
}
