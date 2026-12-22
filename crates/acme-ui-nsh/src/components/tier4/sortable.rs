//! The rows of a [`SortableList`], and the drag that puts one among the others.

use std::collections::HashMap;
use std::rc::Rc;

use acme_tokens as tokens;
use nsh_core::element::watch_measure;
use nsh_core::prelude::*;

use super::layer::{Beside, focus_in, kept, settle};
use super::{HapticKind, SortableList, SortableListItem, trigger_haptic};
use crate::a11y::apply_style;
use crate::components::buttons::{ButtonVariant, ControlSize, icon_button};
use crate::components::media::{IconSize, icon};
use crate::labels::labels;
use crate::theme::{
    TypographyExt as _, box_shadow, motion_tokens, reduced_motion, theme, token_color,
};

/// The order of the rows with the one at `from` moved to the place of the one at `to`. The rows
/// in `fixed` keep their places, and the others go around them.
fn moved(fixed: &[bool], from: usize, to: usize) -> Vec<usize> {
    let free: Vec<usize> = (0..fixed.len()).filter(|&at| !fixed[at]).collect();
    let rank = |at: usize| free.iter().position(|&free| free == at);
    let mut order: Vec<usize> = (0..fixed.len()).collect();
    let (Some(from), Some(to)) = (rank(from), rank(to)) else {
        return order;
    };
    let mut rows = free.clone();
    let row = rows.remove(from);
    rows.insert(to, row);
    for (place, row) in free.into_iter().zip(rows) {
        order[place] = row;
    }
    order
}

/// The next place from `from` that a row can move to.
fn neighbor(fixed: &[bool], from: usize, down: bool) -> Option<usize> {
    if down {
        (from + 1..fixed.len()).find(|&at| !fixed[at])
    } else {
        (0..from.min(fixed.len())).rev().find(|&at| !fixed[at])
    }
}

/// The place of the row at `from` once it is `by` points from where it was: that of the farthest
/// row whose middle the edge it goes with passed. `rows` are the tops and heights.
fn passed(rows: &[(f32, f32)], fixed: &[bool], from: usize, by: f32) -> usize {
    let middle = |at: usize| rows[at].0 + rows[at].1 / 2.0;
    let mut to = from;
    if by > 0.0 {
        let edge = rows[from].0 + rows[from].1 + by;
        while let Some(at) = neighbor(fixed, to, true).filter(|&at| middle(at) < edge) {
            to = at;
        }
    } else {
        let edge = rows[from].0 + by;
        while let Some(at) = neighbor(fixed, to, false).filter(|&at| middle(at) > edge) {
            to = at;
        }
    }
    to
}

/// How far each row goes to make `order` of the rows, which keep their heights and the gaps
/// between them.
fn shifts(rows: &[(f32, f32)], order: &[usize]) -> Vec<f32> {
    let mut shifts = vec![0.0; rows.len()];
    let mut top = rows.first().map_or(0.0, |row| row.0);
    for (place, &row) in order.iter().enumerate() {
        shifts[row] = top - rows[row].0;
        let gap = rows
            .get(place + 1)
            .map_or(0.0, |next| next.0 - rows[place].0 - rows[place].1);
        top += rows[row].1 + gap;
    }
    shifts
}

/// A row on its way among the others.
#[derive(Clone, PartialEq)]
struct Drag {
    id: SharedString,
    /// How far each row is from its place, by its id: the dragged one under the finger, the
    /// others where they make room.
    shifts: Rc<HashMap<SharedString, f32>>,
    /// The place it would take, and the order that makes.
    to: usize,
    order: Rc<[SharedString]>,
}

/// What the finger went down on.
#[derive(Clone)]
struct Grabbed {
    from: usize,
    items: Rc<[SortableListItem]>,
    fixed: Rc<[bool]>,
    rows: Rc<[(f32, f32)]>,
    /// Where the list was on the page, which may scroll under the finger.
    top: f32,
    by: f32,
}

