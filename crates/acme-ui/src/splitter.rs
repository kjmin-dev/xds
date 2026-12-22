//! A row or column of panes whose separators report percentages.

use std::rc::Rc;

use crate::controls::focus_handle;
use crate::direction::{Direction, DirectionalExt as _, along_line_key, direction};
use crate::labels::labels;
use crate::theme::{color, palette, theme};
use gpui_kit::component::ThemeStyled as _;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnyElement, App, AppContext as _, Axis, Bounds, ClickEvent, Context, DragMoveEvent, ElementId,
    Empty, FocusHandle, InteractiveElement as _, IntoElement, KeyDownEvent, ParentElement as _,
    Pixels, Point, Refineable as _, Render, RenderOnce, Role, SharedString,
    StatefulInteractiveElement as _, StyleRefinement, Styled, Window, accesskit, div, px,
};

pub struct SplitterPanel {
    pub id: SharedString,
    pub min_size: f32,
    pub max_size: f32,
    children: AnyElement,
}
impl SplitterPanel {
    pub fn new(id: impl Into<SharedString>, children: impl IntoElement) -> Self {
        Self {
            id: id.into(),
            min_size: 0.0,
            max_size: 100.0,
            children: children.into_any_element(),
        }
    }
}

type Handler = Rc<dyn Fn(&[f32], &mut Window, &mut App)>;
#[derive(IntoElement)]
pub struct Splitter {
    id: ElementId,
    label: SharedString,
    panels: Vec<SplitterPanel>,
    sizes: Option<Vec<f32>>,
    orientation: Axis,
    change: Option<Handler>,
    style: StyleRefinement,
}
impl Splitter {
    pub fn new(
        id: impl Into<ElementId>,
        label: impl Into<SharedString>,
        panels: Vec<SplitterPanel>,
    ) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            panels,
            sizes: None,
            orientation: Axis::Horizontal,
            change: None,
            style: StyleRefinement::default(),
        }
    }
    pub fn sizes(mut self, sizes: Vec<f32>) -> Self {
        self.sizes = Some(sizes);
        self
    }
    pub const fn orientation(mut self, orientation: Axis) -> Self {
        self.orientation = orientation;
        self
    }
    pub fn on_sizes_change(mut self, f: impl Fn(&[f32], &mut Window, &mut App) + 'static) -> Self {
        self.change = Some(Rc::new(f));
        self
    }
}
impl Styled for Splitter {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}
#[derive(Clone)]
struct Handle {
    root: ElementId,
    index: usize,
    /// The sizes when the drag began. Every move is measured from them, so the panes a drag
    /// pushed aside come back as the pointer does.
    start: Vec<f32>,
}
impl Render for Handle {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        Empty
    }
}

const fn percent(v: f32, default: f32) -> f32 {
    if v.is_finite() {
        v.clamp(0.0, 100.0)
    } else {
        default
    }
}

/// The range a separator reports for the pane before it: as small and as large as the limits of
/// all the panes together allow, which is what the web's separators report.
fn value_range(limits: &[(f32, f32)], i: usize) -> (f32, f32) {
    let (mut least, mut most) = (0.0, 0.0);
    for (_, (lo, hi)) in limits.iter().enumerate().filter(|(pane, _)| *pane != i) {
        least += lo;
        most += hi;
    }
    let (lo, hi) = limits[i];
    (lo.max(100.0 - most), hi.min(100.0 - least))
}

/// The sizes once the separator after pane `i` has moved by `delta` percent, toward the end when
/// positive. The panes it moves toward shrink, the closest first and each to its minimum, and the
/// panes behind it grow by as much, the closest first and each to its maximum. It stops where
/// either side has nothing left to give or take.
fn resize_by_delta(sizes: &[f32], limits: &[(f32, f32)], i: usize, delta: f32) -> Vec<f32> {
    let before = (0..=i).rev();
    let after = i + 1..sizes.len();
    let (grow, shrink): (Vec<_>, Vec<_>) = if delta > 0.0 {
        (before.collect(), after.collect())
    } else {
        (after.collect(), before.collect())
    };
    let room = |pane: usize| (limits[pane].1 - sizes[pane]).max(0.0);
    let slack = |pane: usize| (sizes[pane] - limits[pane].0).max(0.0);
    let moved = delta
        .abs()
        .min(grow.iter().map(|&pane| room(pane)).sum())
        .min(shrink.iter().map(|&pane| slack(pane)).sum());
    let mut next = sizes.to_vec();
    let mut rest = moved;
    for pane in shrink {
        let step = rest.min(slack(pane));
        next[pane] -= step;
        rest -= step;
    }
    let mut rest = moved;
    for pane in grow {
        let step = rest.min(room(pane));
        next[pane] += step;
        rest -= step;
    }
    next
}

