//! How a [`Table`](crate::Table) places its columns: the widths a pointer drags, and the first
//! column kept in view while the others scroll sideways.

use std::cell::RefCell;
use std::collections::HashMap;
use std::rc::Rc;

use nsh_core::AccessibilityActionDef;
use nsh_core::element::watch_measure;
use nsh_core::prelude::*;

use super::data_nav::{TableColumn, TableRow};
use super::table_order::{HeaderSpan, header_spans};
use crate::direction::direction;
use crate::theme::{theme, token_color};

/// The room of the control before a row's cells: its check box, or its disclosure.
pub(crate) const LEADING_WIDTH: f32 = 32.0;

/// The narrowest and the widest a column is dragged to.
const MIN_WIDTH: f32 = 72.0;
const MAX_WIDTH: f32 = 640.0;

/// How wide the widest word of a text is, at most, in tenths of the size it is drawn at. NSH lays
/// text out on the platform's side and measures none before, so a character is rated by its kind,
/// as wide as the platforms' own fonts draw it, and no narrower than in a font of one width.
fn word_width(text: &str) -> f32 {
    text.split(' ')
        .map(|word| {
            let rated: f32 = word.chars().map(char_width).sum();
            rated.max(6.2 * word.chars().count() as f32)
        })
        .fold(0.0, f32::max)
}

const fn char_width(c: char) -> f32 {
    match c {
        'i' | 'j' | 'l' | '.' | ',' | ':' | ';' | '\'' | '|' | '!' => 3.0,
        'f' | 'r' | 't' | 'I' | '(' | ')' | '[' | ']' | '/' | '-' => 4.0,
        'm' | 'w' | 'M' | 'W' | '@' | '%' => 10.0,
        // Capitals, and accented Latin, Greek, Cyrillic, Hebrew and Arabic.
        'A'..='Z' | '&' | '+' | '=' | '~' | '#' | '\u{80}'..='\u{10ff}' => 8.0,
        ' '..='~' => 7.0,
        // The scripts whose characters fill a square.
        _ => 10.0,
    }
}

/// The least each column takes while nothing gives it a width: its widest word and its header,
/// and the gap to the next one. A header has a grip of the width `grip` before its text.
fn column_mins(
    columns: &[TableColumn],
    rows: &[TableRow],
    grip: f32,
) -> HashMap<SharedString, f32> {
    let t = theme();
    columns
        .iter()
        .enumerate()
        .map(|(index, column)| {
            let widest = rows
                .iter()
                .filter_map(|row| row.cells.get(index))
                .map(|text| word_width(text))
                .fold(0.0, f32::max);
            let body = widest * t.typography.body.size / 10.0;
            let header = word_width(&column.label) * t.typography.label.size / 10.0 + grip;
            let min = body.max(header).ceil() + t.space.s3;
            let least = MIN_WIDTH.max(column.min_width.unwrap_or(0.0));
            (column.id.clone(), min.max(least))
        })
        .collect()
}

/// How much wider or narrower a press of an arrow key makes a column.
const KEY_STEP: f32 = 16.0;

/// What a table's rows share of its columns. A `Copy` handle the table's owner keeps.
#[derive(Clone, Copy)]
pub(crate) struct Columns {
    /// Whether the first column stays where it is meanwhile.
    pub(crate) pinned: bool,
    offset: Stored<AnimatedValue>,
    /// How far it scrolls, right to left: the offset it starts at.
    start: Stored<AnimatedValue>,
    /// Moves a view with the scroll, so that it stays where it is, and one in it back.
    along: Stored<AnimatedNode>,
    back: Stored<AnimatedNode>,
    dragged: Signal<Rc<HashMap<SharedString, f32>>>,
    /// The widths the layout gave the header's cells, where a drag starts from.
    measured: Stored<Rc<RefCell<HashMap<SharedString, f32>>>>,
    /// The least each column takes.
    mins: Stored<Rc<HashMap<SharedString, f32>>>,
    /// The controls before a row's cells.
    leading: usize,
    /// The view the columns scroll in, and where it and what scrolls in it are on the page.
    scroller: ElementRef,
    page: Stored<(f32, f32)>,
    /// How wide it is, and how wide the columns are.
    sizes: Stored<(f32, f32)>,
    /// How far the columns are scrolled, from the start of the line.
    pub(crate) scrolled: Stored<f32>,
    /// While the table scrolls itself, what the platform says of its scroll is behind that.
    pub(crate) steered: Stored<bool>,
}

