//! The table: rows of data under a row of column headers.

use std::cell::Cell;
use std::cell::RefCell;
use std::collections::HashMap;
use std::collections::HashSet;
use std::ops::Range;
use std::rc::Rc;
use std::sync::Arc;

use acme_tokens as tokens;
use gpui_kit::base::ElementExt as _;
use gpui_kit::component::ThemeStyled as _;
use gpui_kit::component::input::{Enter, Escape, Input, InputEvent, InputState};
use gpui_kit::component::scroll::{ScrollableElement as _, ScrollbarAxis};
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnyElement, App, AppContext as _, Bounds, ClickEvent, Context, DispatchPhase, Div,
    DragMoveEvent, ElementId, Empty, Entity, FocusHandle, FontFeatures, InteractiveElement as _,
    IntoElement, KeyDownEvent, MouseButton, MouseDownEvent, MouseMoveEvent, MouseUpEvent,
    ParentElement as _, Pixels, Point, Refineable as _, Render, RenderOnce, Role, ScrollHandle,
    SharedString, StatefulInteractiveElement as _, StyleRefinement, Styled, Subscription,
    TextStyle, Window, accesskit, canvas, div, point, px,
};

use crate::a11y::{NodeFlags, a11y_flags};
use crate::base::TableRowsKind;
use crate::base::ext::*;
use crate::combobox::fold_text;
use crate::controls::checkbox;
use crate::controls::composes;
use crate::controls::{IconSize, focus_handle, icon};
use crate::direction::along_line_key;
use crate::direction::{Direction, DirectionalExt as _, direction};
use crate::labels::labels;
use crate::pagination::Pagination;
use crate::pagination::clamp_page;
use crate::pinned::{PinEdge, pinned};
use crate::scroll_area::edge_scroll;
use crate::scroll_area::scroll_keys;
use crate::scroll_area::scrolling;
use crate::table_data::KeptRows;
use crate::theme::{TypographyExt as _, color, gpui_weight, palette, theme};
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
    pub fn next(current: Option<&Self>, column: &SharedString) -> Self {
        let direction = match current {
            Some(sort) if &sort.column == column && sort.direction == SortDirection::Ascending => {
                SortDirection::Descending
            }
            _ => SortDirection::Ascending,
        };
        Self::new(column.clone(), direction)
    }
}

/// A column filter applied to a [`Table`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TableFilter {
    pub column: SharedString,
    pub value: SharedString,
}

impl TableFilter {
    pub fn new(column: impl Into<SharedString>, value: impl Into<SharedString>) -> Self {
        Self {
            column: column.into(),
            value: value.into(),
        }
    }
}

/// An inline edit committed on a [`Table`] cell.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TableCellEdit {
    pub row_id: SharedString,
    pub column: SharedString,
    pub value: SharedString,
}

impl TableCellEdit {
    pub fn new(
        row_id: impl Into<SharedString>,
        column: impl Into<SharedString>,
        value: impl Into<SharedString>,
    ) -> Self {
        Self {
            row_id: row_id.into(),
            column: column.into(),
            value: value.into(),
        }
    }
}

/// A column of a [`Table`].
#[derive(Debug, Clone)]
pub struct TableColumn {
    key: SharedString,
    label: SharedString,
    end: bool,
    sortable: bool,
    filterable: Option<bool>,
    editable: Option<bool>,
    hideable: Option<bool>,
    custom: bool,
    min_width: f32,
}

impl TableColumn {
    /// A column named `key`, for the sort, with `label` as its header.
    pub fn new(key: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            key: key.into(),
            label: label.into(),
            end: false,
            sortable: false,
            filterable: None,
            editable: None,
            hideable: None,
            custom: false,
            min_width: 0.0,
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

    /// Puts a filter over this column, or with `false` leaves it out of a `filterable` table.
    pub const fn filterable(mut self, filterable: bool) -> Self {
        self.filterable = Some(filterable);
        self
    }

    /// Lets a person edit the cells of this column, or with `false` leaves it out of an
    /// `editable` table.
    pub const fn editable(mut self, editable: bool) -> Self {
        self.editable = Some(editable);
        self
    }

    /// With `false` the column cannot be hidden through `column_toggle`.
    pub const fn hideable(mut self, hideable: bool) -> Self {
        self.hideable = Some(hideable);
        self
    }

    /// The app draws its cells, through [`Table::render_cell`]. The rows still give their text,
    /// which the table filters, names a row by and sizes the column for. The table does not edit
    /// such a cell.
    pub const fn custom(mut self) -> Self {
        self.custom = true;
        self
    }

    /// The least the column takes, where its texts say too little of what `render_cell` draws.
    pub const fn min_width(mut self, width: f32) -> Self {
        self.min_width = width;
        self
    }

    /// Whether it has a filter in a table that is `filterable` or not.
    fn filters(&self, table: bool) -> bool {
        self.filterable.unwrap_or(table)
    }

    /// Whether its cells can be edited in a table that is `editable` or not.
    fn edits(&self, table: bool) -> bool {
        !self.custom && self.editable.unwrap_or(table)
    }
}

/// The column whose cells are the button of a row that can be pressed: the first the table does
/// not edit, and one of text before one the app draws, which may hold a control of its own.
/// Without such a column a row cannot be pressed.
fn press_column(columns: &[(usize, TableColumn)], editable: bool) -> Option<usize> {
    let free = |(_, (_, column)): &(usize, &(usize, TableColumn))| !column.edits(editable);
    let mut places = columns.iter().enumerate().filter(free);
    let first = places.clone().next();
    places
        .find(|(_, (_, column))| !column.custom)
        .or(first)
        .map(|(place, _)| place)
}

/// A cell of a `custom` column, for the app to draw: which one it is, and its text in the row.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TableCell {
    pub row_id: SharedString,
    pub column: SharedString,
    pub value: SharedString,
}

/// A row of a [`Table`]: its values, one for each column, in the columns' order.
#[derive(Debug, Clone)]
pub struct TableRow {
    pub(crate) id: SharedString,
    cells: Vec<SharedString>,
    details: Option<SharedString>,
}

impl TableRow {
    pub fn new(
        id: impl Into<SharedString>,
        cells: impl IntoIterator<Item = impl Into<SharedString>>,
    ) -> Self {
        Self {
            id: id.into(),
            cells: cells.into_iter().map(Into::into).collect(),
            details: None,
        }
    }

    /// Secondary detail text shown beneath the row when it is expanded.
    pub fn details(mut self, details: impl Into<SharedString>) -> Self {
        self.details = Some(details.into());
        self
    }
}

impl crate::base::TableRowBaseExt for TableRow {
    fn row_id(&self) -> &SharedString {
        &self.id
    }

    fn row_cells(&self) -> &[SharedString] {
        &self.cells
    }

    fn row_details(&self) -> Option<&SharedString> {
        self.details.as_ref()
    }
}

type SortHandler = Rc<dyn Fn(&TableSort, &mut Window, &mut App)>;
type SelectedRowsHandler = Rc<dyn Fn(&[SharedString], &mut Window, &mut App)>;
type PageChangeHandler = Rc<dyn Fn(usize, &mut Window, &mut App)>;
type ExpandedRowsHandler = Rc<dyn Fn(&[SharedString], &mut Window, &mut App)>;
type FiltersHandler = Rc<dyn Fn(&[TableFilter], &mut Window, &mut App)>;
type HiddenColumnsHandler = Rc<dyn Fn(&[SharedString], &mut Window, &mut App)>;
type ColumnOrderHandler = Rc<dyn Fn(&[SharedString], &mut Window, &mut App)>;
/// Moves the visible column at the first place to the second.
type MoveColumn = Rc<dyn Fn(usize, usize, &mut Window, &mut App)>;
type RowPressHandler = Rc<dyn Fn(&SharedString, &mut Window, &mut App)>;
/// The same for one row.
type PressThis = Rc<dyn Fn(&mut Window, &mut App)>;
type RenderCell = Rc<dyn Fn(&TableCell, &mut Window, &mut App) -> AnyElement>;
type CellEditHandler = Rc<dyn Fn(&TableCellEdit, &mut Window, &mut App)>;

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

impl crate::base::TableRowsBaseExt for TableRows {
    fn into_kind(self) -> TableRowsKind {
        match self.0 {
            Rows::Given(rows) => TableRowsKind::Given(rows),
            Rows::Kept(rows) => TableRowsKind::Kept(rows),
        }
    }
}

impl Rows {
    /// The ids of all of them, in their order.
    fn ids(&self) -> Vec<SharedString> {
        match self {
            Self::Given(rows) => rows.iter().map(|row| row.row_id().clone()).collect(),
            Self::Kept(rows) => (0..rows.len())
                .filter_map(|index| rows.row(index))
                .map(|row| row.row_id().clone())
                .collect(),
        }
    }

    fn len(&self) -> usize {
        match self {
            Self::Given(rows) => rows.len(),
            Self::Kept(rows) => rows.len(),
        }
    }
}

