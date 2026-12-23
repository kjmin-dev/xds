//! Reorderable list, by dragging a row by its handle or with move-up and move-down controls.

use std::cell::{Cell, RefCell};
use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::base::ElementExt as _;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    Animation, AnimationExt as _, App, Bounds, Context, DispatchPhase, ElementId, FocusHandle,
    InteractiveElement as _, IntoElement, MouseButton, MouseDownEvent, MouseMoveEvent,
    MouseUpEvent, ParentElement as _, Pixels, Refineable as _, RenderOnce, Role, SharedString,
    StatefulInteractiveElement as _, StyleRefinement, Styled, Subscription, WeakFocusHandle,
    Window, canvas, deferred, div, point, px,
};

use crate::ButtonVariant;
use crate::ControlSize;
use crate::DirectionalExt as _;
use crate::IconSize;
use crate::TextTone;
use crate::TextVariant;
use crate::color;
use crate::components::shadow;
use crate::controls::focus_handle;
use crate::direction;
use crate::hover_card::{ahead, seek};
use crate::icon;
use crate::icon_button;
use crate::labels;
use crate::palette;
use crate::scroll_area::scrollers_around;
use crate::text;
use crate::theme;

/// One item in a [`SortableList`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SortableListItem {
    pub id: SharedString,
    pub label: SharedString,
    pub description: Option<SharedString>,
    pub disabled: bool,
}

impl SortableListItem {
    pub fn new(id: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            description: None,
            disabled: false,
        }
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }
}

type ReorderHandler = Rc<dyn Fn(&[SharedString], &mut Window, &mut App)>;

/// Reorderable list of items. A row is dragged by its handle, and the others make room for it;
/// letting go reports the new order, once, and Escape puts the row back. The buttons of a row
/// move it one place, and the focus stays with it. A disabled row keeps its place, and the
/// others are reordered around it. In a [`ScrollArea`](crate::ScrollArea), a row dragged to an
/// edge scrolls the area.
#[derive(IntoElement)]
pub struct SortableList {
    id: ElementId,
    label: SharedString,
    items: Vec<SortableListItem>,
    disabled: bool,
    move_up_label: Option<SharedString>,
    move_down_label: Option<SharedString>,
    on_reorder: Option<ReorderHandler>,
    style: StyleRefinement,
}

impl SortableList {
    pub fn new(
        id: impl Into<ElementId>,
        label: impl Into<SharedString>,
        items: impl IntoIterator<Item = SortableListItem>,
    ) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            items: items.into_iter().collect(),
            disabled: false,
            move_up_label: None,
            move_down_label: None,
            on_reorder: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub fn move_up_label(mut self, label: impl Into<SharedString>) -> Self {
        self.move_up_label = Some(label.into());
        self
    }

    pub fn move_down_label(mut self, label: impl Into<SharedString>) -> Self {
        self.move_down_label = Some(label.into());
        self
    }

