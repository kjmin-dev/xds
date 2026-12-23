//! What [`Reasoning`](crate::Reasoning) and [`ToolCall`](crate::ToolCall) share: the row that
//! opens and closes the details under it, and how long a step took.

use std::rc::Rc;
use std::time::Duration;

use acme_tokens as tokens;
use gpui_kit::base::AccordionTrigger;
use gpui_kit::component::ThemeStyled as _;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnyElement, App, ElementId, InteractiveElement as _, MouseButton, ParentElement as _,
    SharedString, StatefulInteractiveElement as _, Styled as _, Window, div, px,
};

use crate::DirectionalExt as _;
use crate::TypographyExt as _;
use crate::color;
use crate::controls::IconSize;
use crate::controls::focus_handle;
use crate::controls::icon;
use crate::direction;
use crate::palette;
use crate::theme::theme;

pub(crate) type OpenChangeHandler = Rc<dyn Fn(bool, &mut Window, &mut App)>;

/// Whether the details are open, and who says so.
#[derive(Default)]
pub(crate) struct Opening {
    /// The app's word. Without it the component opens and closes itself.
    pub(crate) open: Option<bool>,
    pub(crate) default_open: bool,
    pub(crate) on_change: Option<OpenChangeHandler>,
}

/// What the row of a step shows.
pub(crate) struct Heading {
    /// What assistive technology calls the row.
    pub(crate) name: SharedString,
    /// What it says of it, with the time.
    pub(crate) summary: Option<SharedString>,
    pub(crate) duration: Option<SharedString>,
    pub(crate) content: Vec<AnyElement>,
}

/// The row that opens the details of a step, and whether they are open.
pub(crate) fn disclosure_row(
    id: &ElementId,
    heading: Heading,
    opening: Opening,
    window: &mut Window,
    cx: &mut App,
) -> (AccordionTrigger, bool) {
    let t = theme(cx);
    let c = palette(cx);
    let dir = direction(cx);
    let own = window.use_keyed_state((id.clone(), "open"), cx, |_, _| opening.default_open);
    let open = opening.open.unwrap_or_else(|| *own.read(cx));
    let controlled = opening.open.is_some();
    let on_change = opening.on_change;
    let trigger_id: ElementId = (id.clone(), "trigger").into();
    let focus = focus_handle(&trigger_id, window, cx);
    let focused = focus.is_focused(window);
    let description = heading
        .summary
        .into_iter()
        .chain(heading.duration.clone())
        .collect::<Vec<_>>()
        .join(", ");
    let row = AccordionTrigger::new(trigger_id)
        .open(open)
        .track_focus(&focus.tab_index(0).tab_stop(true))
        .aria_label(heading.name)
        .when(!description.is_empty(), |row| {
            row.aria_description(description)
        })
        .flex()
        .flex_row_in(dir)
        .text_start_in(dir)
        .items_center()
        .justify_between()
        .gap(px(t.space.s2))
        .w_full()
        .px(px(t.space.s3))
        .py(px(t.space.s2))
        .min_h(px(t.pointer.control_md))
        .rounded(px(t.radius.md))
        .cursor_pointer()
        .hover(|row| row.bg(color(c.accordion_header_background_hover)))
        .active(|row| row.bg(color(c.accordion_header_background_pressed)))
        // A click does not move the focus here, as on a button, so the ring shows only when
        // the keyboard got there.
        .on_mouse_down(MouseButton::Left, |_, window, _| window.prevent_default())
        .on_change(move |next, _, window, cx| {
            if !controlled {
                own.update(cx, |open, cx| {
                    *open = next;
                    cx.notify();
                });
            }
            if let Some(on_change) = &on_change {
                on_change(next, window, cx);
            }
        })
        .when(focused, |row| row.focus_ring_style(window, cx))
        .child(
            div()
                .flex()
                .flex_row_in(dir)
                .flex_1()
                .min_w_0()
                .flex_wrap()
                .items_center()
                .gap(px(t.space.s2))
                .children(heading.content),
        )
        .children(heading.duration.map(|duration| {
            div()
                .flex_none()
                .typography(t.typography.footnote)
                .text_color(color(c.text_secondary))
                .child(duration)
        }))
        .child(
            icon(if open {
                tokens::Icon::ChevronUp
            } else {
                tokens::Icon::ChevronDown
            })
            .icon_size(IconSize::Sm)
            .text_color(color(c.text_secondary)),
        );
    (row, open)
}

/// A duration as the other clients write it: milliseconds under a second, then tenths.
pub(crate) fn format_duration(ms: u64) -> SharedString {
    if ms < 1000 {
        format!("{ms}ms").into()
    } else {
        format!("{:.1}s", Duration::from_millis(ms).as_secs_f64()).into()
    }
}

#[cfg(test)]
mod tests {
    use super::format_duration;

    #[test]
    fn a_duration_is_written_as_on_the_web() {
        assert_eq!(format_duration(340), "340ms");
        assert_eq!(format_duration(1420), "1.4s");
    }
}
