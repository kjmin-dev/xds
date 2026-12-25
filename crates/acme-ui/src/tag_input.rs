//! Multi-chip tag entry field with removable tags and optional suggestions.

use std::cell::Cell;
use std::rc::Rc;

use gpui_kit::base::ElementExt as _;
use gpui_kit::component::input::Backspace;
use gpui_kit::component::input::Enter;
use gpui_kit::component::input::Escape;
use gpui_kit::component::input::Input;
use gpui_kit::component::input::InputEvent;
use gpui_kit::component::input::InputState;
use gpui_kit::component::input::MoveDown;
use gpui_kit::component::input::MoveUp;
use gpui_kit::component::scroll::ScrollableElement as _;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, AppContext as _, Bounds, Context, ElementId, Entity, EntityInputHandler as _,
    Focusable as _, InteractiveElement as _, IntoElement, MouseButton, ParentElement as _, Pixels,
    Point, Refineable as _, RenderOnce, Role, ScrollHandle, SharedString,
    StatefulInteractiveElement as _, StyleRefinement, Styled, Subscription, Window, accesskit,
    anchored, deferred, div, px,
};

use crate::a11y::NodeFlags;
use crate::a11y::a11y_flags;
use crate::components::field_frame;
use crate::components::field_label;
use crate::components::field_note;
use crate::components::field_outline;
use crate::components::shadow;
use crate::controls::Step;
use crate::controls::composes;
use crate::controls::move_index;
use crate::controls::removable_tag;
use crate::defaults::defaults;
use crate::direction::DirectionalExt as _;
use crate::direction::direction;
use crate::labels::labels;
use crate::theme::TypographyExt as _;
use crate::theme::color;
use crate::theme::palette;
use crate::theme::theme;
use crate::virtual_rows::VIRTUAL_ROWS_FROM;
use crate::virtual_rows::VirtualList;
use crate::virtual_rows::VirtualRows;

/// How many suggestions show before their list scrolls.
const ROWS: f32 = 6.0;

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum TagInputSize {
    Sm,
    #[default]
    Md,
}

type ValuesChangeHandler = Rc<dyn Fn(&[SharedString], &mut Window, &mut App)>;

/// `current` with the tag that was typed, or `None` where there is none to add: nothing was
/// typed, there are `max` already, or it is among them, whatever its case. The same as the web's
/// `addTagValue`.
fn with_tag(
    current: &[SharedString],
    typed: &str,
    max: Option<usize>,
    allow_duplicates: bool,
) -> Option<Vec<SharedString>> {
    let tag = typed.trim();
    if tag.is_empty() || max.is_some_and(|max| current.len() >= max) {
        return None;
    }
    let folded = tag.to_lowercase();
    if !allow_duplicates && current.iter().any(|known| known.to_lowercase() == folded) {
        return None;
    }
    Some(
        current
            .iter()
            .cloned()
            .chain([tag.to_owned().into()])
            .collect(),
    )
}

/// The suggestions that hold what was typed, in their own order, without those chosen already.
/// The same as the web's `filterTagSuggestions`.
fn matching(
    suggestions: &[SharedString],
    typed: &str,
    current: &[SharedString],
    allow_duplicates: bool,
) -> Vec<SharedString> {
    let typed = typed.trim().to_lowercase();
    let current: Vec<String> = current.iter().map(|tag| tag.to_lowercase()).collect();
    suggestions
        .iter()
        .filter(|suggestion| {
            let folded = suggestion.to_lowercase();
            (allow_duplicates || !current.contains(&folded)) && folded.contains(&typed)
        })
        .cloned()
        .collect()
}

/// What a tag input keeps from frame to frame, and what it was last given.
struct TagState {
    input: Entity<InputState>,
    /// What the empty field shows now.
    placeholder: SharedString,
    /// The tags, where the app does not keep them.
    own: Vec<SharedString>,
    controlled: bool,
    current: Rc<[SharedString]>,
    suggestions: Rc<[SharedString]>,
    max: Option<usize>,
    allow_duplicates: bool,
    on_values_change: Option<ValuesChangeHandler>,
    /// The suggestions are shown. Escape closes them, and typing opens them again.
    open: bool,
    /// The suggestion the arrow keys reached, by its place among those shown.
    highlighted: Option<usize>,
    /// Where the field was last drawn, which the list is as wide as.
    field: Rc<Cell<Bounds<Pixels>>>,
    scroll: ScrollHandle,
    rows: VirtualList,
    _subscription: Subscription,
}

