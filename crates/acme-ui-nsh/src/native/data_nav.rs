use nsh_core::prelude::*;

use super::{
    DescriptionItem, DescriptionListLayout, IconName, SidebarSection, SplitterOrientation,
    StepItem, StepsLayout, TableCell, TableCellEdit, TableColumn, TableFilter, TableRow, TableSort,
    TimelineItem, TreeNode, controlled, rendered,
};
use crate::components::data_nav as c;

/// A step of a [`Breadcrumb`]'s trail.
#[derive(Debug, Clone, Default, PartialEq, Eq, JsObject)]
pub struct BreadcrumbItem {
    /// What it is called.
    pub label: SharedString,
    /// What `onPress` reports when it is pressed. A step without one is text: the page the
    /// trail ends on.
    pub value: Option<SharedString>,
}

/// The props of [`Breadcrumb`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct BreadcrumbProps {
    /// Its steps, the current page last.
    #[prop(default)]
    pub items: Prop<Vec<BreadcrumbItem>>,
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
}

/// The events of a [`Breadcrumb`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum BreadcrumbEvent {
    /// A step was pressed: its `value`.
    Press(SharedString),
}

/// The trail of pages that leads to the current one.
#[component]
pub fn Breadcrumb(props: BreadcrumbProps, cx: Scope<BreadcrumbEvent>) -> impl IntoElement {
    dynamic(move || {
        let items = props.items.get().into_iter().map(|item| {
            let step = c::BreadcrumbItem::new(item.label);
            match item.value {
                Some(value) => {
                    step.on_press(move || cx.emit(BreadcrumbEvent::Press(value.clone())))
                }
                None => step,
            }
        });
        let mut it = c::Breadcrumb::new(items);
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        it.into_element()
    })
}

/// The props of [`Pagination`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct PaginationProps {
    /// How many pages there are.
    #[prop(default)]
    pub count: Prop<usize>,
    /// The page shown. The app keeps it: `onChange` reports the next one.
    pub value: Prop<Option<usize>>,
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// What a screen reader calls the action to the previous one.
    pub previous_label: Prop<Option<SharedString>>,
    /// What a screen reader calls the action to the next one.
    pub next_label: Prop<Option<SharedString>>,
}

/// The events of a [`Pagination`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum PaginationEvent {
    /// The user changed its value: the next one.
    Change(usize),
}

/// Moves through a list split into pages: a step back, the first and the last pages, the page shown, and a step on. For results or records that come a page at a time; a list that grows as it scrolls needs none.
#[component]
pub fn Pagination(props: PaginationProps, cx: Scope<PaginationEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::Pagination::new(props.count.get());
        if let Some(value) = props.value.get() {
            it = it.value(value);
        }
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = props.previous_label.get() {
            it = it.previous_label(value);
        }
        if let Some(value) = props.next_label.get() {
            it = it.next_label(value);
        }
        it = it.on_change(move |value| cx.emit(PaginationEvent::Change(value)));
        it.into_element()
    })
}

/// The props of [`Sidebar`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct SidebarProps {
    /// Its groups of places.
    #[prop(default)]
    pub sections: Prop<Vec<SidebarSection>>,
    /// The current place. The app keeps it: `onChange` reports the next one.
    pub value: Prop<Option<SharedString>>,
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// What sits over its places.
    pub header: Prop<Option<Slot>>,
    /// What sits under its places.
    pub footer: Prop<Option<Slot>>,
    /// Only the icons of its places show.
    pub collapsed: Prop<Option<bool>>,
}

/// The events of a [`Sidebar`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum SidebarEvent {
    /// The user changed its value: the next one.
    Change(SharedString),
}

/// The top-level places of an app beside its content, where a window, a tablet or an unfolded screen has the room. A phone has a `TabBar` instead, or the sidebar in the drawer of its `AppShell`. Collapsed, it shows icons only.
#[component]
pub fn Sidebar(props: SidebarProps, cx: Scope<SidebarEvent>) -> impl IntoElement {
    let held_value = controlled(props.value);
    dynamic(move || {
        let mut it = c::Sidebar::new(props.sections.get().into_iter().map(Into::into));
        if let Some(value) = held_value.get() {
            it = it.value(value);
        }
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = props.header.get() {
            it = it.header(value.element());
        }
        if let Some(value) = props.footer.get() {
            it = it.footer(value.element());
        }
        if let Some(value) = props.collapsed.get() {
            it = it.collapsed(value);
        }
        it = it.on_change(move |value| {
            held_value.said(Some(value.clone()));
            cx.emit(SidebarEvent::Change(value));
        });
        it.into_element()
    })
}

