import 'dart:ui' show FontFeature, SemanticsRole;

import 'package:flutter/widgets.dart' hide Icon, Table, TableRow;

import 'button.dart';
import 'choices.dart';
import 'fields.dart';
import 'icon.dart';
import 'labels.dart';
import 'pagination.dart';
import 'pressable.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

/// A column of a [Table].
@immutable
class TableColumn {
  const TableColumn({
    required this.key,
    required this.label,
    this.end = false,
    this.sortable = false,
    this.filterable = false,
    this.editable = false,
    this.hideable = false,
  });

  /// Names the column, for [TableSort], [TableFilter], and [TableCellEdit].
  final String key;

  /// The column's header.
  final String label;

  /// Aligns the column to the end, for numbers, so that their digits line up.
  final bool end;

  /// Makes its header a button that asks for the rows sorted by it.
  final bool sortable;

  /// Allows filtering by this column when `filterable` is enabled on [Table].
  final bool filterable;

  /// Allows inline editing of cells in this column when `editable` is enabled on [Table].
  final bool editable;

  /// Allows toggling this column's visibility when `columnToggle` is enabled on [Table].
  final bool hideable;
}

/// A row of a [Table]: its values, one for each column, in the columns' order.
@immutable
class TableRow {
  const TableRow({required this.id, required this.cells, this.details});

  /// Tells the row from the others.
  final String id;
  final List<String> cells;

  /// Optional expanded detail content shown when the row is expanded.
  final String? details;
}

enum SortDirection { ascending, descending }

/// The column the rows are sorted by, by its key, and in which order.
@immutable
class TableSort {
  const TableSort(this.column, this.direction);
  final String column;
  final SortDirection direction;

  @override
  bool operator ==(Object other) =>
      other is TableSort &&
      other.column == column &&
      other.direction == direction;

  @override
  int get hashCode => Object.hash(column, direction);
}

/// An active per-column filter query for a [Table].
@immutable
class TableFilter {
  const TableFilter({required this.column, required this.value});

  final String column;
  final String value;

  @override
  bool operator ==(Object other) =>
      other is TableFilter && other.column == column && other.value == value;

  @override
  int get hashCode => Object.hash(column, value);
}

/// An inline cell edit submitted from a [Table].
@immutable
class TableCellEdit {
  const TableCellEdit({
    required this.rowId,
    required this.column,
    required this.value,
  });

  final String rowId;
  final String column;
  final String value;

  @override
  bool operator ==(Object other) =>
      other is TableCellEdit &&
      other.rowId == rowId &&
      other.column == column &&
      other.value == value;

  @override
  int get hashCode => Object.hash(rowId, column, value);
}

/// The sort a press on a column's header asks for: ascending, or the other way for the column
/// the rows are sorted by already. The same as the web libraries' `nextSort`.
@visibleForTesting
TableSort nextSort(TableSort? sort, String column) => TableSort(
  column,
  sort?.column == column && sort?.direction == SortDirection.ascending
      ? SortDirection.descending
      : SortDirection.ascending,
);

/// How much of the width each column takes: as many characters as its longest word, in a cell
/// or in its header with a sortable header's arrow, and four more for its padding. A column is
/// never narrower than its longest word, as the browser lays out a table, so no word breaks;
/// what does not fit on the line wraps between words.
@visibleForTesting
List<int> columnWeights(List<TableColumn> columns, List<TableRow> rows) => [
  for (final (index, column) in columns.indexed)
    [
          column.label.length + (column.sortable ? 2 : 0),
          for (final row in rows)
            if (index < row.cells.length)
              for (final word in row.cells[index].split(' ')) word.length,
        ].reduce((a, b) => a > b ? a : b) +
        4,
];

List<int> _visibleColumnWeights(
  List<(int, TableColumn)> visibleColumns,
  List<TableRow> rows,
) => [
  for (final (origIndex, column) in visibleColumns)
    [
          column.label.length + (column.sortable ? 2 : 0),
          for (final row in rows)
            if (origIndex < row.cells.length)
              for (final word in row.cells[origIndex].split(' ')) word.length,
        ].reduce((a, b) => a > b ? a : b) +
        4,
];

sealed class _TableDisplayItem {
  const _TableDisplayItem();
}

final class _GroupHeaderItem extends _TableDisplayItem {
  const _GroupHeaderItem(this.label, this.count);
  final String label;
  final int count;
}

