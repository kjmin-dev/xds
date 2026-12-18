//! The table: rows of data under a row of column headers.

use std::rc::Rc;
use std::sync::Arc;

use acme_tokens as tokens;
use gpui_kit::component::ThemeStyled as _;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnyElement, App, Div, ElementId, FontFeatures, InteractiveElement as _, IntoElement,
    MouseButton, ParentElement as _, Refineable as _, RenderOnce, Role, SharedString,
    StatefulInteractiveElement as _, StyleRefinement, Styled, Window, accesskit, div, px,
};

use crate::a11y::{NodeFlags, a11y_flags};
use crate::controls::{IconSize, focus_handle, icon};
use crate::direction::{Direction, DirectionalExt as _, direction};
use crate::table_data::KeptRows;
use crate::theme::{TypographyExt as _, color, palette, theme};
use crate::virtual_rows::{VIRTUAL_PARTS_ROWS_FROM, VirtualRows, virtual_list};

/// Which way the rows of a table are sorted.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SortDirection {
    Ascending,
    Descending,
}

/// The column the rows are sorted by, by its key, and in which order.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TableSort {
    pub column: SharedString,
    pub direction: SortDirection,
}

impl TableSort {
    pub fn new(column: impl Into<SharedString>, direction: SortDirection) -> Self {
        Self {
            column: column.into(),
            direction,
        }
    }

    /// The sort a press on a column's header asks for: ascending, or the other way for the
    /// column the rows are sorted by already. The same as the web libraries' `nextSort`.
    pub(crate) fn next(current: Option<&Self>, column: &SharedString) -> Self {
        let direction = match current {
            Some(sort) if &sort.column == column && sort.direction == SortDirection::Ascending => {
                SortDirection::Descending
            }
            _ => SortDirection::Ascending,
        };
        Self::new(column.clone(), direction)
    }
}

/// A column of a [`Table`].
#[derive(Debug, Clone)]
pub struct TableColumn {
    key: SharedString,
    label: SharedString,
    end: bool,
    sortable: bool,
}

impl TableColumn {
    /// A column named `key`, for the sort, with `label` as its header.
    pub fn new(key: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            key: key.into(),
            label: label.into(),
            end: false,
            sortable: false,
        }
    }

    /// Aligns the column to the end, for numbers, so that their digits line up.
    pub const fn align_end(mut self) -> Self {
        self.end = true;
        self
    }

    /// Makes its header a button that asks for the rows sorted by it, through `on_sort_change`.
    pub const fn sortable(mut self) -> Self {
        self.sortable = true;
        self
    }
}

/// A row of a [`Table`]: its values, one for each column, in the columns' order.
#[derive(Debug, Clone)]
pub struct TableRow {
    pub(crate) id: SharedString,
    cells: Vec<SharedString>,
}

impl TableRow {
    pub fn new(
        id: impl Into<SharedString>,
        cells: impl IntoIterator<Item = impl Into<SharedString>>,
    ) -> Self {
        Self {
            id: id.into(),
            cells: cells.into_iter().map(Into::into).collect(),
        }
    }
}

type SortHandler = Rc<dyn Fn(&TableSort, &mut Window, &mut App)>;
type SelectedRowsHandler = Rc<dyn Fn(&[SharedString], &mut Window, &mut App)>;
type PageChangeHandler = Rc<dyn Fn(usize, &mut Window, &mut App)>;

/// What a [`Table`] takes as its rows: the rows themselves, or the [`TableData`] an app keeps
/// them in.
///
/// [`TableData`]: crate::TableData
pub struct TableRows(Rows);

enum Rows {
    Given(Vec<TableRow>),
    Kept(Rc<dyn KeptRows>),
}

impl<I: IntoIterator<Item = TableRow>> From<I> for TableRows {
    fn from(rows: I) -> Self {
        Self(Rows::Given(rows.into_iter().collect()))
    }
}

impl TableRows {
    pub(crate) fn kept(rows: Rc<dyn KeptRows>) -> Self {
        Self(Rows::Kept(rows))
    }
}

impl Rows {
    fn len(&self) -> usize {
        match self {
            Self::Given(rows) => rows.len(),
            Self::Kept(rows) => rows.len(),
        }
    }
}

