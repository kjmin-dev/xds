//! A row or column of panes whose separators report percentages.

use std::rc::Rc;

use crate::controls::focus_handle;
use crate::direction::{DirectionalExt as _, along_line_key, direction};
use crate::labels::labels;
use crate::theme::{color, palette, theme};
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnyElement, App, AppContext as _, Axis, Context, DragMoveEvent, ElementId, Empty,
    InteractiveElement as _, IntoElement, KeyDownEvent, ParentElement as _, Refineable as _,
    Render, RenderOnce, Role, SharedString, StatefulInteractiveElement as _, StyleRefinement,
    Styled, Window, accesskit, div, px,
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

struct Layout {
    sizes: Vec<f32>,
    limits: Vec<(f32, f32)>,
    controlled: bool,
    change: Option<Handler>,
}
impl Layout {
    fn range(&self, i: usize) -> (f32, f32) {
        let sum = self.sizes[i] + self.sizes[i + 1];
        let (min_before, max_before) = self.limits[i];
        let (min_after, max_after) = self.limits[i + 1];
        (
            min_before.max(sum - max_after),
            max_before.min(sum - min_after),
        )
    }
    fn resize(
        &self,
        i: usize,
        value: f32,
        state: &mut Vec<f32>,
        window: &mut Window,
        cx: &mut Context<Vec<f32>>,
    ) {
        let (min, max) = self.range(i);
        if min > max {
            return;
        }
        let next = value.clamp(min, max);
        let delta = next - self.sizes[i];
        if delta.abs() < f32::EPSILON {
            return;
        }
        let mut sizes = self.sizes.clone();
        sizes[i] = next;
        sizes[i + 1] -= delta;
        if let Some(f) = &self.change {
            f(&sizes, window, cx);
        }
        if !self.controlled {
            *state = sizes;
        }
        cx.notify();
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
        let horizontal = self.orientation == Axis::Horizontal;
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
            let handle_id: ElementId = (id.clone(), format!("resize-{}", panel.id)).into();
            let focus = focus_handle(&handle_id, window, cx);
            let (lo, hi) = layout.range(i);
            let handle = div()
                .id(handle_id)
                .role(Role::Splitter)
                .aria_label(label.clone())
                .aria_orientation(if horizontal {
                    accesskit::Orientation::Vertical
                } else {
                    accesskit::Orientation::Horizontal
                })
                .aria_numeric_value(f64::from(layout.sizes[i]))
                .aria_min_numeric_value(f64::from(lo))
                .aria_max_numeric_value(f64::from(hi))
                .track_focus(&focus.clone().tab_stop(true))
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
                .when(focus.is_focused(window), |h| {
                    h.border(px(t.focus.width))
                        .border_color(color(c.splitter_focus))
                })
                .child(div().bg(color(c.splitter_handle)).map(|line| {
                    if horizontal {
                        line.h_full().w(px(t.border.width_thin))
                    } else {
                        line.w_full().h(px(t.border.width_thin))
                    }
                }))
                .on_drag(
                    Handle {
                        root: id.clone(),
                        index: i,
                    },
                    |drag, _, _, cx| cx.new(|_| drag.clone()),
                )
                .on_key_down(window.listener_for(&state, {
                    let layout = layout.clone();
                    move |state, event: &KeyDownEvent, window, cx| {
                        let k = &event.keystroke;
                        if k.modifiers.platform || k.modifiers.control || k.modifiers.alt {
                            return;
                        }
                        let step = if k.modifiers.shift { 10.0 } else { 1.0 };
                        let value = match along_line_key(&k.key, dir) {
                            "home" => lo,
                            "end" => hi,
                            "left" if horizontal => layout.sizes[i] - step,
                            "right" if horizontal => layout.sizes[i] + step,
                            "up" if !horizontal => layout.sizes[i] - step,
                            "down" if !horizontal => layout.sizes[i] + step,
                            _ => return,
                        };
                        layout.resize(i, value, state, window, cx);
                        cx.stop_propagation();
                    }
                }));
            root = root.child(handle);
        }
        let mut root = root.on_drag_move(window.listener_for(
            &state,
            move |state, event: &DragMoveEvent<Handle>, window, cx| {
                let drag = event.drag(cx);
                if drag.root != id {
                    return;
                }
                let i = drag.index;
                if i + 1 >= layout.sizes.len() {
                    return;
                }
                let rect = event.bounds;
                let pos = event.event.position;
                let (offset, span) = if horizontal {
                    (
                        if dir.is_rtl() {
                            rect.right() - pos.x
                        } else {
                            pos.x - rect.left()
                        },
                        rect.size.width,
                    )
                } else {
                    (pos.y - rect.top(), rect.size.height)
                };
                let available = span - band * (layout.sizes.len() - 1) as f32;
                if available <= px(0.0) {
                    return;
                }
                let before = layout.sizes[..i].iter().sum::<f32>();
                let target = (offset - band * (i as f32 + 0.5)) / available * 100.0 - before;
                layout.resize(i, target, state, window, cx);
            },
        ));
        root.style().refine(&self.style);
        root
    }
}