    pub fn on_reorder(
        mut self,
        handler: impl Fn(&[SharedString], &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_reorder = Some(Rc::new(handler));
        self
    }
}

impl Styled for SortableList {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

/// The next place before or after `from` that is not a disabled row's.
fn next_place(fixed: &[bool], from: usize, back: bool) -> Option<usize> {
    if back {
        (0..from).rev().find(|&place| !fixed[place])
    } else {
        (from + 1..fixed.len()).find(|&place| !fixed[place])
    }
}

/// The rows in their order once the one at `from` has moved to the place `to`: the row that is
/// at each place. A `fixed` row keeps its place, and the others take theirs in what is left.
fn reordered(fixed: &[bool], from: usize, to: usize) -> Vec<usize> {
    let mut order: Vec<usize> = (0..fixed.len()).collect();
    if from == to || fixed[from] || fixed[to] {
        return order;
    }
    let free: Vec<usize> = (0..fixed.len()).filter(|&place| !fixed[place]).collect();
    let mut rows: Vec<usize> = free.iter().copied().filter(|&row| row != from).collect();
    let at = free.iter().take_while(|&&place| place != to).count();
    rows.insert(at, from);
    for (place, row) in free.into_iter().zip(rows) {
        order[place] = row;
    }
    order
}

/// Where a row is down the list, and how high it is.
#[derive(Debug, Clone, Copy, Default, PartialEq)]
struct Extent {
    top: Pixels,
    height: Pixels,
}

/// The place a row dragged `by` takes among the others. It passes a row once the edge it moves
/// toward that row with is past the row's middle, so that rows of different heights change
/// places without going back and forth.
fn drop_place(rows: &[Extent], fixed: &[bool], from: usize, by: Pixels) -> usize {
    let top = rows[from].top + by;
    let bottom = top + rows[from].height;
    let mut to = from;
    for (index, row) in rows.iter().enumerate() {
        let middle = row.top + row.height / 2.0;
        if fixed[index] {
            continue;
        }
        if index > from && middle < bottom {
            to = to.max(index);
        }
        if index < from && middle > top {
            to = to.min(index);
        }
    }
    to
}

/// How far each row is moved from where it was to make the order `order`, in rows `gap` apart.
fn shifts(rows: &[Extent], order: &[usize], gap: Pixels) -> Vec<Pixels> {
    let mut shifts = vec![px(0.0); rows.len()];
    let mut top = rows.first().map_or(px(0.0), |row| row.top);
    for &row in order {
        shifts[row] = top - rows[row].top;
        top += rows[row].height + gap;
    }
    shifts
}

/// How far the area around the list is scrolled in a frame, for a pointer at `y` in it: faster
/// the nearer it is to the edge, within `edge` of it.
fn edge_scroll(y: Pixels, view: Bounds<Pixels>, edge: Pixels, fastest: Pixels) -> Pixels {
    // Two edges closer together than that leave a middle where nothing scrolls.
    let edge = edge.min(view.size.height / 3.0);
    if edge <= px(0.0) {
        return px(0.0);
    }
    let speed = |past: Pixels| fastest * (past / edge).min(1.0);
    if y < view.top() + edge {
        -speed(view.top() + edge - y)
    } else if y > view.bottom() - edge {
        speed(y - view.bottom() + edge)
    } else {
        px(0.0)
    }
}

/// A row that is held by its handle.
struct Drag {
    /// The ids as they were when the row was taken. An app that changes them during the drag has
    /// made the order out of date.
    ids: Rc<[SharedString]>,
    from: usize,
    to: usize,
    /// Where the pointer took the row, and where it is.
    start: Pixels,
    pointer: Pixels,
    /// The rows as they lay when it was taken, from the top of the list.
    rows: Vec<Extent>,
    /// The top of the list in the window when it was taken, and now.
    list: Pixels,
    list_now: Pixels,
    _escape: Subscription,
}

impl Drag {
    /// How far the row is from where it was taken, inside the list.
    fn by(&self) -> Pixels {
        let held = self.rows[self.from];
        let (first, last) = (self.rows[0], self.rows[self.rows.len() - 1]);
        let by = self.pointer - self.start - (self.list_now - self.list);
        let most = last.top + last.height - held.top - held.height;
        by.clamp((first.top - held.top).min(most), most)
    }
}

/// The button of a row that was pressed, whose focus is to stay with the row.
struct Moved {
    row: SharedString,
    button: WeakFocusHandle,
    /// The ids before the move, by which to know that the app has made it.
    ids: Rc<[SharedString]>,
}

/// What the list keeps from frame to frame.
#[derive(Default)]
struct Sorting {
    drag: Option<Drag>,
    moved: Option<Moved>,
    /// How far each row is drawn from its place, for the next move to start from.
    drawn: Rc<RefCell<Vec<Pixels>>>,
    /// How far each row goes, and how many times that has changed.
    shifts: Vec<Pixels>,
    turn: usize,
}

impl Sorting {
    /// Ends the drag. The rows are drawn where the app's order has them from then on.
    fn end(&mut self, cx: &mut Context<Self>) -> Option<Drag> {
        self.shifts.clear();
        self.drawn.borrow_mut().clear();
        cx.notify();
        self.drag.take()
    }
}

/// Keeps the focus with a row that its `button` moved, once it is drawn in its new place. The
/// row has the same buttons there, but at an end of the list the one pressed is disabled, and
/// the other takes the focus.
fn follow(row: &FocusHandle, button: &FocusHandle, window: &mut Window, cx: &mut App) {
    // The person has gone on to something else.
    if !button.is_focused(window) {
        return;
    }
    let same = |window: &Window, _: &App| button.is_focused(window);
    let in_row =
        |window: &Window, cx: &App| row.contains_focused(window, cx) && !row.is_focused(window);
    if !seek(row, ahead(false), same, window, cx) {
        seek(row, ahead(false), in_row, window, cx);
    }
}

impl RenderOnce for SortableList {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let lbl = labels(cx);
        let reduced = cx.reduce_motion();

