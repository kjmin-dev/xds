import 'package:acme_ui/acme_ui.dart';
import 'package:acme_ui/src/table.dart'
    show moveTableColumn, nextSort, visibleTableColumns;
import 'package:acme_ui/src/table_layout.dart'
    show columnWidths, headerSpans, tableDropPlace;
import 'package:flutter/rendering.dart'
    show RenderParagraph, RenderRepaintBoundary;
import 'package:flutter/gestures.dart' show PointerDeviceKind;
import 'package:flutter/semantics.dart' show SemanticsNode;
import 'package:flutter/services.dart'
    show LogicalKeyboardKey, TextEditingValue, TextInputAction, TextRange;
import 'package:flutter/widgets.dart' as w;
import 'package:flutter_test/flutter_test.dart';

w.Widget _host(
  w.Widget child, {
  w.TextDirection direction = w.TextDirection.ltr,
  Input input = Input.pointer,
}) => w.WidgetsApp(
  color: defaultTheme.light.backgroundBase,
  pageRouteBuilder: <T>(settings, builder) => w.PageRouteBuilder<T>(
    settings: settings,
    pageBuilder: (context, _, _) => builder(context),
  ),
  home: w.Directionality(
    textDirection: direction,
    child: AcmeTheme(
      input: input,
      brightness: w.Brightness.light,
      child: w.Align(alignment: w.Alignment.topCenter, child: child),
    ),
  ),
);

List<TableRow> _rows(int count) => [
  for (var i = 0; i < count; i++) TableRow(id: '$i', cells: ['Row $i', 'x$i']),
];

const _two = [
  TableColumn(key: 'name', label: 'Name', sortable: true),
  TableColumn(key: 'code', label: 'Code'),
];

/// What scrolls a table's columns, which only a table too narrow for them has.
Finder get _sideways => find.byWidgetPredicate(
  (widget) => widget is w.Scrollable && widget.axis == w.Axis.horizontal,
);

double _top(WidgetTester tester, Finder finder) => tester.getRect(finder).top;

/// What takes a press at the middle of [finder].
bool _takesPress(WidgetTester tester, Finder finder) => tester
    .hitTestOnBinding(tester.getCenter(finder))
    .path
    .any((entry) => entry.target == tester.renderObject(finder));