/// A panel of a [`Splitter`]. `renderPanel` draws what it holds.
#[derive(Debug, Clone, Default, PartialEq, JsObject)]
pub struct SplitterPanel {
    /// The least room it keeps, in points.
    pub min_size: Option<f32>,
}

/// The props of [`Splitter`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct SplitterProps {
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// Its panels.
    #[prop(default)]
    pub panels: Prop<Vec<SplitterPanel>>,
    /// Draws what the panel at this place holds, counted from 0.
    pub render_panel: Prop<Option<Renderer<usize>>>,
    /// The share of the room each panel takes. The app keeps them.
    pub sizes: Prop<Option<Vec<f32>>>,
    /// Whether the panels sit side by side or one over the other.
    pub orientation: Prop<Option<SplitterOrientation>>,
}

/// The events of a [`Splitter`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum SplitterEvent {
    /// The user dragged a handle: the next sizes.
    SizesChange(Vec<f32>),
}

/// Panels side by side or stacked, with a handle between two that gives one the other's room.
#[component]
pub fn Splitter(props: SplitterProps, cx: Scope<SplitterEvent>) -> impl IntoElement {
    let held_sizes = controlled(props.sizes);
    dynamic(move || {
        let render = props.render_panel.get();
        let panels = props
            .panels
            .get()
            .into_iter()
            .enumerate()
            .map(|(index, panel)| {
                let made =
                    c::SplitterPanel::new(rendered(render.as_ref(), index.to_string(), index));
                match panel.min_size {
                    Some(min_size) => made.min_size(min_size),
                    None => made,
                }
            });
        let mut it = c::Splitter::new(panels);
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = held_sizes.get() {
            it = it.sizes(value);
        }
        if let Some(value) = props.orientation.get() {
            it = it.orientation(value);
        }
        it = it.on_sizes_change(move |value| {
            held_sizes.said(Some(value.clone()));
            cx.emit(SplitterEvent::SizesChange(value));
        });
        it.into_element()
    })
}

/// The props of [`Steps`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct StepsProps {
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// Its steps.
    #[prop(default)]
    pub steps: Prop<Vec<StepItem>>,
    /// The step under way.
    pub value: Prop<Option<usize>>,
    /// The direction it is laid out in.
    pub layout: Prop<Option<StepsLayout>>,
    /// What a screen reader calls a step that is done.
    pub completed_label: Prop<Option<SharedString>>,
}

/// The events of a [`Steps`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum StepsEvent {
    /// The user changed its value: the next one.
    Change(usize),
}

/// An ordered flow with an explicit current step, completion and per-step errors. Optional navigation requests a change; the app owns validation and progression.
#[component]
pub fn Steps(props: StepsProps, cx: Scope<StepsEvent>) -> impl IntoElement {
    let held_value = controlled(props.value);
    dynamic(move || {
        let mut it = c::Steps::new(props.steps.get());
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = held_value.get() {
            it = it.value(value);
        }
        if let Some(value) = props.layout.get() {
            it = it.layout(value);
        }
        if let Some(value) = props.completed_label.get() {
            it = it.completed_label(value);
        }
        it = it.on_change(move |value| {
            held_value.said(Some(value));
            cx.emit(StepsEvent::Change(value));
        });
        it.into_element()
    })
}