/// Rows of data under a row of column headers, to read and compare across. The columns share
/// the width by their longest text, and a cell's text wraps between words. Where the longest
/// words do not fit beside each other the table scrolls sideways, and in a height of its own it
/// scrolls its rows. With a `page_size` it shows a page of the rows at a time. The header of a sortable column is a button that asks for
/// the rows sorted by it, ascending first and then the other way; the header they are sorted by
/// shows an arrow and tells assistive technology the order. The rows are shown in the order
/// given: the app sorts them. With `reorderable_columns` a person puts the columns in order by the
/// grips in their headers.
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
    expandable: bool,
    expanded_rows: Vec<SharedString>,
    on_expanded_rows_change: Option<ExpandedRowsHandler>,
    expand_row_label: Option<SharedString>,
    collapse_row_label: Option<SharedString>,
    filterable: bool,
    filters: Vec<TableFilter>,
    on_filters_change: Option<FiltersHandler>,
    filter_column_label: Option<SharedString>,
    column_toggle: bool,
    hidden_columns: Vec<SharedString>,
    on_hidden_columns_change: Option<HiddenColumnsHandler>,
    columns_label: Option<SharedString>,
    reorderable_columns: bool,
    column_order: Option<Vec<SharedString>>,
    on_column_order_change: Option<ColumnOrderHandler>,
    move_column_label: Option<SharedString>,
    group_by: Option<SharedString>,
    editable: bool,
    on_cell_edit: Option<CellEditHandler>,
    edit_cell_label: Option<SharedString>,
    render_cell: Option<RenderCell>,
    on_row_press: Option<RowPressHandler>,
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
            expandable: false,
            expanded_rows: Vec::new(),
            on_expanded_rows_change: None,
            expand_row_label: None,
            collapse_row_label: None,
            filterable: false,
            filters: Vec::new(),
            on_filters_change: None,
            filter_column_label: None,
            column_toggle: false,
            hidden_columns: Vec::new(),
            on_hidden_columns_change: None,
            columns_label: None,
            reorderable_columns: false,
            column_order: None,
            on_column_order_change: None,
            move_column_label: None,
            group_by: None,
            editable: false,
            on_cell_edit: None,
            edit_cell_label: None,
            render_cell: None,
            on_row_press: None,
        }
    }

    /// The rows, shown in the order given: the rows themselves, or a reference to the
    /// [`TableData`](crate::TableData) the app keeps them in, which the table reads only the
    /// rows in view of.
    pub fn rows(mut self, rows: impl Into<TableRows>) -> Self {
        self.rows = match rows.into().into_kind() {
            TableRowsKind::Given(rows) => Rows::Given(rows),
            TableRowsKind::Kept(rows) => Rows::Kept(rows),
        };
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

    /// Keeps the headers and their filters in view while the rows scroll, in a height of the
    /// table's own or with the page, until the last row takes them along.
    pub const fn sticky_header(mut self, sticky: bool) -> Self {
        self.sticky_header = sticky;
        self
    }

    /// Keeps the first column in view, with the control that expands a row, while the others
    /// scroll sideways.
    pub const fn sticky_first_column(mut self, sticky: bool) -> Self {
        self.sticky_first_column = sticky;
        self
    }

    /// Lets a person make the columns wider and narrower by the ends of their headers, with the
    /// pointer or the arrow keys. A column is never narrower than its longest word.
    pub const fn resizable_columns(mut self, resizable: bool) -> Self {
        self.resizable_columns = resizable;
        self
    }

    pub fn resize_column_label(mut self, label: impl Into<SharedString>) -> Self {
        self.resize_column_label = Some(label.into());
        self
    }

    /// Puts a check box before each row, and one for all the rows shown in the header.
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

    /// The page shown, from 1. The table keeps it by itself unless this is set.
    pub const fn page(mut self, page: usize) -> Self {
        self.page = Some(page);
        self
    }

    /// How many rows a page has. All of them are shown unless this is set.
    pub const fn page_size(mut self, page_size: usize) -> Self {
        self.page_size = Some(page_size);
        self
    }

    /// How many rows there are on all the pages, where the app gives only those of one.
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

    pub const fn expandable(mut self, expandable: bool) -> Self {
        self.expandable = expandable;
        self
    }

    pub fn expanded_rows(
        mut self,
        rows: impl IntoIterator<Item = impl Into<SharedString>>,
    ) -> Self {
        self.expanded_rows = rows.into_iter().map(Into::into).collect();
        self
    }

    pub fn on_expanded_rows_change(
        mut self,
        handler: impl Fn(&[SharedString], &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_expanded_rows_change = Some(Rc::new(handler));
        self
    }

    pub fn expand_row_label(mut self, label: impl Into<SharedString>) -> Self {
        self.expand_row_label = Some(label.into());
        self
    }

    pub fn collapse_row_label(mut self, label: impl Into<SharedString>) -> Self {
        self.collapse_row_label = Some(label.into());
        self
    }

    /// Puts a filter over every column that does not say otherwise itself.
    pub const fn filterable(mut self, filterable: bool) -> Self {
        self.filterable = filterable;
        self
    }

    pub fn filters(mut self, filters: impl IntoIterator<Item = TableFilter>) -> Self {
        self.filters = filters.into_iter().collect();
        self
    }

    pub fn on_filters_change(
        mut self,
        handler: impl Fn(&[TableFilter], &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_filters_change = Some(Rc::new(handler));
        self
    }

    pub fn filter_column_label(mut self, label: impl Into<SharedString>) -> Self {
        self.filter_column_label = Some(label.into());
        self
    }

    pub const fn column_toggle(mut self, toggle: bool) -> Self {
        self.column_toggle = toggle;
        self
    }

    pub fn hidden_columns(
        mut self,
        columns: impl IntoIterator<Item = impl Into<SharedString>>,
    ) -> Self {
        self.hidden_columns = columns.into_iter().map(Into::into).collect();
        self
    }

    pub fn on_hidden_columns_change(
        mut self,
        handler: impl Fn(&[SharedString], &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_hidden_columns_change = Some(Rc::new(handler));
        self
    }

    pub fn columns_label(mut self, label: impl Into<SharedString>) -> Self {
        self.columns_label = Some(label.into());
        self
    }

    /// Puts a grip in each header that moves its column among the others: it is dragged, or moved
    /// with the arrow keys.
    pub const fn reorderable_columns(mut self, reorderable: bool) -> Self {
        self.reorderable_columns = reorderable;
        self
    }

    /// The columns by key, in the order they are shown. One that it does not name comes after
    /// those it does. The cells of a row stay in the order of the table's columns. Without it the
    /// table keeps the order itself.
    pub fn column_order(
        mut self,
        columns: impl IntoIterator<Item = impl Into<SharedString>>,
    ) -> Self {
        self.column_order = Some(columns.into_iter().map(Into::into).collect());
        self
    }

    /// Called with the keys of all columns in their new order, once for each move.
    pub fn on_column_order_change(
        mut self,
        handler: impl Fn(&[SharedString], &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_column_order_change = Some(Rc::new(handler));
        self
    }

    /// Names the grips, before the label of their column: `move_column` of the labels unless set.
    pub fn move_column_label(mut self, label: impl Into<SharedString>) -> Self {
        self.move_column_label = Some(label.into());
        self
    }

    pub fn group_by(mut self, column: impl Into<SharedString>) -> Self {
        self.group_by = Some(column.into());
        self
    }

    /// Lets a person edit the cells of every column that does not say otherwise itself.
    pub const fn editable(mut self, editable: bool) -> Self {
        self.editable = editable;
        self
    }

    pub fn on_cell_edit(
        mut self,
        handler: impl Fn(&TableCellEdit, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_cell_edit = Some(Rc::new(handler));
        self
    }

    pub fn edit_cell_label(mut self, label: impl Into<SharedString>) -> Self {
        self.edit_cell_label = Some(label.into());
        self
    }

    /// Draws the cells of each column that is `custom`. It may hold controls: a press on one does
    /// not press the row.
    pub fn render_cell<E: IntoElement>(
        mut self,
        render: impl Fn(&TableCell, &mut Window, &mut App) -> E + 'static,
    ) -> Self {
        self.render_cell = Some(Rc::new(move |cell, window, cx| {
            render(cell, window, cx).into_any_element()
        }));
        self
    }

    /// Makes each row one to press, and gets its id, unless the table edits every column.
    pub fn on_row_press(
        mut self,
        handler: impl Fn(&SharedString, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_row_press = Some(Rc::new(handler));
        self
    }
}

impl Styled for Table {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

/// The columns in the order a person gave them, those that `order` does not name after the rest,
/// each with its index in `columns`.
fn ordered_table_columns<'a>(
    columns: &'a [TableColumn],
    order: &[SharedString],
) -> Vec<(usize, &'a TableColumn)> {
    let places: HashMap<&SharedString, usize> = order
        .iter()
        .enumerate()
        .map(|(place, key)| (key, place))
        .collect();
    let mut all: Vec<(usize, &TableColumn)> = columns.iter().enumerate().collect();
    // The sort keeps those of one place, which are the columns without one, as they were.
    all.sort_by_key(|(_, column)| places.get(&column.key).copied().unwrap_or(order.len()));
    all
}

/// The columns that are not `hidden` in the order they are shown, each with the index of its cell
/// in a row.
fn visible_table_columns(
    columns: &[TableColumn],
    hidden: &[SharedString],
    order: &[SharedString],
) -> Vec<(usize, TableColumn)> {
    ordered_table_columns(columns, order)
        .into_iter()
        .filter(|(_, column)| !hidden.contains(&column.key))
        .map(|(index, column)| (index, column.clone()))
        .collect()
}

/// The keys of all columns once the visible one at the place `from` has moved to the place `to`
/// among the visible ones. A hidden column keeps its place.
fn move_table_column(
    columns: &[TableColumn],
    hidden: &[SharedString],
    order: &[SharedString],
    from: usize,
    to: usize,
) -> Vec<SharedString> {
    let all = ordered_table_columns(columns, order);
    let mut keys: Vec<SharedString> = all
        .iter()
        .filter(|(_, column)| !hidden.contains(&column.key))
        .map(|(_, column)| column.key.clone())
        .collect();
    let moved = keys.remove(from);
    keys.insert(to, moved);
    let mut next = keys.into_iter();
    all.into_iter()
        .map(|(_, column)| {
            if hidden.contains(&column.key) {
                None
            } else {
                next.next()
            }
            .unwrap_or_else(|| column.key.clone())
        })
        .collect()
}

/// Where a header lies along its row, from the start of the line.
#[derive(Debug, Clone, Copy, PartialEq)]
struct HeaderSpan {
    start: Pixels,
    size: Pixels,
}

/// The place a column has once its header is let go with the pointer at `at`: after each of the
/// others whose middle the pointer is past.
fn table_drop_place(headers: &[HeaderSpan], from: usize, at: Pixels) -> usize {
    headers
        .iter()
        .enumerate()
        .filter(|(index, header)| *index != from && at > header.start + header.size / 2.0)
        .count()
}

/// How far the columns go for the header of one at `header` to be in what the table shows of
/// them, `view`: the start of one that does not fit in it.
fn reveal(header: Range<Pixels>, view: Range<Pixels>) -> Pixels {
    if header.start < view.start {
        view.start - header.start
    } else {
        (view.end - header.end)
            .min(px(0.0))
            .max(view.start - header.start)
    }
}

/// How much of the width each column takes: as many characters as its longest word, in a cell
/// or in its header with a sortable header's arrow, and four more for its padding. A column is
/// never narrower than its longest word, as the browser lays out a table, so no word breaks;
/// what does not fit on the line wraps between words.
fn column_weights(columns: &[(usize, TableColumn)], rows: &Rows, grips: bool) -> Vec<f32> {
    columns
        .iter()
        .map(|(orig_index, column)| {
            let header = column.label.chars().count()
                + if column.sortable { 2 } else { 0 }
                // A grip is about as wide as three characters more.
                + if grips { 3 } else { 0 };
            let longest = match rows {
                Rows::Given(rows) => rows
                    .iter()
                    .filter_map(|row| row.row_cells().get(*orig_index))
                    .map(|text| longest_word(text))
                    .max()
                    .unwrap_or_default(),
                // Kept as the rows change, so that no frame reads every row for it.
                Rows::Kept(rows) => rows.longest_word(*orig_index),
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
pub fn longest_word(text: &str) -> usize {
    text.split(' ')
        .map(|word| word.chars().count())
        .max()
        .unwrap_or_default()
}

/// How wide the widest word of a cell is, in tenths of the size of its text, rated by the kind of
/// its characters: no font is at hand where an app keeps its rows. [`Ruler::kept`] fits it to one.
pub fn word_width(text: &str) -> usize {
    text.split(' ')
        .map(|word| word.chars().map(char_width).sum())
        .max()
        .unwrap_or_default()
}

const fn char_width(c: char) -> usize {
    match c {
        'i' | 'j' | 'l' | '.' | ',' | ':' | ';' | '\'' | '|' | '!' => 3,
        'f' | 'r' | 't' | 'I' | '(' | ')' | '[' | ']' | '/' | '-' => 4,
        'm' | 'w' | 'M' | 'W' | '@' | '%' => 10,
        // Capitals, and accented Latin, Greek, Cyrillic, Hebrew and Arabic.
        'A'..='Z' | '&' | '+' | '=' | '~' | '#' | '\u{80}'..='\u{10ff}' => 8,
        ' '..='~' => 7,
        // The scripts whose characters fill a square.
        _ => 10,
    }
}

/// How wide text is in one style. It adds up the characters, each shaped once, which is as wide
/// as the line to a fraction of a pixel and takes no shaping of every word of a long table.
struct Ruler<'a> {
    window: &'a Window,
    style: TextStyle,
    size: Pixels,
    widths: HashMap<char, f32>,
}

impl<'a> Ruler<'a> {
    fn new(window: &'a Window, style: TextStyle) -> Self {
        let size = style.font_size.to_pixels(window.rem_size());
        Self {
            window,
            style,
            size,
            widths: HashMap::new(),
        }
    }

    fn char(&mut self, c: char) -> f32 {
        if c.is_control() {
            return 0.0;
        }
        *self.widths.entry(c).or_insert_with(|| {
            let text = SharedString::from(c.to_string());
            let run = self.style.to_run(text.len());
            let line = self
                .window
                .text_system()
                .shape_line(text, self.size, &[run], None);
            line.width().into()
        })
    }

    fn text(&mut self, text: &str) -> f32 {
        text.chars().map(|c| self.char(c)).sum()
    }

    fn widest_word(&mut self, text: &str) -> f32 {
        text.split(' ')
            .map(|word| self.text(word))
            .fold(0.0, f32::max)
    }

    /// The widest word of a column of kept rows, from its [`word_width`] and its characters: in a
    /// font of one width by their number, and in another by what its letters take of their rating.
    #[expect(
        clippy::cast_precision_loss,
        reason = "a word's width, far below where f32 loses whole numbers"
    )]
    fn kept(&mut self, width: usize, characters: usize) -> f32 {
        let wide = self.char('M');
        if (self.char('i') - wide).abs() < 0.01 {
            return characters as f32 * wide;
        }
        let tenth = ['a', 'n', '0', 'M', 'R']
            .map(|c| self.char(c) / char_width(c) as f32)
            .into_iter()
            .fold(0.0, f32::max);
        width as f32 * tenth
    }
}

/// How wide a column is: its share of the width there is, and the least it takes.
#[derive(Debug, Clone, Copy, Default, PartialEq)]
struct ColumnSize {
    weight: f32,
    min: f32,
    /// The width a person gave it, in place of its share.
    given: Option<f32>,
}

impl ColumnSize {
    /// The room it takes when there is none to share.
    fn least(self) -> f32 {
        self.given.unwrap_or(self.min)
    }

    /// `width` as it can be given to the column: with its words whole, and no wider than the
    /// web's columns are dragged (`clampColumnWidth`).
    const fn held(self, width: f32) -> f32 {
        width
            .round()
            .clamp(self.min.max(MIN_COLUMN), MAX_COLUMN.max(self.min))
    }
}

/// The narrowest and the widest a column is dragged to.
const MIN_COLUMN: f32 = 72.0;
const MAX_COLUMN: f32 = 640.0;

/// How much wider or narrower a press of an arrow key makes a column.
const KEY_STEP: f32 = 16.0;

/// How wide the handle at the end of a header is.
const HANDLE_WIDTH: f32 = 6.0;

/// The widths a person gave to columns, by their keys, and where their headers were last drawn.
#[derive(Default)]
struct GivenWidths {
    widths: HashMap<SharedString, f32>,
    headers: HeaderBounds,
}

/// Where the headers of the columns were last drawn, by the columns' keys.
type HeaderBounds = Rc<RefCell<HashMap<SharedString, Bounds<Pixels>>>>;

/// What a table keeps of the order of its columns.
#[derive(Default)]
struct ColumnOrder {
    /// The order a person gave them, where the app keeps none.
    own: Vec<SharedString>,
    held: Option<HeldColumn>,
    moved: Option<MovedColumn>,
}

/// A column that is held by its grip.
struct HeldColumn {
    /// The columns shown as it was taken. An app that changes them during the drag has made the
    /// places out of date.
    columns: Rc<[SharedString]>,
    from: usize,
    /// Where the pointer is across the window.
    pointer: Pixels,
    _escape: Subscription,
}

impl HeldColumn {
    /// The place the column has once it is let go. The headers are where the table's scroll has
    /// them, and a first column that stays is where it stays.
    fn place(&self, headers: &HeaderBounds, dir: Direction) -> usize {
        let headers = headers.borrow();
        let spans: Vec<HeaderSpan> = self
            .columns
            .iter()
            .map(|key| {
                let bounds = headers.get(key).copied().unwrap_or_default();
                HeaderSpan {
                    start: match dir {
                        Direction::Ltr => bounds.left(),
                        Direction::Rtl => -bounds.right(),
                    },
                    size: bounds.size.width,
                }
            })
            .collect();
        let at = match dir {
            Direction::Ltr => self.pointer,
            Direction::Rtl => -self.pointer,
        };
        table_drop_place(&spans, self.from, at)
    }
}

/// A column that a key or assistive technology moved, which the table scrolls to once the app has
/// it in its new place.
struct MovedColumn {
    key: SharedString,
    /// The columns before the move, by which to know that it is made.
    columns: Rc<[SharedString]>,
}

/// The end of a column's header, while it is dragged.
#[derive(Clone)]
struct ColumnDrag {
    table: ElementId,
    column: SharedString,
}

impl Render for ColumnDrag {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        Empty
    }
}

/// How wide a header at `bounds` is once its end is at the pointer.
fn dragged_width(bounds: Bounds<Pixels>, pointer: Point<Pixels>, dir: Direction) -> f32 {
    f32::from(match dir {
        Direction::Ltr => pointer.x - bounds.left(),
        Direction::Rtl => bounds.right() - pointer.x,
    })
}

/// The selection once the box for all the rows shown was pressed: with all of them, or without
/// them where they were in it already. Rows of other pages stay as they are. The same as the
/// web's `toggleAllTableRows`.
fn toggle_all(selected: &[SharedString], shown: &[SharedString]) -> Vec<SharedString> {
    let chosen: HashSet<&SharedString> = selected.iter().collect();
    if !shown.is_empty() && shown.iter().all(|id| chosen.contains(id)) {
        let shown: HashSet<&SharedString> = shown.iter().collect();
        return selected
            .iter()
            .filter(|id| !shown.contains(id))
            .cloned()
            .collect();
    }
    let added = shown.iter().filter(|id| !chosen.contains(id));
    selected.iter().chain(added).cloned().collect()
}

/// The rows of a page among `count`, from the first: `page` counts from 1.
fn page_range(count: usize, page: usize, page_size: usize) -> Range<usize> {
    let start = ((page - 1) * page_size).min(count);
    start..(start + page_size).min(count)
}

/// The least each column takes: its widest word, or its header on one line, and the padding.
fn column_mins(
    columns: &[(usize, TableColumn)],
    rows: &Rows,
    grips: bool,
    t: &tokens::Theme,
    body: &mut Ruler<'_>,
    label: &mut Ruler<'_>,
) -> Vec<f32> {
    // A grip takes the place of the padding before the text.
    let grip = if grips { t.space.s8 - t.space.s3 } else { 0.0 };
    columns
        .iter()
        .map(|(orig_index, column)| {
            let arrow = if column.sortable {
                t.space.s1 + IconSize::Xs.side(t)
            } else {
                0.0
            };
            let widest = match rows {
                Rows::Given(rows) => rows
                    .iter()
                    .filter_map(|row| row.row_cells().get(*orig_index))
                    .map(|text| body.widest_word(text))
                    .fold(0.0, f32::max),
                Rows::Kept(rows) => body.kept(
                    rows.widest_word(*orig_index),
                    rows.longest_word(*orig_index),
                ),
            };
            // Up to a whole pixel, so that no rounding of the layout is short of the word.
            let header = label.text(&column.label) + arrow + grip;
            (widest.max(header).ceil() + 1.0 + 2.0 * t.space.s3).max(column.min_width)
        })
        .collect()
}

/// Returns `true` when `row` matches every non-empty filter in `filters`.
fn row_matches_filters(row: &TableRow, columns: &[TableColumn], filters: &[TableFilter]) -> bool {
    filters.iter().all(|filter| {
        // Compared as a combobox's options are, so "jose" finds "José".
        let query = fold_text(&filter.value);
        if query.is_empty() {
            return true;
        }
        let Some(col_index) = columns.iter().position(|col| col.key == filter.column) else {
            return true;
        };
        let cell_text = row
            .row_cells()
            .get(col_index)
            .map_or("", SharedString::as_str);
        fold_text(cell_text).contains(&query)
    })
}

/// Updates `filters` with a new query for `column`, removing the entry when `value` is empty.
fn upsert_filter(
    filters: &[TableFilter],
    column: &SharedString,
    value: SharedString,
) -> Vec<TableFilter> {
    let mut next: Vec<TableFilter> = filters
        .iter()
        .filter(|filter| &filter.column != column)
        .cloned()
        .collect();
    if !value.is_empty() {
        next.push(TableFilter::new(column.clone(), value));
    }
    next
}

/// Toggles `item` in `list`, returning the updated list.
fn toggle_id(list: &[SharedString], item: &SharedString) -> Vec<SharedString> {
    if list.iter().any(|existing| existing == item) {
        list.iter()
            .filter(|existing| *existing != item)
            .cloned()
            .collect()
    } else {
        let mut next = list.to_vec();
        next.push(item.clone());
        next
    }
}

/// Groups row indices by their cell value in `group_col`, preserving first-seen group order.
fn group_rows<'a>(
    rows: &'a [TableRow],
    group_col: usize,
) -> Vec<(SharedString, Vec<(usize, &'a TableRow)>)> {
    let mut groups: Vec<(SharedString, Vec<(usize, &'a TableRow)>)> = Vec::new();
    // Where each group is among them: there may be as many as rows.
    let mut places: HashMap<SharedString, usize> = HashMap::new();
    for (row_index, row) in rows.iter().enumerate() {
        let key = row
            .row_cells()
            .get(group_col)
            .cloned()
            .unwrap_or_else(|| SharedString::from(""));
        let place = *places.entry(key).or_insert_with_key(|key| {
            groups.push((key.clone(), Vec::new()));
            groups.len() - 1
        });
        groups[place].1.push((row_index, row));
    }
    groups
}

/// Per-column filter input state kept across frames.
struct FilterInputHolder {
    input: Entity<InputState>,
    filters: Vec<TableFilter>,
    on_filters_change: Option<FiltersHandler>,
    _subscription: Subscription,
}

/// A cell that can be edited, by its row's id and its column's key.
type CellKey = (SharedString, SharedString);

/// Active inline cell editor state kept across frames.
#[derive(Default)]
struct EditingCell {
    active: Option<(CellKey, Entity<InputState>)>,
    on_cell_edit: Option<CellEditHandler>,
    subscription: Option<Subscription>,
    /// The focus of each cell that can be edited, which an edit gives back to its cell.
    handles: RefCell<HashMap<CellKey, FocusHandle>>,
}

impl EditingCell {
    /// Opens the field of `cell`, after the text of the one that is open is handed over.
    fn open(
        &mut self,
        cell: CellKey,
        text: SharedString,
        window: &mut Window,
        cx: &mut Context<Self>,
    ) {
        self.commit(window, cx);
        let input = cx.new(|cx| InputState::new(window, cx).default_value(text));
        self.subscription = Some(cx.subscribe_in(
            &input,
            window,
            |state: &mut Self, _, event: &InputEvent, window, cx| match event {
                InputEvent::PressEnter { .. } => {
                    state.give_back_focus(window, cx);
                    state.commit(window, cx);
                }
                InputEvent::Blur => state.commit(window, cx),
                InputEvent::Change | InputEvent::Focus => {}
            },
        ));
        input.update(cx, |input, cx| {
            // To go on from what the cell says.
            let end = input.value().len();
            input.set_selected_range(end..end, cx);
            input.focus(window, cx);
        });
        self.active = Some((cell, input));
        cx.notify();
    }

    /// Closes the field and hands its text to the app. With no field open it does nothing, so
    /// what closes a field and what follows from that hand it over once.
    fn commit(&mut self, window: &mut Window, cx: &mut Context<Self>) {
        let Some(((row_id, column), input)) = self.active.take() else {
            return;
        };
        self.subscription = None;
        cx.notify();
        if let Some(handler) = self.on_cell_edit.clone() {
            let value = input.read(cx).value();
            handler(&TableCellEdit::new(row_id, column, value), window, cx);
        }
    }

    /// Closes the field and leaves the cell as it was.
    fn cancel(&mut self, window: &mut Window, cx: &mut Context<Self>) {
        self.give_back_focus(window, cx);
        self.active = None;
        self.subscription = None;
        cx.notify();
    }

    fn give_back_focus(&self, window: &mut Window, cx: &mut Context<Self>) {
        if let Some((cell, _)) = &self.active {
            self.handle(cell, cx).focus(window, cx);
        }
    }

    fn handle(&self, cell: &CellKey, cx: &App) -> FocusHandle {
        let mut handles = self.handles.borrow_mut();
        if let Some(handle) = handles.get(cell) {
            return handle.clone();
        }
        let handle = cx.focus_handle().tab_index(0).tab_stop(true);
        handles.insert(cell.clone(), handle.clone());
        handle
    }

    /// Drops what was kept for rows that are gone, once there is more of it than cells.
    fn keep_only(&self, rows: &Rows, columns: usize) {
        let mut handles = self.handles.borrow_mut();
        if handles.len() > rows.len() * columns {
            let ids: HashSet<SharedString> = rows.ids().into_iter().collect();
            handles.retain(|(row, _), _| ids.contains(row));
        }
    }
}

/// What a row of the body is drawn with, whichever rows are drawn.
struct Body {
    id: ElementId,
    columns: Rc<[(usize, TableColumn)]>,
    sizes: Rc<[ColumnSize]>,
    /// The first column stays while the others scroll sideways.
    sticky_first_column: bool,
    /// The rows chosen, where rows can be: in the app's order, and to look one up.
    selection: Option<Selection>,
    /// The row at the foot of the table, where nothing comes after it.
    closing_row: Option<usize>,
    t: &'static tokens::Theme,
    c: &'static tokens::Colors,
    dir: Direction,
    expandable: bool,
    expanded_rows: Rc<[SharedString]>,
    /// The same, to find one at once.
    expanded: HashSet<SharedString>,
    on_expanded_rows_change: Option<ExpandedRowsHandler>,
    expand_row_label: SharedString,
    collapse_row_label: SharedString,
    editable: bool,
    edit_cell_label: SharedString,
    cancel_label: SharedString,
    /// Where any of the columns can be edited.
    editing: Option<Entity<EditingCell>>,
    render_cell: Option<RenderCell>,
    /// What a press on a row does, and the place of the column whose cells are its button.
    press: Option<(usize, RowPressHandler)>,
    /// Whether what is pressed now is a control in a row, and not the row. The app draws some of
    /// them, and none has to know of the row it is in.
    press_taken: Rc<Cell<bool>>,
}

/// What the check boxes of the rows are drawn with.
struct Selection {
    selected: Rc<[SharedString]>,
    chosen: HashSet<SharedString>,
    row_label: SharedString,
    on_change: Option<SelectedRowsHandler>,
}

impl Selection {
    /// The box of a row, named by what its first cell says.
    fn row(&self, table: &ElementId, row: &TableRow, t: &tokens::Theme) -> AnyElement {
        let name = row.row_cells().first().unwrap_or_else(|| row.row_id());
        let (selected, id) = (self.selected.clone(), row.row_id().clone());
        let on_change = self.on_change.clone();
        select_cell(t)
            .child(
                checkbox(
                    (table.clone(), format!("select-{}", row.row_id())),
                    self.chosen.contains(row.row_id()),
                )
                .accessibility_label(format!("{} {name}", self.row_label))
                .on_change(move |_, window, cx| {
                    if let Some(on_change) = &on_change {
                        on_change(&toggle_id(&selected, &id), window, cx);
                    }
                }),
            )
            .into_any_element()
    }
}

/// The room of a check box before a row's cells.
fn select_cell(t: &tokens::Theme) -> Div {
    div()
        .w(px(SELECT_WIDTH))
        .flex_shrink_0()
        .flex()
        .items_center()
        .justify_center()
        .py(px(t.space.s2))
}

/// How round a background is that meets the corners of the table from inside its border. What
/// the table holds is cut to its box and not to its corners, so it would show past them.
fn inner_radius(t: &tokens::Theme) -> Pixels {
    px((t.radius.lg - t.border.width_thin).max(0.0))
}

/// The box for all the rows while only some of them are chosen, which GPUI Component's check box
/// has no form for: filled as a checked one, with a dash.
fn some_selected(
    id: ElementId,
    name: SharedString,
    on_press: impl Fn(&mut Window, &mut App) + 'static,
    window: &mut Window,
    cx: &mut App,
) -> impl IntoElement {
    let t = theme(cx);
    let c = palette(cx);
    let focus = focus_handle(&id, window, cx);
    let focused = focus.is_focused(window);
    div()
        .id(id)
        .role(Role::CheckBox)
        .aria_toggled(accesskit::Toggled::Mixed)
        .aria_label(name)
        .track_focus(&focus.tab_index(0).tab_stop(true))
        .flex()
        .items_center()
        .justify_center()
        // As large as the check boxes of the rows, which GPUI Component sizes by its own scale.
        .size_4()
        .rounded(px(t.radius.sm.min(4.0)))
        .bg(color(c.button_primary_background))
        .text_color(color(c.button_primary_text))
        .cursor_pointer()
        .on_mouse_down(MouseButton::Left, |_, window, _| window.prevent_default())
        .on_click(move |_, window, cx| on_press(window, cx))
        .when(focused, |mark| mark.focus_ring_style(window, cx))
        .child(icon(tokens::Icon::Minus).icon_size(IconSize::Xs))
}

impl Body {
    /// How many cells are before the columns.
    fn controls(&self) -> usize {
        usize::from(self.expandable) + usize::from(self.selection.is_some())
    }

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
    fn row(
        &self,
        row_index: usize,
        row: &TableRow,
        edits: bool,
        window: &mut Window,
        cx: &mut App,
    ) -> AnyElement {
        let is_expanded = self.expandable && self.expanded.contains(row.row_id());
        let editing = self.editing.as_ref().filter(|_| edits);
        let press = self.press.as_ref().map(|(place, press)| {
            let (press, id) = (press.clone(), row.row_id().clone());
            // The button of the row is in the row, which would take the same click again.
            let press: PressThis = Rc::new(move |window, cx| {
                cx.stop_propagation();
                press(&id, window, cx);
            });
            (*place, press)
        });

        let mut cells: Vec<AnyElement> = Vec::with_capacity(self.columns.len() + self.controls());

        if self.expandable {
            let toggle_cell = if row.row_details().is_some() {
                let row_id = row.row_id().clone();
                let expanded_rows = self.expanded_rows.clone();
                let on_change = self.on_expanded_rows_change.clone();
                let toggle_label = if is_expanded {
                    self.collapse_row_label.clone()
                } else {
                    self.expand_row_label.clone()
                };
                let chevron = if is_expanded {
                    tokens::Icon::ChevronDown
                } else {
                    tokens::Icon::ChevronRight
                };
                div()
                    .w(px(EXPAND_WIDTH))
                    .flex_shrink_0()
                    .flex()
                    .items_center()
                    .justify_center()
                    .child(
                        div()
                            .id((self.id.clone(), format!("expand-{}", row.row_id())))
                            .role(Role::Button)
                            .aria_label(toggle_label)
                            .flex()
                            .items_center()
                            .justify_center()
                            .size(px(24.0))
                            .rounded(px(self.t.radius.sm))
                            .cursor_pointer()
                            .text_color(color(self.c.text_secondary))
                            .hover(|btn| btn.bg(color(self.c.control_hover)))
                            .when_some(on_change, |btn, handler| {
                                btn.on_click(move |_, window, cx| {
                                    cx.stop_propagation();
                                    let next = toggle_id(&expanded_rows, &row_id);
                                    handler(&next, window, cx);
                                })
                            })
                            .child(icon(chevron).icon_size(IconSize::Xs)),
                    )
            } else {
                div().w(px(EXPAND_WIDTH)).flex_shrink_0()
            };
            cells.push(toggle_cell.into_any_element());
        }
        if let Some(selection) = &self.selection {
            cells.push(selection.row(&self.id, row, self.t));
        }

        cells.extend(self.columns.iter().zip(self.sizes.iter()).enumerate().map(
            |(column_index, ((orig_index, column), &size))| {
                let text = row
                    .row_cells()
                    .get(*orig_index)
                    .cloned()
                    .unwrap_or_else(|| SharedString::from(""));
                let editing = editing.filter(|_| column.edits(self.editable));
                let key: CellKey = (row.row_id().clone(), column.key.clone());

                if let Some(entity) = editing
                    && let Some((open, input)) = &entity.read(cx).active
                    && *open == key
                {
                    let (escape_entity, commit_entity, cancel_entity) =
                        (entity.clone(), entity.clone(), entity.clone());
                    let field = input.clone();
                    return cell(self.t, self.dir, column.end, size)
                        .id((self.id.clone(), format!("{}-{}", row.row_id(), column.key)))
                        .role(Role::Cell)
                        .aria_row_index(row_index + 2)
                        .aria_column_index(column_index + 1)
                        .gap(px(self.t.space.s1))
                        // A press beside the field is no press on the row.
                        .on_click(|_, _, cx| cx.stop_propagation())
                        .capture_action({
                            let field = field.clone();
                            move |_: &Enter, window, cx| {
                                if composes(&field, window, cx) {
                                    cx.stop_propagation();
                                }
                            }
                        })
                        .capture_action(move |_: &Escape, window, cx| {
                            if composes(&field, window, cx) {
                                return;
                            }
                            // Only the edit ends, and not what the table is in.
                            cx.stop_propagation();
                            escape_entity.update(cx, |state, cx| state.cancel(window, cx));
                        })
                        // The field lets both keys go on once it has done with them.
                        .on_action(|_: &Enter, _, _| {})
                        .on_action(|_: &Escape, _, _| {})
                        .child(
                            div()
                                .flex_1()
                                .min_w_0()
                                .px(px(self.t.space.s1))
                                .py(px(self.t.space.s0_5))
                                .rounded(px(self.t.radius.sm))
                                .bg(color(self.c.background_surface))
                                .border(px(self.t.border.width_thin))
                                .border_color(color(self.c.accent_default))
                                .child(Input::new(input).appearance(false).aria_label(format!(
                                    "{}: {}",
                                    self.edit_cell_label, column.label
                                ))),
                        )
                        .child(
                            div()
                                .id((
                                    self.id.clone(),
                                    format!("commit-{}-{}", row.row_id(), column.key),
                                ))
                                .role(Role::Button)
                                .aria_label(self.edit_cell_label.clone())
                                .cursor_pointer()
                                .rounded(px(self.t.radius.sm))
                                .p(px(self.t.space.s0_5))
                                .text_color(color(self.c.accent_default))
                                .hover(|b| b.bg(color(self.c.control_hover)))
                                // The focus stays in the field, which hands over its text once it
                                // loses it.
                                .on_mouse_down(MouseButton::Left, |_, window, _| {
                                    window.prevent_default();
                                })
                                .on_click(move |_, window, cx| {
                                    commit_entity.update(cx, |state, cx| {
                                        state.give_back_focus(window, cx);
                                        state.commit(window, cx);
                                    });
                                })
                                .child(icon(tokens::Icon::Check).icon_size(IconSize::Xs)),
                        )
                        .child(
                            div()
                                .id((
                                    self.id.clone(),
                                    format!("cancel-{}-{}", row.row_id(), column.key),
                                ))
                                .role(Role::Button)
                                .aria_label(self.cancel_label.clone())
                                .cursor_pointer()
                                .rounded(px(self.t.radius.sm))
                                .p(px(self.t.space.s0_5))
                                .text_color(color(self.c.text_secondary))
                                .hover(|b| b.bg(color(self.c.control_hover)))
                                .on_mouse_down(MouseButton::Left, |_, window, _| {
                                    window.prevent_default();
                                })
                                .on_click(move |_, window, cx| {
                                    cancel_entity.update(cx, |state, cx| {
                                        state.cancel(window, cx);
                                    });
                                })
                                .child(icon(tokens::Icon::X).icon_size(IconSize::Xs)),
                        )
                        .into_any_element();
                }

                let cell_div = cell(self.t, self.dir, column.end, size)
                    .id((self.id.clone(), format!("{}-{}", row.row_id(), column.key)))
                    .role(Role::Cell)
                    .aria_row_index(row_index + 2)
                    .aria_column_index(column_index + 1);
                let pressed_by = press
                    .as_ref()
                    .filter(|(place, _)| *place == column_index)
                    .map(|(_, press)| press.clone());
                // What the app draws says itself what it is.
                let drawn = self.render_cell.as_ref().filter(|_| column.custom);
                let cell_div = if drawn.is_none() && pressed_by.is_none() {
                    cell_div.aria_label(text.clone()).aria_value(text.clone())
                } else {
                    cell_div
                };
                let content = match drawn {
                    Some(render) => {
                        let cell = TableCell {
                            row_id: row.row_id().clone(),
                            column: column.key.clone(),
                            value: text.clone(),
                        };
                        render(&cell, window, cx)
                    }
                    None => text.clone().into_any_element(),
                };
                if let Some(press) = pressed_by {
                    let id: ElementId = (self.id.clone(), format!("press-{}", row.row_id())).into();
                    let focus = focus_handle(&id, window, cx);
                    let focused = focus.is_focused(window);
                    return cell_div
                        .child(
                            div()
                                .id(id)
                                .role(Role::Button)
                                .aria_label(text)
                                .track_focus(&focus.tab_index(0).tab_stop(true))
                                .rounded(px(self.t.radius.sm))
                                .on_click(move |_, window, cx| press(window, cx))
                                .when(focused, |button| button.focus_ring_style(window, cx))
                                .child(content),
                        )
                        .into_any_element();
                }

                if let Some(entity) = editing {
                    let focus = entity.read(cx).handle(&key, cx);
                    let focused = focus.is_focused(window);
                    let (entity, initial) = (entity.clone(), text);
                    cell_div
                        .track_focus(&focus)
                        .cursor_pointer()
                        .rounded(px(self.t.radius.sm))
                        .hover(|c_div| c_div.bg(color(self.c.control_hover)))
                        .on_click(move |_, window, cx| {
                            cx.stop_propagation();
                            entity.update(cx, |state, cx| {
                                state.open(key.clone(), initial.clone(), window, cx);
                            });
                        })
                        .when(focused, |cell| cell.focus_ring_style(window, cx))
                        .child(content)
                        .into_any_element()
                } else {
                    cell_div.child(content).into_any_element()
                }
            },
        ));
        let main_row = self
            .divided()
            .id((self.id.clone(), row.row_id().clone()))
            .role(Role::Row)
            .when_some(press, |line, (_, press)| {
                let press_taken = self.press_taken.clone();
                let taken = press_taken.clone();
                let filled = color(self.c.table_header_background);
                line.cursor_pointer()
                    .when(self.closing_row == Some(row_index), |line| {
                        line.rounded_b(inner_radius(self.t))
                    })
                    .hover(|line| line.bg(filled))
                    .active(|line| line.bg(filled))
                    // A control takes the mouse going down for itself, to have the focus or to
                    // leave it where it is, before the row hears of it.
                    .on_mouse_down(MouseButton::Left, move |_, window, _| {
                        taken.set(window.default_prevented());
                    })
                    .on_click(move |event, window, cx| {
                        if !(matches!(event, ClickEvent::Mouse(_)) && press_taken.get()) {
                            press(window, cx);
                        }
                    })
            })
            .when_some(self.selection.as_ref(), |line, selection| {
                let chosen = selection.chosen.contains(row.row_id());
                line.aria_selected(chosen).when(chosen, |line| {
                    line.bg(color(self.c.table_header_background))
                        .when(self.closing_row == Some(row_index), |line| {
                            line.rounded_b(inner_radius(self.t))
                        })
                })
            })
            .child(columns_row(
                self.sticky_first_column,
                self.controls(),
                self.dir,
                cells,
            ));

        if is_expanded && let Some(details) = row.row_details() {
            div()
                .flex()
                .flex_col()
                .child(main_row)
                .child(
                    div()
                        .id((self.id.clone(), format!("details-{}", row.row_id())))
                        .w_full()
                        .ps_in(self.dir, px(EXPAND_WIDTH + self.t.space.s3))
                        .pe_in(self.dir, px(self.t.space.s3))
                        .py(px(self.t.space.s2))
                        .border_t(px(self.t.border.width_thin))
                        .border_color(color(self.c.table_border))
                        .bg(color(self.c.table_header_background))
                        .text_color(color(self.c.text_secondary))
                        .typography(self.t.typography.detail)
                        .child(details.clone()),
                )
                .into_any_element()
        } else {
            main_row.into_any_element()
        }
    }

    /// What a row of one line is high, which a row is taken to be until it has been drawn.
    fn row_height(&self) -> f32 {
        self.t.typography.body.line_height_px() + self.t.space.s2 * 2.0 + self.t.border.width_thin
    }
}

/// The end of a column's header, which the pointer drags and the arrow keys move.
fn resize_handle(
    table: &ElementId,
    column: &TableColumn,
    size: ColumnSize,
    name: &str,
    given: &Entity<GivenWidths>,
    window: &mut Window,
    cx: &mut App,
) -> impl IntoElement {
    let t = theme(cx);
    let c = palette(cx);
    let dir = direction(cx);
    let id: ElementId = (table.clone(), format!("resize-{}", column.key)).into();
    let focus = focus_handle(&id, window, cx);
    let focused = focus.is_focused(window);
    let (given, key) = (given.clone(), column.key.clone());
    let width = given
        .read(cx)
        .headers
        .borrow()
        .get(&key)
        .map_or_else(|| size.least(), |bounds| f32::from(bounds.size.width));
    div()
        .id(id)
        .role(Role::Splitter)
        .aria_orientation(accesskit::Orientation::Vertical)
        .aria_label(SharedString::from(name.to_owned()))
        .aria_numeric_value(f64::from(width.round()))
        .track_focus(&focus.tab_index(0).tab_stop(true))
        .absolute()
        .top_0()
        .bottom_0()
        .end_in(dir, px(0.0))
        .w(px(HANDLE_WIDTH))
        .cursor_col_resize()
        .hover(|handle| handle.bg(color(c.border_focus)))
        .when(focused, |handle| handle.bg(color(c.border_focus)))
        .rounded(px(t.radius.sm))
        .on_drag(
            ColumnDrag {
                table: table.clone(),
                column: column.key.clone(),
            },
            |drag, _, _, cx| cx.new(|_| drag.clone()),
        )
        .on_key_down(move |event: &KeyDownEvent, _, cx| {
            if event.keystroke.modifiers.modified() {
                return;
            }
            let by = match along_line_key(&event.keystroke.key, dir) {
                "left" => -KEY_STEP,
                "right" => KEY_STEP,
                _ => return,
            };
            given.update(cx, |given, cx| {
                given.widths.insert(key.clone(), size.held(width + by));
                cx.notify();
            });
            cx.stop_propagation();
        })
}

/// Moves the column of a grip to a place.
type StepTo = Rc<dyn Fn(usize, &mut Window, &mut App)>;

/// The grip of a column's header.
struct ColumnGrip<'a> {
    table: &'a ElementId,
    /// The columns shown, and the place of this one among them.
    columns: &'a Rc<[SharedString]>,
    at: usize,
    name: SharedString,
    held: bool,
    order: &'a Entity<ColumnOrder>,
    on_move: &'a MoveColumn,
}

impl ColumnGrip<'_> {
    /// What the pointer drags a column by. For the keyboard and for assistive technology it is a
    /// slider over the places of the columns.
    fn draw(self, window: &mut Window, cx: &mut App) -> AnyElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let Self {
            table,
            columns,
            at,
            name,
            held,
            order,
            on_move,
        } = self;
        let id: ElementId = (table.clone(), format!("move-{}", columns[at])).into();
        let focus = focus_handle(&id, window, cx);
        let focused = focus.is_focused(window);
        let last = columns.len() - 1;
        let [place, count] = [at + 1, columns.len()].map(|number| number as f64);
        let step: StepTo = {
            let (columns, order, on_move) = (columns.clone(), order.clone(), on_move.clone());
            Rc::new(move |to, window, cx| {
                if to == at {
                    return;
                }
                order.update(cx, |order, _| {
                    order.moved = Some(MovedColumn {
                        key: columns[at].clone(),
                        columns: columns.clone(),
                    });
                });
                on_move(at, to, window, cx);
            })
        };
        let (next, back) = ((at + 1).min(last), at.saturating_sub(1));
        div()
            .id(id)
            .role(Role::Slider)
            .aria_orientation(accesskit::Orientation::Horizontal)
            .aria_label(name)
            .aria_numeric_value(place)
            .aria_min_numeric_value(1.0)
            .aria_max_numeric_value(count)
            .aria_numeric_value_step(1.0)
            .on_a11y_action(accesskit::Action::Increment, {
                let step = step.clone();
                move |_, window, cx| step(next, window, cx)
            })
            .on_a11y_action(accesskit::Action::Decrement, {
                let step = step.clone();
                move |_, window, cx| step(back, window, cx)
            })
            .track_focus(&focus.tab_index(0).tab_stop(true))
            .flex()
            .flex_none()
            .items_center()
            .justify_center()
            .self_stretch()
            .w(px(t.space.s8))
            .min_h(px(t.pointer.target_min.max(t.space.s6)))
            .rounded(px(t.radius.sm))
            .hover(|grip| grip.text_color(color(c.table_header_text_hover)))
            .map(|grip| {
                if held {
                    grip.cursor_grabbing()
                } else {
                    grip.cursor_grab()
                }
            })
            // Inside the grip: around one at the edge of the table it would be cut off.
            .when(focused, |grip| {
                grip.border(px(t.focus.width))
                    .border_color(color(c.border_focus))
            })
            .on_key_down(move |event: &KeyDownEvent, window, cx| {
                if event.keystroke.modifiers.modified() {
                    return;
                }
                let to = match along_line_key(&event.keystroke.key, dir) {
                    "right" | "up" => next,
                    "left" | "down" => back,
                    "home" => 0,
                    "end" => last,
                    _ => return,
                };
                step(to, window, cx);
                cx.stop_propagation();
            })
            .on_mouse_down(MouseButton::Left, {
                let (columns, order) = (columns.clone(), order.clone());
                move |event: &MouseDownEvent, window, cx| {
                    window.prevent_default();
                    cx.stop_propagation();
                    // Before a dialog around the table, which Escape would close.
                    let escape = {
                        let order = order.downgrade();
                        cx.intercept_keystrokes(move |event, _, cx| {
                            if event.keystroke.key == "escape"
                                && let Some(order) = order.upgrade()
                                && order.read(cx).held.is_some()
                            {
                                order.update(cx, |order, cx| {
                                    order.held = None;
                                    cx.notify();
                                });
                                cx.stop_propagation();
                            }
                        })
                    };
                    order.update(cx, |order, cx| {
                        order.held = Some(HeldColumn {
                            columns: columns.clone(),
                            from: at,
                            pointer: event.position.x,
                            _escape: escape,
                        });
                        cx.notify();
                    });
                }
            })
            .child(icon(tokens::Icon::GripVertical).icon_size(IconSize::Xs))
            .into_any_element()
    }
}

/// Follows the pointer that holds a column, wherever it goes until its button is let go, and
/// scrolls the table while it is near one of its edges.
fn follow_column(
    order: &Entity<ColumnOrder>,
    headers: &HeaderBounds,
    scroll: &ScrollHandle,
    on_move: &MoveColumn,
    t: &tokens::Theme,
    dir: Direction,
) -> impl IntoElement {
    let (edge, fastest) = (px(t.space.s12), px(t.space.s3));
    let (scrolled, scroll) = (order.clone(), scroll.clone());
    let (order, headers, on_move) = (order.clone(), headers.clone(), on_move.clone());
    canvas(
        move |_, window, cx| {
            let Some(pointer) = scrolled.read(cx).held.as_ref().map(|held| held.pointer) else {
                return;
            };
            let (at, view) = (scroll.offset(), scroll.bounds());
            let by = edge_scroll(pointer, view.left()..view.right(), edge, fastest);
            let next = (at.x - by).clamp(-scroll.max_offset().x.max(px(0.0)), px(0.0));
            if next != at.x {
                scroll.set_offset(point(next, at.y));
                window.request_animation_frame();
            }
        },
        move |_, (), window, cx| {
            if order.read(cx).held.is_none() {
                return;
            }
            let moving = order.clone();
            window.on_mouse_event(move |event: &MouseMoveEvent, phase, _, cx| {
                if phase != DispatchPhase::Capture {
                    return;
                }
                moving.update(cx, |order, cx| {
                    if event.pressed_button != Some(MouseButton::Left) {
                        // It was let go where the window could not hear of it.
                        order.held = None;
                    } else if let Some(held) = &mut order.held {
                        held.pointer = event.position.x;
                    }
                    cx.notify();
                });
            });
            window.on_mouse_event(move |event: &MouseUpEvent, phase, window, cx| {
                if phase != DispatchPhase::Capture || event.button != MouseButton::Left {
                    return;
                }
                let dropped = order.update(cx, |order, cx| {
                    cx.notify();
                    order.held.take()
                });
                let Some(mut held) = dropped else {
                    return;
                };
                cx.stop_propagation();
                // The last move may not have been drawn.
                held.pointer = event.position.x;
                let to = held.place(&headers, dir);
                if to != held.from {
                    on_move(held.from, to, window, cx);
                }
            });
        },
    )
    .absolute()
    .inset_0()
}

static TABULAR_NUMS: std::sync::LazyLock<FontFeatures> =
    std::sync::LazyLock::new(|| FontFeatures(Arc::new(vec![("tnum".into(), 1)])));

/// The size of a cell that has a row to itself.
const WHOLE_ROW: ColumnSize = ColumnSize {
    weight: 1.0,
    min: 0.0,
    given: None,
};

/// How wide the column of the controls that expand a row is.
const EXPAND_WIDTH: f32 = 32.0;

/// How wide the column of the check boxes is.
const SELECT_WIDTH: f32 = 40.0;

/// The cells of a row, one after the other, the first column and the `controls` before it in view
/// while the others scroll when it is `sticky`.
fn columns_row(
    sticky: bool,
    controls: usize,
    dir: Direction,
    cells: Vec<AnyElement>,
) -> AnyElement {
    if sticky {
        let lead = (1 + controls).min(cells.len());
        pinned(PinEdge::Leading(dir), lead, cells).into_any_element()
    } else {
        div()
            .flex()
            .w_full()
            .flex_shrink_0()
            .flex_row_in(dir)
            .children(cells)
            .into_any_element()
    }
}

/// A cell's room: its column's share of the width, whatever its text. Laid out from the start of
/// `dir`, so a cell aligned to the end puts its text on the left right to left.
fn cell(t: &tokens::Theme, dir: Direction, end: bool, size: ColumnSize) -> Div {
    div()
        .flex()
        .flex_row_in(dir)
        .items_center()
        .when(end, |cell| {
            cell.justify_end().font_features(TABULAR_NUMS.clone())
        })
        .map(|cell| match size.given {
            Some(width) => cell.flex_none().w(px(width)),
            None => cell
                .flex_grow(size.weight)
                .flex_shrink(1.0)
                .flex_basis(px(0.0))
                .min_w(px(size.min)),
        })
        .px(px(t.space.s3))
        .py(px(t.space.s2))
}

#[derive(Default)]
struct CachedSizes {
    fingerprint: u64,
    sizes: Vec<ColumnSize>,
}

/// What a table keeps of its scroll: the handle, and for one right to left how far it could be
/// scrolled when it was last laid out.
type KeptScroll = (ScrollHandle, Rc<Cell<Pixels>>);

/// Tells whether the widths kept are those of these columns and rows in this style. It reads every text a
/// weight comes from, since an edit of any cell may change the longest word of its column. That
/// takes half the time of looking for the words in them again. An app with rows enough to feel
/// it keeps them in a [`TableData`](crate::TableData), which no frame reads whole.
fn given_sizes_fingerprint(
    columns: &[(usize, TableColumn)],
    rows: &[TableRow],
    styles: [&TextStyle; 2],
) -> u64 {
    use std::hash::{Hash as _, Hasher as _};
    let mut hasher = std::collections::hash_map::DefaultHasher::new();
    for style in styles {
        style.font().hash(&mut hasher);
        format!("{:?}", style.font_size).hash(&mut hasher);
    }
    columns.len().hash(&mut hasher);
    for (orig_idx, col) in columns {
        orig_idx.hash(&mut hasher);
        col.label.as_str().hash(&mut hasher);
        col.sortable.hash(&mut hasher);
        col.min_width.to_bits().hash(&mut hasher);
    }
    rows.len().hash(&mut hasher);
    for row in rows {
        for (orig_idx, _) in columns {
            // A cell a row leaves out measures as an empty one does.
            let text = row
                .row_cells()
                .get(*orig_idx)
                .map_or("", SharedString::as_str);
            text.hash(&mut hasher);
        }
    }
    hasher.finish()
}

impl RenderOnce for Table {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let dir = direction(cx);
        let c = palette(cx);
        let l = labels(cx);
        let sort = self.sort.as_ref();

        let order = window.use_keyed_state((self.id.clone(), "order"), cx, |_, _| {
            ColumnOrder::default()
        });
        let shown_order = self
            .column_order
            .clone()
            .unwrap_or_else(|| order.read(cx).own.clone());
        let visible_columns =
            visible_table_columns(&self.columns, &self.hidden_columns, &shown_order);

        // The styles the cells and the headers are drawn in, the app's own over the table's.
        let styles = [t.typography.body, t.typography.label].map(|typography| {
            let mut style = window.text_style();
            style.font_size = px(typography.size).into();
            style.font_weight = gpui_weight(typography.weight);
            style.refine(&self.style.text);
            style
        });
        let measure = |window: &Window| -> Vec<ColumnSize> {
            let [body, label] = &styles;
            let mins = column_mins(
                &visible_columns,
                &self.rows,
                self.reorderable_columns,
                t,
                &mut Ruler::new(window, body.clone()),
                &mut Ruler::new(window, label.clone()),
            );
            column_weights(&visible_columns, &self.rows, self.reorderable_columns)
                .into_iter()
                .zip(mins)
                .map(|(weight, min)| ColumnSize {
                    weight,
                    min,
                    given: None,
                })
                .collect()
        };
        let sizes = match &self.rows {
            Rows::Given(rows) => {
                let [body, label] = &styles;
                let fp = given_sizes_fingerprint(&visible_columns, rows, [body, label])
                    .wrapping_add(u64::from(self.reorderable_columns));
                let cache = window.use_keyed_state((self.id.clone(), "sizes"), cx, |_, _| {
                    CachedSizes::default()
                });
                let cached = cache.read(cx);
                if cached.fingerprint == fp && cached.sizes.len() == visible_columns.len() {
                    cached.sizes.clone()
                } else {
                    let computed = measure(window);
                    cache.update(cx, |entry, _| {
                        entry.fingerprint = fp;
                        entry.sizes.clone_from(&computed);
                    });
                    computed
                }
            }
            Rows::Kept(_) => measure(window),
        };
        let given = window.use_keyed_state((self.id.clone(), "widths"), cx, |_, _| {
            GivenWidths::default()
        });
        let mut sizes = sizes;
        if self.resizable_columns {
            let given = given.read(cx);
            for (size, (_, column)) in sizes.iter_mut().zip(&visible_columns) {
                let width = given.widths.get(&column.key);
                size.given = width.map(|width| size.held(*width));
            }
            // With no column left to share it, the last takes the room there is.
            if sizes.iter().all(|size| size.given.is_some())
                && let Some(last) = sizes.last_mut()
                && let Some(width) = last.given.take()
            {
                last.min = width;
            }
        }
        let controls = usize::from(self.expandable) + usize::from(self.selectable);
        let controls_width = if self.expandable { EXPAND_WIDTH } else { 0.0 }
            + if self.selectable { SELECT_WIDTH } else { 0.0 };
        let min_width = controls_width + sizes.iter().map(|size| size.least()).sum::<f32>();

        // The rows of the page shown, among those the filters let through.
        let active_filters = !self.filters.is_empty();
        let rows = match self.rows {
            Rows::Given(rows) if active_filters => Rows::Given(
                rows.into_iter()
                    .filter(|row| row_matches_filters(row, &self.columns, &self.filters))
                    .collect(),
            ),
            rows => rows,
        };
        let page_size = self.page_size.filter(|size| *size > 0);
        let own_page = window.use_keyed_state((self.id.clone(), "page"), cx, |_, _| 1_usize);
        let total = self.total_rows.unwrap_or(rows.len());
        let page_count = page_size.map_or(1, |size| total.div_ceil(size).max(1));
        let page = clamp_page(self.page.unwrap_or_else(|| *own_page.read(cx)), page_count);
        let rows = match (page_size, self.total_rows) {
            // The app gives the rows of a page alone where it says how many there are.
            (Some(size), None) => {
                let range = page_range(rows.len(), page, size);
                Rows::Given(match rows {
                    Rows::Given(rows) => rows[range].to_vec(),
                    Rows::Kept(rows) => {
                        rows.shown(range.end);
                        range.filter_map(|index| rows.row(index)).collect()
                    }
                })
            }
            _ => rows,
        };
        let footer = (page_count > 1).then(|| {
            let (controlled, on_change) = (self.page.is_some(), self.on_page_change.clone());
            div()
                .flex()
                .flex_row_in(dir)
                .flex_shrink_0()
                .justify_end()
                .px(px(t.space.s3))
                .py(px(t.space.s2))
                .border_t(px(t.border.width_thin))
                .border_color(color(c.table_border))
                .child(
                    Pagination::new((self.id.clone(), "pages"), page_count)
                        .value(page)
                        .on_change(move |page, window, cx| {
                            if !controlled {
                                own_page.update(cx, |own, cx| {
                                    *own = *page;
                                    cx.notify();
                                });
                            }
                            if let Some(on_change) = &on_change {
                                on_change(*page, window, cx);
                            }
                        }),
                )
        });

        let selection = self.selectable.then(|| Selection {
            chosen: self.selected_rows.iter().cloned().collect(),
            selected: self.selected_rows.into(),
            row_label: self.select_row_label.unwrap_or(l.select_row),
            on_change: self.on_selected_rows_change,
        });

        // Optional column visibility toggle toolbar.
        let column_toolbar = self.column_toggle.then(|| {
            let columns_label = self.columns_label.clone().unwrap_or(l.columns);
            let hidden_snapshot: Rc<[SharedString]> = Rc::from(self.hidden_columns.clone());
            let on_hidden = self.on_hidden_columns_change.clone();
            div()
                .id((self.id.clone(), "column-toggle"))
                .flex()
                .flex_row_in(dir)
                .flex_wrap()
                .items_center()
                .gap(px(t.space.s2))
                .px(px(t.space.s3))
                .py(px(t.space.s2))
                .border_b(px(t.border.width_thin))
                .border_color(color(c.table_border))
                .bg(color(c.table_header_background))
                .rounded_t(inner_radius(t))
                .child(
                    div()
                        .flex()
                        .flex_row_in(dir)
                        .items_center()
                        .gap(px(t.space.s1))
                        .text_color(color(c.text_secondary))
                        .typography(t.typography.label)
                        .child(icon(tokens::Icon::SlidersHorizontal).icon_size(IconSize::Xs))
                        .child(columns_label),
                )
                .children(
                    self.columns
                        .iter()
                        .filter(|col| col.hideable != Some(false))
                        .map(|col| {
                            let col_key = col.key.clone();
                            let is_hidden = hidden_snapshot.iter().any(|h| h == &col_key);
                            let hidden_ref = hidden_snapshot.clone();
                            let handler_ref = on_hidden.clone();
                            div()
                                .id((self.id.clone(), format!("col-toggle-{}", col.key)))
                                .role(Role::Button)
                                .aria_label(col.label.clone())
                                .flex()
                                .flex_row_in(dir)
                                .items_center()
                                .gap(px(t.space.s1))
                                .px(px(t.space.s2))
                                .py(px(t.space.s0_5))
                                .rounded(px(t.radius.sm))
                                .border(px(t.border.width_thin))
                                .border_color(color(if is_hidden {
                                    c.border_default
                                } else {
                                    c.accent_default
                                }))
                                .bg(color(if is_hidden {
                                    c.table_background
                                } else {
                                    c.accent_subtle
                                }))
                                .text_color(color(if is_hidden {
                                    c.text_secondary
                                } else {
                                    c.text_accent
                                }))
                                .typography(t.typography.detail)
                                .cursor_pointer()
                                .when_some(handler_ref, |btn, handler| {
                                    btn.on_click(move |_, window, cx| {
                                        let next = toggle_id(&hidden_ref, &col_key);
                                        handler(&next, window, cx);
                                    })
                                })
                                .when(!is_hidden, |btn| {
                                    btn.child(icon(tokens::Icon::Check).icon_size(IconSize::Xs))
                                })
                                .child(col.label.clone())
                        }),
                )
        });

        let mut headers = Vec::with_capacity(visible_columns.len() + controls);
        if self.expandable {
            headers.push(div().w(px(EXPAND_WIDTH)).flex_shrink_0().into_any_element());
        }
        if let Some(selection) = &selection {
            let rows = rows.ids();
            let chosen = rows
                .iter()
                .filter(|id| selection.chosen.contains(*id))
                .count();
            let name = self.select_all_label.unwrap_or(l.select_all);
            let (selected, on_change) = (selection.selected.clone(), selection.on_change.clone());
            let all = chosen > 0 && chosen == rows.len();
            let toggle = move |window: &mut Window, cx: &mut App| {
                if let Some(on_change) = &on_change {
                    on_change(&toggle_all(&selected, &rows), window, cx);
                }
            };
            let id: ElementId = (self.id.clone(), "select-all").into();
            headers.push(
                select_cell(t)
                    .child(if chosen > 0 && !all {
                        some_selected(id, name, toggle, window, cx).into_any_element()
                    } else {
                        checkbox(id, all)
                            .accessibility_label(name)
                            .on_change(move |_, window, cx| toggle(window, cx))
                            .into_any_element()
                    })
                    .into_any_element(),
            );
        }
        let resize_label = self.resize_column_label.unwrap_or(l.resize_column);
        let move_label = self.move_column_label.unwrap_or(l.move_column);
        let column_keys: Rc<[SharedString]> = visible_columns
            .iter()
            .map(|(_, column)| column.key.clone())
            .collect();
        let header_bounds = given.read(cx).headers.clone();
        // The place the held column is taken from, and the one it would go to.
        let held = order.update(cx, |order, _| {
            order
                .held
                .take_if(|held| !self.reorderable_columns || held.columns != column_keys);
            let held = order.held.as_ref()?;
            Some((held.from, held.place(&header_bounds, dir)))
        });
        let moved = order.update(cx, |order, _| {
            order.moved.take_if(|moved| moved.columns != column_keys)
        });
        let on_move: MoveColumn = {
            let (columns, hidden) = (self.columns.clone(), self.hidden_columns.clone());
            let own = self.column_order.is_none().then(|| order.clone());
            let on_change = self.on_column_order_change.clone();
            Rc::new(move |from, to, window, cx| {
                let next = move_table_column(&columns, &hidden, &shown_order, from, to);
                if let Some(order) = &own {
                    order.update(cx, |order, cx| {
                        order.own.clone_from(&next);
                        cx.notify();
                    });
                }
                if let Some(on_change) = &on_change {
                    on_change(&next, window, cx);
                }
            })
        };
        headers.extend(visible_columns.iter().zip(&sizes).enumerate().map(
            |(column_index, ((_, column), &size))| {
                let direction = sort
                    .filter(|sort| sort.column == column.key)
                    .map(|sort| sort.direction);
                let is_held = held.is_some_and(|(from, _)| from == column_index);
                let text = if direction.is_some() || is_held {
                    c.table_header_text_hover
                } else {
                    c.table_header_text
                };
                let mut header = cell(t, dir, column.end, size).text_color(color(text));
                let name = if column.sortable {
                    let id: ElementId = (self.id.clone(), column.key.clone()).into();
                    let focus = focus_handle(&id, window, cx);
                    let focused = focus.is_focused(window);
                    let next = TableSort::next(sort, &column.key);
                    let arrow = match direction {
                        Some(SortDirection::Ascending) => tokens::Icon::ArrowUp,
                        Some(SortDirection::Descending) => tokens::Icon::ArrowDown,
                        None => tokens::Icon::ArrowUpDown,
                    };
                    div()
                        .id(id)
                        .role(Role::Button)
                        .aria_label(column.label.clone())
                        .track_focus(&focus.tab_index(0).tab_stop(true))
                        .flex()
                        .items_center()
                        .min_w_0()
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
                        .child(icon(arrow).icon_size(IconSize::Xs))
                        .into_any_element()
                } else {
                    div()
                        .truncate()
                        .child(column.label.clone())
                        .into_any_element()
                };
                header = if self.reorderable_columns {
                    // The corners of the table that the header is in, from inside its border.
                    let corners = (
                        !self.column_toggle && column_index == 0 && controls == 0,
                        !self.column_toggle && column_index + 1 == visible_columns.len(),
                    );
                    let grip = ColumnGrip {
                        table: &self.id,
                        columns: &column_keys,
                        at: column_index,
                        name: format!("{move_label}: {}", column.label).into(),
                        held: is_held,
                        order: &order,
                        on_move: &on_move,
                    };
                    header
                        .relative()
                        // The grip is as high as the header, and starts where it does.
                        .py(px(0.0))
                        .ps_in(dir, px(0.0))
                        .when(is_held, |header| {
                            header
                                .bg(color(c.table_background))
                                .when(corners.0, |header| match dir {
                                    Direction::Ltr => header.rounded_tl(inner_radius(t)),
                                    Direction::Rtl => header.rounded_tr(inner_radius(t)),
                                })
                                .when(corners.1, |header| match dir {
                                    Direction::Ltr => header.rounded_tr(inner_radius(t)),
                                    Direction::Rtl => header.rounded_tl(inner_radius(t)),
                                })
                        })
                        .child(grip.draw(window, cx))
                        .child(
                            div()
                                .flex()
                                .flex_row_in(dir)
                                .min_w_0()
                                .py(px(t.space.s2))
                                .child(name),
                        )
                        .when_some(
                            held.filter(|(from, to)| *to == column_index && to != from),
                            |header, (from, to)| {
                                let before = to < from;
                                // Where the column goes once it is let go.
                                header.child(
                                    div()
                                        .absolute()
                                        .top(if before && corners.0 || !before && corners.1 {
                                            inner_radius(t)
                                        } else {
                                            px(0.0)
                                        })
                                        .bottom_0()
                                        .map(|line| {
                                            if before {
                                                line.start_in(dir, px(0.0))
                                            } else {
                                                line.end_in(dir, px(0.0))
                                            }
                                        })
                                        .w(px(t.border.width_thick))
                                        .bg(color(c.border_focus)),
                                )
                            },
                        )
                } else {
                    header.child(name)
                };
                if self.resizable_columns || self.reorderable_columns {
                    let headers = header_bounds.clone();
                    let key = column.key.clone();
                    header = header.on_prepaint(move |bounds, _, _| {
                        headers.borrow_mut().insert(key.clone(), bounds);
                    });
                }
                if self.resizable_columns {
                    header = header.relative().child(resize_handle(
                        &self.id,
                        column,
                        size,
                        &format!("{resize_label}: {}", column.label),
                        &given,
                        window,
                        cx,
                    ));
                }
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
            },
        ));

        // Optional per-column filter row.
        let has_filters = visible_columns
            .iter()
            .any(|(_, column)| column.filters(self.filterable));
        let filter_row = has_filters.then(|| {
            let filter_label = self.filter_column_label.clone().unwrap_or(l.filter_column);
            let mut filter_cells: Vec<AnyElement> =
                Vec::with_capacity(visible_columns.len() + controls);
            if self.expandable {
                filter_cells.push(div().w(px(EXPAND_WIDTH)).flex_shrink_0().into_any_element());
            }
            if self.selectable {
                filter_cells.push(select_cell(t).into_any_element());
            }
            for ((_, column), &size) in visible_columns.iter().zip(&sizes) {
                if column.filters(self.filterable) {
                    let col_key = column.key.clone();
                    let current_value = self
                        .filters
                        .iter()
                        .find(|f| f.column == col_key)
                        .map_or_else(|| SharedString::from(""), |f| f.value.clone());
                    let placeholder = format!("{filter_label}: {}", column.label);
                    let filters_now = self.filters.clone();
                    let on_filters = self.on_filters_change.clone();
                    let holder = window.use_keyed_state(
                        (self.id.clone(), format!("filter-{}", column.key)),
                        cx,
                        |window, cx| {
                            let input = cx.new(|cx| {
                                InputState::new(window, cx)
                                    .placeholder(placeholder.clone())
                                    .default_value(current_value.clone())
                            });
                            let sub_col = col_key.clone();
                            let subscription = cx.subscribe_in(
                                &input,
                                window,
                                move |state: &mut FilterInputHolder,
                                      input,
                                      event: &InputEvent,
                                      window,
                                      cx| {
                                    if matches!(event, InputEvent::Change) {
                                        let value = input.read(cx).value();
                                        let next = upsert_filter(&state.filters, &sub_col, value);
                                        state.filters.clone_from(&next);
                                        if let Some(handler) = state.on_filters_change.clone() {
                                            handler(&next, window, cx);
                                        }
                                    }
                                },
                            );
                            FilterInputHolder {
                                input,
                                filters: filters_now.clone(),
                                on_filters_change: on_filters.clone(),
                                _subscription: subscription,
                            }
                        },
                    );
                    holder.update(cx, |state, _| {
                        state.filters.clone_from(&self.filters);
                        state.on_filters_change.clone_from(&self.on_filters_change);
                    });
                    let input_entity = holder.read(cx).input.clone();
                    filter_cells.push(
                        cell(t, dir, false, size)
                            .child(
                                div()
                                    .w_full()
                                    .px(px(t.space.s2))
                                    .py(px(t.space.s0_5))
                                    .rounded(px(t.radius.sm))
                                    .bg(color(c.background_surface))
                                    .border(px(t.border.width_thin))
                                    .border_color(color(c.border_control))
                                    .child(
                                        Input::new(&input_entity).appearance(false).aria_label(
                                            format!("{filter_label}: {}", column.label),
                                        ),
                                    ),
                            )
                            .into_any_element(),
                    );
                } else {
                    filter_cells.push(cell(t, dir, false, size).into_any_element());
                }
            }
            div()
                .id((self.id.clone(), "filters"))
                .flex()
                .border_t(px(t.border.width_thin))
                .border_color(color(c.table_border))
                .bg(color(c.table_header_background))
                .child(columns_row(
                    self.sticky_first_column,
                    controls,
                    dir,
                    filter_cells,
                ))
        });

        let edits = visible_columns
            .iter()
            .any(|(_, column)| column.edits(self.editable));
        let editing = edits.then(|| {
            let entity = window.use_keyed_state((self.id.clone(), "editing"), cx, |_, _| {
                EditingCell::default()
            });
            entity.update(cx, |state, _| {
                state.on_cell_edit.clone_from(&self.on_cell_edit);
                state.keep_only(&rows, visible_columns.len());
            });
            entity
        });

        let column_count = visible_columns.len();
        let group_col_index = self
            .group_by
            .as_ref()
            .and_then(|key| self.columns.iter().position(|col| &col.key == key));

        let press_place = press_column(&visible_columns, self.editable);
        let press_taken = window
            .use_keyed_state((self.id.clone(), "press-taken"), cx, |_, _| {
                Rc::new(Cell::new(false))
            })
            .read(cx)
            .clone();
        let body = Rc::new(Body {
            id: self.id.clone(),
            columns: visible_columns.into(),
            sizes: sizes.into(),
            sticky_first_column: self.sticky_first_column,
            selection,
            closing_row: (footer.is_none() && group_col_index.is_none())
                .then(|| rows.len().checked_sub(1))
                .flatten(),
            t,
            c,
            dir,
            expandable: self.expandable,
            expanded: self.expanded_rows.iter().cloned().collect(),
            expanded_rows: Rc::from(self.expanded_rows),
            on_expanded_rows_change: self.on_expanded_rows_change,
            expand_row_label: self.expand_row_label.unwrap_or(l.expand_row),
            collapse_row_label: self.collapse_row_label.unwrap_or(l.collapse_row),
            editable: self.editable,
            edit_cell_label: self.edit_cell_label.unwrap_or(l.edit_cell),
            cancel_label: l.cancel,
            editing,
            render_cell: self.render_cell,
            press: self
                .on_row_press
                .zip(press_place)
                .map(|(press, place)| (place, press)),
            press_taken,
        });

        let can_virtualize =
            !self.expandable && group_col_index.is_none() && !edits && !active_filters;

        let (count, rows): (usize, Vec<AnyElement>) = match (&self.empty, rows) {
            (Some(empty), Rows::Given(ref given)) if given.is_empty() => (
                0,
                vec![
                    body.divided()
                        .id((self.id.clone(), "empty"))
                        .role(Role::Row)
                        .child(a11y_flags(
                            cell(t, dir, false, WHOLE_ROW)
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
            ),
            (Some(empty), Rows::Kept(ref kept)) if kept.is_empty() => (
                0,
                vec![
                    body.divided()
                        .id((self.id.clone(), "empty"))
                        .role(Role::Row)
                        .child(a11y_flags(
                            cell(t, dir, false, WHOLE_ROW)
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
            ),
            // A long table draws the rows in view: `virtual_rows` says why and how.
            (_, rows) if can_virtualize && rows.len() >= VIRTUAL_PARTS_ROWS_FROM => {
                let count = rows.len();
                let list = virtual_list((self.id.clone(), "rows"), window, cx);
                let kept = match &rows {
                    Rows::Given(_) => None,
                    Rows::Kept(rows) => Some(rows.clone()),
                };
                let draw = body.clone();
                let virtual_rows = VirtualRows::new(
                    &list,
                    count,
                    px(body.row_height()),
                    move |index, window, cx| {
                        match &rows {
                            Rows::Given(rows) => draw.row(index, &rows[index], false, window, cx),
                            Rows::Kept(rows) => rows.row(index).map_or_else(
                                // The rows changed since the table was laid out: the next frame
                                // draws those there are.
                                || div().into_any_element(),
                                |row| draw.row(index, &row, false, window, cx),
                            ),
                        }
                    },
                )
                .when_some(kept, |rows, kept| {
                    rows.on_drawn(move |drawn| kept.shown(drawn.end))
                });
                (count, vec![virtual_rows.into_any_element()])
            }
            (_, Rows::Given(given)) => {
                let filtered = given;
                if filtered.is_empty()
                    && let Some(empty) = &self.empty
                {
                    (
                        0,
                        vec![
                            body.divided()
                                .id((self.id.clone(), "empty"))
                                .role(Role::Row)
                                .child(a11y_flags(
                                    cell(t, dir, false, WHOLE_ROW)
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
                    )
                } else if let Some(group_col) = group_col_index {
                    let groups = group_rows(&filtered, group_col);
                    let mut out = Vec::with_capacity(filtered.len() + groups.len());
                    for (group_index, (group_val, members)) in groups.into_iter().enumerate() {
                        out.push(
                            body.divided()
                                .id((self.id.clone(), format!("group-{group_index}")))
                                .role(Role::Row)
                                .bg(color(c.table_header_background))
                                .px(px(t.space.s3))
                                .py(px(t.space.s1))
                                .typography(t.typography.label)
                                .text_color(color(c.text_secondary))
                                .child(format!("{group_val} ({})", members.len()))
                                .into_any_element(),
                        );
                        for (row_index, row) in members {
                            out.push(body.row(row_index, row, true, window, cx));
                        }
                    }
                    (filtered.len(), out)
                } else {
                    let elements = filtered
                        .iter()
                        .enumerate()
                        .map(|(row_index, row)| body.row(row_index, row, true, window, cx))
                        .collect();
                    (filtered.len(), elements)
                }
            }
            (_, Rows::Kept(rows)) => {
                let count = rows.len();
                rows.shown(count);
                let elements = (0..count)
                    .filter_map(|row_index| {
                        Some(body.row(row_index, &rows.row(row_index)?, true, window, cx))
                    })
                    .collect();
                (count, elements)
            }
        };

        let row_count = 1 + count.max(rows.len());
        let head = div()
            .flex()
            .flex_col()
            .w_full()
            .flex_shrink_0()
            .child(
                div()
                    .id((self.id.clone(), "headers"))
                    .flex()
                    .role(Role::Row)
                    .bg(color(c.table_header_background))
                    .when(!self.column_toggle, |line| line.rounded_t(inner_radius(t)))
                    .typography(t.typography.label)
                    .child(columns_row(
                        self.sticky_first_column,
                        controls,
                        dir,
                        headers,
                    )),
            )
            .when_some(filter_row, |head, row| head.child(row));
        let mut parts = Vec::with_capacity(1 + rows.len());
        parts.push(head.into_any_element());
        parts.extend(rows);
        // Without a header that stays, the parts only follow each other.
        let content = pinned(PinEdge::Top, usize::from(self.sticky_header), parts);

        let scroll = window.use_keyed_state((self.id.clone(), "scroll"), cx, |_, _| {
            KeptScroll::default()
        });
        let (handle, width) = scroll.read(cx).clone();
        let focus = focus_handle(&(self.id.clone(), "focus").into(), window, cx);
        // Only a table with more than it shows is a stop of the Tab key, where the arrow keys
        // scroll it. The ring is for the keyboard.
        let beyond = handle.max_offset();
        let scrolls = beyond.x > px(0.5) || beyond.y > px(0.5);
        let ring = focus.is_focused(window) && window.last_input_was_keyboard();
        let viewport = div()
            .id((self.id.clone(), "viewport"))
            .flex()
            .flex_col()
            .w_full()
            .min_h_0()
            .overflow_scroll()
            .track_scroll(&handle)
            .child(
                div()
                    .flex()
                    .flex_col()
                    .flex_shrink_0()
                    .w_full()
                    .min_w(px(min_width))
                    .child(content),
            );

        let mut table = div()
            .id(self.id.clone())
            .role(Role::Table)
            .aria_label(self.label)
            .aria_row_count(row_count)
            .aria_column_count(column_count)
            .track_focus(&focus.clone().tab_index(0).tab_stop(scrolls))
            .on_key_down(scroll_keys(
                focus,
                handle.clone(),
                (true, true),
                dir.is_rtl(),
                px(t.space.s10),
            ))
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
            .when(ring, |table| table.focus_ring_style(window, cx))
            .when(self.resizable_columns, |table| {
                let id = self.id.clone();
                table.on_drag_move(move |event: &DragMoveEvent<ColumnDrag>, _, cx| {
                    let drag = event.drag(cx).clone();
                    if drag.table != id {
                        return;
                    }
                    given.update(cx, |given, cx| {
                        let header = given.headers.borrow().get(&drag.column).copied();
                        if let Some(header) = header {
                            let width = dragged_width(header, event.event.position, dir);
                            given.widths.insert(drag.column, width);
                            cx.notify();
                        }
                    });
                })
            })
            .when_some(column_toolbar, |table, bar| table.child(bar))
            .child(
                // The frame does not scroll, and holds the scrollbars over what does.
                div()
                    .relative()
                    .flex()
                    .flex_col()
                    .w_full()
                    .min_h_0()
                    // Before what it scrolls, which is then where it is in the same frame.
                    .when(self.reorderable_columns, |frame| {
                        frame.child(follow_column(
                            &order,
                            &header_bounds,
                            &handle,
                            &on_move,
                            t,
                            dir,
                        ))
                    })
                    .child(scrolling(&handle, dir.is_rtl().then_some(width), viewport))
                    .when(scrolls, |frame| {
                        frame.scrollbar(&handle, ScrollbarAxis::Both)
                    }),
            );
        table = table.children(footer);
        if let Some(moved) = moved {
            let first = (self.sticky_first_column && moved.key != column_keys[0])
                .then(|| column_keys[0].clone());
            // After the headers, which are drawn where they are now.
            table = table.on_prepaint(move |_, window, _| {
                let headers = header_bounds.borrow();
                let Some(header) = headers.get(&moved.key) else {
                    return;
                };
                let mut view = handle.bounds().left()..handle.bounds().right();
                if let Some(first) = first.and_then(|first| headers.get(&first)) {
                    match dir {
                        Direction::Ltr => view.start = view.start.max(first.right()),
                        Direction::Rtl => view.end = view.end.min(first.left()),
                    }
                }
                let by = reveal(header.left()..header.right(), view);
                if by.abs() > px(0.5) {
                    let at = handle.offset();
                    let next = (at.x + by).clamp(-handle.max_offset().x.max(px(0.0)), px(0.0));
                    handle.set_offset(point(next, at.y));
                    window.request_animation_frame();
                }
            });
        }
        // The app's style, after the table's own.
        table.style().refine(&self.style);
        table
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn planets() -> [TableColumn; 3] {
        [
            TableColumn::new("name", "Name"),
            TableColumn::new("kind", "Kind"),
            TableColumn::new("moons", "Moons"),
        ]
    }

    fn keys(names: &[&'static str]) -> Vec<SharedString> {
        names.iter().copied().map(SharedString::from).collect()
    }

    #[test]
    fn the_columns_are_in_the_order_given_those_it_does_not_name_after_the_rest() {
        let shown = |order: &[&'static str], hidden: &[&'static str]| -> Vec<String> {
            visible_table_columns(&planets(), &keys(hidden), &keys(order))
                .into_iter()
                .map(|(index, column)| format!("{} {index}", column.key))
                .collect()
        };
        assert_eq!(shown(&[], &[]), ["name 0", "kind 1", "moons 2"]);
        assert_eq!(shown(&["moons"], &[]), ["moons 2", "name 0", "kind 1"]);
        assert_eq!(
            shown(&["moons", "gone", "kind"], &[]),
            ["moons 2", "kind 1", "name 0"]
        );
        assert_eq!(
            shown(&["moons", "kind", "name"], &["kind"]),
            ["moons 2", "name 0"]
        );
    }

    #[test]
    fn a_column_moves_among_the_visible_ones_and_a_hidden_one_keeps_its_place() {
        let moved = |order: &[&'static str], hidden: &[&'static str], from, to| {
            move_table_column(&planets(), &keys(hidden), &keys(order), from, to)
        };
        assert_eq!(moved(&[], &[], 0, 2), keys(&["kind", "moons", "name"]));
        assert_eq!(
            moved(&["moons"], &[], 0, 1),
            keys(&["name", "moons", "kind"])
        );
        assert_eq!(
            moved(&[], &["kind"], 0, 1),
            keys(&["moons", "kind", "name"])
        );
        assert_eq!(moved(&[], &[], 1, 1), keys(&["name", "kind", "moons"]));
    }

    #[test]
    fn a_column_is_let_go_after_those_whose_middle_the_pointer_is_past() {
        let headers =
            [(0.0, 100.0), (100.0, 40.0), (140.0, 200.0)].map(|(start, size)| HeaderSpan {
                start: px(start),
                size: px(size),
            });
        let from = |index, places: &[f32]| -> Vec<usize> {
            places
                .iter()
                .map(|&at| table_drop_place(&headers, index, px(at)))
                .collect()
        };
        assert_eq!(
            from(0, &[10.0, 119.0, 121.0, 239.0, 241.0, 999.0]),
            [0, 0, 1, 1, 2, 2]
        );
        assert_eq!(from(2, &[-5.0, 49.0, 51.0, 119.0, 300.0]), [0, 0, 1, 1, 2]);
    }

    #[test]
    fn the_columns_go_no_further_than_a_moved_header_needs() {
        let by = |start: f32, end: f32| reveal(px(start)..px(end), px(100.0)..px(400.0));
        assert_eq!(by(150.0, 250.0), px(0.0));
        assert_eq!(by(20.0, 120.0), px(80.0));
        assert_eq!(by(350.0, 450.0), px(-50.0));
        // One wider than the view is seen from its start.
        assert_eq!(by(150.0, 600.0), px(-50.0));
    }

    // behavior: Table.filtersWithoutAccents
    #[test]
    fn a_filter_finds_a_cell_without_its_accents() {
        let columns = [TableColumn::new("name", "Name")];
        let rows = [TableRow::new("1", ["José"]), TableRow::new("2", ["Müller"])];
        let found = |typed: &str| {
            let filters = [TableFilter::new("name", typed.to_owned())];
            rows.each_ref()
                .map(|row| row_matches_filters(row, &columns, &filters))
        };
        assert_eq!(found("jose"), [true, false]);
        assert_eq!(found("MULLER"), [false, true]);
        assert_eq!(found(" müller "), [false, true]);
        assert_eq!(found("zoe"), [false, false]);
    }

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

    #[test]
    fn filters_match_case_insensitively_across_columns() {
        let cols = [
            TableColumn::new("name", "Name").filterable(true),
            TableColumn::new("role", "Role").filterable(true),
        ];
        let rows = [
            TableRow::new("1", ["Ada Lovelace", "Engineer"]).details("First programmer"),
            TableRow::new("2", ["Grace Hopper", "Architect"]),
        ];
        let filters = [TableFilter::new("name", "ada")];
        assert!(row_matches_filters(&rows[0], &cols, &filters));
        assert!(!row_matches_filters(&rows[1], &cols, &filters));

        let updated = upsert_filter(&filters, &"name".into(), "".into());
        assert_eq!(updated, []);
    }

    #[test]
    fn the_box_for_all_rows_leaves_those_of_other_pages() {
        let ids = |ids: &[&'static str]| -> Vec<SharedString> {
            ids.iter().map(|id| (*id).into()).collect()
        };
        let shown = ids(&["3", "4"]);
        assert_eq!(toggle_all(&ids(&["1"]), &shown), ids(&["1", "3", "4"]));
        assert_eq!(toggle_all(&ids(&["4", "1"]), &shown), ids(&["4", "1", "3"]));
        assert_eq!(toggle_all(&ids(&["4", "1", "3"]), &shown), ids(&["1"]));
        assert_eq!(toggle_all(&ids(&["1"]), &[]), ids(&["1"]));
    }

    #[test]
    fn a_page_has_its_rows_and_the_last_what_is_left() {
        assert_eq!(page_range(25, 1, 10), 0..10);
        assert_eq!(page_range(25, 3, 10), 20..25);
        assert_eq!(page_range(0, 1, 10), 0..0);
    }

    #[test]
    fn a_column_is_dragged_no_narrower_than_its_words() {
        let size = ColumnSize {
            weight: 10.0,
            min: 110.0,
            given: None,
        };
        assert_eq!(size.held(20.0), 110.0);
        assert_eq!(size.held(200.4), 200.0);
        assert_eq!(size.held(9000.0), MAX_COLUMN);
        let short = ColumnSize { min: 40.0, ..size };
        assert_eq!(short.held(20.0), MIN_COLUMN);
    }

    #[test]
    fn group_rows_preserves_first_seen_group_order() {
        let rows = vec![
            TableRow::new("1", ["Ada", "Core"]),
            TableRow::new("2", ["Grace", "Platform"]),
            TableRow::new("3", ["Alan", "Core"]),
        ];
        let groups = group_rows(&rows, 1);
        assert_eq!(groups.len(), 2);
        assert_eq!(groups[0].0.as_ref(), "Core");
        assert_eq!(groups[0].1.len(), 2);
        assert_eq!(groups[1].0.as_ref(), "Platform");
        assert_eq!(groups[1].1.len(), 1);
        // Each row with its place among all of them.
        let places = |group: usize| groups[group].1.iter().map(|(place, _)| *place);
        assert!(places(0).eq([0, 2]) && places(1).eq([1]));
    }

    #[test]
    fn an_edit_of_any_cell_or_header_measures_the_columns_again() {
        let columns = |label: &'static str| {
            [
                (0, TableColumn::new("name", label)),
                (2, TableColumn::new("team", "Team")),
            ]
        };
        let rows = |name: &'static str, team: &'static str| {
            [
                TableRow::new("1", ["Ada", "hidden", "Core"]),
                TableRow::new("2", [name, "hidden", team]),
                TableRow::new("3", ["Alan", "hidden", "Core"]),
            ]
        };
        let styles = [&TextStyle::default(), &TextStyle::default()];
        let kept = given_sizes_fingerprint(&columns("Name"), &rows("Grace", "Platform"), styles);
        // The same data, made again as each frame makes it, keeps the weights.
        assert_eq!(
            given_sizes_fingerprint(&columns("Name"), &rows("Grace", "Platform"), styles),
            kept
        );
        for (label, name, team) in [
            ("Name", "Wolfeschlegelsteinhausen", "Platform"),
            ("Name", "Grace", "Infrastructure"),
            // As many bytes as "Name", and half as many characters.
            ("éé", "Grace", "Platform"),
        ] {
            assert_ne!(
                given_sizes_fingerprint(&columns(label), &rows(name, team), styles),
                kept,
                "{label} {name} {team}"
            );
        }
    }

    #[test]
    fn the_button_of_a_row_is_where_the_table_has_none_of_its_own() {
        let text = || (0, TableColumn::new("name", "Service"));
        let drawn = || (1, TableColumn::new("state", "State").custom());
        assert_eq!(press_column(&[text(), drawn()], false), Some(0));
        assert_eq!(press_column(&[drawn(), text()], false), Some(1));
        assert_eq!(press_column(&[text(), drawn()], true), Some(1));
        assert_eq!(press_column(&[text()], true), None);
    }
}