final class _DataRowItem extends _TableDisplayItem {
  const _DataRowItem(this.row);
  final TableRow row;
}

/// Rows of data under a row of column headers, to read and compare across. The columns share
/// the width by their longest text, and a cell's text wraps. The header of a sortable column is a button that asks for
/// the rows sorted by it, ascending first and then the other way; the header they are sorted by
/// shows an arrow, and assistive technology hears the order after its name. The rows are shown
/// in the order given: the app sorts them.
class Table extends StatefulWidget {
  const Table({
    super.key,
    required this.label,
    required this.columns,
    required this.rows,
    this.sort,
    this.onSortChanged,
    this.empty,
    this.ascendingLabel,
    this.descendingLabel,
    this.stickyHeader = false,
    this.stickyFirstColumn = false,
    this.selectable = false,
    this.selectedRows = const [],
    this.selectAllLabel,
    this.selectRowLabel,
    this.onSelectedRowsChanged,
    this.page,
    this.pageSize,
    this.totalRows,
    this.onPageChanged,
    this.expandable = false,
    this.expandedRows,
    this.onExpandedRowsChanged,
    this.expandRowLabel,
    this.collapseRowLabel,
    this.filterable = false,
    this.filters,
    this.onFiltersChanged,
    this.filterColumnLabel,
    this.columnToggle = false,
    this.hiddenColumns,
    this.onHiddenColumnsChanged,
    this.columnsLabel,
    this.groupBy,
    this.editable = false,
    this.onCellEdit,
    this.editCellLabel,
  });

  /// Names the table for assistive technology.
  final String label;
  final List<TableColumn> columns;

  /// Shown in the order given.
  final List<TableRow> rows;

  /// The column the app sorted the rows by, which its header shows.
  final TableSort? sort;

  /// Called with the sort a press on a sortable column's header asks for.
  final ValueChanged<TableSort>? onSortChanged;

  /// Said in the table while it has no rows.
  final String? empty;

  /// Said after the name of a column sorted ascending: `sortedAscending` from the closest
  /// [Labels] unless it is given.
  final String? ascendingLabel;

  /// Said after the name of a column sorted descending: `sortedDescending` from [Labels].
  final String? descendingLabel;

  /// Keeps column headers visible when scrolling vertically.
  final bool stickyHeader;

  /// Keeps the leading column visible when scrolling horizontally.
  final bool stickyFirstColumn;

  /// Enables row selection checkboxes.
  final bool selectable;

  /// IDs of the currently selected rows.
  final List<String> selectedRows;

  /// Accessible label for the header select-all checkbox.
  final String? selectAllLabel;

  /// Accessible label template for a row checkbox (`{row}`).
  final String? selectRowLabel;

  /// Called with the updated list of selected row IDs.
  final ValueChanged<List<String>>? onSelectedRowsChanged;

  /// Current 1-based page number when paginated.
  final int? page;

  /// Number of rows per page when paginated.
  final int? pageSize;

  /// Total row count across all pages (defaults to `rows.length`).
  final int? totalRows;

  /// Called when the user selects another page.
  final ValueChanged<int>? onPageChanged;

  /// Enables expandable detail rows.
  final bool expandable;

  /// IDs of currently expanded rows (uncontrolled when null).
  final List<String>? expandedRows;

  /// Called when the expanded row IDs change.
  final ValueChanged<List<String>>? onExpandedRowsChanged;

  /// Accessible label for expanding a row (`expandRow` from [Labels] unless set).
  final String? expandRowLabel;

  /// Accessible label for collapsing a row (`collapseRow` from [Labels] unless set).
  final String? collapseRowLabel;

  /// Enables per-column filter inputs under the header row.
  final bool filterable;

  /// Active per-column filter queries (uncontrolled when null).
  final List<TableFilter>? filters;

  /// Called when column filters change.
  final ValueChanged<List<TableFilter>>? onFiltersChanged;

  /// Placeholder and accessible label prefix for column filter inputs (`filterColumn` from [Labels]).
  final String? filterColumnLabel;

  /// Enables the column visibility toggle panel.
  final bool columnToggle;

  /// Keys of currently hidden columns (uncontrolled when null).
  final List<String>? hiddenColumns;

  /// Called when hidden columns change.
  final ValueChanged<List<String>>? onHiddenColumnsChanged;

