//! The order of a [`Table`](crate::Table)'s columns, and the grips in its headers that a person
//! changes it by.

use std::collections::HashMap;
use std::rc::Rc;

use acme_tokens as tokens;
use nsh_core::keymap::When;
use nsh_core::prelude::*;
use nsh_core::{AccessibilityActionDef, AccessibilityValue};

use super::data_nav::TableColumn;
use super::table_columns::Columns;
use crate::components::media::{IconSize, icon};
use crate::components::tier4::{HapticKind, trigger_haptic};
use crate::direction::direction;
use crate::theme::{sizes, theme, token_color};

/// The columns in the order a person gave them, those that `order` does not name after the rest,
/// each with its index in `columns`.
fn ordered_table_columns<'a>(
    columns: &'a [TableColumn],
    order: &[SharedString],
) -> Vec<(usize, &'a TableColumn)> {
    let places: HashMap<&SharedString, usize> = order
        .iter()
        .enumerate()
        .map(|(place, id)| (id, place))
        .collect();
    let mut all: Vec<(usize, &TableColumn)> = columns.iter().enumerate().collect();
    // The sort keeps those of one place, which are the columns without one, as they were.
    all.sort_by_key(|(_, column)| places.get(&column.id).copied().unwrap_or(order.len()));
    all
}

/// The columns that are not `hidden` in the order they are shown, each with the index of its cell
/// in a row.
pub(crate) fn visible_table_columns<'a>(
    columns: &'a [TableColumn],
    hidden: impl Fn(&SharedString) -> bool,
    order: &[SharedString],
) -> Vec<(usize, &'a TableColumn)> {
    let mut shown = ordered_table_columns(columns, order);
    shown.retain(|(_, column)| !hidden(&column.id));
    shown
}

/// The ids of all columns once the visible one at the place `from` has moved to the place `to`
/// among the visible ones. A hidden column keeps its place.
pub(crate) fn move_table_column(
    columns: &[TableColumn],
    hidden: impl Fn(&SharedString) -> bool,
    order: &[SharedString],
    from: usize,
    to: usize,
) -> Vec<SharedString> {
    let mut ids: Vec<SharedString> = visible_table_columns(columns, &hidden, order)
        .into_iter()
        .map(|(_, column)| column.id.clone())
        .collect();
    let moved = ids.remove(from);
    ids.insert(to, moved);
    let mut next = ids.into_iter();
    ordered_table_columns(columns, order)
        .into_iter()
        .map(|(_, column)| {
            if hidden(&column.id) {
                None
            } else {
                next.next()
            }
            .unwrap_or_else(|| column.id.clone())
        })
        .collect()
}

/// Where a header lies along its row, from the start of what the table shows.
#[derive(Debug, Clone, Copy, PartialEq)]
pub(crate) struct HeaderSpan {
    start: f32,
    size: f32,
}

/// Where the headers of these widths lie, after the `leading` room of a row's controls, once the
/// columns are `scrolled` that far. With `pinned` the first stays where it is.
pub(crate) fn header_spans(
    widths: &[f32],
    leading: f32,
    scrolled: f32,
    pinned: bool,
) -> Vec<HeaderSpan> {
    let mut end = leading;
    widths
        .iter()
        .enumerate()
        .map(|(index, &size)| {
            let start = end;
            end += size;
            let stays = pinned && index == 0;
            HeaderSpan {
                start: if stays { start } else { start - scrolled },
                size,
            }
        })
        .collect()
}

/// The place a column has once its header is let go with the finger at `at`: after each of the
/// others whose middle the finger is past.
fn table_drop_place(headers: &[HeaderSpan], from: usize, at: f32) -> usize {
    headers
        .iter()
        .enumerate()
        .filter(|(index, header)| *index != from && at > header.start + header.size / 2.0)
        .count()
}

/// How far the columns scroll in a frame while the finger is at `at` of a table `shown` wide: the
/// faster, the nearer to an edge or the farther past it.
fn edge_scroll(at: f32, shown: f32, edge: f32, fastest: f32) -> f32 {
    let speed = |inside: f32| ((edge - inside) / edge).clamp(0.0, 1.0) * fastest;
    speed(shown - at) - speed(at)
}

