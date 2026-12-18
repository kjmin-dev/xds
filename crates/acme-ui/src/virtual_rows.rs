//! Draws only the rows of a long list that are in view.
//!
//! A component that draws every row pays for each one in every frame: a table of ten thousand
//! rows takes 430 ms to draw, and a list of ten thousand options 130 ms, nearly all of it rows
//! nobody sees (`examples/bench_large_data.rs`). [`VirtualRows`] stands in the layout for all the
//! rows, as high as they are together, and draws those that the clip of its ancestors leaves in
//! view, a few around them, and the rows its component pins (the one with the focus). So it
//! serves a list that scrolls by itself (a select's options, a tree's rows) and one that the
//! page scrolls (a table's rows) alike, and the scroll handle, the scrollbar and the length of
//! the scroll are what they would be with every row drawn.
//!
//! Where a row is follows from the heights of the rows before it. A row is as high as the others
//! of its kind (an option of one line, an option with a description), which is measured from the
//! rows of the kind drawn; a row that is not (a table's row whose text wraps) keeps its own
//! height from when it is first drawn. Before that its height is a guess, so a table with rows
//! that wrap may move by the difference when such a row is first scrolled to from below.
//!
//! The same as the web libraries' `virtual-rows.ts`, which gives the limit and the rules.

use std::cell::RefCell;
use std::collections::BTreeMap;
use std::ops::Range;
use std::panic::Location;
use std::rc::Rc;

use gpui_kit::{
    AnyElement, App, AvailableSpace, Bounds, Element, ElementId, GlobalElementId,
    InspectorElementId, IntoElement, LayoutId, ParentElement as _, Pixels, ScrollHandle, Style,
    Styled as _, Window, div, point, px, relative, size,
};

/// How many rows a list of one-line rows has before it draws only those in view: an option of a
/// select or a combobox, a row of a tree, a place of a sidebar. Under it every row is drawn, as
/// before, so assistive technology can walk all of them. The web libraries' `VIRTUAL_ROWS_FROM`.
pub(crate) const VIRTUAL_ROWS_FROM: usize = 500;

/// The same for rows of several parts, which cost twice as much to draw: a table's row of
/// cells, a file with its size and its button. Five hundred of them take a whole frame.
pub(crate) const VIRTUAL_PARTS_ROWS_FROM: usize = 200;

/// Rows drawn beyond each edge of the view, so the rows next to those in view are there for
/// the Tab key and for assistive technology.
const OVERSCAN: usize = 4;

/// A height is taken as changed when it differs by more than this, so that a fraction of a
/// pixel in the layout does not ask for frame after frame.
const TOLERANCE: f32 = 0.5;

/// Where each row starts, from the top of the first: `offsets[index]` is the top of a row, and
/// the last entry, one past the rows, is the height of them all.
fn row_offsets(count: usize, gap: f32, mut height: impl FnMut(usize) -> f32) -> Vec<f32> {
    let mut offsets = Vec::with_capacity(count + 1);
    let mut top = 0.0;
    for index in 0..count {
        offsets.push(top);
        top += height(index) + gap;
    }
    // The gap is between two rows, not after the last.
    offsets.push(if count > 0 { top - gap } else { top });
    offsets
}

/// The row that holds `y`, a distance from the top of the first row: the last that starts by it.
fn row_at(offsets: &[f32], y: f32) -> usize {
    let rows = offsets.len().saturating_sub(1);
    offsets[..rows]
        .partition_point(|&top| top <= y)
        .saturating_sub(1)
}

/// The rows to draw for a view from `top` to `bottom`, both from the top of the first row.
fn row_window(offsets: &[f32], top: f32, bottom: f32) -> Range<usize> {
    let count = offsets.len().saturating_sub(1);
    let total = offsets.last().copied().unwrap_or_default();
    if count == 0 || bottom <= top || bottom <= 0.0 || top >= total {
        return 0..0;
    }
    let first = row_at(offsets, top.max(0.0));
    let last = row_at(offsets, bottom.min(total));
    first.saturating_sub(OVERSCAN)..(last + 1 + OVERSCAN).min(count)
}

/// Where a view `viewport` high has to start to show the row at `index`: moved the least that
/// brings the whole row in, `margin` from the edge, and not at all when it is in already.
fn reveal_top(offsets: &[f32], index: usize, top: f32, viewport: f32, margin: f32) -> f32 {
    let (Some(&row_top), Some(&row_bottom)) = (offsets.get(index), offsets.get(index + 1)) else {
        return top;
    };
    if row_top - margin < top {
        row_top - margin
    } else if row_bottom + margin > top + viewport {
        row_bottom + margin - viewport
    } else {
        top
    }
}