/// The state the rows share.
#[derive(Clone, Copy)]
struct Sorting {
    drag: Signal<Option<Drag>>,
    grabbed: Stored<Option<Grabbed>>,
    /// The tops and heights the rows were laid out at.
    frames: Stored<HashMap<SharedString, (f32, f32)>>,
    /// Each row's element, to bring the next one into view.
    nodes: Stored<HashMap<SharedString, ElementRef>>,
    /// The list's top on the page.
    top: Stored<f32>,
    /// The place last brought into view, which is asked for once.
    sought: Stored<Option<usize>>,
    /// The row that was let go, and how far it still is from its new place.
    landed: Stored<Option<(SharedString, f32)>>,
    /// The last drag ended with the order as it was.
    put_back: Stored<bool>,
}

impl Sorting {
    fn grab(self, id: &SharedString, items: Vec<SortableListItem>) {
        let Some(from) = items.iter().position(|item| item.id == *id) else {
            return;
        };
        let rows: Option<Vec<_>> = self.frames.with(|frames| {
            items
                .iter()
                .map(|item| frames.get(&item.id).copied())
                .collect()
        });
        let Some(rows) = rows else {
            return;
        };
        self.grabbed.replace(Some(Grabbed {
            from,
            fixed: items.iter().map(|item| item.disabled).collect(),
            items: items.into(),
            rows: rows.into(),
            top: self.top.get(),
            by: 0.0,
        }));
        self.sought.replace(None);
        self.follow(None);
    }

    /// The finger is `by` points from where it went down, or where it was while the page moved
    /// under it.
    fn follow(self, by: Option<f32>) {
        let Some(grabbed) = self.grabbed.with(|grabbed| {
            let grabbed = grabbed.as_mut()?;
            grabbed.by = by.unwrap_or(grabbed.by);
            Some(grabbed.clone())
        }) else {
            return;
        };
        let Grabbed {
            from,
            items,
            fixed,
            rows,
            ..
        } = grabbed;
        let (Some(first), Some(last)) = (rows.first(), rows.last()) else {
            return;
        };
        // It stays among the rows.
        let by = (grabbed.by + grabbed.top - self.top.get())
            .min(last.0 + last.1 - rows[from].0 - rows[from].1)
            .max(first.0 - rows[from].0);
        let to = passed(&rows, &fixed, from, by);
        let order = moved(&fixed, from, to);
        let mut by_id: HashMap<SharedString, f32> = items
            .iter()
            .map(|item| item.id.clone())
            .zip(shifts(&rows, &order))
            .collect();
        let id = items[from].id.clone();
        by_id.insert(id.clone(), by);
        let was = self
            .drag
            .with_untracked(|drag| drag.as_ref().map_or(from, |drag| drag.to));
        if was != to {
            trigger_haptic(HapticKind::Selection);
        }
        // What is next that way comes into view, so a list longer than its page scrolls while
        // the finger waits at the edge.
        if by != 0.0
            && let Some(next) = neighbor(&fixed, to, by > 0.0)
            && self.sought.replace(Some(next)) != Some(next)
            && let Some(node) = self.nodes.with(|nodes| nodes.get(&items[next].id).copied())
        {
            let mut options = RevealOptions::default().vertical(ScrollAlignment::Nearest);
            options.animated = !reduced_motion();
            node.reveal(options);
        }
        self.drag.set(Some(Drag {
            id,
            shifts: Rc::new(by_id),
            to,
            order: order.into_iter().map(|at| items[at].id.clone()).collect(),
        }));
    }

    /// The finger let go: the new order, where it is another one.
    fn release(self) -> Option<Vec<SharedString>> {
        let grabbed = self.grabbed.replace(None)?;
        let drag = self.drag.get_untracked()?;
        let order = drag.order.to_vec();
        if grabbed.items.iter().map(|item| &item.id).eq(order.iter()) {
            self.cancel();
            return None;
        }
        // From under the finger to the place it takes, once the app put it there.
        let places = shifts(&grabbed.rows, &moved(&grabbed.fixed, grabbed.from, drag.to));
        let under = drag.shifts.get(&drag.id).copied().unwrap_or(0.0);
        self.landed
            .replace(Some((drag.id, under - places[grabbed.from])));
        Some(order)
    }

