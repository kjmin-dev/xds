//! Keeps the first parts of a row or a column in view while the rest scrolls: a table's header
//! over its rows, its first column beside the others.
//!
//! The edge the parts stay at is that of the clip around them, whoever scrolls: the table itself
//! or the page it is on. They go no further than the end of what they lead, which takes them
//! along. The rest is clipped where they end, so nothing has to be drawn over anything: the
//! parts are drawn, focused and read first, as they are laid out, and a press on them reaches
//! nothing that went under them.

use std::panic::Location;

use gpui_kit::{
    AnyElement, App, Bounds, ContentMask, Display, Element, ElementId, FlexDirection,
    GlobalElementId, InspectorElementId, IntoElement, LayoutId, Pixels, Point, Style, Window,
    point, px, relative,
};

use crate::direction::Direction;

/// Where the parts stay.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum PinEdge {
    /// The parts are over the rest, in a column.
    Top,
    /// The parts are before the rest, in a row that starts where the direction does.
    Leading(Direction),
}

/// How far the parts are moved along their axis. `start` and `end` are the edges of the whole,
/// `clip_start` and `clip_end` those of the clip, and `lead` is how long the parts are.
fn shift(
    from_end: bool,
    (start, end): (f32, f32),
    (clip_start, clip_end): (f32, f32),
    lead: f32,
) -> f32 {
    let most = (end - start - lead).max(0.0);
    if from_end {
        -(end - clip_end).clamp(0.0, most)
    } else {
        (clip_start - start).clamp(0.0, most)
    }
}

/// A row or a column whose first parts stay in view. See the module.
pub(crate) struct Pinned {
    edge: PinEdge,
    /// How many of the children stay.
    lead: usize,
    children: Vec<AnyElement>,
}

/// `children`, one after the other, of which the first `lead` stay in view.
pub(crate) const fn pinned(edge: PinEdge, lead: usize, children: Vec<AnyElement>) -> Pinned {
    Pinned {
        edge,
        lead,
        children,
    }
}

impl IntoElement for Pinned {
    type Element = Self;

    fn into_element(self) -> Self {
        self
    }
}

impl Element for Pinned {
    type RequestLayoutState = Vec<LayoutId>;
    /// The clip of the rest, while something is moved over it.
    type PrepaintState = Option<ContentMask<Pixels>>;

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
    ) -> (LayoutId, Vec<LayoutId>) {
        let ids: Vec<LayoutId> = self
            .children
            .iter_mut()
            .map(|child| child.request_layout(window, cx))
            .collect();
        let mut style = Style {
            display: Display::Flex,
            flex_direction: match self.edge {
                PinEdge::Top => FlexDirection::Column,
                PinEdge::Leading(Direction::Ltr) => FlexDirection::Row,
                PinEdge::Leading(Direction::Rtl) => FlexDirection::RowReverse,
            },
            flex_shrink: 0.0,
            ..Style::default()
        };
        style.size.width = relative(1.0).into();
        (window.request_layout(style, ids.iter().copied(), cx), ids)
    }

    fn prepaint(
        &mut self,
        _: Option<&GlobalElementId>,
        _: Option<&InspectorElementId>,
        bounds: Bounds<Pixels>,
        ids: &mut Vec<LayoutId>,
        window: &mut Window,
        cx: &mut App,
    ) -> Option<ContentMask<Pixels>> {
        let clip = window.content_mask().bounds;
        let lead = ids[..self.lead]
            .iter()
            .map(|id| window.layout_bounds(*id))
            .reduce(|all, part| all.union(&part));
        let mut mask = None;
        let mut offset = Point::default();
        if let Some(lead) = lead {
            let along = |from_end, whole: [Pixels; 2], clip: [Pixels; 2], lead: Pixels| {
                let pair = |[a, b]: [Pixels; 2]| (f32::from(a), f32::from(b));
                px(shift(from_end, pair(whole), pair(clip), lead.into()))
            };
            let mut rest = clip;
            match self.edge {
                PinEdge::Top => {
                    offset.y = along(
                        false,
                        [bounds.top(), bounds.bottom()],
                        [clip.top(), clip.bottom()],
                        lead.size.height,
                    );
                    let edge = lead.bottom() + offset.y;
                    rest.size.height = (clip.bottom() - edge).max(px(0.0));
                    rest.origin.y = edge;
                }
                PinEdge::Leading(direction) => {
                    offset.x = along(
                        direction.is_rtl(),
                        [bounds.left(), bounds.right()],
                        [clip.left(), clip.right()],
                        lead.size.width,
                    );
                    if direction.is_rtl() {
                        rest.size.width = (lead.left() + offset.x - clip.left()).max(px(0.0));
                    } else {
                        let edge = lead.right() + offset.x;
                        rest.size.width = (clip.right() - edge).max(px(0.0));
                        rest.origin.x = edge;
                    }
                }
            }
            // At rest nothing is under the parts, and a focus ring may reach out of the rest.
            mask = (offset != point(px(0.0), px(0.0))).then_some(ContentMask { bounds: rest });
        }
        let (stay, rest) = self.children.split_at_mut(self.lead);
        window.with_element_offset(offset, |window| {
            for child in stay {
                child.prepaint(window, cx);
            }
        });
        window.with_content_mask(mask, |window| {
            for child in rest {
                child.prepaint(window, cx);
            }
        });
        mask
    }

    fn paint(
        &mut self,
        _: Option<&GlobalElementId>,
        _: Option<&InspectorElementId>,
        _: Bounds<Pixels>,
        _: &mut Vec<LayoutId>,
        mask: &mut Option<ContentMask<Pixels>>,
        window: &mut Window,
        cx: &mut App,
    ) {
        let (stay, rest) = self.children.split_at_mut(self.lead);
        for child in stay {
            child.paint(window, cx);
        }
        window.with_content_mask(*mask, |window| {
            for child in rest {
                child.paint(window, cx);
            }
        });
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_parts_follow_the_clip_till_the_end_of_what_they_lead() {
        let at = |scrolled: f32| shift(false, (-scrolled, 500.0 - scrolled), (0.0, 200.0), 40.0);
        // Not yet at the edge, in view under it, scrolled, and at the last row.
        assert_eq!(at(-30.0), 0.0);
        assert_eq!(at(0.0), 0.0);
        assert_eq!(at(120.0), 120.0);
        assert_eq!(at(480.0), 460.0);
        // Shorter than its parts, there is nowhere to go.
        assert_eq!(shift(false, (-10.0, 20.0), (0.0, 200.0), 40.0), 0.0);
    }

    #[test]
    fn right_to_left_they_follow_the_other_edge() {
        let at = |beyond: f32| shift(true, (beyond - 300.0, 200.0 + beyond), (0.0, 200.0), 80.0);
        assert_eq!(at(0.0), 0.0);
        assert_eq!(at(120.0), -120.0);
        assert_eq!(at(600.0), -420.0);
    }
}