/// Rows of data under a row of column headers, to read and compare across. The columns share
/// the width by their longest text, and a cell's text wraps. The header of a sortable column is a button that asks for
/// the rows sorted by it, ascending first and then the other way; the header they are sorted by
/// shows an arrow and tells assistive technology the order. The rows are shown in the order
/// given: the app sorts them.
#[derive(IntoElement)]
pub struct Table {
    id: ElementId,
    style: StyleRefinement,
    label: SharedString,
    columns: Vec<TableColumn>,
    rows: Rows,
    sort: Option<TableSort>,
    empty: Option<SharedString>,
    on_sort_change: Option<SortHandler>,
    sticky_header: bool,
    sticky_first_column: bool,
    resizable_columns: bool,
    resize_column_label: Option<SharedString>,
    selectable: bool,
    selected_rows: Vec<SharedString>,
    select_all_label: Option<SharedString>,
    select_row_label: Option<SharedString>,
    on_selected_rows_change: Option<SelectedRowsHandler>,
    page: Option<usize>,
    page_size: Option<usize>,
    total_rows: Option<usize>,
    on_page_change: Option<PageChangeHandler>,
}

impl Table {
    /// A table named `label` for assistive technology.
    pub fn new(
        id: impl Into<ElementId>,
        label: impl Into<SharedString>,
        columns: impl IntoIterator<Item = TableColumn>,
    ) -> Self {
        Self {
            id: id.into(),
            style: StyleRefinement::default(),
            label: label.into(),
            columns: columns.into_iter().collect(),
            rows: Rows::Given(Vec::new()),
            sort: None,
            empty: None,
            on_sort_change: None,
            sticky_header: false,
            sticky_first_column: false,
            resizable_columns: false,
            resize_column_label: None,
            selectable: false,
            selected_rows: Vec::new(),
            select_all_label: None,
            select_row_label: None,
            on_selected_rows_change: None,
            page: None,
            page_size: None,
            total_rows: None,
            on_page_change: None,
        }
    }

    /// The rows, shown in the order given: the rows themselves, or a reference to the
    /// [`TableData`](crate::TableData) the app keeps them in, which the table reads only the
    /// rows in view of.
    pub fn rows(mut self, rows: impl Into<TableRows>) -> Self {
        self.rows = rows.into().0;
        self
    }

    /// The column the app sorted the rows by, which its header shows.
    pub fn sort(mut self, sort: TableSort) -> Self {
        self.sort = Some(sort);
        self
    }

    /// Said in the table while it has no rows.
    pub fn empty(mut self, empty: impl Into<SharedString>) -> Self {
        self.empty = Some(empty.into());
        self
    }