  /// Label for the column visibility toggle button (`columns` from [Labels] unless set).
  final String? columnsLabel;

  /// Column key used to group visible rows under labeled group headers.
  final String? groupBy;

  /// Enables inline cell editing.
  final bool editable;

  /// Called when an inline cell edit is committed.
  final ValueChanged<TableCellEdit>? onCellEdit;

  /// Accessible label prefix for editable cells (`editCell` from [Labels] unless set).
  final String? editCellLabel;

  @override
  State<Table> createState() => _TableState();
}

class _TableState extends State<Table> {
  List<String> _internalExpanded = const [];
  List<TableFilter> _internalFilters = const [];
  List<String> _internalHidden = const [];
  bool _columnMenuOpen = false;
  (String, String)? _editingCell;
  String _editingValue = '';
  final _rowScroll = ScrollController();

  @override
  void dispose() {
    _rowScroll.dispose();
    super.dispose();
  }

  /// Scrolls the rows of a long table as far as a screen reader's gesture does in the framework.
  void _scrollRows(int direction) {
    if (!_rowScroll.hasClients) return;
    final position = _rowScroll.position;
    position.jumpTo(
      (position.pixels + direction * position.viewportDimension * 0.8).clamp(
        position.minScrollExtent,
        position.maxScrollExtent,
      ),
    );
  }

  List<String> get _activeExpanded => widget.expandedRows ?? _internalExpanded;
  List<TableFilter> get _activeFilters => widget.filters ?? _internalFilters;
  List<String> get _activeHidden => widget.hiddenColumns ?? _internalHidden;

  void _toggleExpanded(String rowId) {
    final current = _activeExpanded;
    final next = current.contains(rowId)
        ? current.where((id) => id != rowId).toList()
        : [...current, rowId];
    if (widget.expandedRows == null) {
      setState(() => _internalExpanded = next);
    }
    widget.onExpandedRowsChanged?.call(next);
  }

  void _updateFilter(String columnKey, String query) {
    final current = _activeFilters;
    final next = <TableFilter>[];
    var replaced = false;
    for (final f in current) {
      if (f.column == columnKey) {
        if (query.isNotEmpty) {
          next.add(TableFilter(column: columnKey, value: query));
        }
        replaced = true;
      } else {
        next.add(f);
      }
    }
    if (!replaced && query.isNotEmpty) {
      next.add(TableFilter(column: columnKey, value: query));
    }
    if (widget.filters == null) {
      setState(() => _internalFilters = next);
    }
    widget.onFiltersChanged?.call(next);
  }

  void _toggleColumnHidden(String columnKey) {
    final current = _activeHidden;
    final next = current.contains(columnKey)
        ? current.where((k) => k != columnKey).toList()
        : [...current, columnKey];
    if (widget.hiddenColumns == null) {
      setState(() => _internalHidden = next);
    }
    widget.onHiddenColumnsChanged?.call(next);
  }

  void _commitEdit() {
    final active = _editingCell;
    if (active == null) return;
    widget.onCellEdit?.call(
      TableCellEdit(rowId: active.$1, column: active.$2, value: _editingValue),
    );
    setState(() => _editingCell = null);
  }

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    final labels = Labels.of(context);
    final expandedSet = _activeExpanded.toSet();
    final hiddenSet = _activeHidden.toSet();
    final filterMap = {for (final f in _activeFilters) f.column: f.value};

    final visibleColumns = <(int, TableColumn)>[
      for (final (index, column) in widget.columns.indexed)
        if (!hiddenSet.contains(column.key)) (index, column),
    ];
    final hasFilterableFlag = widget.columns.any((col) => col.filterable);
    final hasEditableFlag = widget.columns.any((col) => col.editable);
    final hideableColumns = widget.columns
        .where((col) => col.hideable)
        .toList();
    final toggleableColumns = hideableColumns.isNotEmpty
        ? hideableColumns
        : widget.columns;

    final nonBlankFilters = _activeFilters
        .where((f) => f.value.trim().isNotEmpty)
        .toList();
    final colIndices = {
      for (final (index, col) in widget.columns.indexed) col.key: index,
    };
    final filteredRows = nonBlankFilters.isEmpty
        ? widget.rows
        : widget.rows.where((row) {
            return nonBlankFilters.every((filter) {
              final idx = colIndices[filter.column];
              if (idx == null) return true;
              final cell = idx < row.cells.length ? row.cells[idx] : '';
              return cell.toLowerCase().contains(filter.value.toLowerCase());
            });
          }).toList();