impl TagState {
    fn full(&self) -> bool {
        self.max.is_some_and(|max| self.current.len() >= max)
    }

    /// The suggestions the list shows. Read when a key is pressed, since a key can come before
    /// the frame that shows what the last one did.
    fn shown(&self, cx: &App) -> Vec<SharedString> {
        if !self.open || self.full() {
            return Vec::new();
        }
        let typed = self.input.read(cx).value();
        matching(
            &self.suggestions,
            &typed,
            &self.current,
            self.allow_duplicates,
        )
    }

    fn change(&mut self, next: Vec<SharedString>, window: &mut Window, cx: &mut Context<Self>) {
        if let Some(on_values_change) = &self.on_values_change {
            on_values_change(&next, window, cx);
        }
        if !self.controlled {
            self.current = next.clone().into();
            self.own = next;
        }
        cx.notify();
    }

    /// Adds a tag and empties the field for the next one. One that cannot be added stays in it.
    fn add(&mut self, typed: &str, window: &mut Window, cx: &mut Context<Self>) {
        if let Some(next) = with_tag(&self.current, typed, self.max, self.allow_duplicates) {
            self.highlighted = None;
            self.input
                .update(cx, |input, cx| input.set_value("", window, cx));
            self.change(next, window, cx);
        }
    }

    fn remove(&mut self, index: usize, window: &mut Window, cx: &mut Context<Self>) {
        let mut next = self.current.to_vec();
        if index < next.len() {
            next.remove(index);
            self.change(next, window, cx);
        }
    }

    fn step(&mut self, step: Step, cx: &mut Context<Self>) {
        self.open = true;
        let count = self.shown(cx).len();
        self.highlighted = move_index(self.highlighted, count, step);
        if let Some(row) = self.highlighted {
            if count >= VIRTUAL_ROWS_FROM {
                let t = theme(cx);
                self.rows
                    .reveal(row, &self.scroll, px(t.space.s1 + t.border.width_thin));
            } else {
                self.scroll.scroll_to_item(row);
            }
        }
        cx.notify();
    }

    fn on_input(
        &mut self,
        input: &Entity<InputState>,
        event: &InputEvent,
        window: &mut Window,
        cx: &mut Context<Self>,
    ) {
        match event {
            InputEvent::Change => {
                self.open = true;
                self.highlighted = None;
                self.scroll.set_offset(Point::default());
                let value = input.read(cx).value();
                // A comma ends a tag, and is not a part of one.
                if let Some(typed) = value.strip_suffix(',') {
                    let typed = typed.to_owned();
                    if typed.trim().is_empty() {
                        return;
                    }
                    input.update(cx, |input, cx| {
                        input.set_value(typed.clone(), window, cx);
                    });
                    self.add(&typed, window, cx);
                }
            }
            InputEvent::Focus => self.open = true,
            InputEvent::Blur => {
                self.open = false;
                self.highlighted = None;
            }
            InputEvent::PressEnter { .. } => {}
        }
        cx.notify();
    }
}

/// A field for a list of short texts, each shown as a tag with a button that removes it. Enter
/// or a comma adds what was typed, and Backspace in the empty field removes the last one. The
/// `suggestions` that hold what was typed are listed under it while it has the focus: the arrow
/// keys go through them, Enter adds the one they reached and Escape closes the list.
///
/// It keeps the tags by itself, from `default_values`, unless it is given `values`.
#[derive(IntoElement)]
pub struct TagInput {
    id: ElementId,
    label: SharedString,
    values: Option<Vec<SharedString>>,
    default_values: Vec<SharedString>,
    suggestions: Vec<SharedString>,
    placeholder: Option<SharedString>,
    description: Option<SharedString>,
    error: Option<SharedString>,
    max_tags: Option<usize>,
    allow_duplicates: bool,
    disabled: bool,
    size: Option<TagInputSize>,
    remove_label: Option<SharedString>,
    on_values_change: Option<ValuesChangeHandler>,
    style: StyleRefinement,
}

impl TagInput {
    pub fn new(id: impl Into<ElementId>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            values: None,
            default_values: Vec::new(),
            suggestions: Vec::new(),
            placeholder: None,
            description: None,
            error: None,
            max_tags: None,
            allow_duplicates: false,
            disabled: false,
            size: None,
            remove_label: None,
            on_values_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = label.into();
        self
    }

    pub fn values(mut self, values: impl IntoIterator<Item = impl Into<SharedString>>) -> Self {
        self.values = Some(values.into_iter().map(Into::into).collect());
        self
    }

