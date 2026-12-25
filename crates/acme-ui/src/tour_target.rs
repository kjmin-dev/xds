//! Shared tour target registry and `tour_target` wrapper. Kept out of `tour.rs` so an ejected
//! `Tour` reads the same `Global` target map that `tour_target` writes into.

use std::collections::HashMap;
use std::panic::Location;

use gpui_kit::{
    AnyElement, AnyWindowHandle, App, Bounds, Element, ElementId, Entity, Global, GlobalElementId,
    InspectorElementId, IntoElement, LayoutId, Pixels, Point, RenderOnce, ScrollHandle,
    SharedString, WeakEntity, Window, point, px,
};

use crate::base::scrollers_around;

/// One step in a [`Tour`](crate::Tour).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TourStep {
    pub id: SharedString,
    pub title: SharedString,
    pub description: SharedString,
    /// The name an app gave the part of its window the step is about, with [`tour_target`].
    /// Without one, and while no part has the name, the card is in the middle.
    pub target: Option<SharedString>,
}

impl TourStep {
    pub fn new(
        id: impl Into<SharedString>,
        title: impl Into<SharedString>,
        description: impl Into<SharedString>,
    ) -> Self {
        Self {
            id: id.into(),
            title: title.into(),
            description: description.into(),
            target: None,
        }
    }

    pub fn target(mut self, target: impl Into<SharedString>) -> Self {
        self.target = Some(target.into());
        self
    }
}

/// A named part of a window, as it was last laid out.
struct Part {
    /// What of it can be seen, in the window.
    seen: Option<Bounds<Pixels>>,
}

/// The parts of the app's windows that have a name, and the one a tour is at in each window.
#[derive(Default)]
struct TourParts {
    parts: HashMap<(AnyWindowHandle, SharedString), WeakEntity<Part>>,
    pointed: HashMap<AnyWindowHandle, Pointed>,
}

struct Pointed {
    name: SharedString,
    /// For how many frames more it may be scrolled into view, which is done once for each step:
    /// after that the scroll is the person's. A part that has just come into the window is first
    /// laid out with what scrolls it not yet knowing its size.
    reveal: u8,
}

impl Global for TourParts {}

/// The part of the window a tour lights: the one named `target`, with `room` around it.
pub fn tour_lit(
    target: Option<&SharedString>,
    room: Pixels,
    window: &Window,
    cx: &App,
) -> Option<Bounds<Pixels>> {
    let key = (window.window_handle(), target?.clone());
    let part = cx.try_global::<TourParts>()?.parts.get(&key)?.upgrade()?;
    let seen = part.read(cx).seen?;
    let view = Bounds::new(Point::default(), window.viewport_size());
    Some(seen.dilate(room).intersect(&view))
        .filter(|lit| lit.size.width > px(0.0) && lit.size.height > px(0.0))
}

/// Records the target `name` that a tour in `home` currently points at, resetting its reveal
/// budget when `reset` is true or when the target changed.
pub fn tour_point(home: AnyWindowHandle, name: &SharedString, reset: bool, cx: &mut App) {
    let pointed = &mut cx.default_global::<TourParts>().pointed;
    let kept = pointed
        .get(&home)
        .is_some_and(|pointed| pointed.name == *name);
    if reset || !kept {
        pointed.insert(
            home,
            Pointed {
                name: name.clone(),
                reveal: 3,
            },
        );
    }
}

/// Clears any tour target pointed at in `home`.
pub fn tour_unpoint(home: AnyWindowHandle, cx: &mut App) {
    cx.default_global::<TourParts>().pointed.remove(&home);
}

/// Gives `part` of a window a name, for the steps of a [`Tour`](crate::Tour) that point at it
/// ([`TourStep::target`]). It is laid out as it is without the name.
///
/// The tour scrolls the part into view if it is in a [`ScrollArea`](crate::ScrollArea) or a GPUI
/// `list`. For a scrolling `div` of the app's own, give the handle that tracks it to
/// [`TourTarget::scrolled_by`].
pub fn tour_target(name: impl Into<SharedString>, part: impl IntoElement) -> TourTarget {
    TourTarget {
        name: name.into(),
        part: part.into_any_element(),
        scrolled_by: Vec::new(),
    }
}

/// What [`tour_target`] returns.
#[derive(IntoElement)]
pub struct TourTarget {
    name: SharedString,
    part: AnyElement,
    scrolled_by: Vec<ScrollHandle>,
}

impl TourTarget {
    /// The scroll of a `div` around the part.
    pub fn scrolled_by(mut self, scroll: &ScrollHandle) -> Self {
        self.scrolled_by.push(scroll.clone());
        self
    }
}

