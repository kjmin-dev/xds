//! Styled scrollable viewport with token scrollbar and content that can fade at its edges.

use std::cell::Cell;
use std::ops::Range;
use std::panic::Location;
use std::rc::Rc;

use gpui_kit::component::ThemeStyled as _;
use gpui_kit::component::scroll::{ScrollableElement as _, ScrollbarAxis};
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnyElement, App, Bounds, Corners, Element, ElementId, FocusHandle, GlobalElementId, Hsla,
    InspectorElementId, InteractiveElement as _, IntoElement, KeyDownEvent, LayoutId,
    ParentElement, Pixels, Point, Refineable as _, RenderOnce, Role, ScrollHandle, SharedString,
    StatefulInteractiveElement as _, StyleRefinement, Styled, Window, canvas, div, fill,
    linear_color_stop, linear_gradient, point, px, size,
};

use crate::base::{pop_scroller, push_scroller};

use crate::color;
use crate::controls::focus_handle;
use crate::direction;
use crate::palette;
use crate::theme;

/// Scroll axis supported by [`ScrollArea`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum ScrollOrientation {
    #[default]
    Vertical,
    Horizontal,
    Both,
}

/// Scrollable region with an overlaid GPUI scrollbar. It is a stop of the tab order, where the
/// arrow keys, Page Up, Page Down, Home and End scroll it. With `.fade_edges(true)` its content
/// fades at each edge that has more beyond it.
#[derive(IntoElement)]
pub struct ScrollArea {
    id: ElementId,
    label: SharedString,
    orientation: ScrollOrientation,
    fade_edges: bool,
    max_height: Option<f32>,
    children: Vec<AnyElement>,
    style: StyleRefinement,
}

impl ScrollArea {
    pub fn new(id: impl Into<ElementId>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            orientation: ScrollOrientation::default(),
            fade_edges: false,
            max_height: None,
            children: Vec::new(),
            style: StyleRefinement::default(),
        }
    }

    pub const fn orientation(mut self, orientation: ScrollOrientation) -> Self {
        self.orientation = orientation;
        self
    }

    pub const fn fade_edges(mut self, fade_edges: bool) -> Self {
        self.fade_edges = fade_edges;
        self
    }

    pub const fn max_height(mut self, max_height: f32) -> Self {
        self.max_height = Some(max_height);
        self
    }
}

impl ParentElement for ScrollArea {
    fn extend(&mut self, elements: impl IntoIterator<Item = AnyElement>) {
        self.children.extend(elements);
    }
}

impl Styled for ScrollArea {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

/// The viewport of an area, which tells what it holds that `handle` scrolls it. It adds no
/// layout node.
struct Scrolling {
    handle: ScrollHandle,
    /// How far the content could be scrolled sideways when it was last laid out, for one that
    /// starts at its right end.
    from_right: Option<Rc<Cell<Pixels>>>,
    viewport: AnyElement,
}

impl IntoElement for Scrolling {
    type Element = Self;

    fn into_element(self) -> Self {
        self
    }
}

impl Element for Scrolling {
    type RequestLayoutState = ();
    type PrepaintState = ();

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
        (self.viewport.request_layout(window, cx), ())
    }

    fn prepaint(
        &mut self,
        _: Option<&GlobalElementId>,
        _: Option<&InspectorElementId>,
        _: Bounds<Pixels>,
        (): &mut (),
        window: &mut Window,
        cx: &mut App,
    ) {
        push_scroller(self.handle.clone(), cx);
        self.viewport.prepaint(window, cx);
        pop_scroller(cx);
        if let Some(last) = &self.from_right {
            // GPUI scrolls from the left. Right to left the content starts at its right end, and
            // stays as far from it as it was when its width changes.
            let max = self.handle.max_offset().x;
            let before = last.replace(max);
            if max != before {
                let at = self.handle.offset();
                self.handle.set_offset(point(at.x + before - max, at.y));
                window.request_animation_frame();
            }
        }
    }

    fn paint(
        &mut self,
        _: Option<&GlobalElementId>,
        _: Option<&InspectorElementId>,
        _: Bounds<Pixels>,
        (): &mut (),
        (): &mut (),
        window: &mut Window,
        cx: &mut App,
    ) {
        self.viewport.paint(window, cx);
    }
}