    /// Every row goes back to its place.
    fn cancel(self) {
        self.grabbed.replace(None);
        self.landed.replace(None);
        self.put_back.replace(true);
        self.drag.set(None);
    }
}

impl IntoElement for SortableList {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let lbl = labels();
        let up_label = self.move_up_label.unwrap_or(lbl.move_up);
        let down_label = self.move_down_label.unwrap_or(lbl.move_down);
        let all_disabled = self.disabled;
        let given = self.items;
        let items = computed(move || given.get());
        let on_reorder = self.on_reorder;
        let report: Rc<dyn Fn(Vec<SharedString>)> = Rc::new(move |ids| {
            if let Some(cb) = &on_reorder {
                cb(ids);
            }
        });

        let sorting = Sorting {
            drag: signal(None),
            grabbed: stored(None),
            frames: stored(HashMap::new()),
            nodes: stored(HashMap::new()),
            top: stored(0.0),
            sought: stored(None),
            landed: stored(None),
            put_back: stored(false),
        };
        let list = element_ref();
        watch_measure(
            move || list.node(),
            move |at, _| {
                if sorting.top.replace(at.page.y.0) != at.page.y.0 {
                    sorting.follow(None);
                }
            },
        );
        // The app's new order takes the place of the drag's: the rows are where they were drawn.
        effect(move || {
            items.with(|_| ());
            untracked(|| {
                sorting.grabbed.replace(None);
                sorting.put_back.replace(false);
                if sorting.drag.with(Option::is_some) {
                    sorting.drag.set(None);
                }
            });
        });
        effect(move || {
            if sorting.drag.with(Option::is_some) {
                on_key_with(
                    "escape",
                    KeyOptions {
                        when: nsh_core::keymap::When::Always,
                        ..KeyOptions::default()
                    },
                    move |_| sorting.cancel(),
                );
            }
        });

        let rows = each(
            move || items.get(),
            |item: &SortableListItem| item.id.clone(),
            move |item, index| {
                row(
                    Row {
                        item,
                        index,
                        items,
                        disabled: all_disabled,
                        up: up_label.clone(),
                        down: down_label.clone(),
                    },
                    sorting,
                    Rc::clone(&report),
                )
            },
        );
        let root = view()
            .flex_col()
            .w_full()
            .gap(px(t.space.s2))
            .child(
                text(self.label.clone())
                    .typography(t.typography.label)
                    .text_color(token_color(|c| c.text_secondary)),
            )
            .child(
                view()
                    .element_ref(&list)
                    .role(AccessibilityRole::List)
                    .label(self.label)
                    .flex_col()
                    .w_full()
                    .gap(px(t.space.s2))
                    .child(rows),
            );
        apply_style(root, self.style).into_element()
    }
}

struct Row {
    item: ReadSignal<SortableListItem>,
    index: ReadSignal<usize>,
    items: Memo<Vec<SortableListItem>>,
    disabled: bool,
    up: SharedString,
    down: SharedString,
}