#[derive(Default)]
struct Measured {
    /// The width the rows were measured at. A row that wraps is as high as its width makes it.
    width: f32,
    /// The height of a row of each kind, as the rows of the kind were last drawn.
    kinds: Vec<(u32, f32)>,
    /// The rows that are not as high as their kind, each with its own height.
    own: BTreeMap<usize, f32>,
    /// Where each row starts, as the list was last laid out.
    offsets: Rc<[f32]>,
    /// The row that held the focus when the rows were last drawn.
    focused: Option<usize>,
    /// Parameters of the last cached `offsets` for O(1) reuse across frames.
    cached_count: usize,
    cached_gap: f32,
    cached_estimate: f32,
    cached_uniform: bool,
    offsets_dirty: bool,
}

impl Measured {
    fn kind(&self, kind: u32) -> Option<f32> {
        self.kinds
            .iter()
            .find(|(known, _)| *known == kind)
            .map(|(_, height)| *height)
    }

    /// Takes the heights the rows of a frame were drawn at, each with its index and its kind,
    /// and says whether any is news.
    ///
    /// A kind is as high as its rows are. When the rows drawn of a kind are all of one height
    /// that is not the kind's (another size of text, a denser theme), the kind is that high
    /// from then on. A row that stands out among them (a table's row whose text wraps) keeps
    /// its own height, so two rows of a kind that differ never take the kind's height from
    /// each other, frame after frame.
    fn take(&mut self, rows: &[(usize, u32, f32)]) -> bool {
        let alike = |a: f32, b: f32| (a - b).abs() <= TOLERANCE;
        let mut changed = false;
        let mut seen: Vec<u32> = Vec::new();
        for &(_, kind, first) in rows {
            if seen.contains(&kind) {
                continue;
            }
            seen.push(kind);
            let uniform = rows
                .iter()
                .filter(|row| row.1 == kind)
                .all(|row| alike(row.2, first));
            match self.kinds.iter_mut().find(|(known, _)| *known == kind) {
                None => {
                    self.kinds.push((kind, first));
                    changed = true;
                }
                Some(known) if uniform && !alike(known.1, first) => {
                    known.1 = first;
                    changed = true;
                }
                Some(_) => {}
            }
        }
        for &(index, kind, height) in rows {
            let of_kind = self.kind(kind).unwrap_or(height);
            if alike(of_kind, height) {
                changed |= self.own.remove(&index).is_some();
            } else if !self.own.get(&index).is_some_and(|&own| alike(own, height)) {
                self.own.insert(index, height);
                changed = true;
            }
        }
        if changed {
            self.offsets_dirty = true;
        }
        changed
    }
}

/// What a list that draws only the rows in view keeps from frame to frame: the heights its rows
/// were drawn at, and so where each row is. A component keeps one under its id
/// ([`virtual_list`]) and gives it to [`VirtualRows`].
#[derive(Clone, Default)]
pub(crate) struct VirtualList(Rc<RefCell<Measured>>);

impl VirtualList {
    /// Scrolls `scroll` the least that shows the whole row at `index`. `inset` is the room
    /// between the top of the scrolling area and the first row, which is also kept clear
    /// around the row.
    pub(crate) fn reveal(&self, index: usize, scroll: &ScrollHandle, inset: Pixels) {
        let offsets = self.0.borrow().offsets.clone();
        let viewport = f32::from(scroll.bounds().size.height);
        if viewport <= 0.0 {
            return;
        }
        let inset = f32::from(inset);
        let offset = scroll.offset();
        let top = -f32::from(offset.y);
        // The rows start `inset` below the top of what scrolls.
        let next = reveal_top(&offsets, index, top - inset, viewport, inset) + inset;
        let most = (offsets.last().copied().unwrap_or_default() + inset * 2.0 - viewport).max(0.0);
        scroll.set_offset(point(offset.x, px(-next.clamp(0.0, most))));
    }
}

/// The [`VirtualList`] a component keeps under `id`.
pub(crate) fn virtual_list(
    id: impl Into<ElementId>,
    window: &mut Window,
    cx: &mut App,
) -> VirtualList {
    window
        .use_keyed_state(id, cx, |_, _| VirtualList::default())
        .read(cx)
        .clone()
}