/// `viewport`, scrolled by `handle`: what it holds can ask to be scrolled to, and right to left it
/// starts at its right end, of which `from_right` keeps how far it could be scrolled.
pub fn scrolling(
    handle: &ScrollHandle,
    from_right: Option<Rc<Cell<Pixels>>>,
    viewport: impl IntoElement,
) -> impl IntoElement {
    Scrolling {
        handle: handle.clone(),
        from_right,
        viewport: viewport.into_any_element(),
    }
}

/// How far a part that scrolls is scrolled in a frame while something is dragged in it, with the
/// pointer at `at` of what it shows: faster the nearer it is to an end, within `edge` of it.
pub fn edge_scroll(at: Pixels, view: Range<Pixels>, edge: Pixels, fastest: Pixels) -> Pixels {
    // Two edges closer together than that leave a middle where nothing scrolls.
    let edge = edge.min((view.end - view.start) / 3.0);
    if edge <= px(0.0) {
        return px(0.0);
    }
    let speed = |past: Pixels| fastest * (past / edge).min(1.0);
    if at < view.start + edge {
        -speed(view.start + edge - at)
    } else if at > view.end - edge {
        speed(at - view.end + edge)
    } else {
        px(0.0)
    }
}

/// The keys of a part that scrolls, while it has the focus itself: the arrow keys go `line` on,
/// and Page Up, Page Down, Home and End as in a page. A key that finds the content at its end
/// goes on to what holds the part.
pub fn scroll_keys(
    focus: FocusHandle,
    handle: ScrollHandle,
    (sideways, down): (bool, bool),
    rtl: bool,
    line: Pixels,
) -> impl Fn(&KeyDownEvent, &mut Window, &mut App) + 'static {
    move |event, window, cx| {
        // What the part holds has keys of its own.
        if event.keystroke.modifiers.modified() || !focus.is_focused(window) {
            return;
        }
        let (at, max) = (handle.offset(), handle.max_offset());
        // A page keeps a line of the last one in view.
        let page = (handle.bounds().size.height - line).max(line);
        let mut next = at;
        match event.keystroke.key.as_str() {
            "up" if down => next.y += line,
            "down" if down => next.y -= line,
            "pageup" if down => next.y += page,
            "pagedown" if down => next.y -= page,
            "home" if down => next.y = px(0.0),
            "end" if down => next.y = -max.y,
            "home" if rtl => next.x = -max.x,
            "home" => next.x = px(0.0),
            "end" if rtl => next.x = px(0.0),
            "end" => next.x = -max.x,
            "left" if sideways => next.x += line,
            "right" if sideways => next.x -= line,
            _ => return,
        }
        next.x = next.x.clamp(-max.x.max(px(0.0)), px(0.0));
        next.y = next.y.clamp(-max.y.max(px(0.0)), px(0.0));
        if next != at {
            handle.set_offset(next);
            window.refresh();
            cx.stop_propagation();
        }
    }
}

/// The edges of a scrolled content, and how much of it lies beyond each: top, bottom, left and
/// right.
fn beyond(offset: Point<Pixels>, max: Point<Pixels>) -> [Pixels; 4] {
    let zero = Pixels::ZERO;
    [
        (-offset.y).clamp(zero, max.y.max(zero)),
        (max.y + offset.y).max(zero),
        (-offset.x).clamp(zero, max.x.max(zero)),
        (max.x + offset.x).max(zero),
    ]
}

/// Paints the content fading into `background` at each edge of `bounds` with more beyond it.
fn paint_fades(
    bounds: Bounds<Pixels>,
    beyond: [Pixels; 4],
    depth: Pixels,
    radius: Pixels,
    background: Hsla,
    window: &mut Window,
) {
    let [top, bottom, left, right] = beyond;
    let across = size(bounds.size.width, depth.min(bounds.size.height));
    let along = size(depth.min(bounds.size.width), bounds.size.height);
    let far = bounds.bottom_right();
    // The angle is the one the gradient runs at from the edge: 180 is down.
    let edges = [
        (top, 180.0, bounds.origin, across),
        (
            bottom,
            0.0,
            point(bounds.left(), far.y - across.height),
            across,
        ),
        (left, 90.0, bounds.origin, along),
        (
            right,
            270.0,
            point(far.x - along.width, bounds.top()),
            along,
        ),
    ];
    for (more, angle, origin, size) in edges {
        if more <= Pixels::ZERO {
            continue;
        }
        // It comes in as the edge is left behind, not all at once.
        let strength = (more / depth).min(1.0);
        let mut fade = fill(
            Bounds { origin, size },
            linear_gradient(
                angle,
                linear_color_stop(background.opacity(strength), 0.0),
                linear_color_stop(background.opacity(0.0), 1.0),
            ),
        );
        // GPUI clips to rectangles, so the fade takes the rounding of the area's own corners.
        fade.corner_radii = Corners {
            top_left: if angle == 180.0 || angle == 90.0 {
                radius
            } else {
                px(0.0)
            },
            top_right: if angle == 180.0 || angle == 270.0 {
                radius
            } else {
                px(0.0)
            },
            bottom_left: if angle == 0.0 || angle == 90.0 {
                radius
            } else {
                px(0.0)
            },
            bottom_right: if angle == 0.0 || angle == 270.0 {
                radius
            } else {
                px(0.0)
            },
        };
        window.paint_quad(fade);
    }
}

