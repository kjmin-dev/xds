//! Text that a person can select and copy.

use std::ops::Range;

use gpui_kit::base::{
    TextSelectionHandle, TextSelectionLayer, TextSelectionRegistration, TextSelectionRun,
};
use gpui_kit::{
    App, Bounds, Element, ElementId, GlobalElementId, HighlightStyle, HitboxBehavior,
    InspectorElementId, IntoElement, LayoutId, ParentElement as _, Pixels, Point, RenderOnce,
    SharedString, Styled as _, StyledText, Window, div, fill,
};

use crate::theme::{color, palette};

/// Text that a person can select with the pointer and copy, some of it in styles of its own. A
/// selection goes on from one such text to the next.
#[derive(IntoElement)]
pub struct SelectableText {
    id: ElementId,
    text: SharedString,
    highlights: Vec<(Range<usize>, HighlightStyle)>,
}

impl SelectableText {
    pub fn new(id: impl Into<ElementId>, text: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            text: text.into(),
            highlights: Vec::new(),
        }
    }

    /// Draws these ranges of the text's bytes, in order, in styles of their own.
    pub fn highlights(mut self, highlights: Vec<(Range<usize>, HighlightStyle)>) -> Self {
        self.highlights = highlights;
        self
    }
}

impl RenderOnce for SelectableText {
    fn render(self, _window: &mut Window, _cx: &mut App) -> impl IntoElement {
        div()
            .relative()
            .cursor_text()
            // The layer is what listens for the drag and for the copy key. The window has one
            // selection however many of them it holds, so an app has none to add to its root.
            .child(TextSelectionLayer)
            .child(Run {
                id: self.id,
                styled: StyledText::new(self.text.clone()).with_highlights(self.highlights),
                text: self.text,
            })
    }
}

/// The text itself, as a run of the window's selection. The kit's own `SelectableText` draws all
/// of its text in one style.
struct Run {
    id: ElementId,
    text: SharedString,
    styled: StyledText,
}

impl IntoElement for Run {
    type Element = Self;

    fn into_element(self) -> Self::Element {
        self
    }
}

/// What is behind the text from `start` to `end`: the rest of the first line, the lines between,
/// and the last line up to its end.
fn selected_areas(
    start: Point<Pixels>,
    end: Point<Pixels>,
    bounds: Bounds<Pixels>,
    line: Pixels,
) -> Vec<Bounds<Pixels>> {
    let area = |left, top, right, bottom| {
        Bounds::from_corners(Point::new(left, top), Point::new(right, bottom))
    };
    if start.y == end.y {
        return vec![area(start.x, start.y, end.x, end.y + line)];
    }
    let mut areas = vec![area(start.x, start.y, bounds.right(), start.y + line)];
    if end.y > start.y + line {
        areas.push(area(bounds.left(), start.y + line, bounds.right(), end.y));
    }
    areas.push(area(bounds.left(), end.y, end.x, end.y + line));
    areas
}

/// Where a text comes among those of its window: from the top, then from the left. Without an order
/// a selection over two texts takes in every other one of the window, and copies them in any order.
/// The position is one a cached view keeps too, which a count of what is painted is not.
fn reading_order(bounds: Bounds<Pixels>) -> u64 {
    // Above the window there are texts too, once it is scrolled.
    let from_edge =
        |at: Pixels| u64::from((f32::from(at).round() as i32).cast_unsigned() ^ (1 << 31));
    from_edge(bounds.top()) << 32 | from_edge(bounds.left())
}

impl Element for Run {
    type RequestLayoutState = TextSelectionHandle;
    type PrepaintState = ();

    fn id(&self) -> Option<ElementId> {
        Some(self.id.clone())
    }

    fn source_location(&self) -> Option<&'static std::panic::Location<'static>> {
        None
    }

    fn request_layout(
        &mut self,
        global_id: Option<&GlobalElementId>,
        inspector_id: Option<&InspectorElementId>,
        window: &mut Window,
        cx: &mut App,
    ) -> (LayoutId, Self::RequestLayoutState) {
        let text = self.text.clone();
        let handle = match global_id {
            Some(id) => window.with_element_state(id, |kept: Option<TextSelectionHandle>, _| {
                let handle = kept.unwrap_or_else(|| TextSelectionHandle::new(text, cx));
                (handle.clone(), handle)
            }),
            None => TextSelectionHandle::new(text, cx),
        };
        let (layout, ()) = self
            .styled
            .request_layout(global_id, inspector_id, window, cx);
        (layout, handle)
    }

    fn prepaint(
        &mut self,
        global_id: Option<&GlobalElementId>,
        inspector_id: Option<&InspectorElementId>,
        bounds: Bounds<Pixels>,
        handle: &mut Self::RequestLayoutState,
        window: &mut Window,
        cx: &mut App,
    ) -> Self::PrepaintState {
        self.styled
            .prepaint(global_id, inspector_id, bounds, &mut (), window, cx);
        let hitbox = window.insert_hitbox(bounds, HitboxBehavior::Normal);
        let registration = TextSelectionRegistration::new(hitbox, bounds)
            .with_text_bounds(vec![bounds])
            .with_document_order(reading_order(bounds))
            .with_rendered_element(handle, window, cx);
        handle.register(registration, window, cx);
    }

    fn paint(
        &mut self,
        global_id: Option<&GlobalElementId>,
        inspector_id: Option<&InspectorElementId>,
        bounds: Bounds<Pixels>,
        handle: &mut Self::RequestLayoutState,
        (): &mut Self::PrepaintState,
        window: &mut Window,
        cx: &mut App,
    ) {
        let layout = self.styled.layout().clone();
        let run = TextSelectionRun::new(self.text.clone(), layout.clone(), bounds);
        let projection = handle.update_runs(&[run], cx);
        let selected = color(palette(cx).accent_subtle_pressed);
        for range in projection.ranges().iter().flatten() {
            if let (Some(start), Some(end)) = (
                layout.position_for_index(range.start),
                layout.position_for_index(range.end),
            ) {
                for area in selected_areas(start, end, bounds, layout.line_height()) {
                    window.paint_quad(fill(area, selected));
                }
            }
        }
        self.styled.paint(
            global_id,
            inspector_id,
            bounds,
            &mut (),
            &mut (),
            window,
            cx,
        );
    }
}