/// The props of [`Table`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct TableProps {
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// Its columns.
    #[prop(default)]
    pub columns: Prop<Vec<TableColumn>>,
    /// Its rows.
    #[prop(default)]
    pub rows: Prop<Vec<TableRow>>,
    /// The column it is sorted by, and which way. The app sorts the rows.
    pub sort: Prop<Option<TableSort>>,
    /// What it says while there is nothing to list.
    pub empty: Prop<Option<SharedString>>,
    /// The header stays in place while the rows scroll.
    pub sticky_header: Prop<Option<bool>>,
    /// The first column stays in place while the others scroll.
    pub sticky_first_column: Prop<Option<bool>>,
    /// A column's width can be dragged.
    pub resizable_columns: Prop<Option<bool>>,
    /// What a screen reader calls a column's resize handle.
    pub resize_column_label: Prop<Option<SharedString>>,
    /// Its rows can be chosen, each by a box at its start.
    pub selectable: Prop<Option<bool>>,
    /// The ids of the chosen rows.
    pub selected_rows: Prop<Option<Vec<SharedString>>>,
    /// What a screen reader calls the box that chooses every row.
    pub select_all_label: Prop<Option<SharedString>>,
    /// What a screen reader calls the box that chooses a row.
    pub select_row_label: Prop<Option<SharedString>>,
    /// The page of rows shown.
    pub page: Prop<Option<usize>>,
    /// How many rows a page holds.
    pub page_size: Prop<Option<usize>>,
    /// How many rows there are over every page.
    pub total_rows: Prop<Option<usize>>,
    /// Rows with details can be expanded to show a secondary detail panel.
    pub expandable: Prop<Option<bool>>,
    /// The ids of the currently expanded rows.
    pub expanded_rows: Prop<Option<Vec<SharedString>>>,
    /// What a screen reader calls the button that expands a row.
    pub expand_row_label: Prop<Option<SharedString>>,
    /// What a screen reader calls the button that collapses an expanded row.
    pub collapse_row_label: Prop<Option<SharedString>>,
    /// Puts a filter over every column that does not say otherwise itself.
    pub filterable: Prop<Option<bool>>,
    /// The active per-column filter queries.
    pub filters: Prop<Option<Vec<TableFilter>>>,
    /// What a screen reader calls a column's filter input.
    pub filter_column_label: Prop<Option<SharedString>>,
    /// Shows a toolbar to toggle columns on and off, but for those with `hideable: false`.
    pub column_toggle: Prop<Option<bool>>,
    /// Keys of columns currently hidden from view.
    pub hidden_columns: Prop<Option<Vec<SharedString>>>,
    /// Label for the column visibility toggle control.
    pub columns_label: Prop<Option<SharedString>>,
    /// Puts a grip in each header that moves its column among the others: it is dragged, or moved
    /// with the arrow keys.
    pub reorderable_columns: Prop<Option<bool>>,
    /// The ids of the columns, in the order they are shown. One that it does not name comes after
    /// those it does. The cells of a row stay in the order of `columns`.
    pub column_order: Prop<Option<Vec<SharedString>>>,
    /// What a screen reader calls a column's grip.
    pub move_column_label: Prop<Option<SharedString>>,
    /// Column key used to group rows under shared group headers.
    pub group_by: Prop<Option<SharedString>>,
    /// Lets a person edit the cells of every column that does not say otherwise itself.
    pub editable: Prop<Option<bool>>,
    /// What a screen reader calls an inline cell editor.
    pub edit_cell_label: Prop<Option<SharedString>>,
    /// Draws the cells of each column that is `custom`. It may hold controls: a press on one does
    /// not press the row.
    pub render_cell: Prop<Option<Renderer<TableCell>>>,
    /// Makes each row one to press, which `onRowPress` reports, unless the table edits every
    /// column.
    pub pressable_rows: Prop<Option<bool>>,
}

/// The events of a [`Table`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum TableEvent {
    /// The user pressed a column's header: the next sort.
    SortChange(Option<TableSort>),
    /// The user chose or let go of rows: the ids of the chosen ones.
    SelectedRowsChange(Vec<SharedString>),
    /// The user went to another page.
    PageChange(usize),
    /// The user expanded or collapsed a row: the ids of the expanded rows.
    ExpandedRowsChange(Vec<SharedString>),
    /// The user changed a column filter: the active filters.
    FiltersChange(Vec<TableFilter>),
    /// The user toggled column visibility: the keys of the hidden columns.
    HiddenColumnsChange(Vec<SharedString>),
    /// The user moved a column: the ids of all columns in their new order.
    ColumnOrderChange(Vec<SharedString>),
    /// The user committed an inline edit on a cell.
    CellEdit(TableCellEdit),
    /// The user pressed a row of a table with `pressableRows`: its id.
    RowPress(SharedString),
}