type RowKind = Box<dyn Fn(usize) -> (u32, f32)>;
type DrawRow = Box<dyn FnMut(usize, &mut Window, &mut App) -> AnyElement>;
type OnDrawn = Box<dyn Fn(Range<usize>)>;

/// The rows of a long list, of which only those in view are drawn. See the module.
pub(crate) struct VirtualRows {
    list: VirtualList,
    count: usize,
    estimate: f32,
    uniform: bool,
    kind: RowKind,
    row: DrawRow,
    gap: f32,
    pinned: Vec<usize>,
    on_drawn: Option<OnDrawn>,
}

impl VirtualRows {
    /// `count` rows, each drawn by `row` when it is in view. `estimate` is what a row is taken
    /// to be high before one has been drawn.
    pub(crate) fn new(
        list: &VirtualList,
        count: usize,
        estimate: Pixels,
        row: impl FnMut(usize, &mut Window, &mut App) -> AnyElement + 'static,
    ) -> Self {
        let estimate = f32::from(estimate);
        Self {
            list: list.clone(),
            count,
            estimate,
            uniform: true,
            kind: Box::new(move |_| (0, estimate)),
            row: Box::new(row),
            gap: 0.0,
            pinned: Vec::new(),
            on_drawn: None,
        }
    }

    /// What decides a row's height, where the rows are not all alike: the kind of the row at
    /// an index, and what a row of that kind is taken to be high before one has been drawn.
    pub(crate) fn kinds(mut self, kind: impl Fn(usize) -> (u32, f32) + 'static) -> Self {
        self.uniform = false;
        self.kind = Box::new(kind);
        self
    }

    /// The room between two rows, as a column's gap.
    pub(crate) fn gap(mut self, gap: Pixels) -> Self {
        self.gap = f32::from(gap);
        self
    }

    /// Called with the rows drawn for the view, as each frame draws them.
    pub(crate) fn on_drawn(mut self, on_drawn: impl Fn(Range<usize>) + 'static) -> Self {
        self.on_drawn = Some(Box::new(on_drawn));
        self
    }

    /// Rows drawn wherever they are, such as the row the Tab key stops at. The row that holds
    /// the focus is drawn without being named here, and the row on each side of it, so that
    /// it takes the keys wherever the list is scrolled and the Tab key goes on from it.
    pub(crate) fn pinned(mut self, rows: impl IntoIterator<Item = usize>) -> Self {
        self.pinned.extend(rows);
        self
    }
}

impl IntoElement for VirtualRows {
    type Element = Self;

    fn into_element(self) -> Self {
        self
    }
}

impl Element for VirtualRows {
    type RequestLayoutState = ();
    type PrepaintState = Vec<AnyElement>;

    fn id(&self) -> Option<ElementId> {
        None
    }

    fn source_location(&self) -> Option<&'static Location<'static>> {
        None
    }

    fn request_layout(
        &mut self,
        _: Option<&GlobalElementId>,
        _: Option<&InspectorElementId>,
        window: &mut Window,
        cx: &mut App,
    ) -> (LayoutId, ()) {
        let mut measured = self.list.0.borrow_mut();
        let can_reuse = self.uniform
            && !measured.offsets_dirty
            && measured.cached_uniform
            && measured.cached_count == self.count
            && (measured.cached_gap - self.gap).abs() <= f32::EPSILON
            && (measured.cached_estimate - self.estimate).abs() <= f32::EPSILON
            && measured.offsets.len() == self.count + 1;
        let total = if can_reuse {
            measured.offsets.last().copied().unwrap_or_default()
        } else {
            // The rows with a height of their own, in the order the rows are asked for.
            let mut own = measured.own.iter().peekable();
            let offsets = row_offsets(self.count, self.gap, |index| {
                let (kind, estimate) = (self.kind)(index);
                own.next_if(|(row, _)| **row == index)
                    .map(|(_, height)| *height)
                    .or_else(|| measured.kind(kind))
                    .unwrap_or(estimate)
            });
            let total = offsets.last().copied().unwrap_or_default();
            measured.offsets = offsets.into();
            measured.cached_count = self.count;
            measured.cached_gap = self.gap;
            measured.cached_estimate = self.estimate;
            measured.cached_uniform = self.uniform;
            measured.offsets_dirty = false;
            total
        };
        let mut style = Style::default();
        style.size.width = relative(1.0).into();
        style.size.height = px(total).into();
        style.flex_shrink = 0.0;
        (window.request_layout(style, None, cx), ())
    }