/// How much farther the columns are scrolled for `header` to be in what the table shows from
/// `from` to `to`: the start of one that does not fit in it.
fn reveal(header: HeaderSpan, from: f32, to: f32) -> f32 {
    if header.start < from {
        header.start - from
    } else {
        (header.start + header.size - to)
            .max(0.0)
            .min(header.start - from)
    }
}

/// How wide the grip of a header is.
pub(crate) fn grip_width() -> f32 {
    sizes().target_min.min(theme().space.s8)
}

/// Who has to find the grip of a moved column again: the header is made anew.
#[derive(Clone)]
struct Returns {
    column: SharedString,
    keyboard: bool,
    reader: bool,
}

/// What a table keeps of the order of its columns while the app makes the table again. A `Copy`
/// handle.
#[derive(Clone, Copy)]
pub(crate) struct KeptOrder {
    /// The order a person gave them, for an app that keeps none.
    pub(crate) own: Stored<Vec<SharedString>>,
    /// What the column that was moved last leaves to the header that is made of the new order.
    returns: Stored<Option<Returns>>,
    /// How far the table was scrolled as a column was moved.
    scrolled: Stored<Option<f32>>,
}

impl KeptOrder {
    pub(crate) fn new() -> Self {
        Self {
            own: stored(Vec::new()),
            returns: stored(None),
            scrolled: stored(None),
        }
    }

    /// How far the table was scrolled that this one takes the place of.
    pub(crate) fn scrolled(self) -> f32 {
        self.scrolled.replace(None).unwrap_or(0.0)
    }
}

/// A column that is held by its grip.
#[derive(Clone, PartialEq)]
struct Held {
    /// The columns shown as it was taken.
    shown: Rc<[SharedString]>,
    from: usize,
    /// The place it has once it is let go.
    to: usize,
}

/// The grips of a table's headers, and the column that is held by one.
#[derive(Clone)]
pub(crate) struct Grips {
    name: SharedString,
    columns: Columns,
    kept: KeptOrder,
    /// Moves the column at the first place to the second, and says so to the app.
    report: Rc<dyn Fn(usize, usize)>,
    held: Signal<Option<Held>>,
    /// Where the finger is, from the start of what the table shows.
    at: Stored<f32>,
    /// The table's own: a header goes with the order it was made of.
    owner: Owner,
}

impl Grips {
    /// `changes` reads what the places of the columns come from: an app that changes it during a
    /// drag has made them out of date.
    pub(crate) fn new(
        name: SharedString,
        columns: Columns,
        kept: KeptOrder,
        changes: impl Fn() + 'static,
        report: impl Fn(usize, usize) + 'static,
    ) -> Self {
        let held: Signal<Option<Held>> = signal(None);
        effect(move || {
            changes();
            if held.with_untracked(Option::is_some) {
                held.set(None);
            }
        });
        effect(move || {
            if held.with(Option::is_some) {
                on_key_with(
                    "escape",
                    KeyOptions {
                        when: When::Always,
                        ..KeyOptions::default()
                    },
                    move |_| held.set(None),
                );
            }
        });
        Self {
            name,
            columns,
            kept,
            report: Rc::new(report),
            held,
            at: stored(0.0),
            owner: Owner::current(),
        }
    }

    fn grab(&self, shown: &Rc<[SharedString]>, from: usize) {
        trigger_haptic(HapticKind::ImpactLight);
        self.held.set(Some(Held {
            shown: Rc::clone(shown),
            from,
            to: from,
        }));
    }

    /// The finger is there on the page.
    fn follow(&self, page: f32) {
        self.at.replace(self.columns.along(page));
        self.place();
        if !self.columns.steered.replace(true) {
            self.scroll_on();
        }
    }

    fn place(&self) {
        let Some(mut held) = self.held.get_untracked() else {
            return;
        };
        let Some(spans) = self.columns.spans(&held.shown) else {
            return;
        };
        let to = table_drop_place(&spans, held.from, self.at.get());
        if to != held.to {
            trigger_haptic(HapticKind::Selection);
            held.to = to;
            self.held.set(Some(held));
        }
    }