/// How far a drag has moved the separator after pane `i` from where it began, in percent of the
/// room the panes share, toward the end when positive. The middle of the separator follows the
/// pointer. A row is measured from its start, which right to left is its right edge; `band` is
/// the thickness of a separator and `start` the sizes when the drag began.
fn drag_delta(
    position: Point<Pixels>,
    bounds: Bounds<Pixels>,
    orientation: Axis,
    dir: Direction,
    band: Pixels,
    start: &[f32],
    i: usize,
) -> Option<f32> {
    let (offset, span) = match orientation {
        Axis::Horizontal if dir.is_rtl() => (bounds.right() - position.x, bounds.size.width),
        Axis::Horizontal => (position.x - bounds.left(), bounds.size.width),
        Axis::Vertical => (position.y - bounds.top(), bounds.size.height),
    };
    let available = span - band * start.len().saturating_sub(1) as f32;
    if available <= px(0.0) || i + 1 >= start.len() {
        return None;
    }
    let before = start[..=i].iter().sum::<f32>();
    Some((offset - band * (i as f32 + 0.5)) / available * 100.0 - before)
}

struct Layout {
    sizes: Vec<f32>,
    limits: Vec<(f32, f32)>,
    controlled: bool,
    change: Option<Handler>,
}
impl Layout {
    fn apply(
        &self,
        sizes: Vec<f32>,
        state: &mut Vec<f32>,
        window: &mut Window,
        cx: &mut Context<Vec<f32>>,
    ) {
        if sizes
            .iter()
            .zip(&self.sizes)
            .all(|(next, now)| (next - now).abs() < f32::EPSILON)
        {
            return;
        }
        if let Some(f) = &self.change {
            f(&sizes, window, cx);
        }
        if !self.controlled {
            *state = sizes;
            cx.notify();
        }
    }
    fn resize(
        &self,
        i: usize,
        delta: f32,
        state: &mut Vec<f32>,
        window: &mut Window,
        cx: &mut Context<Vec<f32>>,
    ) {
        let sizes = resize_by_delta(&self.sizes, &self.limits, i, delta);
        self.apply(sizes, state, window, cx);
    }
}

fn normalize(given: &[f32], limits: &[(f32, f32)]) -> Vec<f32> {
    let n = limits.len();
    if n == 0 {
        return Vec::new();
    }
    let equal = 100.0 / n as f32;
    let mut sizes: Vec<_> = limits
        .iter()
        .enumerate()
        .map(|(i, &(lo, hi))| percent(given.get(i).copied().unwrap_or(equal), equal).clamp(lo, hi))
        .collect();
    // Redistribute only among panes with room in the required direction.
    for _ in 0..=n {
        let rest = 100.0 - sizes.iter().sum::<f32>();
        if rest.abs() < 0.0001 {
            break;
        }
        let positive = rest > 0.0;
        let count = sizes
            .iter()
            .zip(limits)
            .filter(|(v, (lo, hi))| if positive { **v < *hi } else { **v > *lo })
            .count();
        if count == 0 {
            return vec![equal; n];
        }
        let step = rest / count as f32;
        for (size, &(lo, hi)) in sizes.iter_mut().zip(limits) {
            *size = (*size + step).clamp(lo, hi);
        }
    }
    sizes
}

