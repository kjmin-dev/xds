//! Skeleton: every shape, and a view that is loading.

use gpui_kit::{
    App, Div, InteractiveElement as _, ParentElement as _, Role, StatefulInteractiveElement as _,
    Styled as _, accesskit, div, px, relative,
};

use crate::DirectionalExt as _;
use crate::Skeleton;
use crate::SkeletonShape;
use crate::a11y::a11y_live;
use crate::card;

use super::Look;
use super::labelled;
use super::section;

pub(super) fn render(look: Look, cx: &App) -> Div {
    let Look {
        t, dir, secondary, ..
    } = look;
    section("Skeleton", t)
        .child(
            labelled("shape", secondary, t, dir)
                .child(
                    div()
                        .flex()
                        .flex_col()
                        .gap(px(t.space.s2))
                        .w(px(192.0))
                        .child(Skeleton::new("skeleton-line"))
                        .child(Skeleton::new("skeleton-line-short").width(relative(0.6))),
                )
                .child(
                    Skeleton::new("skeleton-rect")
                        .shape(SkeletonShape::Rect)
                        .width(px(96.0))
                        .height(px(64.0)),
                )
                .child(
                    Skeleton::new("skeleton-circle")
                        .shape(SkeletonShape::Circle)
                        .width(px(40.0)),
                ),
        )
        .child(
            // A box of its own width, at the start of the line.
            div().flex().flex_row_in(dir).child(
                card(cx).w(px(384.0)).child(
                    // The view says that it is loading, once, since the placeholders
                    // say nothing.
                    a11y_live(
                        div()
                            .id("loading-report")
                            .role(Role::Status)
                            .aria_label("Loading the report")
                            .aria_value("Loading the report")
                            .flex()
                            .flex_col()
                            .gap(px(t.space.s4))
                            .child(
                                Skeleton::new("loading-picture")
                                    .shape(SkeletonShape::Rect)
                                    .height(px(128.0)),
                            )
                            .child(
                                div()
                                    .flex()
                                    .flex_row_in(dir)
                                    .items_center()
                                    .gap(px(t.space.s3))
                                    .child(
                                        Skeleton::new("loading-avatar")
                                            .shape(SkeletonShape::Circle)
                                            .width(px(40.0)),
                                    )
                                    .child(
                                        div()
                                            .flex_1()
                                            .flex()
                                            .flex_col()
                                            .gap(px(t.space.s2))
                                            .child(
                                                Skeleton::new("loading-title").width(relative(0.7)),
                                            )
                                            .child(
                                                Skeleton::new("loading-detail")
                                                    .width(relative(0.4)),
                                            ),
                                    ),
                            ),
                        accesskit::Live::Polite,
                    ),
                ),
            ),
        )
}