        let up_label = self.move_up_label.unwrap_or(lbl.move_up);
        let down_label = self.move_down_label.unwrap_or(lbl.move_down);
        let len = self.items.len();
        let ids: Rc<[SharedString]> = self.items.iter().map(|item| item.id.clone()).collect();
        let fixed: Rc<[bool]> = self
            .items
            .iter()
            .map(|item| self.disabled || item.disabled)
            .collect();
        let gap = px(t.space.s2);

        let state =
            window.use_keyed_state((self.id.clone(), "sorting"), cx, |_, _| Sorting::default());
        // Where the rows lie, from the top of the list, and the list in the window, as they were
        // last laid out.
        let layout = window
            .use_keyed_state((self.id.clone(), "layout"), cx, |_, _| {
                (
                    Rc::new(RefCell::new(Vec::<Bounds<Pixels>>::new())),
                    Rc::new(Cell::new(px(0.0))),
                )
            })
            .read(cx)
            .clone();
        let (row_bounds, list_top) = layout;
        row_bounds.borrow_mut().resize(len, Bounds::default());

        let (held, by, shifted, turn, drawn) = state.update(cx, |state, cx| {
            // The order it was to change is gone.
            if state
                .drag
                .as_ref()
                .is_some_and(|drag| drag.ids != ids || fixed[drag.from])
            {
                state.end(cx);
            }
            let Some(drag) = &mut state.drag else {
                return (None, px(0.0), Vec::new(), 0, state.drawn.clone());
            };
            let by = drag.by();
            drag.to = drop_place(&drag.rows, &fixed, drag.from, by);
            let next = shifts(&drag.rows, &reordered(&fixed, drag.from, drag.to), gap);
            if next != state.shifts {
                state.shifts.clone_from(&next);
                state.turn += 1;
            }
            (Some(drag.from), by, next, state.turn, state.drawn.clone())
        });

        let rows: Vec<FocusHandle> = ids
            .iter()
            .map(|id| focus_handle(&(self.id.clone(), format!("focus-{id}")).into(), window, cx))
            .collect();
        // The app has made the move of a button that was pressed.
        let moved = state.update(cx, |state, _| {
            let moved = state.moved.take_if(|moved| moved.ids != ids)?;
            let row = ids.iter().position(|id| *id == moved.row)?;
            Some((rows[row].clone(), moved.button.upgrade()?))
        });

        let mut root = div()
            .id(self.id.clone())
            .role(Role::List)
            .aria_label(self.label)
            .relative()
            .flex()
            .flex_col()
            .gap(gap);