impl RenderOnce for Splitter {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let label = labels(cx).resize_pane;
        let orientation = self.orientation;
        let horizontal = orientation == Axis::Horizontal;
        let band = px(t.space.s3);
        let state = window.use_keyed_state(self.id.clone(), cx, |_, _| Vec::<f32>::new());
        let mut limits: Vec<_> = self
            .panels
            .iter()
            .map(|p| {
                let lo = percent(p.min_size, 0.0);
                (lo, percent(p.max_size, 100.0).max(lo))
            })
            .collect();
        if limits.iter().map(|(min, _)| min).sum::<f32>() > 100.0
            || limits.iter().map(|(_, max)| max).sum::<f32>() < 100.0
        {
            limits.fill((0.0, 100.0));
        }
        let sizes = normalize(
            self.sizes.as_deref().unwrap_or_else(|| state.read(cx)),
            &limits,
        );
        let layout = Rc::new(Layout {
            sizes,
            limits,
            controlled: self.sizes.is_some(),
            change: self.change,
        });
        let id = self.id;
        let handle_id =
            |panel: &SharedString| -> ElementId { (id.clone(), format!("resize-{panel}")).into() };
        // Every separator's focus, for the key that moves from one to the next.
        let separators: Rc<[FocusHandle]> = self
            .panels
            .iter()
            .take(self.panels.len().saturating_sub(1))
            .map(|panel| focus_handle(&handle_id(&panel.id), window, cx))
            .collect();
        // A press focuses the separator for the arrow keys; the ring is for the keyboard.
        let keyboard = window.last_input_was_keyboard();
        let mut root = div()
            .id(id.clone())
            .role(Role::Group)
            .aria_label(self.label)
            .flex()
            .size_full()
            .overflow_hidden()
            .bg(color(c.splitter_background))
            .map(|el| {
                if horizontal {
                    el.flex_row_in(dir)
                } else {
                    el.flex_col()
                }
            });
        for (i, panel) in self.panels.into_iter().enumerate() {
            root = root.child(
                div()
                    .id((id.clone(), panel.id.clone()))
                    .flex_basis(px(0.0))
                    .flex_grow(layout.sizes[i])
                    .min_w_0()
                    .min_h_0()
                    .overflow_hidden()
                    .child(panel.children),
            );
            if i + 1 >= layout.sizes.len() {
                continue;
            }
            let focus = separators[i].clone();
            let ring = keyboard && focus.is_focused(window);
            let (lo, hi) = value_range(&layout.limits, i);
            let handle = div()
                .id(handle_id(&panel.id))
                .role(Role::Splitter)
                .aria_label(label.clone())
                .aria_orientation(if horizontal {
                    accesskit::Orientation::Vertical
                } else {
                    accesskit::Orientation::Horizontal
                })
                // Whole percentages, as the web's separators report: a third is 33, not 33.333332.
                .aria_numeric_value(f64::from(layout.sizes[i].round()))
                .aria_min_numeric_value(f64::from(lo.round()))
                .aria_max_numeric_value(f64::from(hi.round()))
                .track_focus(&focus.tab_stop(true))
                .flex_none()
                .flex()
                .justify_center()
                .items_center()
                .map(|h| {
                    if horizontal {
                        h.w(band).h_full().cursor_col_resize()
                    } else {
                        h.h(band).w_full().cursor_row_resize()
                    }
                })
                .child(
                    div()
                        .bg(color(c.splitter_handle))
                        .map(|line| {
                            if horizontal {
                                line.h_full().w(px(t.border.width_thin))
                            } else {
                                line.w_full().h(px(t.border.width_thin))
                            }
                        })
                        // Around the line, where the separator has room for it: around the
                        // separator the ring would lie under the panes on either side.
                        .when(ring, |line| line.focus_ring_style(window, cx)),
                )
                .on_drag(
                    Handle {
                        root: id.clone(),
                        index: i,
                        start: layout.sizes.clone(),
                    },
                    |drag, _, _, cx| cx.new(|_| drag.clone()),
                )
                .on_click(window.listener_for(&state, {
                    let layout = layout.clone();
                    move |state, event: &ClickEvent, window, cx| {
                        // A double click puts the pane back to the size it started with. Sizes
                        // the app holds started as the app gave them, so there it changes nothing.
                        if event.click_count() == 2 && !layout.controlled {
                            let initial = normalize(&[], &layout.limits);
                            layout.resize(i, initial[i] - layout.sizes[i], state, window, cx);
                        }
                    }
                }))
                .on_key_down(window.listener_for(&state, {
                    let layout = layout.clone();
                    let separators = separators.clone();
                    move |state, event: &KeyDownEvent, window, cx| {
                        let k = &event.keystroke;
                        if k.modifiers.platform || k.modifiers.control || k.modifiers.alt {
                            return;
                        }
                        let step = if k.modifiers.shift { 10.0 } else { 1.0 };
                        let delta = match along_line_key(&k.key, dir) {
                            "home" => -100.0,
                            "end" => 100.0,
                            "left" if horizontal => -step,
                            "right" if horizontal => step,
                            "up" if !horizontal => -step,
                            "down" if !horizontal => step,
                            "f6" => {
                                let count = separators.len();
                                let turn = if k.modifiers.shift { count - 1 } else { 1 };
                                separators[(i + turn) % count].focus(window, cx);
                                cx.stop_propagation();
                                return;
                            }
                            _ => return,
                        };
                        layout.resize(i, delta, state, window, cx);
                        cx.stop_propagation();
                    }
                }));
            root = root.child(handle);
        }
        let mut root = root.on_drag_move(window.listener_for(
            &state,
            move |state, event: &DragMoveEvent<Handle>, window, cx| {
                let drag = event.drag(cx);
                // The panes may have changed under a drag that began with others.
                if drag.root != id || drag.start.len() != layout.sizes.len() {
                    return;
                }
                let Some(delta) = drag_delta(
                    event.event.position,
                    event.bounds,
                    orientation,
                    dir,
                    band,
                    &drag.start,
                    drag.index,
                ) else {
                    return;
                };
                let sizes = resize_by_delta(&drag.start, &layout.limits, drag.index, delta);
                layout.apply(sizes, state, window, cx);
            },
        ));
        root.style().refine(&self.style);
        root
    }
}

