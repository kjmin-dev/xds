//! Text that a person can select and copy.

use std::ops::Range;
use std::rc::Rc;

use gpui_kit::base::{
    TextSelectionHandle, TextSelectionLayer, TextSelectionRegistration, TextSelectionRun,
};
use gpui_kit::component::ThemeStyled as _;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnyElement, App, AvailableSpace, BorderStyle, Bounds, ClickEvent, Element, ElementId, Entity,
    FocusHandle, GlobalElementId, HighlightStyle, HitboxBehavior, InspectorElementId,
    InteractiveElement as _, IntoElement, LayoutId, MouseButton, ParentElement as _, Pixels, Point,
    Position, RenderOnce, Role, SharedString, StatefulInteractiveElement as _, Style, Styled as _,
    StyledText, TextLayout, UnderlineStyle, Window, accesskit, div, fill, px, quad, relative,
};

use crate::controls::focus_handle;
use crate::theme::{color, palette, theme};

type LinkHandler = Rc<dyn Fn(&mut Window, &mut App)>;

/// Text that a person can select with the pointer and copy, some of it in styles of its own. A
/// selection goes on from one such text to the next.
#[derive(Clone, IntoElement)]
pub struct SelectableText {
    id: ElementId,
    text: SharedString,
    highlights: Vec<(Range<usize>, HighlightStyle)>,
    families: Vec<(Range<usize>, SharedString)>,
    outlines: Vec<Range<usize>>,
    links: Vec<(Range<usize>, LinkHandler)>,
    selectable: bool,
    readable: bool,
}

impl SelectableText {
    pub fn new(id: impl Into<ElementId>, text: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            text: text.into(),
            highlights: Vec::new(),
            families: Vec::new(),
            outlines: Vec::new(),
            links: Vec::new(),
            selectable: true,
            readable: false,
        }
    }

    /// Draws these ranges of the text's bytes, in order, in styles of their own.
    pub fn highlights(mut self, highlights: Vec<(Range<usize>, HighlightStyle)>) -> Self {
        self.highlights = highlights;
        self
    }

    /// Draws these ranges, each of them one of the [`highlights`](Self::highlights), in a font of
    /// their own.
    pub fn families(mut self, families: Vec<(Range<usize>, SharedString)>) -> Self {
        self.families = families;
        self
    }

    /// Draws an edge around these ranges.
    pub fn outlines(mut self, outlines: Vec<Range<usize>>) -> Self {
        self.outlines = outlines;
        self
    }

    /// Makes a range a link, which `open` follows. What is in it is among the
    /// [`highlights`](Self::highlights), and takes the color and the line of a link here.
    pub fn link(
        mut self,
        range: Range<usize>,
        open: impl Fn(&mut Window, &mut App) + 'static,
    ) -> Self {
        self.links.push((range, Rc::new(open)));
        self
    }

    /// Without it the text cannot be selected: one that ends in a cursor would copy it.
    pub const fn selectable(mut self, selectable: bool) -> Self {
        self.selectable = selectable;
        self
    }

    /// Says the text to assistive technology, for one whose parent is not named by it.
    pub const fn readable(mut self, readable: bool) -> Self {
        self.readable = readable;
        self
    }
}

/// The link of a text that the pointer is over, and whether it is held down there.
#[derive(Default)]
struct Pointed {
    link: Option<usize>,
    held: bool,
}