        for (index, item) in self.items.into_iter().enumerate() {
            let row_disabled = fixed[index];
            let is_held = held == Some(index);
            let part =
                |part: &str| ElementId::from((self.id.clone(), format!("{part}-{}", item.id)));

            // The buttons go by the row's id, so that they and their focus move with it.
            let move_button = |name: &str, mark, label: &SharedString, back: bool| {
                let to = next_place(&fixed, index, back).filter(|_| !row_disabled);
                let button = icon_button(part(name), mark, format!("{label}: {}", item.label))
                    .variant(ButtonVariant::Ghost)
                    .control_size(ControlSize::Sm)
                    .disabled(to.is_none());
                let (Some(to), Some(on_reorder)) = (to, self.on_reorder.clone()) else {
                    return button;
                };
                let (ids, state, row) = (ids.clone(), state.clone(), rows[index].clone());
                let order = reordered(&fixed, index, to);
                button.on_click(move |_, window, cx| {
                    let focused = window
                        .focused(cx)
                        .filter(|_| row.contains_focused(window, cx));
                    state.update(cx, |state, _| {
                        state.moved = focused.map(|focused| Moved {
                            row: ids[index].clone(),
                            button: focused.downgrade(),
                            ids: ids.clone(),
                        });
                    });
                    let next: Vec<SharedString> =
                        order.iter().map(|&row| ids[row].clone()).collect();
                    on_reorder(&next, window, cx);
                })
            };
            let up = move_button("up", tokens::Icon::ArrowUp, &up_label, true);
            let down = move_button("down", tokens::Icon::ArrowDown, &down_label, false);

            // Assistive technology has the buttons, and is not told of the handle.
            let handle = div()
                .id(part("handle"))
                .flex()
                .flex_none()
                .items_center()
                .justify_center()
                .size(px(t.pointer.control_sm.max(t.pointer.target_min)))
                .rounded(px(t.radius.sm))
                .child(
                    icon(tokens::Icon::GripVertical)
                        .icon_size(IconSize::Sm)
                        .text_color(color(if row_disabled {
                            c.text_disabled
                        } else {
                            c.text_secondary
                        })),
                )
                .when(!row_disabled, |handle| {
                    let (state, ids) = (state.clone(), ids.clone());
                    let (row_bounds, list_top) = (row_bounds.clone(), list_top.clone());
                    handle
                        .map(|handle| {
                            if is_held {
                                handle.cursor_grabbing()
                            } else {
                                handle.cursor_grab()
                            }
                        })
                        .on_mouse_down(
                            MouseButton::Left,
                            move |event: &MouseDownEvent, window, cx| {
                                window.prevent_default();
                                cx.stop_propagation();
                                let list = list_top.get();
                                let rows = row_bounds
                                    .borrow()
                                    .iter()
                                    .map(|row| Extent {
                                        top: row.top() - list,
                                        height: row.size.height,
                                    })
                                    .collect();
                                // Before a dialog around the list, which Escape would close.
                                let escape = {
                                    let state = state.downgrade();
                                    cx.intercept_keystrokes(move |event, _, cx| {
                                        if event.keystroke.key == "escape"
                                            && let Some(state) = state.upgrade()
                                            && state.read(cx).drag.is_some()
                                        {
                                            state.update(cx, |state, cx| state.end(cx));
                                            cx.stop_propagation();
                                        }
                                    })
                                };
                                state.update(cx, |state, cx| {
                                    state.moved = None;
                                    state.drag = Some(Drag {
                                        ids: ids.clone(),
                                        from: index,
                                        to: index,
                                        start: event.position.y,
                                        pointer: event.position.y,
                                        rows,
                                        list,
                                        list_now: list,
                                        _escape: escape,
                                    });
                                    cx.notify();
                                });
                            },
                        )
                });

            let row = div()
                .id(part("row"))
                .role(Role::ListItem)
                .aria_position_in_set(index + 1)
                .aria_size_of_set(len)
                .track_focus(&rows[index])
                .relative()
                .flex()
                .flex_none()
                .flex_row_in(dir)
                .items_center()
                .justify_between()
                .gap(px(t.space.s3))
                .px(px(t.space.s3))
                .py(px(t.space.s2))
                .rounded(px(t.radius.md))
                .border(px(t.border.width_thin))
                .border_color(color(if is_held {
                    c.border_strong
                } else {
                    c.border_default
                }))
                .bg(color(c.background_surface))
                .when(is_held, |row| row.shadow(shadow(t.shadow.raised)))
                .child(
                    div()
                        .flex()
                        .flex_1()
                        .min_w_0()
                        .flex_row_in(dir)
                        .items_center()
                        .gap(px(t.space.s2))
                        .child(handle)
                        .child(
                            div()
                                .flex()
                                .flex_1()
                                .min_w_0()
                                .flex_col()
                                .text_start_in(dir)
                                .child(
                                    text(item.label.clone())
                                        .variant(TextVariant::BodyStrong)
                                        .text_color(color(if row_disabled {
                                            c.text_disabled
                                        } else {
                                            c.text_primary
                                        })),
                                )
                                .when_some(item.description.clone(), |el, desc| {
                                    el.child(
                                        text(desc)
                                            .variant(TextVariant::Footnote)
                                            .tone(TextTone::Secondary),
                                    )
                                }),
                        ),
                )
                .child(
                    div()
                        .flex()
                        .flex_none()
                        .flex_row_in(dir)
                        .items_center()
                        .gap(px(t.space.s1))
                        .child(up)
                        .child(down),
                )
                .on_prepaint({
                    let row_bounds = row_bounds.clone();
                    move |bounds, _, _| {
                        // The rows' own places: during a drag they are drawn away from them.
                        if held.is_none()
                            && let Some(row) = row_bounds.borrow_mut().get_mut(index)
                        {
                            *row = bounds;
                        }
                    }
                });

            if is_held {
                // Over the others, whatever their order.
                root = root.child(deferred(row.top(by)).with_priority(1));
                continue;
            }
            let Some(&to) = shifted.get(index) else {
                root = root.child(row);
                continue;
            };
            let from = drawn.borrow().get(index).copied().unwrap_or(px(0.0));
            if reduced || from == to {
                drawn.borrow_mut().resize(len, px(0.0));
                drawn.borrow_mut()[index] = to;
                root = root.child(row.top(to));
                continue;
            }
            let drawn = drawn.clone();
            let glide = ElementId::from((self.id.clone(), format!("glide-{index}-{turn}")));
            // Where this turn starts, whatever it has come to by the next frame.
            let from = *window
                .use_keyed_state((glide.clone(), "from"), cx, |_, _| from)
                .read(cx);
            root = root.child(row.with_animation(
                glide,
                Animation::new(t.motion.duration_fast),
                move |row, done| {
                    let at = from + (to - from) * done;
                    let mut drawn = drawn.borrow_mut();
                    drawn.resize(len, px(0.0));
                    drawn[index] = at;
                    row.top(at)
                },
            ));
        }