#[cfg(test)]
mod tests {
    use gpui_kit::{Axis, Bounds, Pixels, point, px, size};

    use crate::direction::Direction;

    use super::{drag_delta, normalize, resize_by_delta, value_range};

    const FREE: (f32, f32) = (0.0, 100.0);

    fn close(actual: &[f32], expected: &[f32]) {
        assert_eq!(actual.len(), expected.len(), "{actual:?}");
        for (a, e) in actual.iter().zip(expected) {
            assert!((a - e).abs() < 0.001, "{actual:?} is not {expected:?}");
        }
    }

    #[test]
    fn a_separator_pushes_past_the_pane_beside_it() {
        let thirds = normalize(&[], &[FREE; 3]);
        // End on the first separator takes the second pane, then the third.
        close(
            &resize_by_delta(&thirds, &[FREE; 3], 0, 100.0),
            &[100.0, 0.0, 0.0],
        );
        // Home on the second gives both panes before it to the third.
        close(
            &resize_by_delta(&thirds, &[FREE; 3], 1, -100.0),
            &[0.0, 0.0, 100.0],
        );
        // A step that the closest pane can take leaves the pane beyond it alone.
        close(
            &resize_by_delta(&thirds, &[FREE; 3], 0, 10.0),
            &[43.333, 23.333, 33.333],
        );
        // The second separator leaves the pane before the one it grows as it is.
        close(
            &resize_by_delta(&thirds, &[FREE; 3], 1, 100.0),
            &[33.333, 66.667, 0.0],
        );
    }

    #[test]
    fn panes_stop_at_their_limits_and_hand_the_rest_on() {
        let limits = [(10.0, 60.0), (20.0, 100.0), (15.0, 100.0)];
        let sizes = [30.0, 40.0, 30.0];
        // The second pane stops at 20 and the third at 15, which leaves the first 65 to take:
        // it takes its maximum of 60, so the move stops at 30.
        close(
            &resize_by_delta(&sizes, &limits, 0, 100.0),
            &[60.0, 20.0, 20.0],
        );
        // Backward the first pane stops at its minimum.
        close(
            &resize_by_delta(&sizes, &limits, 0, -100.0),
            &[10.0, 60.0, 30.0],
        );
        // The panes before the second separator shrink closest first, each to its minimum.
        close(
            &resize_by_delta(&sizes, &limits, 1, -35.0),
            &[15.0, 20.0, 65.0],
        );
        // What the pane beside the separator cannot take goes to the one before it.
        let capped = [(0.0, 100.0), (0.0, 50.0), (0.0, 100.0)];
        close(
            &resize_by_delta(&sizes, &capped, 1, 25.0),
            &[45.0, 50.0, 5.0],
        );
        // Nothing moves where one side has nothing to give.
        close(
            &resize_by_delta(&[10.0, 60.0, 30.0], &limits, 0, -5.0),
            &[10.0, 60.0, 30.0],
        );
    }

