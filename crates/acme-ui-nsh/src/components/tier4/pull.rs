//! The scroll view of a [`PullToRefresh`], and the indicator a pull draws out above it.

use std::rc::Rc;

use acme_tokens as tokens;
use nsh_core::prelude::*;

use super::{HapticKind, PullToRefresh, trigger_haptic};
use crate::a11y::apply_style;
use crate::components::buttons::{ButtonVariant, ControlSize, button};
use crate::components::feedback::{SpinnerSize, spinner};
use crate::components::media::{IconSize, icon};
use crate::labels::labels;
use crate::theme::{TypographyExt as _, sizes, theme, token_color};

impl IntoElement for PullToRefresh {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let label = self.label.unwrap_or_else(|| labels().refresh);
        // How far a pull goes before it refreshes, which is the indicator's own height.
        let threshold = sizes().control_lg;
        let given = self.refreshing;
        let refreshing = computed(move || given.get());
        let on_refresh = self.on_refresh;
        let refresh: Rc<dyn Fn()> = Rc::new(move || {
            // One that is under way is not started again.
            if !refreshing.get_untracked()
                && let Some(cb) = &on_refresh
            {
                cb();
            }
        });

        let said = label.clone();
        effect(move || {
            // The spinner turns without a word, and out of a screen reader's way.
            if refreshing.get() {
                announce_for_accessibility(said.to_string());
            }
        });

        let pull = animated_value(0.0);
        let words = label.clone();
        let indicator = view()
            .absolute()
            .top_0()
            .left_0()
            .right_0()
            .h(px(threshold))
            .bind_translate_y(&pull.interpolate(&[0.0, threshold], &[-threshold, 0.0]))
            .bind_opacity(&pull.interpolate(&[0.0, threshold], &[0.0, 1.0]))
            .accessibility_elements_hidden(true)
            .flex_row()
            .items_center()
            .justify_center()
            .gap(px(t.space.s2))
            .child(
                when(
                    move || refreshing.get(),
                    || spinner().spinner_size(SpinnerSize::Sm).into_element(),
                )
                .otherwise(|| {
                    icon(tokens::Icon::ArrowDown)
                        .icon_size(IconSize::Sm)
                        .color(token_color(|c| c.text_secondary))
                        .into_element()
                }),
            )
            .child(
                text(words)
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.text_secondary)),
            );

        // Whether the pull is past where it refreshes, so the finger feels it once.
        let past = stored(false);
        let pulled = Rc::clone(&refresh);
        let content = scroll()
            .flex_1()
            .w_full()
            .min_h(px(0.0))
            .refreshing(move || refreshing.get())
            .refresh_indicator(Some(px(threshold)))
            .pull_value(&pull)
            .on_scroll(move |event: &ScrollEvent| {
                let now = event.offset.y.0 <= -threshold;
                if past.replace(now) != now && now && !refreshing.get_untracked() {
                    trigger_haptic(HapticKind::ImpactLight);
                }
            })
            .on_refresh(move |(): &()| pulled())
            // A screen reader passes no pull on, so it has a button for it.
            .child(when(screen_reader, move || {
                let refresh = Rc::clone(&refresh);
                view().items_center().child(
                    button(label.clone())
                        .variant(ButtonVariant::Ghost)
                        .control_size(ControlSize::Sm)
                        .on_press(move || refresh()),
                )
            }))
            .children(self.children);

        let root = view()
            .relative()
            .flex_col()
            .w_full()
            .overflow_hidden()
            .bg(token_color(|c| c.background_base))
            .accessibility_state(move || AccessibilityState {
                busy: refreshing.get(),
                ..AccessibilityState::default()
            })
            .child(indicator)
            .child(content);
        apply_style(root, self.style).into_element()
    }
}