    final weights = _visibleColumnWeights(visibleColumns, filteredRows);
    final selectedSet = widget.selectedRows.toSet();
    final total = widget.totalRows ?? filteredRows.length;
    final pageCount = widget.pageSize != null && widget.pageSize! > 0
        ? (total + widget.pageSize! - 1) ~/ widget.pageSize!
        : 0;
    final currentPage = widget.page ?? 1;
    final visibleRows =
        widget.pageSize != null &&
            widget.pageSize! > 0 &&
            filteredRows.length > widget.pageSize!
        ? filteredRows
              .skip((currentPage - 1) * widget.pageSize!)
              .take(widget.pageSize!)
              .toList()
        : filteredRows;

    final groupColIndex = widget.groupBy != null
        ? widget.columns.indexWhere((col) => col.key == widget.groupBy)
        : -1;
    final displayItems = <_TableDisplayItem>[];
    if (groupColIndex < 0) {
      for (final item in visibleRows) {
        displayItems.add(_DataRowItem(item));
      }
    } else {
      final groups = <String, List<TableRow>>{};
      for (final item in visibleRows) {
        final key = groupColIndex < item.cells.length
            ? item.cells[groupColIndex]
            : '';
        groups.putIfAbsent(key, () => []).add(item);
      }
      for (final MapEntry(:key, :value) in groups.entries) {
        displayItems.add(
          _GroupHeaderItem(key.isEmpty ? '—' : key, value.length),
        );
        for (final item in value) {
          displayItems.add(_DataRowItem(item));
        }
      }
    }

    final allSelected =
        widget.selectable &&
        visibleRows.isNotEmpty &&
        visibleRows.every((r) => selectedSet.contains(r.id));
    final someSelected =
        widget.selectable &&
        !allSelected &&
        visibleRows.any((r) => selectedSet.contains(r.id));

    void toggleAll(bool checked) {
      if (widget.onSelectedRowsChanged == null) return;
      if (checked) {
        final next = {...selectedSet, for (final r in visibleRows) r.id};
        widget.onSelectedRowsChanged!(next.toList());
      } else {
        final visibleIds = {for (final r in visibleRows) r.id};
        widget.onSelectedRowsChanged!(
          widget.selectedRows.where((id) => !visibleIds.contains(id)).toList(),
        );
      }
    }

    void toggleRow(String id, bool checked) {
      if (widget.onSelectedRowsChanged == null) return;
      if (checked) {
        if (!selectedSet.contains(id)) {
          widget.onSelectedRowsChanged!([...widget.selectedRows, id]);
        }
      } else {
        widget.onSelectedRowsChanged!(
          widget.selectedRows.where((r) => r != id).toList(),
        );
      }
    }