impl RenderOnce for SelectableText {
    fn render(mut self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let c = palette(cx);
        let mut pressable = None;
        if !self.links.is_empty() {
            let pointed =
                window.use_keyed_state((self.id.clone(), "pointed"), cx, |_, _| Pointed::default());
            let at = pointed.read(cx);
            for (range, style) in &mut self.highlights {
                let link = self
                    .links
                    .iter()
                    .position(|(link, _)| link.start <= range.start && range.end <= link.end);
                let Some(link) = link else { continue };
                style.color = Some(color(if at.link != Some(link) {
                    c.link_text
                } else if at.held {
                    c.link_text_pressed
                } else {
                    c.link_text_hover
                }));
                style.underline = Some(UnderlineStyle {
                    thickness: px(1.0),
                    ..UnderlineStyle::default()
                });
            }
            let links = self
                .links
                .into_iter()
                .enumerate()
                .map(|(index, (range, open))| {
                    let id: ElementId = (self.id.clone(), format!("link-{index}")).into();
                    TextLink {
                        focus: focus_handle(&id, window, cx).tab_index(0).tab_stop(true),
                        id,
                        label: SharedString::from(&self.text[range.clone()]),
                        range,
                        open,
                    }
                })
                .collect::<Vec<_>>();
            pressable = Some((links, pointed));
        }
        let styled = StyledText::new(self.text.clone())
            .with_highlights(self.highlights)
            .with_font_family_overrides(self.families);
        let layout = styled.layout().clone();
        let said = self.text.clone();
        div()
            .relative()
            .cursor_text()
            // The layer is what listens for the drag and for the copy key. The window has one
            // selection however many of them it holds, so an app has none to add to its root.
            .when(self.selectable, |text| text.child(TextSelectionLayer))
            .child(Run {
                id: self.id,
                styled,
                text: self.text,
                outlines: self.outlines,
                selectable: self.selectable,
                readable: self.readable,
            })
            .when_some(pressable, |text, (links, pointed)| {
                text.child(Pressable {
                    links,
                    pointed,
                    text: said,
                    layout,
                })
            })
    }
}

struct TextLink {
    id: ElementId,
    focus: FocusHandle,
    label: SharedString,
    range: Range<usize>,
    open: LinkHandler,
}

/// What is pressed over the links of a text. A text has no parts that take the focus or have a
/// node, so each link is an element of its own that draws nothing, where the text put its words.
struct Pressable {
    links: Vec<TextLink>,
    pointed: Entity<Pointed>,
    text: SharedString,
    layout: TextLayout,
}

impl Pressable {
    /// One part of a link, a link that wraps having one on each line. The first of them is the
    /// link to the keyboard and to assistive technology.
    fn part(
        &self,
        index: usize,
        part: usize,
        area: Bounds<Pixels>,
        window: &mut Window,
        cx: &mut App,
    ) -> AnyElement {
        let link = &self.links[index];
        let focused = link.focus.is_focused(window);
        let (hovered, held) = (self.pointed.clone(), self.pointed.clone());
        let open = link.open.clone();
        div()
            .id((link.id.clone(), part.to_string()))
            .w(area.size.width)
            .h(area.size.height)
            .rounded(px(theme(cx).radius.sm))
            .cursor_pointer()
            .on_hover(move |over, _, cx| {
                hovered.update(cx, |pointed, cx| {
                    // The pointer may be over the next part before it is told to have left this.
                    if *over || pointed.link == Some(index) {
                        *pointed = Pointed {
                            link: over.then_some(index),
                            held: false,
                        };
                        cx.notify();
                    }
                });
            })
            // A click does not move the focus here, as on a link of its own.
            .on_mouse_down(MouseButton::Left, move |_, window, cx| {
                window.prevent_default();
                held.update(cx, |pointed, cx| {
                    pointed.held = true;
                    cx.notify();
                });
            })
            .on_click({
                let pointed = self.pointed.clone();
                move |event, window, cx| {
                    pointed.update(cx, |pointed, cx| {
                        pointed.held = false;
                        cx.notify();
                    });
                    if !was_dragged(event) {
                        open(window, cx);
                    }
                }
            })
            .when(part == 0, |el| {
                el.role(Role::Link)
                    .aria_label(link.label.clone())
                    .track_focus(&link.focus)
            })
            .when(focused, |el| el.focus_ring_style(window, cx))
            .into_any_element()
    }
}

/// Whether the pointer went on over the text between the press and the release, to select it.
fn was_dragged(event: &ClickEvent) -> bool {
    match event {
        ClickEvent::Mouse(event) => {
            let way = event.up.position - event.down.position;
            way.x.abs() > px(4.0) || way.y.abs() > px(4.0)
        }
        ClickEvent::Keyboard(_) | ClickEvent::Touch(_) => false,
    }
}

impl IntoElement for Pressable {
    type Element = Self;

    fn into_element(self) -> Self::Element {
        self
    }
}

impl Element for Pressable {
    type RequestLayoutState = ();
    type PrepaintState = Vec<AnyElement>;

    fn id(&self) -> Option<ElementId> {
        None
    }

    fn source_location(&self) -> Option<&'static std::panic::Location<'static>> {
        None
    }