/// Rows of data under a row of column headers, to read and compare across. A column can be sortable: its header is then a button that asks the app to sort the rows by it, ascending first and then the other way, and shows which column the rows are sorted by and in which order. The table shows the rows in the order the app gives them.
#[component]
pub fn Table(props: TableProps, cx: Scope<TableEvent>) -> impl IntoElement {
    let held_sort = controlled(props.sort);
    let held_selected_rows = controlled(props.selected_rows);
    let held_expanded_rows = controlled(props.expanded_rows);
    let held_filters = controlled(props.filters);
    let held_hidden_columns = controlled(props.hidden_columns);
    let held_column_order = controlled(props.column_order);
    // An edit the app takes changes the rows, while the next cell is open already.
    let kept = c::TableKept::new();
    dynamic(move || {
        let mut it = c::Table::new(props.columns.get(), props.rows.get());
        it.kept = Some(kept);
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = held_sort.get() {
            it = it.sort(Some(value));
        }
        if let Some(value) = props.empty.get() {
            it = it.empty(value);
        }
        if let Some(value) = props.sticky_header.get() {
            it = it.sticky_header(value);
        }
        if let Some(value) = props.sticky_first_column.get() {
            it = it.sticky_first_column(value);
        }
        if let Some(value) = props.resizable_columns.get() {
            it = it.resizable_columns(value);
        }
        if let Some(value) = props.resize_column_label.get() {
            it = it.resize_column_label(value);
        }
        if let Some(value) = props.selectable.get() {
            it = it.selectable(value);
        }
        if let Some(value) = held_selected_rows.get() {
            it = it.selected_rows(value);
        }
        if let Some(value) = props.select_all_label.get() {
            it = it.select_all_label(value);
        }
        if let Some(value) = props.select_row_label.get() {
            it = it.select_row_label(value);
        }
        if let Some(value) = props.page.get() {
            it = it.page(value);
        }
        if let Some(value) = props.page_size.get() {
            it = it.page_size(value);
        }
        if let Some(value) = props.total_rows.get() {
            it = it.total_rows(value);
        }
        if let Some(value) = props.expandable.get() {
            it = it.expandable(value);
        }
        if let Some(value) = held_expanded_rows.get() {
            it = it.expanded_rows(value);
        }
        if let Some(value) = props.expand_row_label.get() {
            it = it.expand_row_label(value);
        }
        if let Some(value) = props.collapse_row_label.get() {
            it = it.collapse_row_label(value);
        }
        if let Some(value) = props.filterable.get() {
            it = it.filterable(value);
        }
        if let Some(value) = held_filters.get() {
            it = it.filters(value);
        }
        if let Some(value) = props.filter_column_label.get() {
            it = it.filter_column_label(value);
        }
        if let Some(value) = props.column_toggle.get() {
            it = it.column_toggle(value);
        }
        if let Some(value) = held_hidden_columns.get() {
            it = it.hidden_columns(value);
        }
        if let Some(value) = props.columns_label.get() {
            it = it.columns_label(value);
        }
        if let Some(value) = props.reorderable_columns.get() {
            it = it.reorderable_columns(value);
        }
        if let Some(value) = held_column_order.get() {
            it = it.column_order(value);
        }
        if let Some(value) = props.move_column_label.get() {
            it = it.move_column_label(value);
        }
        if let Some(value) = props.group_by.get() {
            it = it.group_by(value);
        }
        if let Some(value) = props.editable.get() {
            it = it.editable(value);
        }
        if let Some(value) = props.edit_cell_label.get() {
            it = it.edit_cell_label(value);
        }
        it = it.on_sort_change(move |value| {
            held_sort.said(value.clone());
            cx.emit(TableEvent::SortChange(value));
        });
        it = it.on_selected_rows_change(move |value| {
            held_selected_rows.said(Some(value.clone()));
            cx.emit(TableEvent::SelectedRowsChange(value));
        });
        it = it.on_page_change(move |value| cx.emit(TableEvent::PageChange(value)));
        it = it.on_expanded_rows_change(move |value| {
            held_expanded_rows.said(Some(value.clone()));
            cx.emit(TableEvent::ExpandedRowsChange(value));
        });
        it = it.on_filters_change(move |value| {
            held_filters.said(Some(value.clone()));
            cx.emit(TableEvent::FiltersChange(value));
        });
        it = it.on_hidden_columns_change(move |value| {
            held_hidden_columns.said(Some(value.clone()));
            cx.emit(TableEvent::HiddenColumnsChange(value));
        });
        it = it.on_column_order_change(move |value| {
            held_column_order.said(Some(value.clone()));
            cx.emit(TableEvent::ColumnOrderChange(value));
        });
        it = it.on_cell_edit(move |value| cx.emit(TableEvent::CellEdit(value)));
        if props.pressable_rows.get() == Some(true) {
            it = it.on_row_press(move |id| cx.emit(TableEvent::RowPress(id)));
        }
        if props.render_cell.get().is_some() {
            it = it.render_cell(move |cell| {
                let key = format!("{}/{}", cell.row_id, cell.column);
                rendered(props.render_cell.get().as_ref(), key, cell)
            });
        }
        it.into_element()
    })
}

/// A tab of [`Tabs`]. `renderItem` draws what it shows.
#[derive(Debug, Clone, Default, PartialEq, Eq, JsObject)]
pub struct TabItem {
    /// Names the tab in `value`.
    pub value: SharedString,
    /// What it is called.
    pub label: SharedString,
    /// Its icon, before the label.
    pub icon: Option<IconName>,
    /// It cannot be chosen.
    #[prop(default)]
    pub disabled: bool,
}