impl RenderOnce for TourTarget {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let id = ElementId::from((ElementId::from("tour-target"), self.name.clone()));
        let part = window.use_keyed_state(id, cx, |window, cx| {
            // A tour at a part that leaves the window goes on without it.
            cx.on_release_in(window, |_: &mut Part, window, _| window.refresh())
                .detach();
            Part { seen: None }
        });
        let home = window.window_handle();
        let parts = &mut cx.default_global::<TourParts>().parts;
        parts.insert((home, self.name.clone()), part.downgrade());
        Named {
            name: self.name,
            state: part,
            part: self.part,
            scrolled_by: self.scrolled_by,
        }
    }
}

/// The element of a [`TourTarget`], which has the layout node of the part itself.
struct Named {
    name: SharedString,
    state: Entity<Part>,
    part: AnyElement,
    scrolled_by: Vec<ScrollHandle>,
}

/// How far to scroll so that a part `size` long, `start` into a view `room` long, comes into
/// view: to its middle, which leaves the card a side. Not at all where all of it is in view.
fn scroll_to_show(start: Pixels, size: Pixels, room: Pixels) -> Pixels {
    if start >= px(0.0) && start + size <= room {
        return px(0.0);
    }
    // Of a part longer than the view, its start.
    if size > room {
        start
    } else {
        start - (room - size) / 2.0
    }
}

/// Scrolls the part at `bounds` into view in each of `scrollers`, the innermost first, and says
/// whether all of them have been laid out.
fn reveal(mut bounds: Bounds<Pixels>, scrollers: &[ScrollHandle]) -> bool {
    for scroller in scrollers {
        let view = scroller.bounds();
        if view.size.height <= px(0.0) {
            return false;
        }
        let (at, max) = (scroller.offset(), scroller.max_offset());
        let start = bounds.origin - view.origin;
        let next = point(
            (at.x - scroll_to_show(start.x, bounds.size.width, view.size.width))
                .clamp(-max.x.max(px(0.0)), px(0.0)),
            (at.y - scroll_to_show(start.y, bounds.size.height, view.size.height))
                .clamp(-max.y.max(px(0.0)), px(0.0)),
        );
        scroller.set_offset(next);
        bounds.origin += next - at;
    }
    true
}

impl IntoElement for Named {
    type Element = Self;

    fn into_element(self) -> Self {
        self
    }
}

impl Element for Named {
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
        (self.part.request_layout(window, cx), ())
    }

    fn prepaint(
        &mut self,
        _: Option<&GlobalElementId>,
        _: Option<&InspectorElementId>,
        bounds: Bounds<Pixels>,
        (): &mut (),
        window: &mut Window,
        cx: &mut App,
    ) {
        self.part.prepaint(window, cx);
        let home = window.window_handle();
        let pointed = cx
            .default_global::<TourParts>()
            .pointed
            .get(&home)
            .filter(|pointed| pointed.name == self.name)
            .map(|pointed| pointed.reveal);
        if pointed.is_some_and(|frames| frames > 0) {
            // A GPUI list takes this as it lays out its rows; nothing else listens.
            window.request_autoscroll(bounds);
            let mut scrollers = std::mem::take(&mut self.scrolled_by);
            scrollers.extend(scrollers_around(cx));
            // Each is inside the ones larger than it.
            let area = |scroller: &ScrollHandle| {
                let view = scroller.bounds().size;
                f32::from(view.width) * f32::from(view.height)
            };
            scrollers.sort_by(|one, other| area(one).total_cmp(&area(other)));
            let done = reveal(bounds, &scrollers);
            if let Some(pointed) = cx.default_global::<TourParts>().pointed.get_mut(&home) {
                pointed.reveal = if done { 0 } else { pointed.reveal - 1 };
            }
            window.request_animation_frame();
        }
        let seen = Some(bounds.intersect(&window.content_mask().bounds))
            .filter(|seen| seen.size.width > px(0.0) && seen.size.height > px(0.0));
        let before = self
            .state
            .update(cx, |part, _| std::mem::replace(&mut part.seen, seen));
        if pointed.is_some() && before != seen {
            window.request_animation_frame();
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
        self.part.paint(window, cx);
    }
}

#[cfg(test)]
mod tests {
    use gpui_kit::px;

    use super::scroll_to_show;

    #[test]
    fn a_part_out_of_view_is_scrolled_to_the_middle() {
        let by = |start, size| scroll_to_show(px(start), px(size), px(400.0));
        assert_eq!(by(0.0, 100.0), px(0.0));
        assert_eq!(by(300.0, 100.0), px(0.0));
        assert_eq!(by(301.0, 100.0), px(151.0));
        assert_eq!(by(-10.0, 100.0), px(-160.0));
        // One longer than the view shows its start.
        assert_eq!(by(250.0, 500.0), px(250.0));
    }
}