    #[test]
    fn a_separator_reports_the_range_all_the_limits_allow() {
        assert_eq!(value_range(&[FREE; 3], 0), (0.0, 100.0));
        assert_eq!(value_range(&[FREE; 3], 1), (0.0, 100.0));
        assert_eq!(
            value_range(&[(20.0, 100.0), (30.0, 100.0)], 0),
            (20.0, 70.0)
        );
        let limits = [(10.0, 60.0), (20.0, 100.0), (15.0, 40.0)];
        assert_eq!(value_range(&limits, 0), (10.0, 60.0));
        assert_eq!(value_range(&limits, 1), (20.0, 75.0));
    }

    const BAND: Pixels = px(12.0);

    fn splitter() -> Bounds<Pixels> {
        Bounds {
            origin: point(px(100.0), px(50.0)),
            size: size(px(412.0), px(212.0)),
        }
    }

    fn delta(x: f32, y: f32, axis: Axis, dir: Direction, start: &[f32], i: usize) -> f32 {
        drag_delta(point(px(x), px(y)), splitter(), axis, dir, BAND, start, i)
            .expect("the panes have room")
    }

    #[test]
    fn a_drag_follows_the_pointer_from_the_start_of_the_row() {
        let halves = [50.0, 50.0];
        // 400 pixels are shared, and the middle of the separator is 206 from the left edge.
        let at = |x| delta(x, 0.0, Axis::Horizontal, Direction::Ltr, &halves, 0);
        assert!(at(306.0).abs() < 0.001);
        assert!((at(346.0) - 10.0).abs() < 0.001);
        assert!((at(266.0) + 10.0).abs() < 0.001);
        // It keeps following past the edges of the splitter.
        assert!((at(706.0) - 100.0).abs() < 0.001);
        assert!((at(0.0) + 76.5).abs() < 0.001);
    }

    #[test]
    fn right_to_left_a_drag_is_measured_from_the_right_edge() {
        let sizes = [25.0, 75.0];
        // The first pane is on the right: its separator is 100 + 6 pixels from the right edge.
        let at = |x| delta(x, 0.0, Axis::Horizontal, Direction::Rtl, &sizes, 0);
        assert!(at(406.0).abs() < 0.001);
        assert!((at(366.0) - 10.0).abs() < 0.001);
        assert!((at(446.0) + 10.0).abs() < 0.001);
    }

    #[test]
    fn a_column_is_measured_from_the_top_in_either_direction() {
        let sizes = [25.0, 75.0];
        // 200 pixels are shared: the separator's middle is 50 + 6 below the top edge.
        for dir in [Direction::Ltr, Direction::Rtl] {
            let at = |y| delta(999.0, y, Axis::Vertical, dir, &sizes, 0);
            assert!(at(106.0).abs() < 0.001);
            assert!((at(126.0) - 10.0).abs() < 0.001);
            assert!((at(86.0) + 10.0).abs() < 0.001);
        }
    }

    #[test]
    fn a_later_separator_allows_for_the_separators_before_it() {
        let sizes = [20.0, 30.0, 50.0];
        // 388 pixels are shared. The second separator's middle is half of them, and a
        // separator and a half, from the left edge.
        let at = |x| delta(x, 0.0, Axis::Horizontal, Direction::Ltr, &sizes, 1);
        assert!(at(312.0).abs() < 0.001);
        assert!((at(350.8) - 10.0).abs() < 0.001);
    }

    #[test]
    fn a_splitter_too_small_for_its_separators_does_not_resize() {
        let narrow = Bounds {
            origin: point(px(0.0), px(0.0)),
            size: size(px(12.0), px(100.0)),
        };
        let none = drag_delta(
            point(px(6.0), px(0.0)),
            narrow,
            Axis::Horizontal,
            Direction::Ltr,
            BAND,
            &[50.0, 50.0],
            0,
        );
        assert_eq!(none, None);
    }
}
