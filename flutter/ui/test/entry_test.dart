import 'package:acme_ui/acme_ui.dart';
import 'package:acme_ui/src/tag_input.dart' show matchingSuggestions;
import 'package:flutter/gestures.dart' show PointerDeviceKind;
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' as w;
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';

w.Widget _host(
  w.Widget child, {
  Input input = Input.pointer,
  w.Locale locale = const w.Locale('en', 'US'),
}) => w.WidgetsApp(
  color: defaultTheme.light.backgroundBase,
  locale: locale,
  supportedLocales: [locale],
  localizationsDelegates: const [GlobalWidgetsLocalizations.delegate],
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

Finder get _field => find.byType(w.EditableText);

Future<void> _key(WidgetTester tester, LogicalKeyboardKey key) async {
  await tester.sendKeyEvent(key);
  await tester.pump();
}

void main() {
  group('CopyButton', () {
    // behavior: CopyButton.confirmsCopy
    testWidgets('says and shows for a while that it copied', (tester) async {
      final written = <Object?>[];
      tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform,
        (call) async {
          if (call.method == 'Clipboard.setData') written.add(call.arguments);
          return null;
        },
      );
      addTearDown(
        () => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
          SystemChannels.platform,
          null,
        ),
      );
      await tester.pumpWidget(
        _host(
          const CopyButton(
            value: 'xds doctor',
            copiedLabel: 'Done',
            copiedDuration: 500,
          ),
        ),
      );
      IconName? shown() => tester.widget<Button>(find.byType(Button)).iconStart;
      expect(shown(), IconName.copy);
      await tester.tap(find.text('Copy'));
      await tester.pump();
      expect(written, [
        {'text': 'xds doctor'},
      ]);
      expect(find.text('Done'), findsOneWidget);
      expect(shown(), IconName.check);
      await tester.pump(const Duration(milliseconds: 400));
      expect(find.text('Done'), findsOneWidget);
      await tester.pump(const Duration(milliseconds: 200));
      expect(find.text('Copy'), findsOneWidget);
      expect(shown(), IconName.copy);
    });
  });

  group('DateTimePicker', () {
    Future<List<String>> show(
      WidgetTester tester, {
      String? value,
      String? min,
      String? max,
      int step = 30,
      bool use24Hour = false,
      bool Function(DateTime day)? isDateUnavailable,
      w.Locale locale = const w.Locale('en', 'US'),
    }) async {
      final picked = <String>[];
      await tester.pumpWidget(
        _host(
          locale: locale,
          w.SizedBox(
            width: 500,
            child: DateTimePicker(
              key: w.UniqueKey(),
              label: 'Starts',
              defaultValue: value ?? '',
              min: min,
              max: max,
              step: step,
              use24Hour: use24Hour,
              isDateUnavailable: isDateUnavailable,
              onValueChanged: picked.add,
            ),
          ),
        ),
      );
      await tester.pump();
      return picked;
    }

    Future<void> open(WidgetTester tester, Type field) async {
      await tester.tap(
        find.descendant(
          of: find.byType(field),
          matching: find.byWidgetPredicate(
            (widget) =>
                widget is Icon &&
                (widget.name == IconName.clock ||
                    widget.name == IconName.calendar),
          ),
        ),
      );
      await tester.pumpAndSettle();
    }

    // behavior: DateTimePicker.picksDateAndTime
    testWidgets('reports a chosen day and a chosen time together', (
      tester,
    ) async {
      final picked = await show(tester, value: '2026-03-10T09:30');
      await open(tester, DatePicker);
      await tester.tap(find.text('17'));
      await tester.pumpAndSettle();
      expect(picked, ['2026-03-17T09:30']);
      await open(tester, TimePicker);
      await tester.tap(find.textContaining(RegExp(r'^10:30\sAM$')));
      await tester.pumpAndSettle();
      expect(picked.last, '2026-03-17T10:30');
    });

    testWidgets('a day alone is at nine, and a time alone is today', (
      tester,
    ) async {
      final now = DateTime.now();
      String two(int number) => '$number'.padLeft(2, '0');
      final month = '${now.year}-${two(now.month)}';
      var picked = await show(tester, use24Hour: true);
      await open(tester, DatePicker);
      await tester.tap(find.text('17'));
      await tester.pumpAndSettle();
      expect(picked, ['$month-17T09:00']);

      picked = await show(tester, use24Hour: true);
      await open(tester, TimePicker);
      await tester.tap(find.text('01:30'));
      await tester.pumpAndSettle();
      expect(picked, ['$month-${two(now.day)}T01:30']);

      // Where today is out of the range, the nearest there is.
      picked = await show(tester, use24Hour: true, min: '2126-05-02T08:00');
      await open(tester, TimePicker);
      await tester.tap(find.text('01:30'));
      await tester.pumpAndSettle();
      expect(picked, ['2126-05-02T08:00']);
      picked = await show(tester, use24Hour: true, max: '2020-05-02T01:00');
      await open(tester, TimePicker);
      await tester.tap(find.text('01:30'));
      await tester.pumpAndSettle();
      expect(picked, ['2020-05-02T01:00']);
    });

    // behavior: DateTimePicker.keepsUnavailableDays
    testWidgets('a time alone is of the first day that can be chosen', (
      tester,
    ) async {
      final now = DateTime.now();
      final today = DateTime.utc(now.year, now.month, now.day);
      final last = today.add(const Duration(days: 1));
      Future<List<String>> choose({String? max}) async {
        final picked = await show(
          tester,
          use24Hour: true,
          max: max,
          isDateUnavailable: (day) => !day.isAfter(last),
        );
        await open(tester, TimePicker);
        await tester.tap(find.text('01:30'));
        await tester.pumpAndSettle();
        return picked;
      }

      String text(DateTime day) => day.toIso8601String().substring(0, 10);
      final first = text(today.add(const Duration(days: 2)));
      expect(await choose(), ['${first}T01:30']);
      // There is none up to the last day there is.
      expect(await choose(max: '${text(last)}T23:00'), isEmpty);
    });

    // behavior: DateTimePicker.staysInRange
    testWidgets('offers and reports nothing out of its range', (tester) async {
      const min = '2026-03-10T14:00', max = '2026-03-12T10:00';
      var picked = await show(
        tester,
        value: '2026-03-11T09:00',
        min: min,
        max: max,
        step: 60,
        use24Hour: true,
      );
      // The day between has every hour.
      await open(tester, TimePicker);
      expect(find.text('00:00'), findsOneWidget);
      await _key(tester, LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();

      await open(tester, DatePicker);
      await tester.tap(find.text('9'));
      await tester.tap(find.text('13'));
      await tester.pump();
      expect(picked, isEmpty);
      // The first day starts at two, so nine moves to it.
      await tester.tap(find.text('10'));
      await tester.pumpAndSettle();
      expect(picked, ['2026-03-10T14:00']);
      await open(tester, TimePicker);
      expect(find.text('13:00'), findsNothing);
      expect(find.text('15:00'), findsOneWidget);

      picked = await show(
        tester,
        value: '2026-03-12T09:00',
        min: min,
        max: max,
        step: 60,
        use24Hour: true,
      );
      await open(tester, TimePicker);
      expect(find.text('10:00'), findsOneWidget);
      expect(find.text('11:00'), findsNothing);
    });

    // behavior: DateTimePicker.hourCycle
    testWidgets('shows 24 hours when asked, and the locale\'s otherwise', (
      tester,
    ) async {
      await show(tester, value: '2026-03-10T14:30');
      expect(find.textContaining(RegExp(r'^2:30\sPM$')), findsOneWidget);
      final picked = await show(
        tester,
        value: '2026-03-10T14:30',
        use24Hour: true,
      );
      expect(find.text('14:30'), findsOneWidget);
      await open(tester, TimePicker);
      expect(find.textContaining(RegExp('[AP]M')), findsNothing);
      await tester.tap(find.text('15:00'));
      await tester.pumpAndSettle();
      expect(picked, ['2026-03-10T15:00']);
    });

    // behavior: DateTimePicker.clears
    for (final input in Input.values) {
      for (final kept in [true, false]) {
        testWidgets('one control takes the day and the time away '
            '(${input.name}, ${kept ? 'the app' : 'the picker'} keeps them)', (
          tester,
        ) async {
          final semantics = tester.ensureSemantics();
          String? value;
          var cleared = 0;
          await tester.pumpWidget(
            _host(
              input: input,
              w.SizedBox(
                width: 500,
                child: w.StatefulBuilder(
                  builder: (context, setState) => DateTimePicker(
                    label: 'Starts',
                    value: kept ? value : null,
                    placeholder: 'No day',
                    use24Hour: true,
                    clearable: true,
                    onValueChanged: (next) => setState(() => value = next),
                    onClear: () => setState(() {
                      cleared++;
                      value = null;
                    }),
                  ),
                ),
              ),
            ),
          );
          final clear = find.bySemanticsLabel(RegExp('^Clear'));
          expect(clear, findsNothing);
          await open(tester, TimePicker);
          await tester.tap(find.text('00:30'));
          await tester.pumpAndSettle();
          expect(value, endsWith('T00:30'));
          expect(find.text('00:30'), findsOneWidget);
          expect(find.bySemanticsLabel('Clear Starts date'), findsOneWidget);
          await tester.tap(clear);
          await tester.pumpAndSettle();
          expect(cleared, 1);
          expect(clear, findsNothing);
          expect(find.text('00:30'), findsNothing);
          expect(find.text('No day'), findsOneWidget);
          // Only what was chosen goes: the calendar did not open.
          expect(find.text('17'), findsNothing);
          final focused = w.FocusManager.instance.primaryFocus?.context;
          expect(
            focused?.findAncestorWidgetOfExactType<DatePicker>(),
            isNotNull,
          );
          semantics.dispose();
        });
      }
    }

    testWidgets('a disabled one cannot be cleared', (tester) async {
      final semantics = tester.ensureSemantics();
      await tester.pumpWidget(
        _host(
          const DateTimePicker(
            label: 'Starts',
            defaultValue: '2026-03-10T14:30',
            disabled: true,
            clearable: true,
          ),
        ),
      );
      expect(find.bySemanticsLabel(RegExp('^Clear')), findsNothing);
      semantics.dispose();
    });

    testWidgets('shows 24 hours in a sheet too', (tester) async {
      await tester.pumpWidget(
        _host(
          input: Input.touch,
          const DateTimePicker(
            label: 'Starts',
            defaultValue: '2026-03-10T14:30',
            use24Hour: true,
          ),
        ),
      );
      await open(tester, TimePicker);
      expect(find.text('14:30'), findsNWidgets(2));
      expect(find.textContaining(RegExp('[AP]M')), findsNothing);
    });
  });

  group('TagInput', () {
    Future<List<List<String>>> show(
      WidgetTester tester, {
      List<String> tags = const [],
      List<String> suggestions = const [],
      int? maxTags,
      bool allowDuplicates = false,
      bool disabled = false,
    }) async {
      final changes = <List<String>>[];
      await tester.pumpWidget(
        _host(
          TagInput(
            key: w.UniqueKey(),
            label: 'Topics',
            defaultValues: tags,
            suggestions: suggestions,
            maxTags: maxTags,
            allowDuplicates: allowDuplicates,
            disabled: disabled,
            onValuesChanged: changes.add,
          ),
        ),
      );
      return changes;
    }

    // behavior: TagInput.addsTyped
    testWidgets('makes a tag of what is typed, on Enter and on a comma', (
      tester,
    ) async {
      final changes = await show(tester, maxTags: 3);
      await tester.enterText(_field, 'alpha');
      await tester.testTextInput.receiveAction(TextInputAction.done);
      await tester.pump();
      expect(changes.last, ['alpha']);
      // The next one is typed without another press on the field.
      final field = tester.widget<w.EditableText>(_field);
      expect(field.focusNode.hasFocus, isTrue);
      expect(field.controller.text, isEmpty);
      await tester.enterText(_field, 'beta,');
      await tester.pump();
      expect(changes.last, ['alpha', 'beta']);

      // One there is already stays in the field, as it was typed.
      await tester.enterText(_field, 'ALPHA,');
      await tester.pump();
      expect(changes, hasLength(2));
      expect(field.controller.text, 'ALPHA');

      await tester.enterText(_field, 'gamma,');
      await tester.pump();
      expect(changes.last, ['alpha', 'beta', 'gamma']);
      expect(tester.widget<w.EditableText>(_field).readOnly, isTrue);
    });

    testWidgets('takes a tag twice only when it may', (tester) async {
      final changes = await show(
        tester,
        tags: ['alpha'],
        allowDuplicates: true,
      );
      await tester.enterText(_field, 'alpha,');
      await tester.pump();
      expect(changes, [
        ['alpha', 'alpha'],
      ]);
    });

    testWidgets('Backspace in an empty field removes the last tag', (
      tester,
    ) async {
      final changes = await show(tester, tags: ['alpha', 'beta']);
      await tester.showKeyboard(_field);
      await tester.enterText(_field, 'x');
      await _key(tester, LogicalKeyboardKey.backspace);
      expect(changes, isEmpty);
      await tester.enterText(_field, '');
      await _key(tester, LogicalKeyboardKey.backspace);
      expect(changes, [
        ['alpha'],
      ]);
    });

    const cities = ['Lisbon', 'London', 'Seoul', 'Boston'];

    test('suggestions match anywhere, and leave out the tags there are', () {
      expect(
        matchingSuggestions(cities, ' ON', const []),
        ['London', 'Boston', 'Lisbon']
          ..sort((a, b) => cities.indexOf(a) - cities.indexOf(b)),
      );
      expect(matchingSuggestions(cities, '', const ['seoul']), [
        'Lisbon',
        'London',
        'Boston',
      ]);
      expect(
        matchingSuggestions(cities, 's', const [
          'seoul',
        ], allowDuplicates: true),
        ['Lisbon', 'Seoul', 'Boston'],
      );
    });

    // behavior: TagInput.suggests
    testWidgets('lists what matches while it has the focus', (tester) async {
      for (final kind in [PointerDeviceKind.touch, PointerDeviceKind.mouse]) {
        final changes = await show(
          tester,
          tags: ['Seoul'],
          suggestions: cities,
        );
        expect(find.text('London'), findsNothing);
        await tester.showKeyboard(_field);
        await tester.pump();
        expect(find.text('London'), findsOneWidget);
        await tester.enterText(_field, 'bo');
        await tester.pump();
        expect(find.text('London'), findsNothing);
        await tester.tap(find.text('Boston'), kind: kind);
        await tester.pump();
        expect(changes, [
          ['Seoul', 'Boston'],
        ]);
        final field = tester.widget<w.EditableText>(_field);
        expect(field.focusNode.hasFocus, isTrue);
        expect(field.controller.text, isEmpty);
        field.focusNode.unfocus();
        await tester.pumpAndSettle();
        expect(find.text('London'), findsNothing);
      }
    });

    testWidgets('the arrow keys and Enter choose a suggestion', (tester) async {
      final many = [for (var i = 0; i < 40; i++) 'Tag $i'];
      final changes = await show(tester, suggestions: many);
      await tester.showKeyboard(_field);
      await tester.pump();
      for (var i = 0; i < 21; i++) {
        await _key(tester, LogicalKeyboardKey.arrowDown);
      }
      await tester.pumpAndSettle();
      expect(find.text('Tag 20').hitTestable(), findsOneWidget);
      await _key(tester, LogicalKeyboardKey.enter);
      expect(changes, [
        ['Tag 20'],
      ]);
      await _key(tester, LogicalKeyboardKey.escape);
      expect(find.text('Tag 0'), findsNothing);
      await tester.enterText(_field, 'tag');
      await tester.pump();
      expect(find.text('Tag 0'), findsOneWidget);
    });

    testWidgets('suggests nothing when full or disabled', (tester) async {
      await show(tester, tags: ['a'], maxTags: 1, suggestions: cities);
      await tester.showKeyboard(_field);
      await tester.pump();
      expect(find.text('London'), findsNothing);
      await show(tester, disabled: true, suggestions: cities);
      await tester.tap(_field, warnIfMissed: false);
      await tester.pump();
      expect(find.text('London'), findsNothing);
    });

    testWidgets('a screen reader hears the field and its suggestions', (
      tester,
    ) async {
      final changes = await show(tester, suggestions: cities);
      await tester.showKeyboard(_field);
      await tester.pump();
      expect(
        tester.getSemantics(_field),
        isSemantics(label: 'Topics', isTextField: true),
      );
      final london = find.semantics.byLabel('London');
      expect(
        london.evaluate().single,
        isSemantics(isButton: true, hasTapAction: true),
      );
      tester.semantics.tap(london);
      await tester.pump();
      expect(changes, [
        ['London'],
      ]);
    });
  });

  group('Table', () {
    const rows = [
      TableRow(id: 'a', cells: ['Alpha']),
      TableRow(id: 'b', cells: ['Beta']),
      TableRow(id: 'c', cells: ['Gamma']),
    ];

    // behavior: Table.selectsRows
    testWidgets('selects a row and every row', (tester) async {
      var selected = ['z'];
      Future<void> show() => tester.pumpWidget(
        _host(
          Table(
            label: 'Items',
            columns: const [TableColumn(key: 'name', label: 'Name')],
            rows: rows,
            selectable: true,
            selectedRows: selected,
            onSelectedRowsChanged: (next) => selected = next,
          ),
        ),
      );
      Checkbox box(int index) =>
          tester.widget<Checkbox>(find.byType(Checkbox).at(index));
      Future<void> press(int index) async {
        await tester.tap(find.byType(Checkbox).at(index));
        await show();
      }

      await show();
      await press(2);
      expect(selected, ['z', 'b']);
      expect(box(0).indeterminate, isTrue);
      expect(box(2).checked, isTrue);
      await press(0);
      // What is selected on other pages stays so.
      expect(selected, ['z', 'b', 'a', 'c']);
      expect(box(0).checked, isTrue);
      await press(1);
      expect(selected, ['z', 'b', 'c']);
      await press(0);
      await press(0);
      expect(selected, ['z']);
    });

    // behavior: Table.paginates
    testWidgets('shows a page of its rows and asks for another', (
      tester,
    ) async {
      var page = 1;
      Future<void> show({int? totalRows, List<TableRow> given = rows}) =>
          tester.pumpWidget(
            _host(
              Table(
                label: 'Items',
                columns: const [TableColumn(key: 'name', label: 'Name')],
                rows: given,
                page: page,
                pageSize: 2,
                totalRows: totalRows,
                onPageChanged: (next) => page = next,
              ),
            ),
          );
      await show();
      expect(find.text('Beta'), findsOneWidget);
      expect(find.text('Gamma'), findsNothing);
      await tester.tap(
        find.descendant(of: find.byType(Pagination), matching: find.text('2')),
      );
      expect(page, 2);
      await show();
      expect(find.text('Beta'), findsNothing);
      expect(find.text('Gamma'), findsOneWidget);

      // Given one page of many, it shows that page and counts them all.
      await show(totalRows: 9, given: rows.sublist(0, 2));
      expect(find.text('Alpha'), findsOneWidget);
      expect(tester.widget<Pagination>(find.byType(Pagination)).count, 5);
    });
  });
}
