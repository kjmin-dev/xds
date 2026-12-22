import 'package:acme_ui/acme_ui.dart';
import 'package:flutter/gestures.dart' show PointerScrollEvent;
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' as w;
import 'package:flutter_test/flutter_test.dart';

w.Widget _host(w.Widget child, {Input input = Input.pointer}) => w.WidgetsApp(
  color: defaultTheme.light.backgroundBase,
  pageRouteBuilder: <T>(settings, builder) => w.PageRouteBuilder<T>(
    settings: settings,
    pageBuilder: (context, _, _) => builder(context),
  ),
  home: AcmeTheme(
    input: input,
    brightness: w.Brightness.light,
    child: w.Align(alignment: w.Alignment.topCenter, child: child),
  ),
);

/// Rows of different heights: every third has two lines, and every tenth is a separator.
List<MenuItem> _items(int count, {ValueChanged<int>? onSelected}) => [
  for (var i = 0; i < count; i++)
    if (i % 10 == 9)
      const MenuItem.separator()
    else
      MenuItem(
        label: i % 3 == 0 ? 'Row $i\nAbout row $i' : 'Row $i',
        onSelected: () => onSelected?.call(i),
      ),
];

w.Widget _menu(List<MenuItem> items) => Menu(
  label: 'Rows',
  trigger: (open) => Button(label: 'Rows', onPressed: open),
  items: items,
  defaultOpen: true,
);

List<SelectOption<int>> _options(int count) => [
  for (var i = 0; i < count; i++)
    SelectOption(
      value: i,
      label: 'Row $i',
      description: i.isOdd ? 'About row $i' : null,
    ),
];

Finder _row(int index) => find.textContaining(RegExp('^Row $index(\n|\$)'));

Finder get _list => find.byType(w.Scrollable).last;

/// The text of the row that has the focus.
String? _focused(WidgetTester tester) {
  final at = w.FocusManager.instance.primaryFocus!.context!;
  final texts = find.descendant(
    of: find.byElementPredicate((element) => element == at),
    matching: find.byType(w.Text),
  );
  return texts.evaluate().length > 2
      ? null
      : tester.widget<w.Text>(texts.first).data?.split('\n').first;
}

void _expectInView(WidgetTester tester, int index) {
  final view = tester.getRect(_list), row = tester.getRect(_row(index));
  expect(row.top, greaterThanOrEqualTo(view.top), reason: 'Row $index');
  expect(row.bottom, lessThanOrEqualTo(view.bottom), reason: 'Row $index');
}

int get _built => find.textContaining(RegExp(r'^Row \d+')).evaluate().length;