fn row(at: Row, sorting: Sorting, report: Rc<dyn Fn(Vec<SharedString>)>) -> AnyElement {
    let t = theme();
    let Row {
        item,
        index,
        items,
        disabled,
        up,
        down,
    } = at;
    let id = item.with_untracked(|item| item.id.clone());
    let fixed = computed(move || disabled || item.with(|item| item.disabled));
    let shift = animated_value(0.0);
    let node = element_ref();
    sorting.nodes.with(|nodes| nodes.insert(id.clone(), node));
    {
        let id = id.clone();
        cleanup(move || {
            sorting.nodes.try_with(|nodes| nodes.remove(&id));
            sorting.frames.try_with(|frames| frames.remove(&id));
        });
    }

    let dragged = {
        let id = id.clone();
        computed(move || {
            sorting
                .drag
                .with(|drag| drag.as_ref().is_some_and(|drag| drag.id == id))
        })
    };
    {
        let (id, shift) = (id.clone(), shift);
        let last = stored(0.0_f32);
        effect(move || {
            let to = sorting
                .drag
                .with(|drag| Some(drag.as_ref()?.shifts.get(&id).copied().unwrap_or(0.0)));
            let was = last.replace(to.unwrap_or(0.0));
            match to {
                // Under the finger at once, and out of its way on a spring.
                Some(to) if dragged.get() => shift.set(to),
                Some(to) if to != was => settle(shift, to),
                Some(_) => {}
                None => {
                    let landing = sorting.landed.with(|landed| {
                        landed
                            .take_if(|(landed, _)| *landed == id)
                            .map(|(_, by)| by)
                    });
                    if let Some(by) = landing {
                        shift.set(by);
                        settle(shift, 0.0);
                    } else if was != 0.0 {
                        if sorting.put_back.get() {
                            settle(shift, 0.0);
                        } else {
                            // The layout puts it where it was drawn.
                            shift.set(0.0);
                        }
                    }
                }
            }
        });
    }

    // The places a button moves it to.
    let place = move |down: bool| {
        computed(move || {
            if fixed.get() {
                return None;
            }
            items.with(|items| {
                let fixed: Vec<bool> = items.iter().map(|item| item.disabled).collect();
                neighbor(&fixed, index.get(), down)
            })
        })
    };
    let go = {
        let report = Rc::clone(&report);
        move |to: Memo<Option<usize>>| {
            let Some(to) = to.get_untracked() else {
                return;
            };
            let ids = items.with_untracked(|items| {
                let fixed: Vec<bool> = items.iter().map(|item| item.disabled).collect();
                moved(&fixed, index.get_untracked(), to)
                    .into_iter()
                    .map(|at| items[at].id.clone())
                    .collect()
            });
            trigger_haptic(HapticKind::Selection);
            report(ids);
        }
    };
    let mover = |glyph: tokens::Icon, words: SharedString, down: bool| {
        let slot = element_ref();
        let to = place(down);
        let go = go.clone();
        let within = signal(false);
        slot.on_focus_in(move || within.set(true));
        slot.on_focus_out(move || within.set(false));
        effect(move || {
            index.get();
            // The platform may lose the focus with the row it took elsewhere.
            if within.get_untracked() && to.with_untracked(Option::is_some) {
                nsh_core::element::after_render(move || focus_in(slot));
            }
        });
        kept(
            slot,
            if down { Beside::Before } else { Beside::After },
            move || to.with(Option::is_none),
            move || {
                let go = go.clone();
                icon_button(
                    glyph,
                    format!("{words} {}", item.with(|item| item.label.clone())),
                )
                .variant(ButtonVariant::Ghost)
                .control_size(ControlSize::Sm)
                .disabled(to.with(Option::is_none))
                .on_press(move || go(to))
                .into_element()
            },
        )
    };
    let up = mover(tokens::Icon::ChevronUp, up, false);
    let down = mover(tokens::Icon::ChevronDown, down, true);

    let words = view()
        .flex_col()
        .flex_1()
        .min_w(px(0.0))
        .child(
            text(move || item.with(|item| item.label.clone()))
                .typography(t.typography.body)
                .text_color(move || {
                    if fixed.get() {
                        token_color(|c| c.text_disabled)
                    } else {
                        token_color(|c| c.text_primary)
                    }
                }),
        )
        .child(when(
            move || item.with(|item| item.description.is_some()),
            move || {
                text(move || item.with(|item| item.description.clone().unwrap_or_default()))
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.text_secondary))
            },
        ));

    let laid_out = id.clone();
    view()
        .element_ref(&node)
        .role(AccessibilityRole::Group)
        .label(move || item.with(|item| item.label.clone()))
        .on_layout(move |at: &Bounds<Points>| {
            sorting
                .frames
                .with(|frames| frames.insert(laid_out.clone(), (at.origin.y.0, at.size.height.0)));
        })
        .bind_translate_y(&shift)
        .flex_row()
        .items_center()
        .gap(px(t.space.s2))
        .px(px(t.space.s3))
        .py(px(t.space.s2))
        .rounded(px(t.radius.md))
        .bg(token_color(|c| c.background_surface))
        .border_1()
        .border_color(token_color(|c| c.border_default))
        .style_when(
            move || dragged.get(),
            move |st| {
                st.z_index(1)
                    .shadow([box_shadow(t.shadow.raised)])
                    .border_color(token_color(|c| c.border_strong))
            },
        )
        .child(handle(id, fixed, items, sorting, report))
        .child(words)
        .child(up)
        .child(down)
        .into_element()
}