void main() {
  test('a press asks for the rows ascending, then the other way', () {
    const ascending = TableSort('name', SortDirection.ascending);
    expect(nextSort(null, 'name'), ascending);
    expect(
      nextSort(ascending, 'name'),
      const TableSort('name', SortDirection.descending),
    );
    expect(
      nextSort(const TableSort('name', SortDirection.descending), 'name'),
      ascending,
    );
    expect(
      nextSort(ascending, 'size'),
      const TableSort('size', SortDirection.ascending),
    );
  });

  test('a column takes its share, and never less than its least width', () {
    expect(columnWidths([1, 3], [10, 10], 100), [25, 75]);
    expect(columnWidths([1, 3], [40, 10], 100), [40, 60]);
    // The second falls under its least width only once the first took its own.
    expect(columnWidths([1, 2, 2], [60, 38, 10], 120), [60, 38, 22]);
    expect(columnWidths([1, 3], [60, 70], 100), [60, 70]);
    expect(columnWidths([], [], 100), <double>[]);
  });

  const planets = [
    TableColumn(key: 'name', label: 'Name', sortable: true),
    TableColumn(key: 'kind', label: 'Kind'),
    TableColumn(key: 'moons', label: 'Moons', end: true),
  ];

  test('the columns are in the order given, those it does not name after the '
      'rest', () {
    List<String> keys([
      List<String> order = const [],
      List<String> hidden = const [],
    ]) => [
      for (final (index, column) in visibleTableColumns(planets, hidden, order))
        '${column.key} $index',
    ];
    expect(keys(), ['name 0', 'kind 1', 'moons 2']);
    expect(keys(['moons']), ['moons 2', 'name 0', 'kind 1']);
    expect(keys(['moons', 'gone', 'kind']), ['moons 2', 'kind 1', 'name 0']);
    expect(keys(['moons', 'kind', 'name'], ['kind']), ['moons 2', 'name 0']);
  });

  test('a column moves among the visible ones, and a hidden one keeps its '
      'place', () {
    expect(moveTableColumn(planets, [], [], 0, 2), ['kind', 'moons', 'name']);
    expect(moveTableColumn(planets, [], ['moons'], 0, 1), [
      'name',
      'moons',
      'kind',
    ]);
    expect(moveTableColumn(planets, ['kind'], [], 0, 1), [
      'moons',
      'kind',
      'name',
    ]);
    expect(moveTableColumn(planets, [], [], 1, 1), ['name', 'kind', 'moons']);
  });

  test('a column is let go after those whose middle the finger is past', () {
    final headers = headerSpans(
      [100, 40, 200],
      leading: 0,
      scrolled: 0,
      pinned: false,
    );
    List<int> from(int index, List<double> places) => [
      for (final at in places) tableDropPlace(headers, index, at),
    ];
    expect(from(0, [10, 119, 121, 239, 241, 999]), [0, 0, 1, 1, 2, 2]);
    expect(from(2, [-5, 49, 51, 119, 300]), [0, 0, 1, 1, 2]);
  });

  test('the headers go with the scroll, but for a first column that stays', () {
    List<double> starts(double scrolled, {required bool pinned}) => [
      for (final header in headerSpans(
        [100, 40, 200],
        leading: 32,
        scrolled: scrolled,
        pinned: pinned,
      ))
        header.start,
    ];
    expect(starts(0, pinned: false), [32, 132, 172]);
    expect(starts(50, pinned: false), [-18, 82, 122]);
    expect(starts(50, pinned: true), [32, 82, 122]);
  });

  group('the header', () {
    // behavior: Table.headerStaysInItsScroll
    for (final (count, name) in [(40, 'a table'), (300, 'a long table')]) {
      for (final sticky in [true, false]) {
        testWidgets('of $name with a height of its own '
            '${sticky ? 'stays with its filters' : 'goes with the rows'}', (
          tester,
        ) async {
          TableSort? asked;
          await tester.pumpWidget(
            _host(
              w.SizedBox(
                height: 300,
                child: Table(
                  label: 'Rows',
                  columns: _two,
                  rows: _rows(count),
                  filterable: true,
                  stickyHeader: sticky,
                  onSortChanged: (sort) => asked = sort,
                ),
              ),
            ),
          );
          final header = find.text('Name');
          final field = find.byType(w.EditableText).first;
          final before = (_top(tester, header), _top(tester, field));
          await tester.drag(find.text('Row 2'), const w.Offset(0, -60));
          await tester.pump();
          if (!sticky) {
            expect(_top(tester, header), before.$1 - 60);
            return;
          }
          await tester.drag(find.text('Row 5'), const w.Offset(0, -900));
          await tester.pump();
          expect(find.text('Row 0').hitTestable(), findsNothing);
          expect((_top(tester, header), _top(tester, field)), before);
          await tester.tap(header);
          expect(asked, const TableSort('name', SortDirection.ascending));
        });
      }
    }

    // behavior: Table.headerStaysInPage
    for (final sticky in [true, false]) {
      testWidgets(
        'of a table in a page ${sticky ? 'stays till the table ends' : 'goes with it'}',
        (tester) async {
          final page = w.ScrollController();
          addTearDown(page.dispose);
          TableSort? asked;
          await tester.pumpWidget(
            _host(
              w.SingleChildScrollView(
                controller: page,
                child: w.Column(
                  children: [
                    const w.SizedBox(height: 200),
                    Table(
                      label: 'Rows',
                      columns: _two,
                      rows: _rows(60),
                      filterable: true,
                      stickyHeader: sticky,
                      onSortChanged: (sort) => asked = sort,
                    ),
                    const w.SizedBox(height: 2000),
                  ],
                ),
              ),
            ),
          );
          final header = find.text('Name');
          final field = find.byType(w.EditableText).first;
          final inTable = _top(tester, header) - 200;
          final apart = _top(tester, field) - _top(tester, header);
          page.jumpTo(100);
          await tester.pump();
          expect(
            _top(tester, header),
            100 + inTable,
            reason: 'still on its way',
          );

          page.jumpTo(700);
          // One frame: the header is where it belongs in the frame that scrolls the page.
          await tester.pump();
          if (!sticky) {
            expect(_top(tester, header), 200 - 700 + inTable);
            return;
          }
          // Without the table's own line above it.
          expect(_top(tester, header), closeTo(inTable, 1));
          expect(_top(tester, field) - _top(tester, header), apart);
          expect(_takesPress(tester, header), isTrue);
          await tester.tap(header);
          expect(asked, const TableSort('name', SortDirection.ascending));

          // The last row takes it along.
          final last = tester.getRect(find.text('Row 59')).bottom;
          page.jumpTo(700 + last - 20);
          await tester.pump();
          expect(_top(tester, header), lessThan(0));
        },
      );
    }

    testWidgets('stays under what a page keeps at its top', (tester) async {
      tester.view.padding = const FakeViewPadding(top: 90);
      addTearDown(tester.view.reset);
      Future<double> stuckAt(List<w.Widget> before) async {
        final page = w.ScrollController();
        addTearDown(page.dispose);
        await tester.pumpWidget(
          _host(
            w.CustomScrollView(
              key: w.UniqueKey(),
              controller: page,
              slivers: [
                ...before,
                w.SliverToBoxAdapter(
                  child: Table(
                    label: 'Rows',
                    columns: _two,
                    rows: _rows(60),
                    stickyHeader: true,
                  ),
                ),
              ],
            ),
          ),
        );
        page.jumpTo(500);
        await tester.pump();
        return _top(tester, find.text('Name'));
      }

      // 90 physical pixels are 30 logical ones.
      final underStatusBar = await stuckAt(const []);
      expect(underStatusBar, inInclusiveRange(30, 50));
      final underBar = await stuckAt([
        const w.PinnedHeaderSliver(child: w.SizedBox(height: 70)),
      ]);
      expect(underBar - underStatusBar, 40);
    });

    testWidgets('is read before the rows wherever it stays', (tester) async {
      final page = w.ScrollController();
      addTearDown(page.dispose);
      await tester.pumpWidget(
        _host(
          w.SingleChildScrollView(
            controller: page,
            child: Table(
              label: 'Rows',
              columns: _two,
              rows: _rows(60),
              filterable: true,
              stickyHeader: true,
            ),
          ),
        ),
      );
      page.jumpTo(500);
      await tester.pump();
      final read = tester.semantics
          .simulatedAccessibilityTraversal(
            startNode: find.semantics.byLabel('Name'),
          )
          .map((node) => node.label)
          .toList();
      expect(read.first, 'Name');
      expect(read[1], 'Code');
      expect(read.indexWhere((label) => label.startsWith('Row')), 4);
    });
  });

  group('columns', () {
    const words = [
      TableColumn(key: 'name', label: 'Name'),
      TableColumn(key: 'team', label: 'Team'),
      TableColumn(key: 'place', label: 'Place'),
    ];
    const rows = [
      TableRow(id: '1', cells: ['Ada Lovelace', 'Infrastructure', 'Lisbon']),
      TableRow(id: '2', cells: ['Grace', 'Core and more', 'Wolverhampton']),
    ];

    /// Whether a line of the cell with [text] ends inside a word.
    bool breaksWords(WidgetTester tester, String text) {
      final cell = tester.renderObject<RenderParagraph>(
        find.descendant(of: find.text(text), matching: find.byType(w.RichText)),
      );
      return RegExp(r'\S+').allMatches(text).any((word) {
        final tops = cell
            .getBoxesForSelection(
              w.TextSelection(baseOffset: word.start, extentOffset: word.end),
            )
            .map((box) => box.top.round())
            .toSet();
        return tops.length > 1;
      });
    }

    // behavior: Table.wordsStayWhole
    for (final width in [200.0, 420.0, 700.0]) {
      testWidgets('$width wide never break a word', (tester) async {
        await tester.pumpWidget(
          _host(
            w.SizedBox(
              width: width,
              child: const Table(label: 'People', columns: words, rows: rows),
            ),
          ),
        );
        expect(tester.takeException(), isNull);
        for (final row in rows) {
          for (final cell in row.cells) {
            expect(breaksWords(tester, cell), isFalse, reason: cell);
          }
        }
        // One width for a column, in its header and in every row.
        for (final (header, cells) in [
          ('Team', ['Infrastructure', 'Core and more']),
          ('Place', ['Lisbon', 'Wolverhampton']),
        ]) {
          for (final cell in cells) {
            expect(
              tester.getRect(find.text(cell)).left,
              tester.getRect(find.text(header)).left,
              reason: cell,
            );
          }
        }
        expect(_sideways, width < 700 ? findsOneWidget : findsNothing);
      });
    }

    testWidgets('follow a larger text and a longer word', (tester) async {
      Future<double> place(List<TableRow> rows, {double scale = 1}) async {
        await tester.pumpWidget(
          _host(
            w.MediaQuery(
              data: w.MediaQueryData(textScaler: w.TextScaler.linear(scale)),
              child: w.SizedBox(
                width: 300,
                child: Table(label: 'People', columns: words, rows: rows),
              ),
            ),
          ),
        );
        return tester.getRect(find.text('Place')).left;
      }

      final before = await place(rows);
      expect(await place(rows, scale: 1.5), greaterThan(before + 50));
      expect(
        await place([
          ...rows,
          const TableRow(id: '3', cells: ['x', 'Telecommunications', 'x']),
        ]),
        greaterThan(before + 20),
      );
    });

    // behavior: Table.firstColumnStays
    for (final direction in w.TextDirection.values) {
      for (final sticky in [true, false]) {
        testWidgets('scroll sideways ${direction.name}, the first '
            '${sticky ? 'in place' : 'with them'}', (tester) async {
          final pressed = <List<String>>[];
          await tester.pumpWidget(
            _host(
              direction: direction,
              w.SizedBox(
                width: 420,
                child: Table(
                  label: 'People',
                  columns: words,
                  rows: rows,
                  selectable: true,
                  selectedRows: const ['2'],
                  onSelectedRowsChanged: pressed.add,
                  filterable: true,
                  stickyHeader: true,
                  stickyFirstColumn: sticky,
                ),
              ),
            ),
          );
          double left(Finder finder) => tester.getRect(finder).left;
          final first = [
            find.text('Name'),
            find.text('Grace'),
            find.byType(Checkbox).first,
            find.byType(Checkbox).last,
            find.byType(w.EditableText).first,
          ];
          final others = [
            find.text('Team'),
            find.text('Core and more'),
            find.byType(w.EditableText).at(1),
          ];
          final before = [...first, ...others].map(left).toList();
          final by = direction == w.TextDirection.ltr ? -100.0 : 100.0;
          await tester.drag(find.text('Infrastructure'), w.Offset(by, 0));
          await tester.pump();
          final moved = [
            for (final (index, part) in [...first, ...others].indexed)
              left(part) - before[index],
          ];
          expect(moved, [
            for (final _ in first) sticky ? 0 : by,
            for (final _ in others) by,
          ]);
          if (sticky) {
            // It takes the presses over the cells that went under it.
            await tester.tap(find.byType(Checkbox).last);
            expect(pressed, [<String>[]]);
          }
        });
      }
    }

    testWidgets('a stuck column covers what goes under it', (tester) async {
      final boundary = w.GlobalKey();
      await tester.pumpWidget(
        _host(
          w.RepaintBoundary(
            key: boundary,
            child: const w.SizedBox(
              width: 420,
              child: Table(
                label: 'People',
                columns: words,
                rows: [
                  TableRow(id: '1', cells: ['Ada', 'Infrastructure', 'x']),
                ],
                stickyFirstColumn: true,
              ),
            ),
          ),
        ),
      );
      Future<List<int>> lead() async {
        final object =
            boundary.currentContext!.findRenderObject()!
                as RenderRepaintBoundary;
        final image = await object.toImage();
        final pixels = (await image.toByteData())!.buffer.asUint32List();
        return [
          for (var y = 4; y < image.height - 4; y++)
            ...pixels.sublist(y * image.width + 4, y * image.width + 80),
        ];
      }

      await tester.runAsync(() async {
        final before = await lead();
        await tester.drag(find.text('Infrastructure'), const w.Offset(-120, 0));
        await tester.pump();
        expect(await lead(), before);
      });
    });

    testWidgets('the keyboard brings a cell that is out of view into it', (
      tester,
    ) async {
      await tester.pumpWidget(
        _host(
          const w.SizedBox(
            width: 420,
            child: Table(
              label: 'People',
              columns: words,
              rows: rows,
              filterable: true,
              stickyFirstColumn: true,
            ),
          ),
        ),
      );
      final fields = find.byType(w.EditableText);
      await tester.tap(fields.first);
      await tester.pump();
      for (var i = 0; i < 2; i++) {
        await tester.sendKeyEvent(LogicalKeyboardKey.tab);
        await tester.pumpAndSettle();
      }
      final table = tester.getRect(find.byType(Table));
      expect(tester.getRect(fields.last).right, lessThanOrEqualTo(table.right));
      await tester.sendKeyDownEvent(LogicalKeyboardKey.shift);
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.shift);
      await tester.pumpAndSettle();
      // Beside the stuck column, not under it.
      expect(
        tester.getRect(fields.at(1)).left,
        greaterThanOrEqualTo(tester.getRect(fields.first).right),
      );
    });

    testWidgets('scroll sideways for a screen reader', (tester) async {
      await tester.pumpWidget(
        _host(
          const w.SizedBox(
            width: 420,
            child: Table(label: 'People', columns: words, rows: rows),
          ),
        ),
      );
      final before = tester.getRect(find.text('Team')).left;
      final table = find.semantics.byLabel('People');
      tester.semantics.scrollLeft(scrollable: table);
      await tester.pump();
      expect(tester.getRect(find.text('Team')).left, lessThan(before));
      tester.semantics.scrollRight(scrollable: table);
      await tester.pump();
      expect(tester.getRect(find.text('Team')).left, before);
    });
  });

  testWidgets('every part of a table is in a cell of a row', (tester) async {
    await tester.pumpWidget(
      _host(
        Table(
          label: 'People',
          columns: const [
            TableColumn(key: 'name', label: 'Name', sortable: true),
            TableColumn(key: 'team', label: 'Team', editable: true),
          ],
          rows: const [
            TableRow(id: '1', cells: ['Ada', 'Core'], details: 'First'),
            TableRow(id: '2', cells: ['Grace', 'Platform']),
          ],
          selectable: true,
          expandable: true,
          expandedRows: const ['1'],
          filterable: true,
          editable: true,
          columnToggle: true,
          groupBy: 'team',
          pageSize: 1,
          totalRows: 2,
          onPageChanged: (_) {},
        ),
      ),
    );
    // The framework refuses a table whose children are not rows, and rows of other than cells.
    expect(tester.takeException(), isNull);
    final names = <String>[];
    void read(SemanticsNode node) {
      if (node.label.isNotEmpty) names.add(node.label);
      node.visitChildren((child) {
        read(child);
        return true;
      });
    }

    read(find.semantics.byLabel('People').evaluate().single);
    expect(
      names,
      containsAll(['People', 'Name', 'Select all', 'Core (1)', 'First']),
    );
  });

  testWidgets('an edited cell keeps its text when the table starts to scroll', (
    tester,
  ) async {
    Future<void> show(double width) => tester.pumpWidget(
      _host(
        w.SizedBox(
          width: width,
          child: const Table(
            label: 'People',
            columns: [
              TableColumn(key: 'name', label: 'Name', editable: true),
              TableColumn(key: 'team', label: 'Team'),
            ],
            rows: [
              TableRow(id: '1', cells: ['Ada', 'Infrastructure']),
            ],
            editable: true,
          ),
        ),
      ),
    );
    await show(700);
    await tester.tap(find.text('Ada'));
    await tester.pump();
    await tester.enterText(find.byType(w.EditableText), 'Lovelace');
    await tester.pump();
    await show(200);
    await tester.pump();
    expect(tester.takeException(), isNull);
    expect(tester.getRect(find.text('Infrastructure')).right, greaterThan(500));
    final field = tester.widget<w.EditableText>(find.byType(w.EditableText));
    expect(field.controller.text, 'Lovelace');
    expect(field.focusNode.hasFocus, isTrue);
  });

  // behavior: Table.paginates
  group('a table that keeps its own page', () {
    Finder pager(String page) =>
        find.descendant(of: find.byType(Pagination), matching: find.text(page));

    testWidgets('goes to the page that is pressed', (tester) async {
      Future<void> show({void Function(int)? onPageChanged}) =>
          tester.pumpWidget(
            _host(
              Table(
                key: w.ValueKey(onPageChanged != null),
                label: 'Rows',
                columns: _two,
                rows: _rows(3),
                pageSize: 2,
                onPageChanged: onPageChanged,
              ),
            ),
          );
      final asked = <int>[];
      for (final onPageChanged in [null, asked.add]) {
        await show(onPageChanged: onPageChanged);
        expect(find.text('Row 1'), findsOneWidget);
        expect(find.text('Row 2'), findsNothing);
        await tester.tap(pager('2'));
        await tester.pump();
        expect(find.text('Row 1'), findsNothing);
        expect(find.text('Row 2'), findsOneWidget);
      }
      expect(asked, [2]);
    });

    testWidgets('starts another page at its first row', (tester) async {
      await tester.pumpWidget(
        _host(
          w.SizedBox(
            height: 300,
            child: Table(
              label: 'Rows',
              columns: _two,
              rows: _rows(80),
              pageSize: 40,
            ),
          ),
        ),
      );
      await tester.drag(find.text('Row 3'), const w.Offset(0, -200));
      await tester.pump();
      expect(find.text('Row 0').hitTestable(), findsNothing);
      await tester.tap(pager('2'));
      await tester.pump();
      expect(find.text('Row 40').hitTestable(), findsOneWidget);
    });

    testWidgets('shows the last page for one past it', (tester) async {
      Future<void> show({int? page, List<TableFilter>? filters}) =>
          tester.pumpWidget(
            _host(
              Table(
                label: 'Rows',
                columns: _two,
                rows: _rows(5),
                pageSize: 2,
                page: page,
                filters: filters,
              ),
            ),
          );
      await show(page: 9);
      expect(find.text('Row 4'), findsOneWidget);
      expect(tester.widget<Pagination>(find.byType(Pagination)).value, 3);

      // On its own third page, a filter leaves it one.
      await show();
      await tester.tap(pager('3'));
      await tester.pump();
      expect(find.text('Row 4'), findsOneWidget);
      await show(
        filters: const [TableFilter(column: 'name', value: 'Row 1')],
      );
      expect(find.text('Row 1'), findsOneWidget);
      expect(find.byType(Pagination), findsNothing);
    });
  });

  // behavior: Table.filtersWithoutAccents
  testWidgets('a filter finds a cell without its accents', (tester) async {
    for (final (typed, found, other) in const [
      ('jose', 'José', 'Müller'),
      ('MULLER', 'Müller', 'José'),
      (' müller ', 'Müller', 'José'),
    ]) {
      await tester.pumpWidget(
        _host(
          Table(
            label: 'People',
            columns: const [TableColumn(key: 'name', label: 'Name')],
            rows: const [
              TableRow(id: '1', cells: ['José']),
              TableRow(id: '2', cells: ['Müller']),
            ],
            filters: [TableFilter(column: 'name', value: typed)],
          ),
        ),
      );
      expect(find.text(found), findsOneWidget);
      expect(find.text(other), findsNothing);
    }
  });

  // behavior: Table.columnsDecide
  group('what a column says of itself wins over the table', () {
    for (final on in [false, true]) {
      testWidgets('that has it ${on ? 'on' : 'off'}', (tester) async {
        await tester.pumpWidget(
          _host(
            Table(
              label: 'Rows',
              columns: const [
                TableColumn(key: 'silent', label: 'Silent'),
                TableColumn(
                  key: 'yes',
                  label: 'Yes',
                  filterable: true,
                  editable: true,
                  hideable: true,
                ),
                TableColumn(
                  key: 'no',
                  label: 'No',
                  filterable: false,
                  editable: false,
                  hideable: false,
                ),
              ],
              rows: const [
                TableRow(id: '1', cells: ['a', 'b', 'c']),
              ],
              filterable: on,
              editable: on,
              columnToggle: true,
            ),
          ),
        );
        expect([
          for (final field in tester.widgetList<w.EditableText>(
            find.byType(w.EditableText),
          ))
            tester
                .getRect(find.byWidget(field))
                .left
                .compareTo(tester.getRect(find.text('Yes')).left - 20),
        ], on ? [-1, 1] : [1]);
        for (final (cell, edits) in [('a', on), ('b', true), ('c', false)]) {
          expect(
            find.bySemanticsLabel(RegExp('^$cell, Edit cell')),
            edits ? findsOneWidget : findsNothing,
            reason: cell,
          );
        }
        await tester.tap(find.text('Columns'));
        await tester.pump();
        expect(
          tester
              .widgetList<Checkbox>(find.byType(Checkbox))
              .map((box) => box.label),
          ['Silent', 'Yes'],
        );
      });
    }
  });

  // behavior: Table.editsCells
  group('an edited cell', () {
    final field = find.byType(w.EditableText);
    late List<TableCellEdit> edits;
    const typed = TableCellEdit(rowId: '1', column: 'name', value: 'Lovelace');

    Future<void> open(WidgetTester tester, {bool typing = true}) async {
      edits = [];
      await tester.pumpWidget(
        _host(
          w.Column(
            children: [
              Table(
                label: 'People',
                columns: const [
                  TableColumn(key: 'name', label: 'Name'),
                  TableColumn(key: 'team', label: 'Team'),
                ],
                rows: const [
                  TableRow(id: '1', cells: ['Ada', 'Core']),
                  TableRow(id: '2', cells: ['Grace', 'Platform']),
                  TableRow(id: '3', cells: ['Alan', 'Design']),
                ],
                editable: true,
                pageSize: 2,
                onCellEdit: edits.add,
              ),
              SearchField(label: 'Elsewhere', value: '', onChanged: (_) {}),
            ],
          ),
        ),
      );
      await tester.tap(find.text('Ada'));
      await tester.pumpAndSettle();
      if (typing) await tester.enterText(field.first, 'Lovelace');
      await tester.pump();
    }

    testWidgets('is handed over once on Enter', (tester) async {
      await open(tester);
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pumpAndSettle();
      expect(edits, [typed]);
      expect(field, findsOneWidget);

      // The key of a phone's keyboard, which also takes the focus from the field.
      await open(tester);
      await tester.testTextInput.receiveAction(TextInputAction.done);
      await tester.pumpAndSettle();
      expect(edits, [typed]);
    });

    testWidgets('is handed over once as the focus leaves it', (tester) async {
      await open(tester);
      await tester.tap(field.last);
      await tester.pumpAndSettle();
      expect(edits, [typed]);
      expect(field, findsOneWidget);
    });

    testWidgets('stays as it was on Escape', (tester) async {
      await open(tester);
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(edits, isEmpty);
      expect(field, findsOneWidget);
      expect(find.text('Ada'), findsOneWidget);
    });

    testWidgets('keeps the Enter and Escape of an input method', (
      tester,
    ) async {
      await open(tester);
      tester.testTextInput.updateEditingValue(
        const TextEditingValue(
          text: '한글',
          selection: w.TextSelection.collapsed(offset: 2),
          composing: TextRange(start: 1, end: 2),
        ),
      );
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(edits, isEmpty);
      expect(field, findsNWidgets(2));
      tester.testTextInput.updateEditingValue(
        const TextEditingValue(
          text: '한글',
          selection: w.TextSelection.collapsed(offset: 2),
        ),
      );
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      expect(edits.single.value, '한글');
    });

    // A touch leaves the focus where it is, and a mouse takes it as it goes down.
    for (final (kind, platform) in [
      (PointerDeviceKind.touch, TargetPlatform.android),
      (PointerDeviceKind.mouse, TargetPlatform.macOS),
    ]) {
      final variant = TargetPlatformVariant.only(platform);
      testWidgets('is handed over before another opens by ${kind.name}', (
        tester,
      ) async {
        await open(tester);
        await tester.tap(find.text('Platform'), kind: kind);
        await tester.pumpAndSettle();
        expect(edits, [typed]);
        final next = tester.widget<w.EditableText>(field.first);
        expect(next.controller.text, 'Platform');
        expect(next.focusNode.hasFocus, isTrue);
        await tester.sendKeyEvent(LogicalKeyboardKey.enter);
        expect(edits, [
          typed,
          const TableCellEdit(rowId: '2', column: 'team', value: 'Platform'),
        ]);
      }, variant: variant);

      testWidgets('is handed over before its page goes by ${kind.name}', (
        tester,
      ) async {
        await open(tester);
        await tester.tap(
          find.descendant(
            of: find.byType(Pagination),
            matching: find.text('2'),
          ),
          kind: kind,
        );
        await tester.pumpAndSettle();
        expect(find.text('Alan'), findsOneWidget);
        expect(edits, [typed]);
      }, variant: variant);

      testWidgets('takes a press on its buttons by ${kind.name}', (
        tester,
      ) async {
        await open(tester);
        await tester.tap(find.bySemanticsLabel('Cancel'), kind: kind);
        await tester.pumpAndSettle();
        expect(edits, isEmpty);
        expect(field, findsOneWidget);
        await open(tester);
        await tester.tap(find.bySemanticsLabel('Confirm'), kind: kind);
        await tester.pumpAndSettle();
        expect(edits, [typed]);
      }, variant: variant);
    }

    testWidgets('lets the Tab key reach its buttons', (tester) async {
      await open(tester);
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pumpAndSettle();
      expect(edits, isEmpty);
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(edits, isEmpty);
      expect(field, findsOneWidget);
    });
  });

  const services = [
    TableRow(
      id: 'api',
      cells: ['Gateway', 'Running', ''],
      details: 'Two regions.',
    ),
    TableRow(id: 'mail', cells: ['Mail', 'Stopped', '']),
  ];
  const drawn = [
    TableColumn(key: 'name', label: 'Service'),
    TableColumn(key: 'state', label: 'State', filterable: true, custom: true),
    TableColumn(key: 'action', label: 'Action', custom: true, minWidth: 160),
  ];

  // behavior: Table.drawsCustomCells
  testWidgets('the app draws the cells of a custom column', (tester) async {
    await tester.pumpWidget(
      _host(
        Table(
          label: 'Services',
          columns: drawn,
          rows: services,
          editable: true,
          renderCell: (cell) => Badge(
            label: cell.column == 'state'
                ? '${cell.rowId} is ${cell.value}'
                : 'Stop ${cell.rowId}',
          ),
        ),
      ),
    );
    expect(find.text('api is Running'), findsOneWidget);
    expect(find.text('Stop mail'), findsOneWidget);
    // Only the column of text is the table's to edit.
    expect(find.bySemanticsLabel(RegExp('Edit cell')), findsNWidgets(2));
    await tester.enterText(find.byType(w.EditableText), 'runn');
    await tester.pumpAndSettle();
    expect(find.text('mail is Stopped'), findsNothing);
    expect(find.text('api is Running'), findsOneWidget);
  });

  testWidgets('a column is no narrower than it says', (tester) async {
    await tester.pumpWidget(
      _host(
        w.SizedBox(
          width: 300,
          child: Table(
            label: 'Services',
            columns: drawn,
            rows: services.sublist(0, 1),
            renderCell: (cell) => w.SizedBox(
              key: w.ValueKey(cell.column),
              width: double.infinity,
              height: 10,
            ),
          ),
        ),
      ),
    );
    double width(String column) =>
        tester.getSize(find.byKey(w.ValueKey(column))).width;
    // Less the padding of the cell.
    expect(width('action'), 160 - 2 * defaultTheme.space.s3);
    expect(width('state'), lessThan(width('action')));
  });

  // behavior: Table.pressesRows
  testWidgets('a row is pressed anywhere but on what its cells hold', (
    tester,
  ) async {
    final handle = tester.ensureSemantics();
    final pressed = <String>[], stopped = <String>[], selected = <String>[];
    await tester.pumpWidget(
      _host(
        Table(
          label: 'Services',
          columns: drawn,
          rows: services,
          selectable: true,
          expandable: true,
          onSelectedRowsChanged: selected.addAll,
          renderCell: (cell) => cell.column == 'state'
              ? Badge(label: cell.value)
              : Button(
                  label: 'Stop ${cell.rowId}',
                  onPressed: () => stopped.add(cell.rowId),
                ),
          onRowPressed: pressed.add,
        ),
      ),
    );
    await tester.tap(find.text('Running'));
    expect(pressed, ['api']);
    await tester.tap(find.text('Stop api'));
    await tester.tap(find.byType(Checkbox).at(1));
    await tester.tap(find.bySemanticsLabel('Expand row'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Two regions.'));
    expect(stopped, ['api']);
    expect(selected, ['api']);
    expect(pressed, ['api']);
    // A screen reader presses the row on its first text, and the keyboard on the row.
    final button = tester.getSemantics(find.text('Mail'));
    expect(
      button,
      isSemantics(isButton: true, hasTapAction: true, label: 'Mail'),
    );
    tester.semantics.tap(find.semantics.byLabel('Mail'));
    expect(pressed, ['api', 'mail']);
    w.Focus.of(tester.element(find.text('Mail'))).requestFocus();
    await tester.pump();
    await tester.sendKeyEvent(LogicalKeyboardKey.enter);
    expect(pressed, ['api', 'mail', 'mail']);
    handle.dispose();
  });

  testWidgets('a row whose every cell is edited cannot be pressed', (
    tester,
  ) async {
    final pressed = <String>[];
    await tester.pumpWidget(
      _host(
        Table(
          label: 'Services',
          columns: const [TableColumn(key: 'name', label: 'Service')],
          rows: services,
          editable: true,
          onRowPressed: pressed.add,
        ),
      ),
    );
    await tester.tap(find.text('Mail'));
    await tester.pumpAndSettle();
    expect(find.byType(w.EditableText), findsOneWidget);
    expect(pressed, isEmpty);
  });

  // behavior: Table.movesColumns
  group('a column is put in order by the grip in its header', () {
    const columns = [
      ...planets,
      TableColumn(key: 'year', label: 'Year', end: true),
    ];
    const jupiter = [
      TableRow(id: 'jupiter', cells: ['Jupiter', 'Gas', '95', '12']),
    ];
    final grips = find.byWidgetPredicate(
      (widget) =>
          widget is w.Semantics &&
          (widget.properties.slider ?? false) &&
          (widget.properties.label ?? '').startsWith('Move column: '),
    );
    Finder grip(String column) => find.byWidgetPredicate(
      (widget) =>
          widget is w.Semantics &&
          widget.properties.label == 'Move column: $column',
    );

    /// The columns by the places of their grips, from the edge the line starts at.
    List<String> order(WidgetTester tester, {bool ltr = true}) {
      final found = [
        for (final element in grips.evaluate())
          (
            tester.getCenter(find.byElementPredicate((e) => e == element)).dx,
            (element.widget as w.Semantics).properties.label!.substring(13),
          ),
      ]..sort((a, b) => ltr ? a.$1.compareTo(b.$1) : b.$1.compareTo(a.$1));
      return [for (final (_, column) in found) column];
    }

    /// The texts of the one row, in the order they are shown.
    List<String> cells(WidgetTester tester, {bool ltr = true}) =>
        [...jupiter.first.cells]..sort((a, b) {
          final (left, right) = (
            tester.getCenter(find.text(a)).dx,
            tester.getCenter(find.text(b)).dx,
          );
          return ltr ? left.compareTo(right) : right.compareTo(left);
        });

    /// Where a share of the header of [column] is, which its grip starts and the next one ends.
    double within(
      WidgetTester tester,
      String column,
      double share, {
      required bool ltr,
    }) {
      double start(String column) => ltr
          ? tester.getRect(grip(column)).left
          : tester.getRect(grip(column)).right;
      final shown = order(tester, ltr: ltr);
      final next = shown.indexOf(column) + 1;
      final table = tester.getRect(find.byType(Table));
      final end = next == shown.length
          ? (ltr ? table.right : table.left)
          : start(shown[next]);
      return start(column) + (end - start(column)) * share;
    }

    for (final direction in w.TextDirection.values) {
      for (final kind in [PointerDeviceKind.touch, PointerDeviceKind.mouse]) {
        testWidgets('which is dragged ${direction.name} by ${kind.name}', (
          tester,
        ) async {
          final ltr = direction == w.TextDirection.ltr;
          final orders = <List<String>>[];
          final page = w.ScrollController();
          addTearDown(page.dispose);
          await tester.pumpWidget(
            _host(
              direction: direction,
              w.SingleChildScrollView(
                controller: page,
                child: w.SizedBox(
                  height: 2000,
                  child: w.Column(
                    crossAxisAlignment: w.CrossAxisAlignment.stretch,
                    children: [
                      Table(
                        label: 'Planets',
                        columns: columns,
                        rows: jupiter,
                        reorderableColumns: true,
                        onColumnOrderChanged: orders.add,
                        onSortChanged: (sort) => fail('sorted by $sort'),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          );
          expect(order(tester, ltr: ltr), ['Name', 'Kind', 'Moons', 'Year']);
          var finger = await tester.startGesture(
            tester.getCenter(grip('Name')),
            kind: kind,
          );
          // A finger that strays up and down still moves the column, and not the page.
          await finger.moveBy(const w.Offset(0, -40));
          await finger.moveTo(
            w.Offset(within(tester, 'Moons', 0.8, ltr: ltr), 5),
          );
          await tester.pump();
          expect(orders, isEmpty);
          await finger.up();
          await tester.pump();
          expect(page.offset, 0);
          // Once, however many columns it went past.
          expect(orders, [
            ['kind', 'moons', 'name', 'year'],
          ]);
          expect(order(tester, ltr: ltr), ['Kind', 'Moons', 'Name', 'Year']);
          // The cells go with their column.
          expect(cells(tester, ltr: ltr), ['Gas', '95', 'Jupiter', '12']);
          finger = await tester.startGesture(
            tester.getCenter(grip('Year')),
            kind: kind,
          );
          await finger.moveTo(
            w.Offset(within(tester, 'Kind', 0.2, ltr: ltr), 5),
          );
          await finger.up();
          await tester.pump();
          expect(orders.last, ['year', 'kind', 'moons', 'name']);
        });
      }
    }

    testWidgets('and not where the drag is given up, or ends where it began', (
      tester,
    ) async {
      await tester.pumpWidget(
        _host(
          Table(
            label: 'Planets',
            columns: columns,
            rows: jupiter,
            reorderableColumns: true,
            onColumnOrderChanged: (keys) => fail('moved to $keys'),
          ),
        ),
      );
      final from = tester.getCenter(grip('Kind'));
      final far = w.Offset(within(tester, 'Year', 0.9, ltr: true), from.dy);
      var finger = await tester.startGesture(from);
      await finger.moveTo(far);
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await finger.up();
      finger = await tester.startGesture(from);
      await finger.moveTo(far);
      await finger.cancel();
      finger = await tester.startGesture(from);
      await finger.moveTo(far);
      await finger.moveTo(from);
      await finger.up();
      await tester.pump();
      expect(order(tester), ['Name', 'Kind', 'Moons', 'Year']);
    });

    for (final (direction, sticky) in [
      (w.TextDirection.ltr, false),
      (w.TextDirection.ltr, true),
      (w.TextDirection.rtl, true),
    ]) {
      testWidgets('near the edge of a table that scrolls ${direction.name}, '
          '${sticky ? 'whose first column stays' : 'which goes along'}', (
        tester,
      ) async {
        final ltr = direction == w.TextDirection.ltr;
        final orders = <List<String>>[];
        await tester.pumpWidget(
          _host(
            direction: direction,
            w.SizedBox(
              width: 402,
              child: Table(
                label: 'Planets',
                columns: [
                  for (final column in columns)
                    TableColumn(
                      key: column.key,
                      label: column.label,
                      minWidth: 150,
                    ),
                ],
                rows: jupiter,
                stickyFirstColumn: sticky,
                reorderableColumns: true,
                onColumnOrderChanged: orders.add,
              ),
            ),
          ),
        );
        final position = tester.state<w.ScrollableState>(_sideways).position;
        expect(position.maxScrollExtent, 200);
        final finger = await tester.startGesture(
          tester.getCenter(grip('Kind')),
        );
        // Far from the edge neither the drag nor the table scrolls.
        await finger.moveBy(w.Offset(ltr ? 40 : -40, 0));
        await tester.pumpAndSettle();
        expect(position.pixels, 0);
        final table = tester.getRect(find.byType(Table));
        await finger.moveTo(
          w.Offset(ltr ? table.right - 4 : table.left + 4, 10),
        );
        await tester.pumpAndSettle();
        expect(position.pixels, 200);
        await finger.up();
        await tester.pump();
        expect(orders, [
          ['name', 'moons', 'year', 'kind'],
        ]);
      });
    }

    for (final direction in w.TextDirection.values) {
      for (final width in [200.0, 800.0]) {
        testWidgets('with the arrow keys ${direction.name} in $width, and the '
            'focus stays on it', (tester) async {
          final ltr = direction == w.TextDirection.ltr;
          var given = ['moons', 'name'];
          final orders = <List<String>>[];
          await tester.pumpWidget(
            _host(
              direction: direction,
              w.StatefulBuilder(
                builder: (_, setState) => w.SizedBox(
                  width: width,
                  child: Table(
                    label: 'Planets',
                    columns: columns,
                    rows: jupiter,
                    stickyFirstColumn: true,
                    reorderableColumns: true,
                    columnOrder: given,
                    onColumnOrderChanged: (keys) {
                      orders.add(keys);
                      setState(() => given = keys);
                    },
                  ),
                ),
              ),
            ),
          );
          // The columns that the order does not name come after those it does.
          expect(order(tester, ltr: ltr), ['Moons', 'Name', 'Kind', 'Year']);
          final (onward, back) = ltr
              ? (LogicalKeyboardKey.arrowRight, LogicalKeyboardKey.arrowLeft)
              : (LogicalKeyboardKey.arrowLeft, LogicalKeyboardKey.arrowRight);
          await tester.sendKeyEvent(LogicalKeyboardKey.tab);
          await tester.pump();
          Future<void> press(LogicalKeyboardKey key, List<String> keys) async {
            await tester.sendKeyEvent(key);
            await tester.pump();
            await tester.pump();
            expect(orders.last, keys);
            final focused = w.FocusManager.instance.primaryFocus!.context!;
            expect(
              find.ancestor(
                of: find.byElementPredicate((element) => element == focused),
                matching: grip('Moons'),
              ),
              findsOneWidget,
            );
            // Where it is now the table scrolls to.
            expect(grip('Moons').hitTestable(), findsOneWidget);
          }

          await press(onward, ['name', 'moons', 'kind', 'year']);
          await press(LogicalKeyboardKey.end, [
            'name',
            'kind',
            'year',
            'moons',
          ]);
          // There is nowhere to go from the end.
          await press(onward, ['name', 'kind', 'year', 'moons']);
          expect(orders, hasLength(2));
          await press(back, ['name', 'kind', 'moons', 'year']);
          await press(LogicalKeyboardKey.home, [
            'moons',
            'name',
            'kind',
            'year',
          ]);
        });
      }
    }

    testWidgets('which assistive technology has as a slider', (tester) async {
      final semantics = tester.ensureSemantics();
      final orders = <List<String>>[];
      await tester.pumpWidget(
        _host(
          Table(
            label: 'Planets',
            columns: columns,
            rows: jupiter,
            hiddenColumns: const ['kind', 'year'],
            reorderableColumns: true,
            onColumnOrderChanged: orders.add,
          ),
        ),
      );
      SemanticsNode node() => tester.getSemantics(grip('Name'));
      final before = node().id;
      expect(
        node(),
        matchesSemantics(
          label: 'Move column: Name',
          isSlider: true,
          isFocusable: true,
          hasFocusAction: true,
          value: '1 / 2',
          increasedValue: '2 / 2',
          decreasedValue: '1 / 2',
          hasIncreaseAction: true,
        ),
      );
      tester.semantics.increase(find.semantics.byLabel('Move column: Name'));
      await tester.pump();
      // The hidden columns keep their places, as the visible ones pass them.
      expect(orders, [
        ['moons', 'kind', 'name', 'year'],
      ]);
      expect(
        node(),
        matchesSemantics(
          label: 'Move column: Name',
          isSlider: true,
          isFocusable: true,
          hasFocusAction: true,
          value: '2 / 2',
          increasedValue: '2 / 2',
          decreasedValue: '1 / 2',
          hasDecreaseAction: true,
        ),
      );
      // The same node, with which a screen reader stays.
      expect(node().id, before);
      tester.semantics.decrease(find.semantics.byLabel('Move column: Name'));
      await tester.pump();
      expect(orders.last, ['name', 'kind', 'moons', 'year']);
      semantics.dispose();
    });

    testWidgets('as high as a row with a checkbox', (tester) async {
      await tester.pumpWidget(
        _host(
          input: Input.touch,
          Table(
            label: 'Planets',
            columns: columns,
            rows: jupiter,
            selectable: true,
            reorderableColumns: true,
          ),
        ),
      );
      final size = tester.getSize(grip('Moons'));
      expect(size.width, greaterThanOrEqualTo(32));
      expect(size.height, greaterThanOrEqualTo(44));
    });
  });
}