    /// Scrolls the table while the finger is near one of its edges.
    fn scroll_on(&self) {
        let t = theme();
        let by = edge_scroll(
            self.at.get(),
            self.columns.shown_width(),
            t.space.s12,
            t.space.s3,
        );
        if self.held.with_untracked(Option::is_none) || !self.columns.scroll_by(by) {
            self.columns.steered.replace(false);
            return;
        }
        self.place();
        let grips = self.clone();
        self.owner
            .run(|| request_animation_frame(move |_| grips.scroll_on()));
    }

    /// Scrolls to where the header of the column at `from` is once it is at the place `to`.
    fn show(&self, shown: &[SharedString], from: usize, to: usize) {
        let pinned = self.columns.pinned;
        if pinned && to == 0 {
            return;
        }
        let mut next = shown.to_vec();
        let column = next.remove(from);
        next.insert(to, column);
        let Some(spans) = self.columns.spans(&next) else {
            return;
        };
        let start = if pinned {
            spans[0].start + spans[0].size
        } else {
            0.0
        };
        // At an end of the row, with the padding there.
        let padding = theme().space.s3;
        let mut header = spans[to];
        if to == 0 {
            header.start -= padding;
            header.size += padding;
        }
        if to + 1 == next.len() {
            header.size += padding;
        }
        let by = reveal(header, start, self.columns.shown_width());
        self.columns.scroll_by(by);
    }

    /// The column at `from` goes to the place `to`. What has the focus of its grip keeps it.
    fn go(&self, shown: &[SharedString], from: usize, to: usize, returns: Returns) {
        // Without a grip to look for, the table stays where the finger scrolled it.
        if returns.keyboard || returns.reader {
            self.show(shown, from, to);
        }
        let KeptOrder {
            returns: kept,
            scrolled,
            ..
        } = self.kept;
        kept.replace(Some(returns));
        scrolled.replace(Some(self.columns.scrolled.get()));
        // A table made again takes it in this commit. Where this one is still there, it stays as
        // it is.
        self.owner.run(|| {
            request_animation_frame(move |_| {
                scrolled.replace(None);
            })
        });
        (self.report)(from, to);
    }

