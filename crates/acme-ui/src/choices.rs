//! What the fields that hold a choice share: the groups of a list of options, and the control
//! that takes the choice away.

use std::collections::HashMap;
use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::component::ThemeStyled as _;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnyElement, App, Div, ElementId, FocusHandle, InteractiveElement as _, IntoElement as _,
    MouseButton, ParentElement as _, Role, SharedString, Stateful, StatefulInteractiveElement as _,
    Styled as _, Window, div, px,
};

use crate::base::ext::*;
use crate::controls::{IconSize, Step, focus_handle, icon, move_index};
use crate::direction::{Direction, DirectionalExt as _};
use crate::labels::labels;
use crate::overlays::SelectOption;
use crate::theme::{TypographyExt as _, color, gpui_weight, palette, theme};

/// Called when the person takes the choice away. Takes a reference, like the handlers of GPUI
/// Component, so `cx.listener` fits.
pub type ClearHandler = Rc<dyn Fn(&(), &mut Window, &mut App)>;

// ---------------------------------------------------------------- groups

/// Puts the items of a group together, where the first of them is, and leaves the rest of their
/// order as it is. The same as the web's `listedOptions`.
pub fn sort_by_group<T>(items: &mut [T], group: impl Fn(&T) -> Option<SharedString>) {
    let mut ranks: HashMap<Option<SharedString>, usize> = HashMap::new();
    for item in &*items {
        let next = ranks.len();
        ranks.entry(group(item)).or_insert(next);
    }
    if ranks.len() > 1 {
        items.sort_by_key(|item| ranks[&group(item)]);
    }
}

/// A line of an open list.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ListLine {
    /// Where a group starts, with its name. The options of no group have none, only the room
    /// that parts them from the group before.
    Group(Option<SharedString>),
    /// An option, by its place among those listed.
    Option(usize),
}

/// The lines of an open list: its options, and the names of their groups over them. A name is a
/// line of its own, so a list that draws only the rows in view counts its height as a row's.
#[derive(Clone)]
pub struct ListLines {
    lines: Rc<[ListLine]>,
    /// The line of each option.
    places: Rc<[usize]>,
}

impl ListLines {
    /// The lines of options that are in the order they are listed ([`sort_by_group`]), from the
    /// group of each.
    pub fn new<'a>(groups: impl IntoIterator<Item = Option<&'a SharedString>>) -> Self {
        let mut lines = Vec::new();
        let mut places = Vec::new();
        let mut last = None;
        for (place, group) in groups.into_iter().enumerate() {
            if group != last {
                lines.push(ListLine::Group(group.cloned()));
                last = group;
            }
            places.push(lines.len());
            lines.push(ListLine::Option(place));
        }
        Self {
            lines: lines.into(),
            places: places.into(),
        }
    }

    pub fn count(&self) -> usize {
        self.lines.len()
    }

    pub fn get(&self, line: usize) -> &ListLine {
        &self.lines[line]
    }

    /// The line of the option at `place`.
    pub fn line_of(&self, place: usize) -> usize {
        self.places[place]
    }

    /// What decides how high a line is, for `VirtualRows::kinds`: `described` says whether the
    /// option at a place has a line of help.
    pub fn kind(
        &self,
        line: usize,
        described: impl Fn(usize) -> bool,
        t: &tokens::Theme,
    ) -> (u32, f32) {
        let words = t.typography.detail.line_height_px() + t.space.s1 * 2.0;
        let help = t.typography.footnote.line_height_px();
        let name = help + t.space.s1 * 2.0;
        match &self.lines[line] {
            ListLine::Option(place) if described(*place) => {
                (1, t.pointer.list_row_compact.max(words + help))
            }
            ListLine::Option(_) => (0, t.pointer.list_row_compact.max(words)),
            ListLine::Group(None) => (2, t.space.s1),
            ListLine::Group(Some(_)) if line == 0 => (3, name),
            ListLine::Group(Some(_)) => (4, name + t.space.s1),
        }
    }
}