impl RenderOnce for ScrollArea {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let rtl = direction(cx).is_rtl();

        let state = window.use_keyed_state((self.id.clone(), "scroll"), cx, |_, _| {
            (ScrollHandle::new(), Rc::new(Cell::new(Pixels::ZERO)))
        });
        let (handle, width) = state.read(cx).clone();
        let focus = focus_handle(&(self.id.clone(), "focus").into(), window, cx);
        // A press focuses the area for its keys; the ring is for the keyboard.
        let ring = focus.is_focused(window) && window.last_input_was_keyboard();
        let (sideways, down) = match self.orientation {
            ScrollOrientation::Vertical => (false, true),
            ScrollOrientation::Horizontal => (true, false),
            ScrollOrientation::Both => (true, true),
        };

        let viewport = div()
            .id((self.id.clone(), "viewport"))
            .size_full()
            .when_some(self.max_height, |el, h| el.max_h(px(h)))
            .when(sideways, |el| el.overflow_x_scroll())
            .when(down, |el| el.overflow_y_scroll())
            .track_scroll(&handle)
            .p(px(t.space.s3))
            .children(self.children);
        // An app's own color for the area is the color its content fades into.
        let background = self
            .style
            .background
            .as_ref()
            .and_then(|fill| fill.color()?.as_solid())
            .unwrap_or_else(|| color(c.background_surface));
        let fades = self.fade_edges.then(|| {
            let handle = handle.clone();
            let depth = px(t.space.s8);
            let radius = px((t.radius.md - t.border.width_thin).max(0.0));
            canvas(
                |_, _, _| (),
                move |bounds, (), window, _| {
                    let beyond = beyond(handle.offset(), handle.max_offset());
                    paint_fades(bounds, beyond, depth, radius, background, window);
                },
            )
            .absolute()
            .inset_0()
        });
        let keys = scroll_keys(
            focus.clone(),
            handle.clone(),
            (sideways, down),
            rtl,
            px(t.space.s10),
        );

        let mut root = div()
            .id(self.id)
            .role(Role::Region)
            .aria_label(self.label)
            .track_focus(&focus.tab_index(0).tab_stop(true))
            .on_key_down(keys)
            .relative()
            .w_full()
            .rounded(px(t.radius.md))
            .border(px(t.border.width_thin))
            .border_color(color(c.border_default))
            .bg(color(c.background_surface))
            .when(ring, |el| el.focus_ring_style(window, cx))
            .child(scrolling(
                &handle,
                (rtl && sideways).then_some(width),
                viewport,
            ))
            .children(fades);

        root.style().refine(&self.style);

        root.scrollbar(
            &handle,
            match self.orientation {
                ScrollOrientation::Vertical => ScrollbarAxis::Vertical,
                ScrollOrientation::Horizontal => ScrollbarAxis::Horizontal,
                ScrollOrientation::Both => ScrollbarAxis::Both,
            },
        )
    }
}

#[cfg(test)]
mod tests {
    use gpui_kit::px;

    use super::edge_scroll;

    #[test]
    fn an_area_scrolls_only_near_its_edges() {
        let by = |at: f32| edge_scroll(px(at), px(100.0)..px(400.0), px(48.0), px(12.0));
        assert_eq!(by(250.0), px(0.0));
        assert_eq!(by(100.0), px(-12.0));
        assert_eq!(by(376.0), px(6.0));
        assert_eq!(by(900.0), px(12.0));
    }
}