impl Columns {
    pub(crate) fn new(
        sticky_first: bool,
        columns: &[TableColumn],
        rows: &[TableRow],
        leading: usize,
        grip: f32,
    ) -> Self {
        let offset = animated_value(0.0);
        let start = animated_value(0.0);
        Self {
            pinned: sticky_first,
            along: stored(offset.sub(&start)),
            back: stored(start.sub(&offset)),
            offset: stored(offset),
            start: stored(start),
            dragged: signal(Rc::new(HashMap::new())),
            measured: stored(Rc::new(RefCell::new(HashMap::new()))),
            mins: stored(Rc::new(column_mins(columns, rows, grip))),
            leading,
            scroller: element_ref(),
            page: stored((0.0, 0.0)),
            sizes: stored((0.0, 0.0)),
            scrolled: stored(0.0),
            steered: stored(false),
        }
    }

    /// The least a column takes, so that no word of it breaks.
    fn min(self, column: &TableColumn) -> f32 {
        self.mins
            .with(|mins| mins.get(&column.id).copied())
            .unwrap_or(MIN_WIDTH)
    }

    /// The width a column was dragged to or given: without one it shares what is left.
    fn width(self, column: &TableColumn) -> Option<f32> {
        self.dragged
            .with(|widths| widths.get(&column.id).copied())
            .or(column.width)
    }

    /// Gives a cell of `column` its width.
    pub(crate) fn sized<E: Styled + FluentBuilder>(self, cell: E, column: &TableColumn) -> E {
        let min = self.min(column);
        let (of_width, of_share) = (column.clone(), column.clone());
        cell.flex_shrink_0()
            .w(move || {
                self.width(&of_width)
                    .map_or_else(auto, |width| px(width).into())
            })
            .style_when(
                move || self.width(&of_share).is_none(),
                move |st| st.flex_1().min_w(px(min)),
            )
    }

    /// Puts a row's controls and cells in `line`, with the padding of the row's ends. Where the
    /// first column is pinned, it and the controls stay in view, and what scrolls is cut off at
    /// their edge rather than drawn under them: views stacked over their siblings are read last.
    pub(crate) fn fill(
        self,
        line: View,
        leading: Vec<AnyElement>,
        cells: Vec<(&TableColumn, AnyElement)>,
    ) -> View {
        let end = px(theme().space.s3);
        let mut cells = cells.into_iter();
        let first = self.pinned.then(|| cells.next()).flatten();
        let Some((column, cell)) = first else {
            return line
                .px(end)
                .children(leading)
                .children(cells.map(|(_, cell)| cell));
        };
        let of_share = column.clone();
        let least = self.min(column) + LEADING_WIDTH * leading.len() as f32 + theme().space.s3;
        let rest: Vec<(TableColumn, AnyElement)> =
            cells.map(|(column, cell)| (column.clone(), cell)).collect();
        let shares = {
            let rest: Vec<TableColumn> = rest.iter().map(|(column, _)| column.clone()).collect();
            move || {
                rest.iter()
                    .filter(|column| self.width(column).is_none())
                    .count() as f32
            }
        };
        let along = self.along.get();
        let back = self.back.get();
        line.child(
            view()
                .flex_row()
                .items_center()
                .flex_shrink_0()
                .ps(end)
                .style_when(
                    move || self.width(&of_share).is_none(),
                    move |st| st.flex_1().min_w(px(least)),
                )
                .bind_translate_x(&along)
                .children(leading)
                .child(cell),
        )
        .child(
            view()
                .self_stretch()
                .overflow_hidden()
                // As wide as the columns in it, which take their share of what is left.
                .flex_grow(shares)
                .flex_shrink_0()
                .bind_translate_x(&along)
                .child(
                    view()
                        .flex_row()
                        .items_center()
                        .h_full()
                        .pe(end)
                        .bind_translate_x(&back)
                        .children(rest.into_iter().map(|(_, cell)| cell)),
                ),
        )
    }

    /// How wide the rows are at least: every column at its width, and those without one as
    /// narrow as their words let them be.
    fn total(self, shown: &[TableColumn]) -> f32 {
        shown
            .iter()
            .map(|column| self.width(column).unwrap_or_else(|| self.min(column)))
            .sum::<f32>()
            + LEADING_WIDTH * self.leading as f32
            + 2.0 * theme().space.s3
    }

    /// How far the columns can be scrolled.
    fn farthest(self) -> f32 {
        let (viewport, content) = self.sizes.get();
        if viewport > 0.0 {
            (content - viewport).max(0.0)
        } else {
            0.0
        }
    }

