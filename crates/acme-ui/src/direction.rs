//! The direction the components are laid out in: left to right, or right to left for Arabic,
//! Hebrew, Persian and Urdu. GPUI lays every row out from the left and has no direction of its
//! own, so each component lays its rows out from the start of the direction in effect, puts what
//! is at its start or its end on that side, and mirrors the icons that point along the line.
//!
//! GPUI has no context that reaches a part of the window and the overlays opened from it, so the
//! direction applies to the whole app, as the theme, the defaults and the labels do.

use acme_tokens as tokens;
use gpui_kit::{
    AnyElement, App, DefiniteLength, Div, ElementId, Global, IntoElement as _, ParentElement as _,
    Pixels, ScrollHandle, Stateful, StatefulInteractiveElement as _, Styled, Window, div,
};

/// The languages written right to left that a system offers as its language.
const RTL_LANGUAGES: [&str; 10] = ["ar", "ckb", "dv", "fa", "he", "ps", "sd", "ug", "ur", "yi"];

/// Left to right, or right to left.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Default)]
pub enum Direction {
    #[default]
    Ltr,
    Rtl,
}

impl Direction {
    /// The direction a language is written in, from a BCP 47 tag such as `ar-EG` or `he`.
    pub fn of_language(tag: &str) -> Self {
        let language = tag.split(['-', '_']).next().unwrap_or_default();
        if RTL_LANGUAGES
            .iter()
            .any(|rtl| language.eq_ignore_ascii_case(rtl))
        {
            Self::Rtl
        } else {
            Self::Ltr
        }
    }

    pub const fn is_rtl(self) -> bool {
        matches!(self, Self::Rtl)
    }
}

struct Registered(Direction);

impl Global for Registered {}

/// Takes the direction of the system's language. [`crate::init`] calls it.
pub(crate) fn init(cx: &mut App) {
    let tag = sys_locale::get_locale().unwrap_or_default();
    cx.set_global(Registered(Direction::of_language(&tag)));
}

/// Lays every component out in `direction` from the next frame on, whatever the system's
/// language, and redraws the windows.
pub fn set_direction(direction: Direction, cx: &mut App) {
    cx.set_global(Registered(direction));
    cx.refresh_windows();
}

/// The direction the components are laid out in: the one set with [`set_direction`], or the
/// system language's.
pub fn direction(cx: &App) -> Direction {
    cx.try_global::<Registered>()
        .map_or_default(|registered| registered.0)
}

/// Lays a part out in a direction: a row from its start, and what is at its start or its end on
/// that side. GPUI has no direction of its own, so a component asks for it with these where it
/// would name left or right.
pub trait DirectionalExt: Styled + Sized {
    /// A row whose first child is at the start: on the left, or on the right.
    fn flex_row_in(self, direction: Direction) -> Self {
        match direction {
            Direction::Ltr => self.flex_row(),
            Direction::Rtl => self.flex_row_reverse(),
        }
    }

    /// In a column, its children against the start edge: the left, or the right.
    fn items_start_in(self, direction: Direction) -> Self {
        match direction {
            Direction::Ltr => self.items_start(),
            Direction::Rtl => self.items_end(),
        }
    }

    /// In a row, its children against the start edge: the left, or the right.
    fn justify_start_in(self, direction: Direction) -> Self {
        match direction {
            Direction::Ltr => self.justify_start(),
            Direction::Rtl => self.justify_end(),
        }
    }

    /// Text aligned to the start of its line: right to left, to the right. Left to right it keeps
    /// the alignment it inherits, which starts at the left, as `text-align: start` does on the
    /// web; GPUI has no alignment that follows a direction.
    fn text_start_in(self, direction: Direction) -> Self {
        match direction {
            Direction::Ltr => self,
            Direction::Rtl => self.text_right(),
        }
    }

    /// Text aligned to the end of its line.
    fn text_end_in(self, direction: Direction) -> Self {
        match direction {
            Direction::Ltr => self.text_right(),
            Direction::Rtl => self.text_left(),
        }
    }