    fn request_layout(
        &mut self,
        _: Option<&GlobalElementId>,
        _: Option<&InspectorElementId>,
        window: &mut Window,
        cx: &mut App,
    ) -> (LayoutId, Self::RequestLayoutState) {
        let mut style = Style {
            position: Position::Absolute,
            ..Style::default()
        };
        style.size.width = relative(1.0).into();
        style.size.height = relative(1.0).into();
        (window.request_layout(style, [], cx), ())
    }

    fn prepaint(
        &mut self,
        _: Option<&GlobalElementId>,
        _: Option<&InspectorElementId>,
        bounds: Bounds<Pixels>,
        (): &mut Self::RequestLayoutState,
        window: &mut Window,
        cx: &mut App,
    ) -> Self::PrepaintState {
        let mut parts = Vec::new();
        for index in 0..self.links.len() {
            let areas = areas_of(&self.text, &self.links[index].range, &self.layout, bounds);
            for (part, area) in areas.into_iter().enumerate() {
                let mut element = self.part(index, part, area, window, cx);
                let room = area.size.map(AvailableSpace::Definite);
                element.prepaint_as_root(area.origin, room, window, cx);
                parts.push(element);
            }
        }
        parts
    }

    fn paint(
        &mut self,
        _: Option<&GlobalElementId>,
        _: Option<&InspectorElementId>,
        _: Bounds<Pixels>,
        (): &mut Self::RequestLayoutState,
        parts: &mut Self::PrepaintState,
        window: &mut Window,
        cx: &mut App,
    ) {
        for part in parts {
            part.paint(window, cx);
        }
    }
}

/// The text itself, as a run of the window's selection. The kit's own `SelectableText` draws all
/// of its text in one style.
struct Run {
    id: ElementId,
    text: SharedString,
    styled: StyledText,
    outlines: Vec<Range<usize>>,
    selectable: bool,
    readable: bool,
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

/// Where a part of a text is drawn, once the text is laid out.
fn areas_of(
    text: &str,
    range: &Range<usize>,
    layout: &TextLayout,
    bounds: Bounds<Pixels>,
) -> Vec<Bounds<Pixels>> {
    let first = text[range.start..].chars().next().map_or(0, char::len_utf8);
    let (Some(mut start), Some(end), Some(after)) = (
        layout.position_for_index(range.start),
        layout.position_for_index(range.end),
        layout.position_for_index(range.start + first),
    ) else {
        return Vec::new();
    };
    // Where a line wraps, the place before its first letter is given as the end of the line above.
    if after.y > start.y && !text[range.start..].starts_with('\n') {
        start = Point::new(bounds.left(), after.y);
    }
    let mut areas = selected_areas(start, end, bounds, layout.line_height());
    areas.retain(|area| area.size.width > px(0.0));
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

    fn a11y_role(&self) -> Option<Role> {
        self.readable.then_some(Role::Label)
    }

    fn write_a11y_info(&self, node: &mut accesskit::Node) {
        node.set_label(self.text.as_ref());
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
        if !self.selectable {
            return;
        }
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
        if self.selectable {
            let run = TextSelectionRun::new(self.text.clone(), layout.clone(), bounds);
            let projection = handle.update_runs(&[run], cx);
            let selected = color(palette(cx).accent_subtle_pressed);
            for range in projection.ranges().iter().flatten() {
                for area in areas_of(&self.text, range, &layout, bounds) {
                    window.paint_quad(fill(area, selected));
                }
            }
        }
        if !self.outlines.is_empty() {
            let t = theme(cx);
            let size = window.text_style().font_size.to_pixels(window.rem_size());
            // The edge is around the letters and not the line, and takes a part of the space
            // beside them: a text has no room of its own for one.
            let above = (layout.line_height() - size * t.font.line_height_tight) / 2.0;
            let beside = px(t.space.s1 / 2.0);
            for area in self
                .outlines
                .iter()
                .flat_map(|range| areas_of(&self.text, range, &layout, bounds))
            {
                let area = Bounds::from_corners(
                    Point::new(area.left() - beside, area.top() + above),
                    Point::new(area.right() + beside, area.bottom() - above),
                );
                window.paint_quad(quad(
                    area,
                    px(t.radius.sm),
                    gpui_kit::transparent_black(),
                    px(t.border.width_thin),
                    color(palette(cx).border_default),
                    BorderStyle::Solid,
                ));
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