    /// How wide the table shows its columns.
    pub(crate) fn shown_width(self) -> f32 {
        self.sizes.get().0
    }

    /// How far a place on the page is from the start of what the table shows.
    pub(crate) fn along(self, page: f32) -> f32 {
        let along = page - self.page.get().0;
        if direction().is_rtl() {
            self.shown_width() - along
        } else {
            along
        }
    }

    /// Where the headers of the columns `shown` lie, once each was laid out.
    pub(crate) fn spans(self, shown: &[SharedString]) -> Option<Vec<HeaderSpan>> {
        let widths: Option<Vec<f32>> = self.measured.with(|widths| {
            let widths = widths.borrow();
            shown.iter().map(|id| widths.get(id).copied()).collect()
        });
        let leading = LEADING_WIDTH * self.leading as f32 + theme().space.s3;
        Some(header_spans(
            &widths?,
            leading,
            self.scrolled.get(),
            self.pinned,
        ))
    }

    /// How far a person, or the platform for them, scrolled the columns: by where they are now,
    /// for a table that is made again may be given a view that is scrolled already.
    fn find_scrolled(self) {
        if self.steered.get() {
            return;
        }
        let (scroller, content) = self.page.get();
        let offset = scroller - content;
        self.scrolled.replace(if direction().is_rtl() {
            self.farthest() - offset
        } else {
            offset
        });
    }

    /// Scrolls the columns `by` farther, and says whether they did.
    pub(crate) fn scroll_by(self, by: f32) -> bool {
        let farthest = self.farthest();
        let scrolled = self.scrolled.get();
        let next = (scrolled + by).clamp(0.0, farthest);
        if (next - scrolled).abs() < 0.5 {
            return false;
        }
        self.scrolled.replace(next);
        let offset = if direction().is_rtl() {
            farthest - next
        } else {
            next
        };
        self.scroller.scroll_to(point(px(offset), px(0.0)), false);
        true
    }

    /// `body` as wide as its columns, in a view that scrolls sideways where they do not fit.
    /// `shown` reads the columns that are not hidden. With `follows` the table knows where it is
    /// and how far it is scrolled, and starts that far.
    pub(crate) fn scrolled(
        self,
        body: AnyElement,
        shown: impl Fn() -> Vec<TableColumn> + 'static,
        follows: Option<f32>,
    ) -> AnyElement {
        let from = stored(follows);
        // Right to left the first column is at the right end, where the offset is the largest.
        let measure = move |viewport: Option<f32>, content: Option<f32>| {
            let (viewport, content) = self.sizes.with(|sizes| {
                sizes.0 = viewport.unwrap_or(sizes.0);
                sizes.1 = content.unwrap_or(sizes.1);
                *sizes
            });
            let start = if direction().is_rtl() {
                self.farthest()
            } else {
                0.0
            };
            self.start.with(|value| value.set(start));
            if viewport > 0.0
                && content > 0.0
                && let Some(from) = from.replace(None)
            {
                self.scroll_by(from - self.scrolled.get());
            }
        };
        let content = element_ref();
        if follows.is_some() {
            watch_measure(
                move || self.scroller.node(),
                move |at, _| {
                    self.sizes.with(|sizes| sizes.0 = at.frame.size.width.0);
                    self.page.with(|page| page.0 = at.page.x.0);
                    self.find_scrolled();
                },
            );
            watch_measure(
                move || content.node(),
                move |at, _| {
                    self.sizes.with(|sizes| sizes.1 = at.frame.size.width.0);
                    self.page.with(|page| page.1 = at.page.x.0);
                    self.find_scrolled();
                },
            );
        }
        self.offset
            .with(|offset| {
                scroll()
                    .element_ref(&self.scroller)
                    .horizontal()
                    .bounces(false)
                    // With the keyboard up for a cell's field, a tap on what ends the edit or on
                    // another cell is that press, and not only the end of the keyboard.
                    .keyboard_taps(KeyboardTaps::Handled)
                    .w_full()
                    .scroll_value(offset)
            })
            .on_layout(move |at: &Bounds<Points>| measure(Some(at.size.width.0), None))
            .child(
                view()
                    .element_ref(&content)
                    .flex_col()
                    .min_w(relative(1.0))
                    .w(move || px(self.total(&shown())))
                    .on_layout(move |at: &Bounds<Points>| measure(None, Some(at.size.width.0)))
                    .child(body),
            )
            .into_element()
    }

