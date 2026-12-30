import 'dart:math' as math;
import 'dart:ui' show FontFeature, SemanticsRole;

import 'package:flutter/foundation.dart' show listEquals;
import 'package:flutter/rendering.dart' show ViewportOffset;
import 'package:flutter/semantics.dart' show OrdinalSortKey;
import 'package:flutter/services.dart' show KeyDownEvent, LogicalKeyboardKey;
import 'package:flutter/widgets.dart' hide Icon, Table, TableRow;

import 'button.dart';
import 'choices.dart';
import 'diacritics.dart' show foldText;
import 'fields.dart';
import 'icon.dart';
import 'labels.dart';
import 'pagination.dart';
import 'pressable.dart';
import 'table_layout.dart';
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
    this.filterable,
    this.editable,
    this.hideable,
    this.custom = false,
    this.minWidth = 0,
  });

  /// Names the column, for [TableSort], [TableFilter], and [TableCellEdit].
  final String key;

  /// The column's header.
  final String label;

  /// Aligns the column to the end, for numbers, so that their digits line up.
  final bool end;

  /// Makes its header a button that asks for the rows sorted by it.
  final bool sortable;

  /// Puts a filter over this column, or with false leaves it out of a [Table] with `filterable`,
  /// which decides when this is null.
  final bool? filterable;

  /// Lets a person edit the cells of this column, or with false leaves it out of a [Table] with
  /// `editable`, which decides when this is null.
  final bool? editable;

  /// With false the column cannot be hidden through `columnToggle` of [Table].
  final bool? hideable;

  /// The app draws its cells, through `renderCell` of [Table]. The rows still give their text,
  /// which the table filters, names a row by and sizes the column for. The table does not edit
  /// such a cell.
  final bool custom;

  /// The least the column takes, where its texts say too little of what `renderCell` draws.
  final double minWidth;
}

/// A cell of a `custom` column, for the app to draw: which one it is, and its text in the row.
@immutable
class TableCell {
  const TableCell({
    required this.rowId,
    required this.column,
    required this.value,
  });

  final String rowId;
  final String column;
  final String value;

  @override
  bool operator ==(Object other) =>
      other is TableCell &&
      other.rowId == rowId &&
      other.column == column &&
      other.value == value;

  @override
  int get hashCode => Object.hash(rowId, column, value);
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

/// What [_TableState._measure] found, and what it found it for.
class _Measured {
  const _Measured({
    required this.columns,
    required this.rows,
    required this.padding,
    required this.arrow,
    required this.weights,
    required this.least,
  });

  final List<(int, TableColumn)> columns;
  final List<TableRow> rows;
  final double padding, arrow;
  final List<int> weights;
  final List<double> least;

  bool holds(
    List<(int, TableColumn)> columns,
    List<TableRow> rows, {
    required double padding,
    required double arrow,
  }) {
    if (padding != this.padding ||
        arrow != this.arrow ||
        columns.length != this.columns.length ||
        rows.length != this.rows.length) {
      return false;
    }
    for (final (at, (index, column)) in columns.indexed) {
      final (keptIndex, kept) = this.columns[at];
      if (index != keptIndex ||
          column.label != kept.label ||
          column.sortable != kept.sortable ||
          column.minWidth != kept.minWidth) {
        return false;
      }
    }
    for (final (index, row) in rows.indexed) {
      final kept = this.rows[index];
      if (!identical(row, kept) && !listEquals(row.cells, kept.cells)) {
        return false;
      }
    }
    return true;
  }
}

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
/// the width by their longest text, and a cell's text wraps between words. No column is narrower
/// than its longest word: where those do not fit side by side, the table scrolls sideways. In a
/// height of its own it scrolls its rows. The header of a sortable column is a button that asks
/// for the rows sorted by it, ascending first and then the other way; the header they are sorted
/// by shows an arrow, and assistive technology hears the order after its name. The rows are shown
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
    this.renderCell,
    this.onRowPressed,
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

  /// Keeps the header row and its filters in view while the rows scroll: those of a table with a
  /// height of its own, and those of one in a page, until the table's end leaves the page.
  final bool stickyHeader;

  /// Keeps the first column, and the checkbox and the expand button before it, in view while the
  /// others scroll sideways, unless that leaves the others no room.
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

  /// The page shown, from 1, where the app keeps it. Without it the table keeps its own. A page
  /// past the last one shows the last.
  final int? page;

  /// Number of rows per page when paginated.
  final int? pageSize;