    /// An absolute part's offset from the start edge.
    fn start_in(self, direction: Direction, length: impl Clone + Into<gpui_kit::Length>) -> Self {
        match direction {
            Direction::Ltr => self.left(length),
            Direction::Rtl => self.right(length),
        }
    }

    /// An absolute part's offset from the end edge.
    fn end_in(self, direction: Direction, length: impl Clone + Into<gpui_kit::Length>) -> Self {
        match direction {
            Direction::Ltr => self.right(length),
            Direction::Rtl => self.left(length),
        }
    }

    /// Padding at the start.
    fn ps_in(self, direction: Direction, length: impl Clone + Into<DefiniteLength>) -> Self {
        match direction {
            Direction::Ltr => self.pl(length),
            Direction::Rtl => self.pr(length),
        }
    }

    /// Padding at the end.
    fn pe_in(self, direction: Direction, length: impl Clone + Into<DefiniteLength>) -> Self {
        match direction {
            Direction::Ltr => self.pr(length),
            Direction::Rtl => self.pl(length),
        }
    }

    /// A border on the start side.
    fn border_start_in(
        self,
        direction: Direction,
        width: impl Clone + Into<gpui_kit::AbsoluteLength>,
    ) -> Self {
        match direction {
            Direction::Ltr => self.border_l(width),
            Direction::Rtl => self.border_r(width),
        }
    }

    /// A border on the end side.
    fn border_end_in(
        self,
        direction: Direction,
        width: impl Clone + Into<gpui_kit::AbsoluteLength>,
    ) -> Self {
        match direction {
            Direction::Ltr => self.border_r(width),
            Direction::Rtl => self.border_l(width),
        }
    }

    /// Margin at the start.
    fn ms_in(self, direction: Direction, length: impl Clone + Into<gpui_kit::Length>) -> Self {
        match direction {
            Direction::Ltr => self.ml(length),
            Direction::Rtl => self.mr(length),
        }
    }

    /// Margin at the end.
    fn me_in(self, direction: Direction, length: impl Clone + Into<gpui_kit::Length>) -> Self {
        match direction {
            Direction::Ltr => self.mr(length),
            Direction::Rtl => self.ml(length),
        }
    }
}

impl<T: Styled> DirectionalExt for T {}

/// The icon that points the same way along the line in `direction`: a chevron or an arrow that
/// points to the end in one points to the end in the other. Icons that point up or down, and
/// those that picture a thing, stay as they are.
pub const fn along_line(icon: tokens::Icon, direction: Direction) -> tokens::Icon {
    use tokens::Icon;
    if !direction.is_rtl() {
        return icon;
    }
    match icon {
        Icon::ChevronLeft => Icon::ChevronRight,
        Icon::ChevronRight => Icon::ChevronLeft,
        Icon::ArrowLeft => Icon::ArrowRight,
        Icon::ArrowRight => Icon::ArrowLeft,
        Icon::ChevronFirst => Icon::ChevronLast,
        Icon::ChevronLast => Icon::ChevronFirst,
        other => other,
    }
}

/// A row that scrolls sideways, as a chip bar's and a tab list's do.
///
/// GPUI scrolls only toward the right, so a row laid out from the right would push what does not
/// fit out of reach. Right to left, the row holds its items the other way round instead, behind a
/// spacer that takes the room they leave, and starts scrolled to its right end, where its first
/// item is.
pub struct LineScroll {
    handle: ScrollHandle,
    direction: Direction,
    count: usize,
}

impl LineScroll {
    /// The row's scroll, kept under `id`, for `count` items laid out in `direction`.
    pub fn new(
        id: impl Into<ElementId>,
        direction: Direction,
        count: usize,
        window: &mut Window,
        cx: &mut App,
    ) -> Self {
        // Whether it has been scrolled to the start, which right to left it is once.
        let state = window.use_keyed_state(id, cx, |_, _| (ScrollHandle::new(), false));
        let (handle, start) = state.update(cx, |(handle, started), _| {
            let start = direction.is_rtl() && !*started;
            *started |= start;
            (handle.clone(), start)
        });
        let row = Self {
            handle,
            direction,
            count,
        };
        if start && count > 0 {
            row.scroll_to(0);
        }
        row
    }