    /// Whether the header at the place `at` is the one that is held.
    pub(crate) fn holds(&self, at: usize) -> impl Fn() -> bool + Clone + 'static {
        let held = self.held;
        move || held.with(|held| held.as_ref().is_some_and(|held| held.from == at))
    }

    /// `cell` of the header with the grip of the column at the place `at` of those `shown`.
    pub(crate) fn header(
        &self,
        cell: View,
        shown: &Rc<[SharedString]>,
        at: usize,
        label: &str,
    ) -> View {
        let t = theme();
        let held = self.held;
        let id = shown[at].clone();
        cell.relative()
            .self_stretch()
            .style_when(self.holds(at), |st| {
                st.bg(token_color(|c| c.table_background))
            })
            .child(self.grip(shown, at, label))
            .child(when(
                move || {
                    held.with(|held| {
                        held.as_ref()
                            .is_some_and(|held| held.to == at && held.from != at)
                    })
                },
                // Where the column goes once it is let go.
                move || {
                    let line = view()
                        .test_id(&format!("drop-{id}"))
                        .absolute()
                        .top_0()
                        .bottom_0()
                        // Over the handle of a column that can be resized.
                        .z_index(1)
                        .w(px(t.border.width_thick))
                        .bg(token_color(|c| c.border_focus));
                    let from = held.with_untracked(|held| held.as_ref().map(|held| held.from));
                    if from.is_some_and(|from| at < from) {
                        line.start(px(0.0))
                    } else {
                        line.end(px(0.0))
                    }
                },
            ))
    }

    /// What a finger or a pointer drags a column by. For the keyboard and for a screen reader it
    /// is a slider over the places of the columns.
    fn grip(&self, shown: &Rc<[SharedString]>, at: usize, label: &str) -> View {
        let t = theme();
        let id = shown[at].clone();
        let last = shown.len() - 1;
        let node = element_ref();
        let focused = signal(false);
        let step: Rc<dyn Fn(usize, bool)> = {
            let (grips, shown, id) = (self.clone(), Rc::clone(shown), id.clone());
            Rc::new(move |to, reader| {
                if to == at {
                    return;
                }
                trigger_haptic(HapticKind::Selection);
                grips.go(
                    &shown,
                    at,
                    to,
                    Returns {
                        column: id.clone(),
                        keyboard: focused.get_untracked(),
                        reader,
                    },
                );
            })
        };
        let (next, back) = ((at + 1).min(last), at.saturating_sub(1));
        let act = Rc::clone(&step);
        effect(move || {
            if !focused.get() {
                return;
            }
            let (right, left) = if direction().is_rtl() {
                (back, next)
            } else {
                (next, back)
            };
            for (key, to) in [
                ("right", right),
                ("left", left),
                ("up", next),
                ("down", back),
                ("home", 0),
                ("end", last),
            ] {
                let step = Rc::clone(&step);
                on_key_with(
                    key,
                    KeyOptions {
                        for_focus: true,
                        ..KeyOptions::default()
                    },
                    move |_| step(to, false),
                );
            }
        });

        let returns = self.kept.returns;
        let laid_out = id.clone();
        let (grab, follow, release) = (self.clone(), self.clone(), self.clone());
        let taken = Rc::clone(shown);
        let held = self.held;
        let holds = self.holds(at);
        view()
            .element_ref(&node)
            .test_id(&format!("move-{id}"))
            .accessible(true)
            .role(AccessibilityRole::Adjustable)
            .label(SharedString::from(format!("{}: {label}", self.name)))
            .accessibility_value(Some(AccessibilityValue {
                min: Some(1.0),
                max: Some((last + 1) as f32),
                now: Some((at + 1) as f32),
                // Without a text a range is read as a share of it.
                text: Some(format!("{} / {}", at + 1, last + 1).into()),
                ..AccessibilityValue::default()
            }))
            .accessibility_actions(
                ["increment", "decrement"]
                    .map(|name| AccessibilityActionDef {
                        name: name.into(),
                        label: None,
                    })
                    .to_vec(),
            )
            .on_accessibility_action(move |action: &str| match action {
                "increment" => act(next, true),
                "decrement" => act(back, true),
                _ => {}
            })
            .focusable(true)
            .on_focus(move || focused.set(true))
            .on_blur(move || focused.set(false))
            // The focus goes to a view that is on screen, which this one is once it has a place.
            .on_layout(move |_: &Bounds<Points>| {
                let back =
                    returns.with(|returns| returns.take_if(|returns| returns.column == laid_out));
                let Some(back) = back else {
                    return;
                };
                if back.keyboard {
                    node.focus();
                }
                if back.reader {
                    node.set_accessibility_focus();
                }
            })
            .flex_row()
            .items_center()
            .flex_shrink_0()
            .self_stretch()
            .w(px(grip_width()))
            .rounded(px(t.radius.sm))
            // Always there, so that the focus moves nothing.
            .border_2()
            .border_color(transparent_black())
            .focus_visible(|st| st.border_color(token_color(|c| c.border_focus)))
            .cursor(move || {
                if held.with(Option::is_some) {
                    Cursor::Grabbing
                } else {
                    Cursor::Grab
                }
            })
            .claim_touches(TouchClaim::on_start().ask(|request: &ClaimRequest| request.claim()))
            // The scroll around it does not take the drag over.
            .keep_touches(true)
            .on_responder_grant(move |_: &ResponderEvent| grab.grab(&taken, at))
            .on_responder_move(move |event: &ResponderEvent| follow.follow(event.page.x.0))
            .on_responder_release(move |_: &ResponderEvent| {
                let Some(held) = release.held.get_untracked() else {
                    return;
                };
                release.held.set(None);
                if held.to != held.from {
                    let returns = Returns {
                        column: id.clone(),
                        keyboard: focused.get_untracked(),
                        reader: false,
                    };
                    release.go(&held.shown, held.from, held.to, returns);
                }
            })
            .on_responder_terminate(move |_: &ResponderEvent| held.set(None))
            .child(
                icon(tokens::Icon::GripVertical)
                    .icon_size(IconSize::Xs)
                    .text_color(move || {
                        if holds() {
                            token_color(|c| c.table_header_text_hover)
                        } else {
                            token_color(|c| c.text_secondary)
                        }
                    }),
            )
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn planets() -> [TableColumn; 3] {
        [
            TableColumn::new("name", "Name"),
            TableColumn::new("kind", "Kind"),
            TableColumn::new("moons", "Moons"),
        ]
    }

    fn ids(names: &[&'static str]) -> Vec<SharedString> {
        names.iter().copied().map(SharedString::from).collect()
    }

    #[test]
    fn the_columns_are_in_the_order_given_those_it_does_not_name_after_the_rest() {
        let shown = |order: &[&'static str], hidden: &[&'static str]| -> Vec<String> {
            let hidden = ids(hidden);
            visible_table_columns(&planets(), |id| hidden.contains(id), &ids(order))
                .into_iter()
                .map(|(index, column)| format!("{} {index}", column.id))
                .collect()
        };
        assert_eq!(shown(&[], &[]), ["name 0", "kind 1", "moons 2"]);
        assert_eq!(shown(&["moons"], &[]), ["moons 2", "name 0", "kind 1"]);
        assert_eq!(
            shown(&["moons", "gone", "kind"], &[]),
            ["moons 2", "kind 1", "name 0"]
        );
        assert_eq!(
            shown(&["moons", "kind", "name"], &["kind"]),
            ["moons 2", "name 0"]
        );
    }

    #[test]
    fn a_column_moves_among_the_visible_ones_and_a_hidden_one_keeps_its_place() {
        let moved = |order: &[&'static str], hidden: &[&'static str], from, to| {
            let hidden = ids(hidden);
            move_table_column(&planets(), |id| hidden.contains(id), &ids(order), from, to)
        };
        assert_eq!(moved(&[], &[], 0, 2), ids(&["kind", "moons", "name"]));
        assert_eq!(
            moved(&["moons"], &[], 0, 1),
            ids(&["name", "moons", "kind"])
        );
        assert_eq!(moved(&[], &["kind"], 0, 1), ids(&["moons", "kind", "name"]));
        assert_eq!(moved(&[], &[], 1, 1), ids(&["name", "kind", "moons"]));
    }

    #[test]
    fn the_headers_lie_after_the_controls_and_move_with_the_scroll_but_for_a_pinned_one() {
        let starts = |scrolled, pinned| -> Vec<f32> {
            header_spans(&[100.0, 40.0, 200.0], 12.0, scrolled, pinned)
                .iter()
                .map(|header| header.start)
                .collect()
        };
        assert_eq!(starts(0.0, false), [12.0, 112.0, 152.0]);
        assert_eq!(starts(30.0, false), [-18.0, 82.0, 122.0]);
        assert_eq!(starts(30.0, true), [12.0, 82.0, 122.0]);
    }

    #[test]
    fn a_column_is_let_go_after_those_whose_middle_the_finger_is_past() {
        let headers = header_spans(&[100.0, 40.0, 200.0], 0.0, 0.0, false);
        let from = |index, places: &[f32]| -> Vec<usize> {
            places
                .iter()
                .map(|&at| table_drop_place(&headers, index, at))
                .collect()
        };
        assert_eq!(
            from(0, &[10.0, 119.0, 121.0, 239.0, 241.0, 999.0]),
            [0, 0, 1, 1, 2, 2]
        );
        assert_eq!(from(2, &[-5.0, 49.0, 51.0, 119.0, 300.0]), [0, 0, 1, 1, 2]);
    }

    #[test]
    fn a_table_scrolls_only_near_its_edges() {
        let by = |at| edge_scroll(at, 300.0, 48.0, 12.0);
        assert_eq!(by(150.0), 0.0);
        assert_eq!(by(0.0), -12.0);
        assert_eq!(by(276.0), 6.0);
        assert_eq!(by(800.0), 12.0);
    }

    #[test]
    fn the_columns_go_no_further_than_a_moved_header_needs() {
        let by = |start: f32, end: f32| {
            let size = end - start;
            reveal(HeaderSpan { start, size }, 100.0, 400.0)
        };
        assert_eq!(by(150.0, 250.0), 0.0);
        assert_eq!(by(20.0, 120.0), -80.0);
        assert_eq!(by(350.0, 450.0), 50.0);
        // One wider than the view is seen from its start.
        assert_eq!(by(150.0, 600.0), 50.0);
    }
}