    /// Called with the sort a press on a sortable column's header asks for. The table does not
    /// sort by itself: the app sorts the rows and gives the new sort. Takes a reference, so
    /// `cx.listener` fits.
    pub fn on_sort_change(
        mut self,
        handler: impl Fn(&TableSort, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_sort_change = Some(Rc::new(handler));
        self
    }

    pub const fn sticky_header(mut self, sticky: bool) -> Self {
        self.sticky_header = sticky;
        self
    }

    pub const fn sticky_first_column(mut self, sticky: bool) -> Self {
        self.sticky_first_column = sticky;
        self
    }

    pub const fn resizable_columns(mut self, resizable: bool) -> Self {
        self.resizable_columns = resizable;
        self
    }

    pub fn resize_column_label(mut self, label: impl Into<SharedString>) -> Self {
        self.resize_column_label = Some(label.into());
        self
    }

    pub const fn selectable(mut self, selectable: bool) -> Self {
        self.selectable = selectable;
        self
    }

    pub fn selected_rows(
        mut self,
        rows: impl IntoIterator<Item = impl Into<SharedString>>,
    ) -> Self {
        self.selected_rows = rows.into_iter().map(Into::into).collect();
        self
    }

    pub fn select_all_label(mut self, label: impl Into<SharedString>) -> Self {
        self.select_all_label = Some(label.into());
        self
    }

    pub fn select_row_label(mut self, label: impl Into<SharedString>) -> Self {
        self.select_row_label = Some(label.into());
        self
    }

    pub fn on_selected_rows_change(
        mut self,
        handler: impl Fn(&[SharedString], &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_selected_rows_change = Some(Rc::new(handler));
        self
    }

    pub const fn page(mut self, page: usize) -> Self {
        self.page = Some(page);
        self
    }

    pub const fn page_size(mut self, page_size: usize) -> Self {
        self.page_size = Some(page_size);
        self
    }

    pub const fn total_rows(mut self, total_rows: usize) -> Self {
        self.total_rows = Some(total_rows);
        self
    }

    pub fn on_page_change(
        mut self,
        handler: impl Fn(usize, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_page_change = Some(Rc::new(handler));
        self
    }
}

impl Styled for Table {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

/// How much of the width each column takes: as many characters as its longest word, in a cell
/// or in its header with a sortable header's arrow, and four more for its padding. A column is
/// never narrower than its longest word, as the browser lays out a table, so no word breaks;
/// what does not fit on the line wraps between words.
fn column_weights(columns: &[TableColumn], rows: &Rows) -> Vec<f32> {
    columns
        .iter()
        .enumerate()
        .map(|(index, column)| {
            let header = column.label.chars().count() + if column.sortable { 2 } else { 0 };
            let longest = match rows {
                Rows::Given(rows) => rows
                    .iter()
                    .filter_map(|row| row.cells.get(index))
                    .map(|text| longest_word(text))
                    .max()
                    .unwrap_or_default(),
                // Kept as the rows change, so that no frame reads every row for it.
                Rows::Kept(rows) => rows.longest_word(index),
            }
            .max(header);
            #[expect(
                clippy::cast_precision_loss,
                reason = "a count of characters, far below where f32 loses whole numbers"
            )]
            let weight = (longest + 4) as f32;
            weight
        })
        .collect()
}

/// How many characters the longest word of a cell has.
pub(crate) fn longest_word(text: &str) -> usize {
    text.split(' ')
        .map(|word| word.chars().count())
        .max()
        .unwrap_or_default()
}

/// What a row of the body is drawn with, whichever rows are drawn.
struct Body {
    id: ElementId,
    columns: Rc<[TableColumn]>,
    weights: Rc<[f32]>,
    t: &'static tokens::Theme,
    c: &'static tokens::Colors,
    dir: Direction,
}

impl Body {
    /// A row under the line that parts it from the one above.
    fn divided(&self) -> Div {
        div()
            .flex()
            // Right to left the first column is on the right.
            .flex_row_in(self.dir)
            .border_t(px(self.t.border.width_thin))
            .border_color(color(self.c.table_border))
    }

    /// The row at `row_index` among the rows, which assistive technology counts from the
    /// headers' row.
    fn row(&self, row_index: usize, row: &TableRow) -> AnyElement {
        self.divided()
            .id((self.id.clone(), row.id.clone()))
            .role(Role::Row)
            .children(
                self.columns
                    .iter()
                    .zip(self.weights.iter())
                    .zip(&row.cells)
                    .enumerate()
                    .map(|(column_index, ((column, &weight), text))| {
                        cell(self.t, self.dir, column.end, weight)
                            .id((self.id.clone(), format!("{}-{}", row.id, column.key)))
                            .role(Role::Cell)
                            .aria_label(text.clone())
                            .aria_value(text.clone())
                            .aria_row_index(row_index + 2)
                            .aria_column_index(column_index + 1)
                            .child(text.clone())
                    }),
            )
            .into_any_element()
    }

    /// What a row of one line is high, which a row is taken to be until it has been drawn.
    fn row_height(&self) -> f32 {
        self.t.typography.body.line_height_px() + self.t.space.s2 * 2.0 + self.t.border.width_thin
    }
}

static TABULAR_NUMS: std::sync::LazyLock<FontFeatures> =
    std::sync::LazyLock::new(|| FontFeatures(Arc::new(vec![("tnum".into(), 1)])));

/// A cell's room: its column's share of the width, whatever its text. Laid out from the start of
/// `dir`, so a cell aligned to the end puts its text on the left right to left.
fn cell(t: &tokens::Theme, dir: Direction, end: bool, weight: f32) -> Div {
    div()
        .flex()
        .flex_row_in(dir)
        .items_center()
        .when(end, |cell| {
            cell.justify_end().font_features(TABULAR_NUMS.clone())
        })
        .flex_grow(weight)
        .flex_shrink(1.0)
        .flex_basis(px(0.0))
        .min_w_0()
        .px(px(t.space.s3))
        .py(px(t.space.s2))
}

#[derive(Default)]
struct CachedWeights {
    fingerprint: u64,
    weights: Vec<f32>,
}

fn given_weights_fingerprint(columns: &[TableColumn], rows: &[TableRow]) -> u64 {
    use std::hash::{Hash as _, Hasher as _};
    let mut hasher = std::collections::hash_map::DefaultHasher::new();
    columns.len().hash(&mut hasher);
    for col in columns {
        col.key.hash(&mut hasher);
        col.label.len().hash(&mut hasher);
        col.sortable.hash(&mut hasher);
    }
    rows.len().hash(&mut hasher);
    if let Some(first) = rows.first() {
        first.cells.len().hash(&mut hasher);
        for cell in &first.cells {
            cell.as_str().hash(&mut hasher);
        }
    }
    if let Some(last) = rows.last() {
        last.cells.len().hash(&mut hasher);
        for cell in &last.cells {
            cell.as_str().hash(&mut hasher);
        }
    }
    hasher.finish()
}

impl RenderOnce for Table {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let dir = direction(cx);
        let c = palette(cx);
        let sort = self.sort.as_ref();
        let weights = match &self.rows {
            Rows::Given(rows) => {
                let fp = given_weights_fingerprint(&self.columns, rows);
                let cache = window.use_keyed_state((self.id.clone(), "weights"), cx, |_, _| {
                    CachedWeights::default()
                });
                let cached = cache.read(cx);
                if cached.fingerprint == fp && cached.weights.len() == self.columns.len() {
                    cached.weights.clone()
                } else {
                    let computed = column_weights(&self.columns, &self.rows);
                    cache.update(cx, |entry, _| {
                        entry.fingerprint = fp;
                        entry.weights.clone_from(&computed);
                    });
                    computed
                }
            }
            Rows::Kept(_) => column_weights(&self.columns, &self.rows),
        };
        let headers = self
            .columns
            .iter()
            .zip(&weights)
            .enumerate()
            .map(|(column_index, (column, &weight))| {
                let direction = sort
                    .filter(|sort| sort.column == column.key)
                    .map(|sort| sort.direction);
                let text = if direction.is_some() {
                    c.table_header_text_hover
                } else {
                    c.table_header_text
                };
                let mut header = cell(t, dir, column.end, weight).text_color(color(text));
                header = if column.sortable {
                    let id: ElementId = (self.id.clone(), column.key.clone()).into();
                    let focus = focus_handle(&id, window, cx);
                    let focused = focus.is_focused(window);
                    let next = TableSort::next(sort, &column.key);
                    let arrow = match direction {
                        Some(SortDirection::Ascending) => tokens::Icon::ArrowUp,
                        Some(SortDirection::Descending) => tokens::Icon::ArrowDown,
                        None => tokens::Icon::ArrowUpDown,
                    };
                    header.child(
                        div()
                            .id(id)
                            .role(Role::Button)
                            .aria_label(column.label.clone())
                            .track_focus(&focus.tab_index(0).tab_stop(true))
                            .flex()
                            .items_center()
                            .gap(px(t.space.s1))
                            // The arrow before the text in a column aligned to the end, so the
                            // text lines up with the numbers under it.
                            .flex_row_in(match (column.end, dir) {
                                (false, dir) => dir,
                                (true, Direction::Ltr) => Direction::Rtl,
                                (true, Direction::Rtl) => Direction::Ltr,
                            })
                            .rounded(px(t.radius.sm))
                            .cursor_pointer()
                            .hover(|button| button.text_color(color(c.table_header_text_hover)))
                            .on_mouse_down(MouseButton::Left, |_, window, _| {
                                window.prevent_default();
                            })
                            .when_some(self.on_sort_change.clone(), |button, on_sort_change| {
                                button.on_click(move |_, window, cx| {
                                    on_sort_change(&next, window, cx);
                                })
                            })
                            .when(focused, |button| button.focus_ring_style(window, cx))
                            .child(div().truncate().child(column.label.clone()))
                            .child(icon(arrow).icon_size(IconSize::Xs)),
                    )
                } else {
                    header.child(div().truncate().child(column.label.clone()))
                };
                a11y_flags(
                    header
                        .id((self.id.clone(), format!("header-{}", column.key)))
                        .role(Role::ColumnHeader)
                        .aria_label(column.label.clone())
                        .when(!column.sortable, |header| {
                            header.aria_value(column.label.clone())
                        })
                        .aria_row_index(1)
                        .aria_column_index(column_index + 1),
                    NodeFlags {
                        sort: direction.map(|direction| match direction {
                            SortDirection::Ascending => accesskit::SortDirection::Ascending,
                            SortDirection::Descending => accesskit::SortDirection::Descending,
                        }),
                        ..NodeFlags::default()
                    },
                )
                .into_any_element()
            })
            .collect::<Vec<_>>();
        let column_count = self.columns.len();
        let count = self.rows.len();
        let body = Rc::new(Body {
            id: self.id.clone(),
            columns: self.columns.into(),
            weights: weights.into(),
            t,
            c,
            dir,
        });
        let rows: Vec<AnyElement> = match (&self.empty, self.rows) {
            (Some(empty), _) if count == 0 => vec![
                body.divided()
                    .id((self.id.clone(), "empty"))
                    .role(Role::Row)
                    .child(a11y_flags(
                        cell(t, dir, false, 1.0)
                            .id((self.id.clone(), "empty-cell"))
                            .role(Role::Cell)
                            .aria_label(empty.clone())
                            .aria_value(empty.clone())
                            .aria_row_index(2)
                            .aria_column_index(1)
                            .justify_center()
                            .text_color(color(c.text_secondary))
                            .child(empty.clone()),
                        NodeFlags {
                            column_span: (column_count > 0).then_some(column_count),
                            ..NodeFlags::default()
                        },
                    ))
                    .into_any_element(),
            ],
            // A long table draws the rows in view: `virtual_rows` says why and how.
            (_, rows) if count >= VIRTUAL_PARTS_ROWS_FROM => {
                let list = virtual_list((self.id.clone(), "rows"), window, cx);
                let kept = match &rows {
                    Rows::Given(_) => None,
                    Rows::Kept(rows) => Some(rows.clone()),
                };
                let draw = body.clone();
                let virtual_rows =
                    VirtualRows::new(&list, count, px(body.row_height()), move |index, _, _| {
                        match &rows {
                            Rows::Given(rows) => draw.row(index, &rows[index]),
                            Rows::Kept(rows) => rows.row(index).map_or_else(
                                // The rows changed since the table was laid out: the next frame
                                // draws those there are.
                                || div().into_any_element(),
                                |row| draw.row(index, &row),
                            ),
                        }
                    })
                    .when_some(kept, |rows, kept| {
                        rows.on_drawn(move |drawn| kept.shown(drawn.end))
                    });
                vec![virtual_rows.into_any_element()]
            }
            (_, Rows::Given(rows)) => rows
                .iter()
                .enumerate()
                .map(|(row_index, row)| body.row(row_index, row))
                .collect(),
            (_, Rows::Kept(rows)) => {
                rows.shown(count);
                (0..count)
                    .filter_map(|row_index| Some(body.row(row_index, &rows.row(row_index)?)))
                    .collect()
            }
        };
        let row_count = 1 + count.max(rows.len());
        let mut table = div()
            .id(self.id.clone())
            .role(Role::Table)
            .aria_label(self.label)
            .aria_row_count(row_count)
            .aria_column_count(column_count)
            .flex()
            .flex_col()
            .w_full()
            .overflow_hidden()
            .border(px(t.border.width_thin))
            .border_color(color(c.table_border))
            // A card's corners: a table is a card of rows.
            .rounded(px(t.radius.lg))
            .bg(color(c.table_background))
            .text_color(color(c.table_text))
            .typography(t.typography.body)
            .child(
                div()
                    .id((self.id.clone(), "headers"))
                    .flex()
                    .flex_row_in(dir)
                    .role(Role::Row)
                    .bg(color(c.table_header_background))
                    .typography(t.typography.label)
                    .children(headers),
            )
            .children(rows);
        // The app's style, after the table's own.
        table.style().refine(&self.style);
        table
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_press_asks_for_the_rows_ascending_then_the_other_way() {
        let name: SharedString = "name".into();
        let ascending = TableSort::new("name", SortDirection::Ascending);
        assert_eq!(TableSort::next(None, &name), ascending);
        assert_eq!(
            TableSort::next(Some(&ascending), &name),
            TableSort::new("name", SortDirection::Descending)
        );
        assert_eq!(
            TableSort::next(
                Some(&TableSort::new("name", SortDirection::Descending)),
                &name
            ),
            ascending
        );
        assert_eq!(
            TableSort::next(Some(&ascending), &"size".into()),
            TableSort::new("size", SortDirection::Ascending)
        );
    }
}