/// What a finger or a pointer drags the row by. A screen reader has the buttons instead.
fn handle(
    id: SharedString,
    fixed: Memo<bool>,
    items: Memo<Vec<SortableListItem>>,
    sorting: Sorting,
    report: Rc<dyn Fn(Vec<SharedString>)>,
) -> View {
    let t = theme();
    view()
        .test_id(&format!("grip-{id}"))
        .accessibility_elements_hidden(true)
        .p(px(t.space.s1))
        .cursor(move || {
            if fixed.get() {
                Cursor::Default
            } else {
                Cursor::Grab
            }
        })
        .claim_touches(TouchClaim::on_start().ask(move |request: &ClaimRequest| {
            if !fixed.get_untracked() {
                request.claim();
            }
        }))
        // The scroll around it does not take the drag over.
        .keep_touches(true)
        .on_responder_grant(move |_: &ResponderEvent| {
            sorting.grab(&id, items.get_untracked());
        })
        .on_responder_move(move |event: &ResponderEvent| {
            sorting.follow(Some(event.gesture.delta.y.0));
        })
        .on_responder_release(move |_: &ResponderEvent| {
            let Some(order) = sorting.release() else {
                return;
            };
            report(order);
            // An app that does not take the order gets its own back.
            set_timeout(motion_tokens().duration_normal, move || {
                if sorting.grabbed.with(|grabbed| grabbed.is_none())
                    && sorting.drag.with_untracked(Option::is_some)
                {
                    sorting.cancel();
                }
            });
        })
        .on_responder_terminate(move |_: &ResponderEvent| sorting.cancel())
        .child(
            icon(tokens::Icon::GripVertical)
                .icon_size(IconSize::Sm)
                .text_color(move || {
                    if fixed.get() {
                        token_color(|c| c.text_disabled)
                    } else {
                        token_color(|c| c.text_tertiary)
                    }
                }),
        )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_row_moves_among_the_others_around_the_fixed_ones() {
        assert_eq!(moved(&[false; 4], 0, 2), [1, 2, 0, 3]);
        assert_eq!(moved(&[false; 4], 3, 1), [0, 3, 1, 2]);
        // The second keeps its place whichever way the others go.
        let fixed = [false, true, false, false];
        assert_eq!(moved(&fixed, 0, 2), [2, 1, 0, 3]);
        assert_eq!(moved(&fixed, 3, 0), [3, 1, 0, 2]);
        assert_eq!(moved(&fixed, 1, 3), [0, 1, 2, 3]);
        assert_eq!(neighbor(&fixed, 0, true), Some(2));
        assert_eq!(neighbor(&fixed, 2, false), Some(0));
        assert_eq!(neighbor(&fixed, 0, false), None);
    }

    #[test]
    fn a_row_takes_a_place_once_its_edge_is_past_its_middle() {
        let rows = [(0.0, 40.0), (50.0, 40.0), (100.0, 80.0)];
        let free = [false; 3];
        assert_eq!(passed(&rows, &free, 0, 29.0), 0);
        assert_eq!(passed(&rows, &free, 0, 31.0), 1);
        assert_eq!(passed(&rows, &free, 0, 101.0), 2);
        assert_eq!(passed(&rows, &free, 2, -31.0), 1);
        assert_eq!(passed(&rows, &[false, true, false], 0, 31.0), 0);
    }

    #[test]
    fn the_others_make_room_of_the_rows_own_heights() {
        let rows = [(0.0, 40.0), (50.0, 40.0), (100.0, 80.0)];
        // 1, 2, 0: the two go up by the first row and its gap.
        assert_eq!(
            shifts(&rows, &[1, 2, 0]),
            [140.0 - 10.0 + 10.0, -50.0, -50.0]
        );
        assert_eq!(shifts(&rows, &[0, 1, 2]), [0.0; 3]);
    }
}