  /// Total row count across all pages (defaults to `rows.length`).
  final int? totalRows;

  /// Called with the page a person asks for.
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

  /// Puts a filter over every column that does not say otherwise.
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

  /// Lets a person edit the cells of every column that does not say otherwise.
  final bool editable;

  /// Called with the text of an edited cell on Enter, once the person leaves it, or before
  /// another cell opens. Escape leaves the cell as it was.
  final ValueChanged<TableCellEdit>? onCellEdit;

  /// Accessible label prefix for editable cells (`editCell` from [Labels] unless set).
  final String? editCellLabel;

  /// Draws the cells of each column that is `custom`. It may hold controls: a press on one does
  /// not press the row.
  final Widget Function(TableCell cell)? renderCell;

  /// Makes each row one to press, and gets its id, unless the table edits every column.
  final ValueChanged<String>? onRowPressed;

  @override
  State<Table> createState() => _TableState();
}

class _TableState extends State<Table> {
  List<String> _internalExpanded = const [];
  List<TableFilter> _internalFilters = const [];
  List<String> _internalHidden = const [];
  int _internalPage = 1;
  bool _columnMenuOpen = false;
  (String, String)? _editingCell;
  String _editingValue = '';
  final _rowScroll = ScrollController();
  final _columnScroll = ScrollController();

  TextWidths? _cellText, _headerText;
  _Measured? _measured;

  @override
  void didUpdateWidget(Table oldWidget) {
    super.didUpdateWidget(oldWidget);
    // Another page starts at its first row.
    if (oldWidget.page != widget.page && _rowScroll.hasClients) {
      _rowScroll.position.correctPixels(0);
    }
  }

  @override
  void dispose() {
    _rowScroll.dispose();
    _columnScroll.dispose();
    super.dispose();
  }

  /// The columns' shares and their least widths, measured again only when the texts change or
  /// are drawn in another way.
  _Measured _measure(
    List<(int, TableColumn)> columns,
    List<TableRow> rows, {
    required TextStyle cell,
    required TextStyle header,
    required double padding,
    required double arrow,
  }) {
    var cellText = TextWidths(context, cell);
    var headerText = TextWidths(context, header);
    if (_cellText case final kept? when kept.sameAs(cellText)) cellText = kept;
    if (_headerText case final kept? when kept.sameAs(headerText)) {
      headerText = kept;
    }
    if (_measured case final kept?
        when identical(cellText, _cellText) &&
            identical(headerText, _headerText) &&
            kept.holds(columns, rows, padding: padding, arrow: arrow)) {
      return kept;
    }
    _cellText = cellText;
    _headerText = headerText;
    return _measured = _Measured(
      columns: columns,
      // A copy, since an app may change the list it gave.
      rows: [...rows],
      padding: padding,
      arrow: arrow,
      weights: _visibleColumnWeights(columns, rows),
      least: [
        for (final (index, column) in columns)
          math.max(
            column.minWidth,
            math.max(
                  headerText.line(column.label) + (column.sortable ? arrow : 0),
                  cellText.longestWord([
                    for (final row in rows)
                      if (index < row.cells.length) row.cells[index],
                  ]),
                ) +
                padding,
          ),
      ],
    );
  }

  void _scrollRows(int direction) => _scroll(_rowScroll, direction);
  void _scrollColumns(int direction) => _scroll(_columnScroll, direction);