    pub fn default_values(
        mut self,
        values: impl IntoIterator<Item = impl Into<SharedString>>,
    ) -> Self {
        self.default_values = values.into_iter().map(Into::into).collect();
        self
    }

    pub fn suggestions(
        mut self,
        suggestions: impl IntoIterator<Item = impl Into<SharedString>>,
    ) -> Self {
        self.suggestions = suggestions.into_iter().map(Into::into).collect();
        self
    }

    pub fn placeholder(mut self, placeholder: impl Into<SharedString>) -> Self {
        self.placeholder = Some(placeholder.into());
        self
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    pub fn error(mut self, error: impl Into<SharedString>) -> Self {
        self.error = Some(error.into());
        self
    }

    pub const fn max_tags(mut self, max_tags: usize) -> Self {
        self.max_tags = Some(max_tags);
        self
    }

    pub const fn allow_duplicates(mut self, allow: bool) -> Self {
        self.allow_duplicates = allow;
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub const fn size(mut self, size: TagInputSize) -> Self {
        self.size = Some(size);
        self
    }

    pub fn remove_label(mut self, label: impl Into<SharedString>) -> Self {
        self.remove_label = Some(label.into());
        self
    }

    pub fn on_values_change(
        mut self,
        handler: impl Fn(&[SharedString], &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_values_change = Some(Rc::new(handler));
        self
    }
}

impl Styled for TagInput {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for TagInput {
    #[expect(
        clippy::too_many_lines,
        reason = "the field, its keys and its list share the state read at the top"
    )]
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let size = self
            .size
            .or_else(|| defaults(cx).tag_input.size)
            .unwrap_or_default();
        let min_h = match size {
            TagInputSize::Sm => t.pointer.control_sm,
            TagInputSize::Md => t.pointer.control_md,
        };
        let remove_label = self.remove_label.unwrap_or_else(|| labels(cx).remove_item);
        let defaults_given = self.default_values;
        let state = window.use_keyed_state((self.id.clone(), "tags"), cx, |window, cx| {
            let input = cx.new(|cx| InputState::new(window, cx));
            let subscription = cx.subscribe_in(&input, window, TagState::on_input);
            TagState {
                input,
                placeholder: SharedString::default(),
                own: defaults_given,
                controlled: false,
                current: Rc::from([]),
                suggestions: Rc::from([]),
                max: None,
                allow_duplicates: false,
                on_values_change: None,
                open: false,
                highlighted: None,
                field: Rc::new(Cell::new(Bounds::default())),
                scroll: ScrollHandle::new(),
                rows: VirtualList::default(),
                _subscription: subscription,
            }
        });
        let placeholder = self.placeholder.unwrap_or_default();
        state.update(cx, |state, cx| {
            state.controlled = self.values.is_some();
            state.current = self.values.unwrap_or_else(|| state.own.clone()).into();
            state.suggestions = self.suggestions.into();
            state.max = self.max_tags;
            state.allow_duplicates = self.allow_duplicates;
            state.on_values_change = self.on_values_change;
            // The tags say what the field holds, once there are any.
            let placeholder = if state.current.is_empty() {
                placeholder
            } else {
                SharedString::default()
            };
            if state.placeholder != placeholder {
                state.placeholder = placeholder.clone();
                state.input.update(cx, |input, cx| {
                    input.set_placeholder(placeholder, window, cx);
                });
            }
        });
        let kept = state.read(cx);
        let (input, current, field) =
            (kept.input.clone(), kept.current.clone(), kept.field.clone());
        let disabled = self.disabled;
        let locked = disabled || kept.full();
        let shown = if disabled { Vec::new() } else { kept.shown(cx) };
        let highlighted = kept.highlighted.filter(|row| *row < shown.len());
        let (scroll, rows) = (kept.scroll.clone(), kept.rows.clone());

        let open = !shown.is_empty();
        let list = open.then(|| {
            let count = shown.len();
            let long = count >= VIRTUAL_ROWS_FROM;
            let draw = {
                let (id, state) = (self.id.clone(), state.clone());
                move |row: usize| {
                    let tag = shown[row].clone();
                    let state = state.clone();
                    div()
                        .id((id.clone(), format!("suggestion-{row}")))
                        .role(Role::ListBoxOption)
                        .aria_label(tag.clone())
                        .aria_selected(highlighted == Some(row))
                        .when(long, |option| {
                            option.aria_position_in_set(row + 1).aria_size_of_set(count)
                        })
                        .flex()
                        .flex_row_in(dir)
                        .flex_none()
                        .items_center()
                        .min_h(px(t.pointer.list_row_compact))
                        .px(px(t.space.s2))
                        .py(px(t.space.s1))
                        .rounded(px(t.radius.sm))
                        .typography(t.typography.detail)
                        .text_color(color(c.menu_text))
                        .cursor_pointer()
                        .when(highlighted == Some(row), |option| {
                            option.bg(color(c.menu_item_background_hover))
                        })
                        .hover(|option| option.bg(color(c.menu_item_background_hover)))
                        .active(|option| option.bg(color(c.menu_item_background_pressed)))
                        // The focus stays in the field, for the next tag.
                        .on_mouse_down(MouseButton::Left, |_, window, _| window.prevent_default())
                        .child(div().truncate().child(tag.clone()))
                        .on_click(move |_, window, cx| {
                            state.update(cx, |state, cx| state.add(&tag, window, cx));
                        })
                        .into_any_element()
                }
            };
            let surface = div()
                .id((self.id.clone(), "suggestions"))
                .role(Role::ListBox)
                .aria_label(self.label.clone())
                .flex()
                .flex_col()
                .w(field.get().size.width)
                .max_h(px(
                    t.pointer.list_row_compact * ROWS + (t.space.s1 + t.border.width_thin) * 2.0
                ))
                .overflow_y_scroll()
                .track_scroll(&scroll)
                .p(px(t.space.s1))
                .rounded(px(t.radius.md))
                .border(px(t.border.width_thin))
                .border_color(color(c.menu_border))
                .bg(color(c.menu_background))
                .shadow(shadow(t.shadow.raised))
                .text_start_in(dir);
            let surface = if long {
                let row = t
                    .pointer
                    .list_row_compact
                    .max(t.typography.detail.line_height_px() + t.space.s1 * 2.0);
                surface.child(VirtualRows::new(&rows, count, px(row), move |row, _, _| {
                    draw(row)
                }))
            } else {
                surface.children((0..count).map(draw))
            };
            deferred(
                anchored().snap_to_window_with_margin(px(t.space.s3)).child(
                    div()
                        .mt(px(t.space.s1))
                        .relative()
                        .child(surface)
                        .vertical_scrollbar(&scroll),
                ),
            )
            .with_priority(1)
        });

        let mut tags = Vec::with_capacity(current.len());
        for (index, tag) in current.iter().enumerate() {
            let name = if remove_label.contains("{name}") {
                remove_label.replace("{name}", tag)
            } else {
                format!("{remove_label} {tag}")
            };
            let state = state.clone();
            tags.push(removable_tag(
                (self.id.clone(), format!("remove-{index}")).into(),
                tag.clone(),
                name.into(),
                disabled,
                move |window, cx| state.update(cx, |state, cx| state.remove(index, window, cx)),
                window,
                cx,
            ));
        }

        let invalid = self.error.is_some();
        let help = self.error.clone().or_else(|| self.description.clone());
        let radius = px(t.radius.md);
        let focused = !locked && input.read(cx).focus_handle(cx).is_focused(window);
        let control = Input::new(&input)
            .text_start_in(dir)
            .appearance(false)
            .aria_label(self.label.clone())
            .disabled(locked)
            .flex_1()
            .min_w(px(t.pointer.control_lg * 2.0))
            .px(px(t.space.s1))
            .py(px(0.0))
            .typography(t.typography.body);
        let control = Styled::h(control, px(t.typography.body.line_height_px()));
        // The inner editor takes no states for assistive technology, so the frame says them, as a
        // combobox's does.
        let frame = field_frame(invalid, disabled, focused, radius, window, cx)
            .id((self.id.clone(), "field"))
            .role(Role::ComboBox)
            .aria_label(self.label.clone())
            .aria_expanded(open)
            .when_some(help, |frame, help| frame.aria_description(help))
            .min_h(px(min_h))
            .px(px(t.space.s2))
            .py(px(t.space.s1))
            .items_center()
            .when(!locked, |frame| {
                frame.on_mouse_down(MouseButton::Left, move |_, window, cx| {
                    if window.default_prevented() {
                        return;
                    }
                    input.update(cx, |state, cx| state.focus(window, cx));
                    window.prevent_default();
                })
            })
            .child(
                div()
                    .flex()
                    .flex_row_in(dir)
                    .flex_wrap()
                    .flex_1()
                    .min_w_0()
                    .items_center()
                    .gap(px(t.space.s1))
                    .children(tags)
                    .child(control),
            );
        let frame = a11y_flags(
            frame,
            NodeFlags {
                disabled,
                invalid,
                has_popup: Some(accesskit::HasPopup::Listbox),
                ..NodeFlags::default()
            },
        );

        let keys = div()
            .id((self.id.clone(), "keys"))
            .w_full()
            // Ahead of the input's own bindings, while the caret stays where it is.
            .capture_action({
                let state = state.clone();
                move |_: &MoveDown, _, cx| state.update(cx, |state, cx| state.step(Step::Next, cx))
            })
            .capture_action({
                let state = state.clone();
                move |_: &MoveUp, _, cx| {
                    state.update(cx, |state, cx| state.step(Step::Previous, cx));
                }
            })
            .capture_action({
                let state = state.clone();
                move |_: &Escape, window, cx| {
                    let input = state.read(cx).input.clone();
                    if composes(&input, window, cx) {
                        input.update(cx, |input, cx| input.unmark_text(window, cx));
                        cx.stop_propagation();
                        return;
                    }
                    if state.read(cx).shown(cx).is_empty() {
                        cx.propagate();
                        return;
                    }
                    cx.stop_propagation();
                    state.update(cx, |state, cx| {
                        state.open = false;
                        state.highlighted = None;
                        cx.notify();
                    });
                }
            })
            .capture_action({
                let state = state.clone();
                move |_: &Enter, window, cx| {
                    let input = state.read(cx).input.clone();
                    if composes(&input, window, cx) {
                        cx.stop_propagation();
                        return;
                    }
                    let kept = state.read(cx);
                    let reached = kept
                        .highlighted
                        .and_then(|row| kept.shown(cx).get(row).cloned());
                    let typed = reached.unwrap_or_else(|| kept.input.read(cx).value());
                    if typed.trim().is_empty() {
                        // Nothing to add: the key is the form's.
                        cx.propagate();
                        return;
                    }
                    state.update(cx, |state, cx| state.add(&typed, window, cx));
                }
            })
            .capture_action(move |_: &Backspace, window, cx| {
                let kept = state.read(cx);
                let last = kept.current.len().checked_sub(1);
                match last {
                    Some(last) if !disabled && kept.input.read(cx).value().is_empty() => {
                        state.update(cx, |state, cx| state.remove(last, window, cx));
                    }
                    _ => cx.propagate(),
                }
            })
            .on_prepaint(move |bounds, _, _| field.set(bounds))
            .child(field_outline(invalid, radius, t, c, frame));

        let mut root = div()
            .flex()
            .flex_col()
            .gap(px(t.space.s1))
            .w_full()
            .child(field_label(self.label, disabled, t, c))
            .child(
                div()
                    .flex()
                    .flex_col()
                    .child(keys)
                    .children(list.map(|below| div().h_0().child(below))),
            )
            .children(field_note(
                (self.id, "note").into(),
                self.error,
                self.description,
                t,
                c,
            ));
        root.style().refine(&self.style);
        root
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tags(names: &[&'static str]) -> Vec<SharedString> {
        names.iter().map(|name| (*name).into()).collect()
    }

    #[test]
    fn a_tag_is_added_once_trimmed_and_up_to_the_limit() {
        let current = tags(&["Rust", "Swift"]);
        assert_eq!(
            with_tag(&current, " Kotlin ", None, false),
            Some(tags(&["Rust", "Swift", "Kotlin"]))
        );
        assert_eq!(with_tag(&current, "  ", None, false), None);
        assert_eq!(with_tag(&current, "rust", None, false), None);
        assert_eq!(
            with_tag(&current, "rust", None, true),
            Some(tags(&["Rust", "Swift", "rust"]))
        );
        assert_eq!(with_tag(&current, "Kotlin", Some(2), false), None);
    }

    #[test]
    fn suggestions_hold_what_was_typed_and_leave_out_what_was_chosen() {
        let suggestions = tags(&["Kotlin", "React", "Rust", "Swift"]);
        let current = tags(&["rust"]);
        assert_eq!(
            matching(&suggestions, "", &current, false),
            tags(&["Kotlin", "React", "Swift"])
        );
        assert_eq!(matching(&suggestions, "T", &current, true), suggestions);
        assert_eq!(
            matching(&suggestions, " rea ", &current, false),
            tags(&["React"])
        );
        assert_eq!(matching(&suggestions, "go", &current, false), tags(&[]));
    }
}