    /// The header beside a body that scrolls sideways: it moves with it from outside, so that it
    /// can stay at the top of the page the table is on.
    pub(crate) fn beside(
        self,
        header: AnyElement,
        shown: impl Fn() -> Vec<TableColumn> + 'static,
    ) -> View {
        view().w_full().overflow_hidden().child(
            view()
                .flex_col()
                .min_w(relative(1.0))
                .w(move || px(self.total(&shown())))
                .bind_translate_x(&self.back.get())
                .child(header),
        )
    }

    fn drag_to(self, column: &SharedString, width: f32) {
        let mut widths = self.dragged.with_untracked(|widths| (**widths).clone());
        widths.insert(column.clone(), width.round().clamp(MIN_WIDTH, MAX_WIDTH));
        self.dragged.set(Rc::new(widths));
    }

    /// How wide a column is now.
    fn current(self, column: &SharedString) -> f32 {
        self.dragged
            .with_untracked(|widths| widths.get(column).copied())
            .or_else(|| {
                self.measured
                    .with(|widths| widths.borrow().get(column).copied())
            })
            .unwrap_or(MIN_WIDTH)
    }

    /// `cell` of the header, whose width is known once it is laid out.
    pub(crate) fn measured(self, cell: View, column: &TableColumn) -> View {
        let (measured, id) = (self.measured.get(), column.id.clone());
        cell.on_layout(move |at: &Bounds<Points>| {
            measured.borrow_mut().insert(id.clone(), at.size.width.0);
        })
    }

    /// `cell` of the header with the handle at its end that a pointer drags and the arrow keys
    /// move, named `label`.
    pub(crate) fn resizable(self, cell: View, column: &TableColumn, label: SharedString) -> View {
        let t = theme();
        let id = column.id.clone();
        let from = stored(0.0_f32);
        let focused = signal(false);
        // Wider is to the left where the columns run that way.
        let toward_end = move |by: f32| if direction().is_rtl() { -by } else { by };
        let step: Rc<dyn Fn(f32)> = {
            let id = id.clone();
            Rc::new(move |by| self.drag_to(&id, self.current(&id) + by))
        };
        let act = step.clone();
        effect(move || {
            if !focused.get() {
                return;
            }
            for (key, by) in [("left", -KEY_STEP), ("right", KEY_STEP)] {
                let step = step.clone();
                on_key_with(
                    key,
                    KeyOptions {
                        repeat: true,
                        for_focus: true,
                        ..KeyOptions::default()
                    },
                    move |_| step(toward_end(by)),
                );
            }
        });
        let grabbed = id.clone();
        let handle = view()
            .role(AccessibilityRole::Adjustable)
            .label(label)
            .focusable(true)
            .on_focus(move || focused.set(true))
            .on_blur(move || focused.set(false))
            .accessibility_actions(
                ["increment", "decrement"]
                    .map(|name| AccessibilityActionDef {
                        name: name.into(),
                        label: None,
                    })
                    .to_vec(),
            )
            .on_accessibility_action(move |action: &str| match action {
                "increment" => act(KEY_STEP),
                "decrement" => act(-KEY_STEP),
                _ => {}
            })
            .absolute()
            .top_0()
            .bottom_0()
            .end(px(0.0))
            .w(px(t.space.s2))
            .items_end()
            .cursor(Cursor::ColResize)
            .group()
            .claim_touches(TouchClaim::on_start().ask(|request: &ClaimRequest| request.claim()))
            // The scroll around it does not take the drag over.
            .keep_touches(true)
            .on_responder_grant(move |_: &ResponderEvent| {
                from.replace(self.current(&grabbed));
            })
            .on_responder_move(move |event: &ResponderEvent| {
                self.drag_to(&id, from.get() + toward_end(event.gesture.delta.x.0));
            })
            .child(
                view()
                    .w(px(1.0))
                    .h_full()
                    .bg(token_color(|c| c.table_border))
                    .group_hover(|st| st.w(px(2.0)).bg(token_color(|c| c.accent_default)))
                    .style_when(
                        move || focused.get(),
                        |st| st.w(px(2.0)).bg(token_color(|c| c.border_focus)),
                    ),
            );
        cell.relative().self_stretch().child(handle)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_word_is_rated_as_wide_as_its_letters_and_its_length_make_it() {
        assert!(word_width("MMMM") > word_width("aaaa"));
        assert!(word_width("aaaa") > word_width("ill"));
        // In a font of one width an "i" is as wide as any.
        assert_eq!(word_width("iiii"), 24.8);
        assert_eq!(word_width("a longest b"), word_width("longest"));
        assert_eq!(word_width("한국어"), 30.0);
        assert_eq!(word_width(""), 0.0);
    }
}