    /// Scrolls the item at `index`, counted from the start, into view.
    pub fn scroll_to(&self, index: usize) {
        self.handle.scroll_to_item(match self.direction {
            Direction::Ltr => index,
            // After the spacer, the last child is the first item.
            Direction::Rtl => self.count - index.min(self.count.saturating_sub(1)),
        });
    }

    /// Lays `items` out in `row`, which scrolls sideways with `gap` between its items.
    pub fn lay_out(
        &self,
        row: Stateful<Div>,
        mut items: Vec<AnyElement>,
        gap: Pixels,
    ) -> Stateful<Div> {
        let row = row
            .flex()
            .flex_row()
            .gap(gap)
            .overflow_x_scroll()
            .track_scroll(&self.handle);
        match self.direction {
            Direction::Ltr => row.children(items),
            Direction::Rtl => {
                items.reverse();
                // It shrinks to nothing once the items fill the row, and takes back the gap
                // after it, so that the first item stays at the end of the scroll.
                let spacer = div().flex_1().min_w_0().mr(-gap);
                row.child(spacer.into_any_element()).children(items)
            }
        }
    }
}

/// The arrow key that moves the same way along the line in `direction`: right to left, the left
/// arrow moves onward and the right arrow moves back, as they do on the web, in Compose and in
/// Flutter.
pub fn along_line_key(key: &str, direction: Direction) -> &str {
    match (key, direction) {
        ("left", Direction::Rtl) => "right",
        ("right", Direction::Rtl) => "left",
        _ => key,
    }
}

#[cfg(test)]
mod tests {
    use acme_tokens as tokens;
    use gpui_kit::TestAppContext;

    use super::{Direction, along_line, along_line_key, direction, set_direction};

    #[test]
    fn a_language_written_right_to_left_lays_out_right_to_left() {
        for tag in ["ar", "ar-EG", "he-IL", "fa_IR", "ur", "AR"] {
            assert_eq!(Direction::of_language(tag), Direction::Rtl, "{tag}");
        }
        for tag in ["en-US", "ko-KR", "ja", "", "arn", "hr"] {
            assert_eq!(Direction::of_language(tag), Direction::Ltr, "{tag}");
        }
    }

    #[test]
    fn icons_along_the_line_point_the_other_way_right_to_left() {
        let rtl = Direction::Rtl;
        assert_eq!(
            along_line(tokens::Icon::ChevronRight, rtl),
            tokens::Icon::ChevronLeft
        );
        assert_eq!(
            along_line(tokens::Icon::ArrowLeft, rtl),
            tokens::Icon::ArrowRight
        );
        assert_eq!(
            along_line(tokens::Icon::ChevronDown, rtl),
            tokens::Icon::ChevronDown
        );
        assert_eq!(
            along_line(tokens::Icon::ChevronRight, Direction::Ltr),
            tokens::Icon::ChevronRight
        );
    }

    #[test]
    fn the_arrow_keys_move_along_the_line() {
        assert_eq!(along_line_key("left", Direction::Rtl), "right");
        assert_eq!(along_line_key("right", Direction::Rtl), "left");
        assert_eq!(along_line_key("up", Direction::Rtl), "up");
        assert_eq!(along_line_key("left", Direction::Ltr), "left");
    }

    #[gpui_kit::test]
    fn set_direction_lays_the_components_out_in_it_whatever_the_system_language(
        cx: &mut TestAppContext,
    ) {
        cx.update(|cx| {
            crate::init(cx);
            set_direction(Direction::Rtl, cx);
            assert_eq!(direction(cx), Direction::Rtl);
            set_direction(Direction::Ltr, cx);
            assert_eq!(direction(cx), Direction::Ltr);
        });
    }
}