    fn prepaint(
        &mut self,
        _: Option<&GlobalElementId>,
        _: Option<&InspectorElementId>,
        bounds: Bounds<Pixels>,
        (): &mut (),
        window: &mut Window,
        cx: &mut App,
    ) -> Vec<AnyElement> {
        let width = f32::from(bounds.size.width);
        let (offsets, mut changed, focused) = {
            let mut measured = self.list.0.borrow_mut();
            // A row that wraps is as high as its width makes it: at another width the heights
            // kept are those of other rows.
            let resized = (measured.width - width).abs() > TOLERANCE;
            if resized {
                measured.width = width;
            }
            let forgot = resized && !measured.own.is_empty();
            if forgot {
                measured.own.clear();
                measured.offsets_dirty = true;
            }
            (measured.offsets.clone(), forgot, measured.focused)
        };
        let mask = window.content_mask().bounds;
        let view = row_window(
            &offsets,
            f32::from(mask.top() - bounds.top()),
            f32::from(mask.bottom() - bounds.top()),
        );
        let around = focused
            .into_iter()
            .flat_map(|row| row.saturating_sub(1)..=row + 1);
        let mut pinned: Vec<usize> = self
            .pinned
            .iter()
            .copied()
            .chain(around)
            .filter(|index| *index < self.count && !view.contains(index))
            .collect();
        pinned.sort_unstable();
        pinned.dedup();
        let before = pinned.partition_point(|index| *index < view.start);

        let available = size(
            AvailableSpace::Definite(bounds.size.width),
            AvailableSpace::MinContent,
        );
        let mut drawn = Vec::with_capacity(view.len() + pinned.len());
        let mut heights = Vec::with_capacity(view.len() + pinned.len());
        let mut holds_focus = None;
        let mut draw = |index: usize, top: f32, window: &mut Window, cx: &mut App| {
            // A block as wide as the list, so that the row fills the width as it does in a
            // column of rows.
            let mut row = div()
                .w(bounds.size.width)
                .child((self.row)(index, window, cx))
                .into_any_element();
            let height = f32::from(row.layout_as_root(available, window, cx).height);
            let origin = bounds.origin + point(px(0.0), px(top));
            if row.prepaint_at(origin, window, cx).is_some() {
                holds_focus = Some(index);
            }
            drawn.push(row);
            heights.push((index, (self.kind)(index).0, height));
            height
        };
        // In the order of the rows, which is the order the Tab key and a screen reader take.
        for &index in &pinned[..before] {
            draw(index, offsets[index], window, cx);
        }
        // One under the other as they measure, so that no two overlap while a height is news.
        let mut top = offsets.get(view.start).copied().unwrap_or_default();
        for index in view.clone() {
            top += draw(index, top, window, cx) + self.gap;
        }
        for &index in &pinned[before..] {
            draw(index, offsets[index], window, cx);
        }
        if let Some(on_drawn) = &self.on_drawn {
            on_drawn(view);
        }
        {
            let mut measured = self.list.0.borrow_mut();
            changed |= measured.take(&heights);
            // The rows beside the one with the focus are drawn from the next frame on.
            changed |= measured.focused != holds_focus;
            measured.focused = holds_focus;
        }
        if changed {
            // The list was laid out with the heights it had: once more with those it has now.
            window.request_animation_frame();
        }
        drawn
    }