/// The props of [`Tabs`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct TabsProps {
    /// Its tabs.
    #[prop(default)]
    pub items: Prop<Vec<TabItem>>,
    /// Draws what the tab of this `value` shows, while it is the chosen one.
    pub render_item: Prop<Option<Renderer<SharedString>>>,
    /// The chosen tab. The app keeps it: `onChange` reports the next one.
    pub value: Prop<Option<SharedString>>,
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// It takes the whole width it is given.
    pub full_width: Prop<Option<bool>>,
}

/// The events of [`Tabs`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum TabsEvent {
    /// The user changed its value: the next one.
    Change(SharedString),
}

/// A row of tabs over the content of the chosen one.
#[component]
pub fn Tabs(props: TabsProps, cx: Scope<TabsEvent>) -> impl IntoElement {
    let held_value = controlled(props.value);
    dynamic(move || {
        let render = props.render_item.get();
        let items = props.items.get().into_iter().map(|item| {
            let content = rendered(render.as_ref(), item.value.clone(), item.value.clone());
            let mut tab = c::TabItem::new(item.value, item.label, content).disabled(item.disabled);
            if let Some(icon) = item.icon {
                tab = tab.icon(icon.0);
            }
            tab
        });
        let mut it = c::Tabs::new(items);
        if let Some(value) = held_value.get() {
            it = it.value(value);
        }
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = props.full_width.get() {
            it = it.full_width(value);
        }
        it = it.on_change(move |value| {
            held_value.said(Some(value.clone()));
            cx.emit(TabsEvent::Change(value));
        });
        it.into_element()
    })
}

/// The props of [`TreeView`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct TreeViewProps {
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// Its rows, each with the rows under it.
    #[prop(default)]
    pub nodes: Prop<Vec<TreeNode>>,
    /// The ids of the open rows. The app keeps them.
    pub expanded: Prop<Option<Vec<SharedString>>>,
    /// The ids of the chosen rows. The app keeps them.
    pub selected: Prop<Option<Vec<SharedString>>>,
    /// More than one row can be chosen.
    pub multiple: Prop<Option<bool>>,
}

/// The events of a [`TreeView`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum TreeViewEvent {
    /// The user opened or closed a row: the ids of the open ones.
    ExpandedChange(Vec<SharedString>),
    /// The user chose a row: the ids of the chosen ones.
    SelectedChange(Vec<SharedString>),
}

/// A navigable hierarchy of selectable items.
#[component]
pub fn TreeView(props: TreeViewProps, cx: Scope<TreeViewEvent>) -> impl IntoElement {
    let held_expanded = controlled(props.expanded);
    let held_selected = controlled(props.selected);
    dynamic(move || {
        let mut it = c::TreeView::new(props.nodes.get().into_iter().map(Into::into));
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = held_expanded.get() {
            it = it.expanded(value);
        }
        if let Some(value) = held_selected.get() {
            it = it.selected(value);
        }
        if let Some(value) = props.multiple.get() {
            it = it.multiple(value);
        }
        it = it.on_expanded_change(move |value| {
            held_expanded.said(Some(value.clone()));
            cx.emit(TreeViewEvent::ExpandedChange(value));
        });
        it = it.on_selected_change(move |value| {
            held_selected.said(Some(value.clone()));
            cx.emit(TreeViewEvent::SelectedChange(value));
        });
        it.into_element()
    })
}

/// The props of [`DescriptionList`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct DescriptionListProps {
    /// Term/description pairs to display.
    pub items: Prop<Vec<DescriptionItem>>,
    /// Layout of each term/description pair.
    pub layout: Prop<Option<DescriptionListLayout>>,
    /// Number of columns when `layout` is `"grid"` (1..3).
    pub columns: Prop<Option<u16>>,
}

/// Structured list of term/description pairs for metadata, settings summaries, and detail panels.
#[component]
pub fn DescriptionList(props: DescriptionListProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::DescriptionList::new(props.items.get());
        if let Some(value) = props.layout.get() {
            it = it.layout(value);
        }
        if let Some(value) = props.columns.get() {
            it = it.columns(value);
        }
        it.into_element()
    })
}

/// The props of [`Timeline`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct TimelineProps {
    /// Chronological events to display.
    pub items: Prop<Vec<TimelineItem>>,
}

/// Displays a chronological vertical list of events with status markers, connecting rails, timestamps, and descriptions.
#[component]
pub fn Timeline(props: TimelineProps) -> impl IntoElement {
    dynamic(move || c::Timeline::new(props.items.get()).into_element())
}