    final divider = BorderSide(
      color: c.tableBorder,
      width: theme.border.widthThin,
    );
    final padding = EdgeInsets.symmetric(
      horizontal: theme.space.s3,
      vertical: theme.space.s2,
    );
    TextStyle cellStyle(TextStyle style, bool end) => end
        ? style.copyWith(fontFeatures: const [FontFeature.tabularFigures()])
        : style;
    Widget row(
      List<Widget> cells, {
      Widget? leading,
      Color? color,
      bool divided = true,
    }) => Semantics(
      role: SemanticsRole.row,
      container: true,
      child: Container(
        decoration: BoxDecoration(
          color: color,
          border: divided ? Border(top: divider) : null,
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            ?leading,
            for (final (index, cell) in cells.indexed)
              Expanded(flex: weights[index], child: cell),
          ],
        ),
      ),
    );

    final headers = [
      for (final (_, column) in visibleColumns)
        _Header(
          column: column,
          direction: widget.sort?.column == column.key
              ? widget.sort?.direction
              : null,
          order: switch (widget.sort?.column == column.key
              ? widget.sort?.direction
              : null) {
            SortDirection.ascending =>
              widget.ascendingLabel ?? labels.sortedAscending,
            SortDirection.descending =>
              widget.descendingLabel ?? labels.sortedDescending,
            null => null,
          },
          onPressed: () =>
              widget.onSortChanged?.call(nextSort(widget.sort, column.key)),
          padding: padding,
          style: (color) =>
              cellStyle(theme.text(theme.typography.label, color), column.end),
        ),
    ];
    final baseCellStyle = theme.text(theme.typography.body, c.tableText);
    final endCellStyle = cellStyle(baseCellStyle, true);
    final expandSlotWidth = theme.sizes.controlSm;

    Widget? buildRowLeading({
      required bool isHeader,
      TableRow? item,
      bool isExpanded = false,
    }) {
      if (!widget.expandable && !widget.selectable) return null;
      return Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (widget.expandable)
            if (!isHeader && item != null && item.details != null)
              IconButton(
                icon: isExpanded ? IconName.chevronDown : IconName.chevronRight,
                label: isExpanded
                    ? (widget.collapseRowLabel ?? labels.collapseRow)
                    : (widget.expandRowLabel ?? labels.expandRow),
                variant: ButtonVariant.ghost,
                size: ControlSize.sm,
                onPressed: () => _toggleExpanded(item.id),
              )
            else
              SizedBox(width: expandSlotWidth),
          if (widget.selectable)
            Padding(
              padding: EdgeInsets.only(left: theme.space.s3),
              child: isHeader
                  ? Checkbox(
                      checked: allSelected,
                      indeterminate: someSelected,
                      accessibilityLabel:
                          widget.selectAllLabel ?? labels.selectAll,
                      onChanged: toggleAll,
                    )
                  : Checkbox(
                      checked: selectedSet.contains(item!.id),
                      accessibilityLabel:
                          (widget.selectRowLabel ?? labels.selectRow)
                              .replaceAll('{row}', item.id),
                      onChanged: (checked) => toggleRow(item.id, checked),
                    ),
            ),
        ],
      );
    }

    Widget buildDataRow(TableRow item) {
      final isExpanded = widget.expandable && expandedSet.contains(item.id);
      final dataRow = row(
        [
          for (final (origIndex, column) in visibleColumns)
            Builder(
              builder: (_) {
                final cellValue = origIndex < item.cells.length
                    ? item.cells[origIndex]
                    : '';
                final canEdit =
                    widget.editable && (column.editable || !hasEditableFlag);
                final isEditing =
                    canEdit && _editingCell == (item.id, column.key);
                if (isEditing) {
                  return Padding(
                    padding: EdgeInsets.symmetric(
                      horizontal: theme.space.s2,
                      vertical: theme.space.s1,
                    ),
                    child: Row(
                      spacing: theme.space.s1,
                      children: [
                        Expanded(
                          child: FieldInput(
                            label:
                                '${widget.editCellLabel ?? labels.editCell}: ${column.label}',
                            value: _editingValue,
                            onChanged: (v) => setState(() => _editingValue = v),
                            onSubmit: (_) => _commitEdit(),
                            rows: 1,
                            disabled: false,
                            autofocus: true,
                          ),
                        ),
                        IconButton(
                          icon: IconName.check,
                          label: labels.confirm,
                          variant: ButtonVariant.ghost,
                          size: ControlSize.sm,
                          onPressed: _commitEdit,
                        ),
                        IconButton(
                          icon: IconName.x,
                          label: labels.cancel,
                          variant: ButtonVariant.ghost,
                          size: ControlSize.sm,
                          onPressed: () => setState(() => _editingCell = null),
                        ),
                      ],
                    ),
                  );
                }
                final textWidget = Padding(
                  padding: padding,
                  child: Text(
                    cellValue,
                    textAlign: column.end ? TextAlign.end : TextAlign.start,
                    style: column.end ? endCellStyle : baseCellStyle,
                  ),
                );
                if (canEdit) {
                  return Semantics(
                    role: SemanticsRole.cell,
                    container: true,
                    button: true,
                    label:
                        '$cellValue, ${widget.editCellLabel ?? labels.editCell}: ${column.label}',
                    child: Pressable(
                      onPressed: () => setState(() {
                        _editingCell = (item.id, column.key);
                        _editingValue = cellValue;
                      }),
                      radius: BorderRadius.circular(theme.radius.sm),
                      minTarget: false,
                      alignment: column.end
                          ? AlignmentDirectional.centerEnd
                          : AlignmentDirectional.centerStart,
                      builder: (_, _) => textWidget,
                    ),
                  );
                }
                return Semantics(
                  role: SemanticsRole.cell,
                  container: true,
                  child: textWidget,
                );
              },
            ),
        ],
        leading: buildRowLeading(
          isHeader: false,
          item: item,
          isExpanded: isExpanded,
        ),
      );
      if (!isExpanded || item.details == null) return dataRow;
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          dataRow,
          Container(
            decoration: BoxDecoration(
              color: c.tableHeaderBackground,
              border: Border(top: divider),
            ),
            padding: EdgeInsetsDirectional.only(
              start: theme.space.s3 + expandSlotWidth,
              end: theme.space.s3,
              top: theme.space.s2,
              bottom: theme.space.s2,
            ),
            child: Text(
              item.details!,
              style: theme.text(theme.typography.body, c.textSecondary),
            ),
          ),
        ],
      );
    }

    Widget buildGroupHeader(_GroupHeaderItem header) => Container(
      decoration: BoxDecoration(
        color: c.tableHeaderBackground,
        border: Border(top: divider),
      ),
      padding: padding,
      child: Text(
        '${header.label} (${header.count})',
        style: theme.text(theme.typography.label, c.tableHeaderText),
      ),
    );

    Widget buildDisplayItem(_TableDisplayItem item) => switch (item) {
      _GroupHeaderItem() => buildGroupHeader(item),
      _DataRowItem() => buildDataRow(item.row),
    };

    // A card's corners: a table is a card of rows.
    final corner = BorderRadius.circular(theme.radius.lg);
    // A long table in a height of its own scrolls its rows, and builds those near its view. The
    // pagination under it is a part of that height.
    Widget buildTable({required bool useLazy}) {
      final tableBox = Container(
        decoration: BoxDecoration(
          color: c.tableBackground,
          border: Border.fromBorderSide(divider),
          borderRadius: corner,
        ),
        child: ClipRRect(
          borderRadius: corner,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: useLazy ? MainAxisSize.max : MainAxisSize.min,
            children: [
              if (widget.columnToggle) ...[
                Container(
                  color: c.tableHeaderBackground,
                  padding: EdgeInsets.symmetric(
                    horizontal: theme.space.s3,
                    vertical: theme.space.s1,
                  ),
                  alignment: AlignmentDirectional.centerEnd,
                  child: Button(
                    label: widget.columnsLabel ?? labels.columns,
                    variant: ButtonVariant.ghost,
                    size: ControlSize.sm,
                    iconStart: IconName.slidersHorizontal,
                    onPressed: () =>
                        setState(() => _columnMenuOpen = !_columnMenuOpen),
                  ),
                ),
                if (_columnMenuOpen)
                  Container(
                    decoration: BoxDecoration(
                      color: c.tableBackground,
                      border: Border(top: divider),
                    ),
                    padding: padding,
                    child: Wrap(
                      spacing: theme.space.s3,
                      runSpacing: theme.space.s1,
                      children: [
                        for (final col in toggleableColumns)
                          Checkbox(
                            checked: !hiddenSet.contains(col.key),
                            label: col.label,
                            onChanged: (_) => _toggleColumnHidden(col.key),
                          ),
                      ],
                    ),
                  ),
                Container(
                  decoration: BoxDecoration(border: Border(top: divider)),
                ),
              ],
              row(
                headers,
                leading: buildRowLeading(isHeader: true),
                color: c.tableHeaderBackground,
                divided: false,
              ),
              if (widget.filterable)
                row(
                  [
                    for (final (_, column) in visibleColumns)
                      Padding(
                        padding: EdgeInsets.symmetric(
                          horizontal: theme.space.s2,
                          vertical: theme.space.s1,
                        ),
                        child: (column.filterable || !hasFilterableFlag)
                            ? FieldInput(
                                label:
                                    '${widget.filterColumnLabel ?? labels.filterColumn}: ${column.label}',
                                value: filterMap[column.key] ?? '',
                                placeholder:
                                    widget.filterColumnLabel ??
                                    labels.filterColumn,
                                onChanged: (q) => _updateFilter(column.key, q),
                                rows: 1,
                                disabled: false,
                              )
                            : const SizedBox.shrink(),
                      ),
                  ],
                  leading: (widget.expandable || widget.selectable)
                      ? SizedBox(
                          width:
                              (widget.expandable ? expandSlotWidth : 0) +
                              (widget.selectable ? expandSlotWidth : 0),
                        )
                      : null,
                  color: c.tableHeaderBackground,
                ),
              if (visibleRows.isEmpty && widget.empty != null)
                Semantics(
                  role: SemanticsRole.row,
                  container: true,
                  child: Container(
                    decoration: BoxDecoration(border: Border(top: divider)),
                    padding: padding,
                    child: Semantics(
                      role: SemanticsRole.cell,
                      child: Text(
                        widget.empty!,
                        textAlign: TextAlign.center,
                        style: theme.text(
                          theme.typography.body,
                          c.textSecondary,
                        ),
                      ),
                    ),
                  ),
                )
              else if (useLazy)
                Expanded(
                  // A list view would put nodes of its own between the table and its rows,
                  // which have to be the table's children. The table scrolls them.
                  child: Scrollable(
                    // Another page starts at its first row.
                    key: ValueKey(currentPage),
                    controller: _rowScroll,
                    excludeFromSemantics: true,
                    viewportBuilder: (_, offset) => Viewport(
                      offset: offset,
                      slivers: [
                        SliverList.builder(
                          addSemanticIndexes: false,
                          itemCount: displayItems.length,
                          itemBuilder: (_, index) =>
                              buildDisplayItem(displayItems[index]),
                        ),
                      ],
                    ),
                  ),
                )
              else
                for (final item in displayItems) buildDisplayItem(item),
            ],
          ),
        ),
      );
      final semanticTable = Semantics(
        role: SemanticsRole.table,
        container: true,
        explicitChildNodes: true,
        label: widget.label,
        onScrollUp: useLazy ? () => _scrollRows(1) : null,
        onScrollDown: useLazy ? () => _scrollRows(-1) : null,
        child: tableBox,
      );
      if (pageCount <= 1 || widget.onPageChanged == null) return semanticTable;
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: theme.space.s3,
        children: [
          if (useLazy) Expanded(child: semanticTable) else semanticTable,
          Align(
            alignment: AlignmentDirectional.centerEnd,
            child: Pagination(
              count: pageCount,
              value: currentPage,
              onChanged: widget.onPageChanged!,
            ),
          ),
        ],
      );
    }

    return LayoutBuilder(
      builder: (_, constraints) => buildTable(
        useLazy: visibleRows.length >= 100 && constraints.hasBoundedHeight,
      ),
    );
  }
}