  /// Scrolls as far as a screen reader's gesture does in the framework.
  void _scroll(ScrollController controller, int direction) {
    if (!controller.hasClients) return;
    final position = controller.position;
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

  bool _canFilter(TableColumn column) => column.filterable ?? widget.filterable;
  bool _canEdit(TableColumn column) =>
      !column.custom && (column.editable ?? widget.editable);

  /// The column whose cells say to assistive technology that their row can be pressed: the first
  /// the table does not edit, and one of text before one the app draws, which may hold a control
  /// of its own. Without such a column a row cannot be pressed.
  String? _pressColumn(List<(int, TableColumn)> visible) {
    if (widget.onRowPressed == null) return null;
    final free = [
      for (final (_, column) in visible)
        if (!_canEdit(column)) column,
    ];
    return (free.where((column) => !column.custom).firstOrNull ??
            free.firstOrNull)
        ?.key;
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

  void _showPage(int page) {
    // A touch on the pager does not take the focus from the cell that goes with its page.
    _commitEdit();
    if (widget.page == null) {
      setState(() => _internalPage = page);
      if (_rowScroll.hasClients) _rowScroll.jumpTo(0);
    }
    widget.onPageChanged?.call(page);
  }

  /// Hands over the text of the cell that is open. It is closed first: closing takes the focus
  /// from it, and the text is handed over once.
  void _commitEdit() {
    final active = _editingCell;
    if (active == null) return;
    setState(() => _editingCell = null);
    widget.onCellEdit?.call(
      TableCellEdit(rowId: active.$1, column: active.$2, value: _editingValue),
    );
  }

  void _cancelEdit() => setState(() => _editingCell = null);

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
    final filters = visibleColumns.any((entry) => _canFilter(entry.$2));
    final edits = visibleColumns.any((entry) => _canEdit(entry.$2));
    final pressColumn = _pressColumn(visibleColumns);

    // Compared as a Combobox's options are, so 'jose' finds 'José'.
    final nonBlankFilters = [
      for (final filter in _activeFilters)
        if (foldText(filter.value) case final wanted when wanted.isNotEmpty)
          (column: filter.column, wanted: wanted),
    ];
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
              return foldText(cell).contains(filter.wanted);
            });
          }).toList();

    final selectedSet = widget.selectedRows.toSet();
    final total = widget.totalRows ?? filteredRows.length;
    final pageCount = widget.pageSize != null && widget.pageSize! > 0
        ? math.max(1, (total + widget.pageSize! - 1) ~/ widget.pageSize!)
        : 1;
    // Fewer rows, as a filter leaves, can end before the page that was shown.
    final currentPage = (widget.page ?? _internalPage).clamp(1, pageCount);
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
    // What stands before the first column is as wide in every row, whatever a row has there.
    final expandWidth = math.max(theme.sizes.controlSm, theme.sizes.targetMin);
    final leadingWidth =
        (widget.expandable ? expandWidth : 0.0) +
        (widget.selectable
            ? theme.space.s3 +
                  math.max(theme.sizes.checkbox, theme.sizes.targetMin)
            : 0.0);
    final measured = _measure(
      visibleColumns,
      filteredRows,
      cell: theme.text(theme.typography.body, c.tableText),
      header: theme.text(theme.typography.label, c.tableHeaderText),
      padding: padding.horizontal,
      arrow: theme.space.s1 + theme.sizes.iconXs,
    );
    // Every row is laid out in the columns' widths, which the table's own width decides.
    Widget row(
      List<Widget> cells, {
      required _Columns columns,
      required int order,
      Widget? leading,
      Color? color,
      bool divided = true,
    }) => Semantics(
      role: SemanticsRole.row,
      container: true,
      explicitChildNodes: true,
      // The header is read first, wherever it stays over the rows.
      sortKey: OrdinalSortKey(order.toDouble()),
      child: Container(
        decoration: BoxDecoration(
          color: color,
          border: divided ? Border(top: divider) : null,
        ),
        child: TableRowParts(
          leadWidth: leadingWidth + (columns.widths.firstOrNull ?? 0),
          restWidth: columns.widths
              .skip(1)
              .fold(0, (sum, width) => sum + width),
          offset: columns.offset,
          stuck: columns.stuck,
          background: color ?? c.tableBackground,
          lead: Row(
            children: [
              if (leadingWidth > 0)
                SizedBox(width: leadingWidth, child: leading),
              if (cells.isNotEmpty)
                SizedBox(width: columns.widths.first, child: cells.first),
            ],
          ),
          rest: Row(
            children: [
              for (final (index, cell) in cells.indexed)
                if (index > 0)
                  SizedBox(width: columns.widths[index], child: cell),
            ],
          ),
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

    Widget? buildRowLeading({
      required bool isHeader,
      TableRow? item,
      bool isExpanded = false,
    }) {
      if (!widget.expandable && !widget.selectable) return null;
      Widget cell({Widget? child}) => Semantics(
        role: SemanticsRole.cell,
        container: true,
        explicitChildNodes: true,
        child: child,
      );
      return Row(
        children: [
          if (widget.expandable)
            SizedBox(
              width: expandWidth,
              child: !isHeader && item != null && item.details != null
                  ? cell(
                      child: IconButton(
                        icon: isExpanded
                            ? IconName.chevronDown
                            : IconName.chevronRight,
                        label: isExpanded
                            ? (widget.collapseRowLabel ?? labels.collapseRow)
                            : (widget.expandRowLabel ?? labels.expandRow),
                        variant: ButtonVariant.ghost,
                        size: ControlSize.sm,
                        onPressed: () => _toggleExpanded(item.id),
                      ),
                    )
                  : null,
            ),
          if (widget.selectable)
            Padding(
              padding: EdgeInsetsDirectional.only(start: theme.space.s3),
              child: cell(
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
            ),
        ],
      );
    }

    // A row of one cell across the columns, as wide as the table however far they scroll.
    Widget wideRow(
      Widget child, {
      required int order,
      Color? color,
      EdgeInsetsGeometry? padding,
    }) => Semantics(
      role: SemanticsRole.row,
      container: true,
      explicitChildNodes: true,
      sortKey: OrdinalSortKey(order.toDouble()),
      child: Container(
        decoration: BoxDecoration(
          color: color,
          border: Border(top: divider),
        ),
        padding: padding,
        child: Semantics(
          role: SemanticsRole.cell,
          container: true,
          child: child,
        ),
      ),
    );

    Widget buildDataRow(TableRow item, _Columns columns, int order) {
      final isExpanded = widget.expandable && expandedSet.contains(item.id);
      void press() => widget.onRowPressed?.call(item.id);
      Widget buildRow({required bool filled}) => row(
        [
          for (final (origIndex, column) in visibleColumns)
            Builder(
              builder: (_) {
                final cellValue = origIndex < item.cells.length
                    ? item.cells[origIndex]
                    : '';
                final canEdit = _canEdit(column);
                final cell = (item.id, column.key);
                final isEditing = canEdit && _editingCell == cell;
                if (isEditing) {
                  return Semantics(
                    role: SemanticsRole.cell,
                    container: true,
                    explicitChildNodes: true,
                    child: Padding(
                      padding: EdgeInsets.symmetric(
                        horizontal: theme.space.s2,
                        vertical: theme.space.s1,
                      ),
                      // The buttons are a part of the field: neither a press on them nor the
                      // Tab key that goes to them leaves it, or Cancel would come too late.
                      child: TextFieldTapRegion(
                        child: Focus(
                          canRequestFocus: false,
                          skipTraversal: true,
                          includeSemantics: false,
                          onFocusChange: (focused) {
                            if (!focused && _editingCell == cell) _commitEdit();
                          },
                          onKeyEvent: (_, event) {
                            if (event is! KeyDownEvent ||
                                event.logicalKey != LogicalKeyboardKey.escape) {
                              return KeyEventResult.ignored;
                            }
                            _cancelEdit();
                            return KeyEventResult.handled;
                          },
                          child: Row(
                            spacing: theme.space.s1,
                            children: [
                              Expanded(
                                child: FieldInput(
                                  label:
                                      '${widget.editCellLabel ?? labels.editCell}: ${column.label}',
                                  value: _editingValue,
                                  onChanged: (v) =>
                                      setState(() => _editingValue = v),
                                  onSubmit: (_) => _commitEdit(),
                                  onEnter: (_) => _commitEdit(),
                                  onEscape: _cancelEdit,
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
                                onPressed: _cancelEdit,
                              ),
                            ],
                          ),
                        ),
                      ),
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
                      onPressed: () {
                        // A touch does not take the focus from the cell that is open.
                        _commitEdit();
                        setState(() {
                          _editingCell = cell;
                          _editingValue = cellValue;
                        });
                      },
                      radius: BorderRadius.circular(theme.radius.sm),
                      minTarget: false,
                      alignment: column.end
                          ? AlignmentDirectional.centerEnd
                          : AlignmentDirectional.centerStart,
                      builder: (_, _) => textWidget,
                    ),
                  );
                }
                final presses = column.key == pressColumn;
                if (column.custom && widget.renderCell != null) {
                  return Semantics(
                    role: SemanticsRole.cell,
                    container: true,
                    explicitChildNodes: true,
                    button: presses ? true : null,
                    label: presses ? cellValue : null,
                    onTap: presses ? press : null,
                    child: Padding(
                      padding: padding,
                      child: Align(
                        alignment: column.end
                            ? AlignmentDirectional.centerEnd
                            : AlignmentDirectional.centerStart,
                        heightFactor: 1,
                        child: widget.renderCell!(
                          TableCell(
                            rowId: item.id,
                            column: column.key,
                            value: cellValue,
                          ),
                        ),
                      ),
                    ),
                  );
                }
                return Semantics(
                  role: SemanticsRole.cell,
                  container: true,
                  button: presses ? true : null,
                  onTap: presses ? press : null,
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
        color: filled ? c.tableHeaderBackground : null,
        columns: columns,
        order: order,
      );
      final dataRow = pressColumn == null
          ? buildRow(filled: false)
          : Pressable(
              onPressed: press,
              minTarget: false,
              excludeFromSemantics: true,
              builder: (pressed, hovered) =>
                  buildRow(filled: pressed || hovered),
            );
      if (!isExpanded || item.details == null) return dataRow;
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          dataRow,
          wideRow(
            Text(
              item.details!,
              style: theme.text(theme.typography.body, c.textSecondary),
            ),
            order: order,
            color: c.tableHeaderBackground,
            padding: EdgeInsetsDirectional.only(
              start: theme.space.s3 + expandWidth,
              end: theme.space.s3,
              top: theme.space.s2,
              bottom: theme.space.s2,
            ),
          ),
        ],
      );
    }

    // The header and the filters come first, and then the rows.
    Widget buildDisplayItem(int index, _Columns columns) =>
        switch (displayItems[index]) {
          _GroupHeaderItem(:final label, :final count) => wideRow(
            Text(
              '$label ($count)',
              style: theme.text(theme.typography.label, c.tableHeaderText),
            ),
            order: index + 2,
            color: c.tableHeaderBackground,
            padding: padding,
          ),
          _DataRowItem(row: final item) => buildDataRow(
            item,
            columns,
            index + 2,
          ),
        };

    Widget buildHeader(_Columns columns) => Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        row(
          headers,
          leading: buildRowLeading(isHeader: true),
          color: c.tableHeaderBackground,
          divided: false,
          columns: columns,
          order: 0,
        ),
        if (filters)
          row(
            [
              for (final (_, column) in visibleColumns)
                Padding(
                  padding: EdgeInsets.symmetric(
                    horizontal: theme.space.s2,
                    vertical: theme.space.s1,
                  ),
                  child: _canFilter(column)
                      ? Semantics(
                          role: SemanticsRole.cell,
                          container: true,
                          explicitChildNodes: true,
                          child: FieldInput(
                            label:
                                '${widget.filterColumnLabel ?? labels.filterColumn}: ${column.label}',
                            value: filterMap[column.key] ?? '',
                            placeholder:
                                widget.filterColumnLabel ?? labels.filterColumn,
                            onChanged: (q) => _updateFilter(column.key, q),
                            rows: 1,
                            disabled: false,
                          ),
                        )
                      : const SizedBox.shrink(),
                ),
            ],
            color: c.tableHeaderBackground,
            columns: columns,
            order: 1,
          ),
      ],
    );

    final showsEmpty = visibleRows.isEmpty && widget.empty != null;
    Widget buildEmpty() => wideRow(
      Text(
        widget.empty!,
        textAlign: TextAlign.center,
        style: theme.text(theme.typography.body, c.textSecondary),
      ),
      order: 2,
      padding: padding,
    );

    // The page that scrolls the table, where the table does not scroll by itself.
    final page = widget.stickyHeader
        ? Scrollable.maybeOf(context, axis: Axis.vertical)
        : null;

    // In a height of its own the table scrolls its rows, and the header with them unless it is
    // sticky. A long table fills that height, and builds only the rows near its view.
    Widget buildContent(
      _Columns columns, {
      required bool bounded,
      required bool useLazy,
    }) {
      if (!bounded) {
        final body = Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: [
            if (showsEmpty)
              buildEmpty()
            else
              for (final index in Iterable<int>.generate(displayItems.length))
                buildDisplayItem(index, columns),
          ],
        );
        return StickyHeader(
          scrollable: page,
          header: buildHeader(columns),
          // Only the header is drawn again as the page scrolls.
          body: page == null ? body : RepaintBoundary(child: body),
        );
      }
      // A list view would put nodes of its own between the table and its rows, which have to be
      // the table's children. The table scrolls them.
      final rows = Scrollable(
        controller: _rowScroll,
        excludeFromSemantics: true,
        viewportBuilder: (_, offset) {
          final slivers = [
            if (!widget.stickyHeader)
              SliverToBoxAdapter(child: buildHeader(columns)),
            if (showsEmpty)
              SliverToBoxAdapter(child: buildEmpty())
            else
              SliverList.builder(
                addSemanticIndexes: false,
                itemCount: displayItems.length,
                itemBuilder: (_, index) => buildDisplayItem(index, columns),
              ),
          ];
          return useLazy
              ? Viewport(offset: offset, slivers: slivers)
              : ShrinkWrappingViewport(offset: offset, slivers: slivers);
        },
      );
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: useLazy ? MainAxisSize.max : MainAxisSize.min,
        children: [
          if (widget.stickyHeader) buildHeader(columns),
          Flexible(fit: useLazy ? FlexFit.tight : FlexFit.loose, child: rows),
        ],
      );
    }

    // A card's corners: a table is a card of rows.
    final corner = BorderRadius.circular(theme.radius.lg);
    Widget buildTable(BoxConstraints constraints) {
      final bounded = constraints.hasBoundedHeight;
      final useLazy = displayItems.length >= 100 && bounded;
      final buttonWidth = math.max(
        theme.sizes.controlSm,
        theme.sizes.targetMin,
      );
      final least = [
        for (final (index, (_, column)) in visibleColumns.indexed)
          [
            measured.least[index],
            // Room to type in.
            if (_canFilter(column)) theme.space.s16,
            if (_editingCell?.$2 == column.key)
              theme.space.s16 + 2 * (buttonWidth + theme.space.s1),
          ].reduce(math.max),
      ];
      final leastTotal = least.fold(leadingWidth, (sum, width) => sum + width);
      final view = constraints.hasBoundedWidth
          ? math.max(0.0, constraints.maxWidth - 2 * divider.width)
          : leastTotal;
      final widths = columnWidths(measured.weights, least, view - leadingWidth);
      final sideways = leastTotal > view;
      final lead = leadingWidth + (widths.firstOrNull ?? 0);
      final stuck =
          widget.stickyFirstColumn &&
          sideways &&
          lead + theme.space.s16 <= view;
      // Typing in a filter or a cell changes the rows, and so whether the columns fit. The field
      // keeps its place in the tree, and with it the focus, either way.
      final scrolls = sideways || filters || edits;
      Widget content(ViewportOffset? offset) => buildContent(
        _Columns(widths, offset: offset, stuck: stuck),
        bounded: bounded,
        useLazy: useLazy,
      );
      final ltr = Directionality.of(context) == TextDirection.ltr;
      final onward = sideways ? () => _scrollColumns(1) : null;
      final back = sideways ? () => _scrollColumns(-1) : null;
      final semanticTable = Semantics(
        role: SemanticsRole.table,
        container: true,
        explicitChildNodes: true,
        label: widget.label,
        onScrollUp: bounded ? () => _scrollRows(1) : null,
        onScrollDown: bounded ? () => _scrollRows(-1) : null,
        onScrollLeft: ltr ? onward : back,
        onScrollRight: ltr ? back : onward,
        child: scrolls
            ? Scrollable(
                axisDirection: ltr ? AxisDirection.right : AxisDirection.left,
                controller: _columnScroll,
                excludeFromSemantics: true,
                viewportBuilder: (_, offset) => SidewaysView(
                  offset: offset,
                  contentWidth: math.max(leastTotal, view),
                  stuckWidth: stuck ? lead : 0,
                  child: content(sideways ? offset : null),
                ),
              )
            : content(null),
      );
      final tableBox = Container(
        width: constraints.hasBoundedWidth ? null : view + 2 * divider.width,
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
                        for (final col in widget.columns)
                          if (col.hideable ?? true)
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
              if (bounded)
                Flexible(
                  fit: useLazy ? FlexFit.tight : FlexFit.loose,
                  child: semanticTable,
                )
              else
                semanticTable,
            ],
          ),
        ),
      );
      if (pageCount <= 1) return tableBox;
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: theme.space.s3,
        children: [
          if (bounded)
            Flexible(
              fit: useLazy ? FlexFit.tight : FlexFit.loose,
              child: tableBox,
            )
          else
            tableBox,
          Align(
            alignment: AlignmentDirectional.centerEnd,
            child: Pagination(
              count: pageCount,
              value: currentPage,
              onChanged: _showPage,
            ),
          ),
        ],
      );
    }

    return LayoutBuilder(builder: (_, constraints) => buildTable(constraints));
  }
}

/// How the cells of every row are laid out: the columns' widths, and where those are wider than
/// the table, how far they are scrolled and whether the first stays.
class _Columns {
  const _Columns(this.widths, {required this.offset, required this.stuck});

  final List<double> widths;
  final ViewportOffset? offset;
  final bool stuck;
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