void main() {
  group('a long menu with a pointer', () {
    testWidgets('has the keys reach rows that are not built', (tester) async {
      await tester.pumpWidget(_host(_menu(_items(300))));
      await tester.pumpAndSettle();
      expect(_focused(tester), 'Row 0');
      expect(_built, lessThan(60));

      for (final (key, row) in [
        (LogicalKeyboardKey.arrowUp, 298),
        (LogicalKeyboardKey.arrowUp, 297),
        (LogicalKeyboardKey.home, 0),
        (LogicalKeyboardKey.end, 298),
        (LogicalKeyboardKey.arrowDown, 0),
        (LogicalKeyboardKey.arrowDown, 1),
      ]) {
        await tester.sendKeyEvent(key);
        await tester.pumpAndSettle();
        expect(_focused(tester), 'Row $row');
        _expectInView(tester, row);
        expect(_built, lessThan(60));
      }
      // The last row is at the bottom edge, with only the separator under it.
      await tester.sendKeyEvent(LogicalKeyboardKey.end);
      await tester.pumpAndSettle();
      final position = tester.state<w.ScrollableState>(_list).position;
      expect(position.extentAfter, lessThan(2));
      expect(position.extentBefore, greaterThan(position.viewportDimension));
    });

    testWidgets('counts every key of a fast repeat', (tester) async {
      await tester.pumpWidget(_host(_menu(_items(300))));
      await tester.pumpAndSettle();
      Future<void> press(LogicalKeyboardKey key, int times) async {
        for (var i = 0; i < times; i++) {
          await tester.sendKeyEvent(key);
        }
      }

      // No frame is drawn in between.
      await press(LogicalKeyboardKey.arrowUp, 4);
      await tester.pumpAndSettle();
      expect(_focused(tester), 'Row 295');
      _expectInView(tester, 295);

      await press(LogicalKeyboardKey.home, 1);
      await press(LogicalKeyboardKey.arrowDown, 100);
      await tester.pumpAndSettle();
      // Nine of every ten entries are rows.
      expect(_focused(tester), 'Row 111');
      _expectInView(tester, 111);
      // The focus stays where the keys left it.
      await tester.pump(const Duration(seconds: 1));
      expect(_focused(tester), 'Row 111');
    });

    testWidgets('walks row by row from end to end', (tester) async {
      await tester.pumpWidget(_host(_menu(_items(80))));
      await tester.pumpAndSettle();
      for (final (key, rows) in [
        (LogicalKeyboardKey.arrowDown, [for (var i = 1; i < 80; i++) i]),
        (LogicalKeyboardKey.arrowUp, [for (var i = 77; i >= 0; i--) i]),
      ]) {
        for (final row in rows.where((i) => i % 10 != 9)) {
          await tester.sendKeyEvent(key);
          await tester.pump();
          await tester.pump();
          expect(_focused(tester), 'Row $row');
          _expectInView(tester, row);
        }
      }
    });

    testWidgets('keeps the place of the keys while it is scrolled away', (
      tester,
    ) async {
      final chosen = <int>[];
      await tester.pumpWidget(
        _host(_menu(_items(300, onSelected: chosen.add))),
      );
      await tester.pumpAndSettle();
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      await tester.pumpAndSettle();
      expect(_focused(tester), 'Row 2');

      Future<void> scroll(double by) async {
        await tester.sendEventToBinding(
          PointerScrollEvent(
            position: tester.getCenter(_list),
            scrollDelta: Offset(0, by),
          ),
        );
        await tester.pumpAndSettle();
      }

      await scroll(3000);
      expect(_row(2), findsNothing);
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      await tester.pumpAndSettle();
      expect(_focused(tester), 'Row 3');
      _expectInView(tester, 3);

      await scroll(3000);
      await scroll(-3000);
      expect(_focused(tester), 'Row 3');

      await scroll(3000);
      expect(_row(3), findsNothing);
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pumpAndSettle();
      expect(chosen, [3]);
      expect(_row(6), findsNothing);
    });

    testWidgets('is as tall as its rows where they do not fill the space', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(800, 1400);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      await tester.pumpWidget(
        _host(
          _menu([
            for (var i = 0; i < 30; i++) ...[
              MenuItem(label: 'Row $i', onSelected: () {}),
              const MenuItem.separator(),
            ],
          ]),
        ),
      );
      await tester.pumpAndSettle();
      final last = tester.getRect(_row(29));
      expect(last.bottom, lessThan(1300));
      expect(tester.getRect(_list).bottom, lessThan(last.bottom + 24));
      await tester.sendKeyEvent(LogicalKeyboardKey.end);
      await tester.pumpAndSettle();
      expect(_focused(tester), 'Row 29');
    });

    testWidgets('starts at its edge under a status bar', (tester) async {
      tester.view.padding = const FakeViewPadding(top: 180, bottom: 120);
      addTearDown(tester.view.reset);
      await tester.pumpWidget(_host(_menu(_items(300))));
      await tester.pumpAndSettle();
      final position = tester.state<w.ScrollableState>(_list).position;
      expect(position.pixels, 0);
      expect(
        tester.getRect(_row(0)).top - tester.getRect(_list).top,
        lessThan(20),
      );
    });
  });

  testWidgets('a long select opens at a choice far down', (tester) async {
    for (final value in [0, 100, 170, 199]) {
      await tester.pumpWidget(
        _host(
          Select<int>(
            key: w.ValueKey(value),
            label: 'Row',
            options: _options(200),
            value: value,
            onChanged: (_) {},
            defaultOpen: true,
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(_focused(tester), 'Row $value');
      expect(find.descendant(of: _list, matching: _row(value)), findsOneWidget);
      final view = tester.getRect(_list);
      final row = tester.getRect(
        find.descendant(of: _list, matching: _row(value)),
      );
      expect(view.contains(row.topLeft) && view.contains(row.bottomLeft), true);
      expect(_built, lessThan(60));
      // Rows fill the list to its bottom.
      final position = tester.state<w.ScrollableState>(_list).position;
      final below = tester
          .widgetList<w.Text>(find.textContaining(RegExp(r'^Row \d+')))
          .map((text) => tester.getRect(find.byWidget(text)).bottom)
          .reduce((a, b) => a > b ? a : b);
      expect(below, greaterThan(view.bottom - 40), reason: '$position');
    }
  });

  group('a combobox with a pointer', () {
    Future<void> open(WidgetTester tester, int count, String text) async {
      await tester.pumpWidget(
        _host(
          Combobox<int>(
            label: 'Row',
            options: _options(count),
            value: null,
            onChanged: (_) {},
          ),
        ),
      );
      await tester.enterText(find.byType(w.EditableText), text);
      await tester.pumpAndSettle();
    }

    testWidgets('builds the matches near its view alone', (tester) async {
      await open(tester, 400, 'row');
      expect(_built, lessThan(60));
      expect(_row(0), findsOneWidget);
    });

    for (final count in [20, 400]) {
      testWidgets('scrolls to the row its keys reach ($count matches)', (
        tester,
      ) async {
        await open(tester, count, 'row');
        for (final (key, row) in [
          (LogicalKeyboardKey.arrowUp, count - 1),
          (LogicalKeyboardKey.arrowUp, count - 2),
          (LogicalKeyboardKey.arrowDown, count - 1),
          (LogicalKeyboardKey.arrowDown, 0),
          for (var i = 1; i < 19; i++) (LogicalKeyboardKey.arrowDown, i),
        ]) {
          await tester.sendKeyEvent(key);
          await tester.pumpAndSettle();
          _expectInView(tester, row);
        }
        // What is typed next starts at the top again.
        await tester.enterText(find.byType(w.EditableText), 'row 1');
        await tester.pumpAndSettle();
        _expectInView(tester, 1);
      });
    }
  });

  testWidgets('the long lists of a sheet start under its title', (
    tester,
  ) async {
    tester.view.padding = const FakeViewPadding(top: 180, bottom: 120);
    addTearDown(tester.view.reset);
    await tester.pumpWidget(_host(_menu(_items(300)), input: Input.touch));
    await tester.pumpAndSettle();
    expect(
      tester.getRect(_row(0)).top - tester.getRect(_list).top,
      lessThan(20),
    );
  });

  group('a long table', () {
    final rows = [
      for (var i = 0; i < 300; i++) TableRow(id: '$i', cells: ['Row $i']),
    ];
    Table table({int? pageSize, int? page}) => Table(
      label: 'Rows',
      columns: const [TableColumn(key: 'name', label: 'Name')],
      rows: rows,
      pageSize: pageSize,
      page: page,
      onPageChanged: pageSize == null ? null : (_) {},
    );

    testWidgets('starts right under its header', (tester) async {
      tester.view.padding = const FakeViewPadding(top: 180);
      addTearDown(tester.view.reset);
      await tester.pumpWidget(_host(table()));
      expect(
        tester.getRect(_row(0)).top - tester.getRect(find.text('Name')).bottom,
        lessThan(30),
      );
    });

    testWidgets('builds the rows of a long page near its view alone', (
      tester,
    ) async {
      await tester.pumpWidget(_host(table(pageSize: 120)));
      expect(tester.takeException(), isNull);
      expect(_built, lessThan(60));
      expect(
        tester.getRect(find.byType(Pagination)).bottom,
        lessThanOrEqualTo(600),
      );
      await tester.scrollUntilVisible(_row(119), 300);
      expect(_row(120), findsNothing);
      await tester.pumpWidget(_host(table(pageSize: 120, page: 2)));
      expect(_row(120), findsOneWidget);
      expect(_row(239), findsNothing);
    });

    testWidgets('scrolls its rows for a screen reader', (tester) async {
      await tester.pumpWidget(_host(table()));
      final node = find.semantics.byLabel('Rows');
      tester.semantics.scrollUp(scrollable: node);
      await tester.pump();
      expect(_row(0), findsNothing);
      tester.semantics.scrollDown(scrollable: node);
      await tester.pump();
      expect(_row(0), findsOneWidget);
    });

    testWidgets('is as tall as a long page in a page that scrolls', (
      tester,
    ) async {
      await tester.pumpWidget(
        _host(w.SingleChildScrollView(child: table(pageSize: 120))),
      );
      expect(tester.takeException(), isNull);
      expect(_built, 120);
      expect(find.byType(Pagination), findsOneWidget);
    });
  });
}