/// The line a group starts with. It is a heading for assistive technology, which reads the
/// options of the list below it.
pub fn group_line(
    id: &ElementId,
    line: usize,
    name: Option<&SharedString>,
    t: &tokens::Theme,
    c: &tokens::Colors,
    dir: Direction,
) -> AnyElement {
    let room = if line == 0 { 0.0 } else { t.space.s1 };
    let Some(name) = name else {
        return div().flex_none().h(px(room)).into_any_element();
    };
    div()
        .id((id.clone(), format!("group-{line}")))
        .role(Role::Heading)
        .aria_label(name.clone())
        .flex_none()
        .pt(px(room))
        // A press on it is none on an option, and leaves the focus where it is.
        .on_mouse_down(MouseButton::Left, |_, window, _| window.prevent_default())
        .child(
            div()
                .px(px(t.space.s2))
                .py(px(t.space.s1))
                .text_start_in(dir)
                .typography(t.typography.footnote)
                .font_weight(gpui_weight(t.typography.label.weight))
                .text_color(color(c.text_secondary))
                .child(name.clone()),
        )
        .into_any_element()
}

// ---------------------------------------------------------------- clearing

/// The control in a field that empties it: `name` is what assistive technology calls it.
pub fn clear_control(
    id: ElementId,
    name: SharedString,
    on_press: impl Fn(&mut Window, &mut App) + 'static,
    window: &mut Window,
    cx: &mut App,
) -> Stateful<Div> {
    let t = theme(cx);
    let c = palette(cx);
    let focus = focus_handle(&id, window, cx);
    let focused = focus.is_focused(window);
    div()
        .id(id)
        .role(Role::Button)
        .aria_label(name)
        .track_focus(&focus.tab_index(0).tab_stop(true))
        .flex()
        .flex_none()
        .items_center()
        .justify_center()
        .size(px(t.pointer.target_min))
        .rounded_full()
        .cursor_pointer()
        .text_color(color(c.field_placeholder))
        .hover(|clear| clear.text_color(color(c.field_text)))
        // Keeps the press from the box around it, which would take it for its own.
        .on_mouse_down(MouseButton::Left, |_, window, _| window.prevent_default())
        .on_click(move |_, window, cx| on_press(window, cx))
        .when(focused, |clear| clear.focus_ring_style(window, cx))
        .child(icon(tokens::Icon::CircleX).icon_size(IconSize::Sm))
}

/// What the control that takes the choice of the field `label` away is called: "Clear Plan".
pub fn clear_name(label: &SharedString, cx: &App) -> SharedString {
    format!("{} {label}", labels(cx).clear).into()
}

/// The room a field that opens a list keeps before its icon for the control over it.
pub fn clear_room(t: &tokens::Theme) -> Div {
    div().flex_none().w(px(t.pointer.target_min - t.space.s1))
}

/// A field that opens something on a press, with the control that empties it over its end, before
/// its icon. The control is beside the field rather than in it: the field is one button, whose
/// presses and keys it would share.
pub fn with_clear(
    field: AnyElement,
    clear: Option<Stateful<Div>>,
    t: &tokens::Theme,
    dir: Direction,
) -> AnyElement {
    let Some(clear) = clear else {
        return field;
    };
    let end = t.space.s3 + t.pointer.icon_sm + t.space.s1;
    div()
        .relative()
        .w_full()
        .child(field)
        .child(
            div()
                .absolute()
                .top_0()
                .bottom_0()
                .end_in(dir, px(end))
                .flex()
                .items_center()
                // The field under it does not hear the press.
                .child(clear.occlude()),
        )
        .into_any_element()
}

/// The control of [`with_clear`] for the field that has the focus `field`, which it gives back:
/// the control goes with the choice.
pub fn field_clear(
    id: &ElementId,
    label: &SharedString,
    field: &FocusHandle,
    on_clear: impl Fn(&mut Window, &mut App) + 'static,
    window: &mut Window,
    cx: &mut App,
) -> Stateful<Div> {
    let focus = field.clone();
    clear_control(
        (id.clone(), "clear").into(),
        clear_name(label, cx),
        move |window, cx| {
            focus.focus(window, cx);
            on_clear(window, cx);
        },
        window,
        cx,
    )
}

/// The place `step` leads to from `current` among the options at `shown`, past those that cannot
/// be chosen.
pub fn step_options(
    options: &[SelectOption],
    shown: &[usize],
    current: Option<usize>,
    step: Step,
) -> Option<usize> {
    let enabled: Vec<usize> = (0..shown.len())
        .filter(|&place| !options[shown[place]].option_disabled())
        .collect();
    let current = current.and_then(|current| enabled.iter().position(|&place| place == current));
    move_index(current, enabled.len(), step).map(|place| enabled[place])
}