/// A column's header: a button when the column is sortable, with the arrow of its order.
class _Header extends StatelessWidget {
  const _Header({
    required this.column,
    required this.direction,
    required this.order,
    required this.onPressed,
    required this.padding,
    required this.style,
  });

  final TableColumn column;
  final SortDirection? direction;
  final String? order;
  final VoidCallback onPressed;
  final EdgeInsets padding;
  final TextStyle Function(Color color) style;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    Widget content(Color color) {
      final label = Text(
        column.label,
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
        style: style(color),
      );
      if (!column.sortable) return label;
      final arrow = Icon(
        switch (direction) {
          SortDirection.ascending => IconName.arrowUp,
          SortDirection.descending => IconName.arrowDown,
          null => IconName.arrowUpDown,
        },
        size: IconSize.xs,
        color: color,
      );
      // The arrow before the text in a column aligned to the end, so the text lines up with
      // the numbers under it.
      return Row(
        mainAxisSize: MainAxisSize.min,
        spacing: theme.space.s1,
        children: column.end
            ? [arrow, Flexible(child: label)]
            : [Flexible(child: label), arrow],
      );
    }

    final alignment = column.end
        ? AlignmentDirectional.centerEnd
        : AlignmentDirectional.centerStart;
    if (!column.sortable) {
      return Semantics(
        role: SemanticsRole.columnHeader,
        container: true,
        child: Container(
          padding: padding,
          alignment: alignment,
          child: content(c.tableHeaderText),
        ),
      );
    }
    return Semantics(
      role: SemanticsRole.columnHeader,
      container: true,
      child: Semantics(
        button: true,
        // The order after the column's name, as the web's aria-sort says it.
        label: order == null ? column.label : '${column.label}, $order',
        excludeSemantics: true,
        child: Pressable(
          onPressed: onPressed,
          radius: BorderRadius.circular(theme.radius.sm),
          minTarget: false,
          alignment: alignment,
          builder: (pressed, hovered) => Container(
            padding: padding,
            alignment: alignment,
            child: content(
              direction != null || hovered
                  ? c.tableHeaderTextHover
                  : c.tableHeaderText,
            ),
          ),
        ),
      ),
    );
  }
}
