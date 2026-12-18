import 'dart:ui' show FontFeature, SemanticsRole;

import 'package:flutter/widgets.dart' hide Icon, Table, TableRow;

import 'choices.dart';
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
  });

  /// Names the column, for [TableSort].
  final String key;

  /// The column's header.
  final String label;

  /// Aligns the column to the end, for numbers, so that their digits line up.
  final bool end;

  /// Makes its header a button that asks for the rows sorted by it.
  final bool sortable;
}

/// A row of a [Table]: its values, one for each column, in the columns' order.
@immutable
class TableRow {
  const TableRow({required this.id, required this.cells});

  /// Tells the row from the others.
  final String id;
  final List<String> cells;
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

/// Rows of data under a row of column headers, to read and compare across. The columns share
/// the width by their longest text, and a cell's text wraps. The header of a sortable column is a button that asks for
/// the rows sorted by it, ascending first and then the other way; the header they are sorted by
/// shows an arrow, and assistive technology hears the order after its name. The rows are shown
/// in the order given: the app sorts them.
class Table extends StatelessWidget {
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

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context), c = theme.colors;
    final labels = Labels.of(context);
    final weights = columnWeights(columns, rows);
    final selectedSet = selectedRows.toSet();
    final total = totalRows ?? rows.length;
    final pageCount = pageSize != null && pageSize! > 0
        ? (total + pageSize! - 1) ~/ pageSize!
        : 0;
    final currentPage = page ?? 1;
    final visibleRows =
        pageSize != null && pageSize! > 0 && rows.length > pageSize!
        ? rows.skip((currentPage - 1) * pageSize!).take(pageSize!).toList()
        : rows;
    final allSelected =
        selectable &&
        visibleRows.isNotEmpty &&
        visibleRows.every((r) => selectedSet.contains(r.id));
    final someSelected =
        selectable &&
        !allSelected &&
        visibleRows.any((r) => selectedSet.contains(r.id));

    void toggleAll(bool checked) {
      if (onSelectedRowsChanged == null) return;
      if (checked) {
        final next = {...selectedSet, for (final r in visibleRows) r.id};
        onSelectedRowsChanged!(next.toList());
      } else {
        final visibleIds = {for (final r in visibleRows) r.id};
        onSelectedRowsChanged!(
          selectedRows.where((id) => !visibleIds.contains(id)).toList(),
        );
      }
    }

    void toggleRow(String id, bool checked) {
      if (onSelectedRowsChanged == null) return;
      if (checked) {
        if (!selectedSet.contains(id)) {
          onSelectedRowsChanged!([...selectedRows, id]);
        }
      } else {
        onSelectedRowsChanged!(selectedRows.where((r) => r != id).toList());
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
      for (final column in columns)
        _Header(
          column: column,
          direction: sort?.column == column.key ? sort?.direction : null,
          order: switch (sort?.column == column.key ? sort?.direction : null) {
            SortDirection.ascending => ascendingLabel ?? labels.sortedAscending,
            SortDirection.descending =>
              descendingLabel ?? labels.sortedDescending,
            null => null,
          },
          onPressed: () => onSortChanged?.call(nextSort(sort, column.key)),
          padding: padding,
          style: (color) =>
              cellStyle(theme.text(theme.typography.label, color), column.end),
        ),
    ];
    final baseCellStyle = theme.text(theme.typography.body, c.tableText);
    final endCellStyle = cellStyle(baseCellStyle, true);
    Widget buildDataRow(TableRow item) => row(
      [
        for (final (index, column) in columns.indexed)
          Semantics(
            role: SemanticsRole.cell,
            container: true,
            child: Padding(
              padding: padding,
              child: Text(
                index < item.cells.length ? item.cells[index] : '',
                textAlign: column.end ? TextAlign.end : TextAlign.start,
                style: column.end ? endCellStyle : baseCellStyle,
              ),
            ),
          ),
      ],
      leading: selectable
          ? Padding(
              padding: EdgeInsets.only(left: theme.space.s3),
              child: Checkbox(
                checked: selectedSet.contains(item.id),
                accessibilityLabel: (selectRowLabel ?? labels.selectRow)
                    .replaceAll('{row}', item.id),
                onChanged: (checked) => toggleRow(item.id, checked),
              ),
            )
          : null,
    );
    // A card's corners: a table is a card of rows.
    final corner = BorderRadius.circular(theme.radius.lg);
    final tableBox = Container(
      decoration: BoxDecoration(
        color: c.tableBackground,
        border: Border.fromBorderSide(divider),
        borderRadius: corner,
      ),
      child: ClipRRect(
        borderRadius: corner,
        child: LayoutBuilder(
          builder: (context, constraints) {
            final useLazy =
                visibleRows.length >= 100 && constraints.hasBoundedHeight;
            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              mainAxisSize: useLazy ? MainAxisSize.max : MainAxisSize.min,
              children: [
                row(
                  headers,
                  leading: selectable
                      ? Padding(
                          padding: EdgeInsets.only(left: theme.space.s3),
                          child: Checkbox(
                            checked: allSelected,
                            indeterminate: someSelected,
                            accessibilityLabel:
                                selectAllLabel ?? labels.selectAll,
                            onChanged: toggleAll,
                          ),
                        )
                      : null,
                  color: c.tableHeaderBackground,
                  divided: false,
                ),
                if (visibleRows.isEmpty && empty != null)
                  Semantics(
                    role: SemanticsRole.row,
                    container: true,
                    child: Container(
                      decoration: BoxDecoration(border: Border(top: divider)),
                      padding: padding,
                      child: Semantics(
                        role: SemanticsRole.cell,
                        child: Text(
                          empty!,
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
                    child: ListView.builder(
                      itemCount: visibleRows.length,
                      itemBuilder: (_, index) =>
                          buildDataRow(visibleRows[index]),
                    ),
                  )
                else
                  for (final item in visibleRows) buildDataRow(item),
              ],
            );
          },
        ),
      ),
    );
    final semanticTable = Semantics(
      role: SemanticsRole.table,
      container: true,
      explicitChildNodes: true,
      label: label,
      child: tableBox,
    );
    return pageCount > 1 && onPageChanged != null
        ? Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: theme.space.s3,
            children: [
              semanticTable,
              Align(
                alignment: AlignmentDirectional.centerEnd,
                child: Pagination(
                  count: pageCount,
                  value: currentPage,
                  onChanged: onPageChanged!,
                ),
              ),
            ],
          )
        : semanticTable;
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