        // Follows the pointer wherever it goes until the button is let go.
        let watch = canvas(
            {
                let state = state.clone();
                let (edge, fastest) = (px(t.space.s12), px(t.space.s3));
                move |bounds, window, cx| {
                    list_top.set(bounds.top());
                    let scroller = scrollers_around(cx).into_iter().next();
                    let scrolled = state.update(cx, |state, _| {
                        let Some(drag) = &mut state.drag else {
                            return false;
                        };
                        let went = std::mem::replace(&mut drag.list_now, bounds.top());
                        let Some(scroller) = scroller else {
                            return went != bounds.top();
                        };
                        let at = scroller.offset();
                        let by = edge_scroll(drag.pointer, scroller.bounds(), edge, fastest);
                        let most = scroller.max_offset().y.max(px(0.0));
                        let next = (at.y - by).clamp(-most, px(0.0));
                        scroller.set_offset(point(at.x, next));
                        next != at.y || went != bounds.top()
                    });
                    if scrolled {
                        window.request_animation_frame();
                    }
                }
            },
            {
                let state = state.clone();
                let on_reorder = self.on_reorder.clone();
                let fixed = fixed.clone();
                move |_, (), window, _| {
                    if held.is_none() {
                        return;
                    }
                    let moving = state.clone();
                    window.on_mouse_event(move |event: &MouseMoveEvent, phase, _, cx| {
                        if phase != DispatchPhase::Capture {
                            return;
                        }
                        moving.update(cx, |state, cx| {
                            if event.pressed_button != Some(MouseButton::Left) {
                                // It was let go where the window could not hear of it.
                                state.end(cx);
                            } else if let Some(drag) = &mut state.drag {
                                drag.pointer = event.position.y;
                                cx.notify();
                            }
                        });
                    });
                    window.on_mouse_event(move |event: &MouseUpEvent, phase, window, cx| {
                        if phase != DispatchPhase::Capture || event.button != MouseButton::Left {
                            return;
                        }
                        let dropped = state.update(cx, |state, cx| {
                            // The last move may not have been drawn.
                            if let Some(drag) = &mut state.drag {
                                drag.pointer = event.position.y;
                                drag.to = drop_place(&drag.rows, &fixed, drag.from, drag.by());
                            }
                            state.end(cx)
                        });
                        let Some(drag) = dropped else {
                            return;
                        };
                        cx.stop_propagation();
                        if drag.from != drag.to
                            && let Some(on_reorder) = &on_reorder
                        {
                            let next: Vec<SharedString> = reordered(&fixed, drag.from, drag.to)
                                .into_iter()
                                .map(|row| drag.ids[row].clone())
                                .collect();
                            on_reorder(&next, window, cx);
                        }
                    });
                }
            },
        )
        .absolute()
        .inset_0();
        let mut root = root.child(watch);
        if let Some((row, button)) = moved {
            root = root.on_prepaint(move |_, window, cx| {
                // The rows' places in the tab order are known once the frame is done.
                window.defer(cx, move |window, cx| follow(&row, &button, window, cx));
            });
        }