    fn paint(
        &mut self,
        _: Option<&GlobalElementId>,
        _: Option<&InspectorElementId>,
        _: Bounds<Pixels>,
        (): &mut (),
        rows: &mut Vec<AnyElement>,
        window: &mut Window,
        cx: &mut App,
    ) {
        for row in rows {
            row.paint(window, cx);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn even(count: usize, height: f32) -> Vec<f32> {
        row_offsets(count, 0.0, |_| height)
    }

    #[test]
    fn a_row_starts_where_those_before_it_end() {
        let offsets = row_offsets(4, 0.0, |index| if index == 1 { 50.0 } else { 30.0 });
        assert_eq!(offsets, [0.0, 30.0, 80.0, 110.0, 140.0]);
        assert_eq!(row_offsets(0, 0.0, |_| 30.0), [0.0]);
        // A gap is between two rows, so the rows end without one.
        assert_eq!(row_offsets(3, 8.0, |_| 30.0), [0.0, 38.0, 76.0, 106.0]);
        assert_eq!(row_offsets(0, 8.0, |_| 30.0), [0.0]);
    }

    #[test]
    fn the_row_at_a_distance_is_the_last_that_starts_by_it() {
        let offsets = even(10, 30.0);
        assert_eq!(row_at(&offsets, 0.0), 0);
        assert_eq!(row_at(&offsets, 29.9), 0);
        assert_eq!(row_at(&offsets, 30.0), 1);
        assert_eq!(row_at(&offsets, 299.0), 9);
        // Past the end it is the last row, never one that is not there.
        assert_eq!(row_at(&offsets, 5000.0), 9);
        assert_eq!(row_at(&[0.0], 10.0), 0);
    }

    #[test]
    fn the_window_is_the_rows_in_view_and_a_few_around_them() {
        let offsets = even(10_000, 30.0);
        // A view 300 high, 3000 down: rows 100 to 110, and the overscan.
        assert_eq!(
            row_window(&offsets, 3000.0, 3300.0),
            100 - OVERSCAN..111 + OVERSCAN
        );
        // At the top and at the end the window stops with the rows.
        assert_eq!(row_window(&offsets, -40.0, 60.0), 0..3 + OVERSCAN);
        assert_eq!(
            row_window(&offsets, 299_700.0, 300_400.0),
            9990 - OVERSCAN..10_000
        );
    }

    #[test]
    fn a_list_out_of_view_draws_no_row() {
        let offsets = even(100, 30.0);
        assert_eq!(row_window(&offsets, 4000.0, 4800.0), 0..0);
        assert_eq!(row_window(&offsets, -900.0, -100.0), 0..0);
        assert_eq!(row_window(&offsets, 200.0, 200.0), 0..0);
        assert_eq!(row_window(&[0.0], 0.0, 800.0), 0..0);
    }

    #[test]
    fn revealing_a_row_moves_the_view_the_least() {
        let offsets = even(100, 30.0);
        // In view already: the view stays.
        assert_eq!(reveal_top(&offsets, 5, 100.0, 300.0, 4.0), 100.0);
        // Above it: the row comes to the top, with the margin.
        assert_eq!(reveal_top(&offsets, 2, 100.0, 300.0, 4.0), 56.0);
        // Below it: the row comes to the bottom.
        assert_eq!(reveal_top(&offsets, 20, 100.0, 300.0, 4.0), 334.0);
        // A row that is not there moves nothing.
        assert_eq!(reveal_top(&offsets, 100, 100.0, 300.0, 4.0), 100.0);
    }

    #[test]
    fn a_kind_is_as_high_as_its_rows_are_drawn() {
        let mut measured = Measured::default();
        assert!(measured.take(&[(3, 0, 32.0), (4, 0, 32.2), (9, 1, 52.0)]));
        assert_eq!(measured.kind(0), Some(32.0));
        assert_eq!(measured.kind(1), Some(52.0));
        assert!(!measured.take(&[(3, 0, 32.0), (4, 0, 32.2), (9, 1, 52.0)]));
        // Another size of text: the kind is as high as all its rows are now.
        assert!(measured.take(&[(3, 0, 40.0), (4, 0, 40.0)]));
        assert_eq!(measured.kind(0), Some(40.0));
        assert!(measured.own.is_empty());
    }

    #[test]
    fn a_row_that_stands_out_keeps_its_own_height() {
        let mut measured = Measured::default();
        assert!(measured.take(&[(0, 0, 40.0), (7, 0, 64.0), (8, 0, 40.0)]));
        assert_eq!(measured.kind(0), Some(40.0));
        assert_eq!(measured.own.get(&7), Some(&64.0));
        // The same rows again are no news, so no frame is asked for.
        assert!(!measured.take(&[(0, 0, 40.0), (7, 0, 64.0), (8, 0, 40.0)]));
        // Two rows of a kind that differ do not take the kind's height from each other.
        assert!(!measured.take(&[(7, 0, 64.0), (8, 0, 40.0)]));
        assert_eq!(measured.kind(0), Some(40.0));
        // Sorted another way, row 7 is a row of one line again.
        assert!(measured.take(&[(7, 0, 40.0), (8, 0, 40.0)]));
        assert!(measured.own.is_empty());
    }
}