        root.style().refine(&self.style);
        root
    }
}

#[cfg(test)]
mod tests {
    use gpui_kit::{Bounds, Pixels, point, px, size};

    use super::{Extent, drop_place, edge_scroll, next_place, reordered, shifts};

    fn rows(heights: &[f32]) -> Vec<Extent> {
        let mut top = px(0.0);
        heights
            .iter()
            .map(|&height| {
                let row = Extent {
                    top,
                    height: px(height),
                };
                top += px(height + 8.0);
                row
            })
            .collect()
    }

    #[test]
    fn a_disabled_row_keeps_its_place() {
        let fixed = [false, true, false, false];
        assert_eq!(reordered(&fixed, 0, 3), [2, 1, 3, 0]);
        assert_eq!(reordered(&fixed, 3, 0), [3, 1, 0, 2]);
        // Neither moved itself, nor moved to.
        assert_eq!(reordered(&fixed, 1, 3), [0, 1, 2, 3]);
        assert_eq!(reordered(&fixed, 0, 1), [0, 1, 2, 3]);
        assert_eq!(next_place(&fixed, 0, false), Some(2));
        assert_eq!(next_place(&fixed, 2, true), Some(0));
        assert_eq!(next_place(&[true, false], 1, true), None);
    }

    #[test]
    fn a_dragged_row_takes_a_place_past_the_middle_of_the_row_there() {
        let rows = rows(&[40.0, 40.0, 40.0]);
        let free = [false; 3];
        let to = |from, by: f32| drop_place(&rows, &free, from, px(by));
        assert_eq!(to(0, 27.0), 0);
        assert_eq!(to(0, 29.0), 1);
        assert_eq!(to(0, 77.0), 2);
        assert_eq!(to(2, -29.0), 1);
        assert_eq!(drop_place(&rows, &[false, true, false], 0, px(29.0)), 0);
    }

    #[test]
    fn the_others_make_room_of_the_height_of_the_row() {
        let rows = rows(&[40.0, 60.0, 40.0]);
        let shift = |order: &[usize]| -> Vec<Pixels> { shifts(&rows, order, px(8.0)) };
        assert_eq!(shift(&[0, 1, 2]), [px(0.0); 3]);
        assert_eq!(shift(&[1, 0, 2]), [px(68.0), px(-48.0), px(0.0)]);
    }

    #[test]
    fn an_area_scrolls_only_near_its_edges() {
        let view = Bounds::new(point(px(0.0), px(100.0)), size(px(200.0), px(300.0)));
        let by = |y: f32| edge_scroll(px(y), view, px(48.0), px(12.0));
        assert_eq!(by(250.0), px(0.0));
        assert_eq!(by(100.0), px(-12.0));
        assert_eq!(by(376.0), px(6.0));
        assert_eq!(by(900.0), px(12.0));
    }
}
