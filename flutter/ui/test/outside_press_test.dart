import 'package:acme_ui/src/button.dart';
import 'package:acme_ui/src/calendars.dart';
import 'package:acme_ui/src/color_picker.dart';
import 'package:acme_ui/src/fields.dart';
import 'package:acme_ui/src/menus.dart';
import 'package:acme_ui/src/modals.dart';
import 'package:acme_ui/src/overlay_scope.dart';
import 'package:acme_ui/src/popover.dart';
import 'package:acme_ui/src/theme.dart';
import 'package:acme_ui/tokens.dart';
import 'package:flutter/gestures.dart' show kSecondaryButton;
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' as w;
import 'package:flutter_test/flutter_test.dart';

/// A page with a control and a field beside what is tested, to press outside it: [presses]
/// hears the control.
w.Widget _page(w.Widget child, {List<String>? presses, w.Key? key}) =>
    w.WidgetsApp(
      key: key,
      color: defaultTheme.light.backgroundBase,
      pageRouteBuilder: <T>(settings, builder) => w.PageRouteBuilder<T>(
        settings: settings,
        pageBuilder: (context, _, _) => builder(context),
      ),
      home: AcmeTheme(
        input: Input.pointer,
        brightness: w.Brightness.light,
        child: w.Align(
          alignment: w.Alignment.topLeft,
          child: w.Column(
            mainAxisSize: w.MainAxisSize.min,
            crossAxisAlignment: w.CrossAxisAlignment.start,
            children: [
              w.Row(
                mainAxisSize: w.MainAxisSize.min,
                children: [
                  w.GestureDetector(
                    onTap: () => presses?.add('elsewhere'),
                    child: const w.Text('Elsewhere'),
                  ),
                  w.SizedBox(
                    width: 240,
                    child: TextField(
                      label: 'Notes',
                      value: '',
                      onChanged: (_) {},
                    ),
                  ),
                ],
              ),
              w.SizedBox(width: 320, child: child),
            ],
          ),
        ),
      ),
    );

const _fruits = [
  SelectOption(value: 'apple', label: 'Apple'),
  SelectOption(value: 'pear', label: 'Pear'),
];

/// A list that opens under a control: what builds it, the text of the control and of a row of
/// the open list. [chosen] hears the row.
typedef _Case = ({
  String name,
  w.Widget Function(List<String> chosen) build,
  Finder control,
  Finder row,
});

final _lists = <_Case>[
  (
    name: 'a menu',
    build: (chosen) => Menu(
      label: 'Actions',
      trigger: (show) =>
          w.GestureDetector(onTap: show, child: const w.Text('More')),
      items: [MenuItem(label: 'Rename', onSelected: () => chosen.add('row'))],
    ),
    control: find.text('More'),
    row: find.text('Rename'),
  ),
  (
    name: 'a select',
    build: (chosen) => Select<String>(
      label: 'Fruit',
      placeholder: 'Pick a fruit',
      options: _fruits,
      onChanged: (_) => chosen.add('row'),
    ),
    control: find.text('Pick a fruit'),
    row: find.text('Pear'),
  ),
  (
    name: 'a time picker',
    build: (chosen) => TimePicker(
      label: 'Start',
      placeholder: 'Pick a time',
      min: '09:00',
      max: '10:00',
      onChanged: (_) => chosen.add('row'),
    ),
    control: find.text('Pick a time'),
    row: find.textContaining('9:30'),
  ),
];

Future<void> _press(WidgetTester tester, Finder finder) async {
  await tester.tap(finder);
  await tester.pumpAndSettle();
}

w.FocusNode _notes(WidgetTester tester) => tester
    .widget<w.EditableText>(
      find.descendant(
        of: find.bySemanticsLabel('Notes'),
        matching: find.byType(w.EditableText),
      ),
    )
    .focusNode;

/// A popover that is open as the app says, with [inner] under a line of text. [changes] hears
/// what it asks of the app.
w.Widget _popover(
  w.Widget inner, {
  List<bool>? changes,
  List<String>? presses,
}) {
  var open = false;
  return _page(
    w.StatefulBuilder(
      builder: (context, setState) => Popover(
        title: 'Share',
        open: open,
        onOpenChanged: (next) {
          changes?.add(next);
          setState(() => open = next);
        },
        trigger: (show) =>
            w.GestureDetector(onTap: show, child: const w.Text('Open')),
        child: w.Column(
          mainAxisSize: w.MainAxisSize.min,
          crossAxisAlignment: w.CrossAxisAlignment.stretch,
          children: [const w.Text('Body'), inner],
        ),
      ),
    ),
    presses: presses,
  );
}

void main() {
  for (final list in _lists) {
    group('${list.name} with a pointer', () {
      testWidgets('closes on a press outside, which what is under it still '
          'hears', (tester) async {
        final presses = <String>[], chosen = <String>[];
        await tester.pumpWidget(_page(list.build(chosen), presses: presses));
        await _press(tester, list.control);
        expect(list.row, findsOneWidget);
        await _press(tester, find.text('Elsewhere'));
        expect(list.row, findsNothing);
        expect(presses, ['elsewhere']);
        expect(chosen, isEmpty);
        // Closed, it hears nothing of the presses on the page.
        await _press(tester, find.text('Elsewhere'));
        expect(list.row, findsNothing);
        expect(presses, ['elsewhere', 'elsewhere']);
      });

      testWidgets('closes on a press on its control, and opens on the next', (
        tester,
      ) async {
        await tester.pumpWidget(_page(list.build([])));
        await _press(tester, list.control);
        expect(list.row, findsOneWidget);
        await tester.tap(list.control);
        // Not closed as the pointer goes down to be opened as it comes up.
        for (var frame = 0; frame < 4; frame++) {
          await tester.pump();
          expect(list.row, findsNothing);
        }
        await tester.pumpAndSettle();
        expect(list.row, findsNothing);
        await _press(tester, list.control);
        expect(list.row, findsOneWidget);
      });

      testWidgets('leaves the focus in the field that was pressed', (
        tester,
      ) async {
        await tester.pumpWidget(_page(list.build([])));
        await _press(tester, list.control);
        expect(_notes(tester).hasFocus, isFalse);
        await _press(tester, find.bySemanticsLabel('Notes').last);
        expect(list.row, findsNothing);
        expect(_notes(tester).hasFocus, isTrue);
      });

      testWidgets('still chooses the row that is pressed', (tester) async {
        final chosen = <String>[];
        await tester.pumpWidget(_page(list.build(chosen)));
        await _press(tester, list.control);
        await _press(tester, list.row.last);
        expect(chosen, ['row']);
      });
    });
  }

  group('a context menu with a pointer', () {
    w.Widget region(List<String> presses) => _page(
      Menu(
        label: 'Row actions',
        triggerMode: MenuTriggerMode.context,
        trigger: (_) => const w.Text('Report'),
        items: [MenuItem(label: 'Rename', onSelected: () {})],
      ),
      presses: presses,
    );
    Future<void> secondary(WidgetTester tester) async {
      await tester.tap(find.text('Report'), buttons: kSecondaryButton);
      await tester.pumpAndSettle();
    }

    testWidgets('closes on a press outside', (tester) async {
      final presses = <String>[];
      await tester.pumpWidget(region(presses));
      await secondary(tester);
      expect(find.text('Rename'), findsOneWidget);
      await _press(tester, find.text('Elsewhere'));
      expect(find.text('Rename'), findsNothing);
      expect(presses, ['elsewhere']);
    });

    testWidgets('closes on a press on its region, and is open after the '
        'secondary button on it', (tester) async {
      await tester.pumpWidget(region([]));
      await secondary(tester);
      await _press(tester, find.text('Report'));
      expect(find.text('Rename'), findsNothing);
      await secondary(tester);
      expect(find.text('Rename'), findsOneWidget);
      await secondary(tester);
      expect(find.text('Rename'), findsOneWidget);
    });
  });

  group('a popover with a pointer', () {
    testWidgets('closes on a press outside, says so once, and what is under '
        'the press still hears it', (tester) async {
      final changes = <bool>[], presses = <String>[];
      await tester.pumpWidget(
        _popover(const w.SizedBox.shrink(), changes: changes, presses: presses),
      );
      await _press(tester, find.text('Open'));
      expect(find.text('Body'), findsOneWidget);
      await _press(tester, find.text('Body'));
      expect(find.text('Body'), findsOneWidget);
      expect(changes, [true]);
      await _press(tester, find.text('Elsewhere'));
      expect(find.text('Body'), findsNothing);
      expect(changes, [true, false]);
      expect(presses, ['elsewhere']);
      await _press(tester, find.text('Elsewhere'));
      expect(changes, [true, false]);
    });

    testWidgets('closes on a press on its control, and opens on the next', (
      tester,
    ) async {
      final changes = <bool>[];
      await tester.pumpWidget(
        _popover(const w.SizedBox.shrink(), changes: changes),
      );
      await _press(tester, find.text('Open'));
      await _press(tester, find.text('Open'));
      expect(find.text('Body'), findsNothing);
      expect(changes, [true, false]);
      await _press(tester, find.text('Open'));
      expect(find.text('Body'), findsOneWidget);
      expect(changes, [true, false, true]);
    });

    testWidgets('leaves the focus in the field that was pressed', (
      tester,
    ) async {
      await tester.pumpWidget(_popover(const w.SizedBox.shrink()));
      await _press(tester, find.text('Open'));
      await _press(tester, find.bySemanticsLabel('Notes').last);
      expect(find.text('Body'), findsNothing);
      expect(_notes(tester).hasFocus, isTrue);
    });

    testWidgets('stays open while the app keeps it open', (tester) async {
      final changes = <bool>[];
      await tester.pumpWidget(
        _page(
          Popover(
            title: 'Share',
            open: true,
            onOpenChanged: changes.add,
            trigger: (show) => const w.Text('Open'),
            child: const w.Text('Body'),
          ),
        ),
      );
      await tester.pumpAndSettle();
      await _press(tester, find.text('Elsewhere'));
      expect(find.text('Body'), findsOneWidget);
      expect(changes, [false]);
    });

    for (final list in _lists) {
      testWidgets('stays open through ${list.name} in it: a row chosen, a '
          'press beside the list, and closes with it on a press outside', (
        tester,
      ) async {
        final changes = <bool>[], chosen = <String>[];
        await tester.pumpWidget(_popover(list.build(chosen), changes: changes));
        await _press(tester, find.text('Open'));
        await _press(tester, list.control);
        await _press(tester, list.row.last);
        expect(chosen, ['row']);
        expect(find.text('Body'), findsOneWidget);
        // The select and the time picker now show what was chosen in place of the placeholder.
        final control = list.control.evaluate().isEmpty
            ? list.row
            : list.control;
        await _press(tester, control);
        expect(find.byType(w.SingleChildScrollView), findsNWidgets(2));
        await _press(tester, find.text('Body'));
        expect(find.byType(w.SingleChildScrollView), findsOneWidget);
        expect(find.text('Body'), findsOneWidget);
        expect(changes, [true]);
        await _press(tester, control);
        expect(find.byType(w.SingleChildScrollView), findsNWidgets(2));
        await _press(tester, find.text('Elsewhere'));
        expect(find.text('Body'), findsNothing);
        expect(find.byType(w.SingleChildScrollView), findsNothing);
        expect(changes, [true, false]);
      });
    }

    testWidgets('stays open through a combobox in it', (tester) async {
      final changes = <bool>[], chosen = <String>[];
      await tester.pumpWidget(
        _popover(
          Combobox<String>(
            label: 'Fruit',
            options: _fruits,
            onChanged: chosen.add,
          ),
          changes: changes,
        ),
      );
      await _press(tester, find.text('Open'));
      final field = find.descendant(
        of: find.bySemanticsLabel('Fruit'),
        matching: find.byType(w.EditableText),
      );
      await tester.enterText(field, 'pe');
      await tester.pumpAndSettle();
      await _press(tester, find.text('Pear'));
      expect(chosen, ['pear']);
      expect(find.text('Body'), findsOneWidget);
      await tester.enterText(field, 'ap');
      await tester.pumpAndSettle();
      expect(find.text('Apple'), findsOneWidget);
      await _press(tester, find.text('Body'));
      expect(find.text('Apple'), findsNothing);
      expect(find.text('Body'), findsOneWidget);
      expect(changes, [true]);
      await tester.enterText(field, 'a');
      await tester.pumpAndSettle();
      expect(find.text('Apple'), findsOneWidget);
      await _press(tester, find.text('Elsewhere'));
      expect(find.text('Apple'), findsNothing);
      expect(find.text('Body'), findsNothing);
      expect(changes, [true, false]);
    });

    testWidgets('stays open through the sheet of a date picker in it: a day '
        'chosen, and a press on the scrim', (tester) async {
      final changes = <bool>[];
      DateTime? day = DateTime(2026, 3, 17);
      await tester.pumpWidget(
        _popover(
          w.StatefulBuilder(
            builder: (context, setState) => DatePicker(
              label: 'Due',
              value: day,
              min: DateTime(2026, 3, 1),
              max: DateTime(2026, 3, 31),
              onChanged: (next) => setState(() => day = next),
            ),
          ),
          changes: changes,
        ),
      );
      await _press(tester, find.text('Open'));
      await _press(tester, find.textContaining('2026'));
      await _press(tester, find.byKey(const w.ValueKey('2026-03-20')));
      expect(day, DateTime.utc(2026, 3, 20));
      expect(find.byKey(const w.ValueKey('2026-03-20')), findsNothing);
      expect(find.text('Body'), findsOneWidget);
      await _press(tester, find.textContaining('2026'));
      expect(find.byKey(const w.ValueKey('2026-03-20')), findsOneWidget);
      await tester.tapAt(const Offset(4, 4));
      await tester.pumpAndSettle();
      expect(find.byKey(const w.ValueKey('2026-03-20')), findsNothing);
      expect(find.text('Body'), findsOneWidget);
      expect(changes, [true]);
      await tester.tapAt(const Offset(4, 4));
      await tester.pumpAndSettle();
      expect(find.text('Body'), findsNothing);
      expect(changes, [true, false]);
    });

    testWidgets('stays open through the sheet of a date range picker in it', (
      tester,
    ) async {
      final changes = <bool>[];
      DateRange? stay;
      await tester.pumpWidget(
        _popover(
          w.StatefulBuilder(
            builder: (context, setState) => DateRangePicker(
              label: 'Stay',
              placeholder: 'Choose dates',
              value: stay,
              min: DateTime(2026, 3, 1),
              max: DateTime(2026, 3, 31),
              onChanged: (next) => setState(() => stay = next),
            ),
          ),
          changes: changes,
        ),
      );
      await _press(tester, find.text('Open'));
      await _press(tester, find.text('Choose dates'));
      await _press(tester, find.byKey(const w.ValueKey('2026-03-10')));
      await _press(tester, find.byKey(const w.ValueKey('2026-03-12')));
      expect(stay, isNotNull);
      await _press(tester, find.text('Done'));
      expect(find.text('Done'), findsNothing);
      expect(find.text('Body'), findsOneWidget);
      expect(changes, [true]);
    });

    testWidgets('stays open through a dialog opened from it: an action, and '
        'a press on the scrim', (tester) async {
      final changes = <bool>[];
      var asking = false;
      await tester.pumpWidget(
        _popover(
          w.StatefulBuilder(
            builder: (context, setState) => w.Column(
              mainAxisSize: w.MainAxisSize.min,
              children: [
                Button(
                  label: 'Delete',
                  onPressed: () => setState(() => asking = true),
                ),
                Dialog(
                  open: asking,
                  title: 'Delete the report?',
                  onClose: () => setState(() => asking = false),
                  actions: [
                    Button(
                      label: 'Yes',
                      onPressed: () => setState(() => asking = false),
                    ),
                  ],
                ),
              ],
            ),
          ),
          changes: changes,
        ),
      );
      await _press(tester, find.text('Open'));
      await _press(tester, find.text('Delete'));
      await _press(tester, find.text('Yes'));
      expect(find.text('Yes'), findsNothing);
      expect(find.text('Body'), findsOneWidget);
      await _press(tester, find.text('Delete'));
      expect(find.text('Yes'), findsOneWidget);
      await tester.tapAt(const Offset(4, 4));
      await tester.pumpAndSettle();
      expect(find.text('Yes'), findsNothing);
      expect(find.text('Body'), findsOneWidget);
      expect(changes, [true]);
    });

    testWidgets('stays open through a color picker in it, whose own popover '
        'closes on a press beside it', (tester) async {
      final changes = <bool>[], events = <String>[];
      await tester.pumpWidget(
        _popover(
          ColorPicker(
            label: 'Accent',
            swatches: const ['#abc'],
            onCommit: (hex) => events.add('commit $hex'),
          ),
          changes: changes,
        ),
      );
      await _press(tester, find.text('Open'));
      await _press(tester, find.text('#000000'));
      expect(find.text('Hex color'), findsOneWidget);
      await _press(tester, find.bySemanticsLabel('#AABBCC'));
      expect(events, ['commit #AABBCC']);
      expect(find.text('Hex color'), findsOneWidget);
      await _press(tester, find.text('Body'));
      expect(find.text('Hex color'), findsNothing);
      expect(find.text('Body'), findsOneWidget);
      expect(changes, [true]);
      await _press(tester, find.text('#AABBCC'));
      expect(find.text('Hex color'), findsOneWidget);
      await _press(tester, find.text('Elsewhere'));
      expect(find.text('Hex color'), findsNothing);
      expect(find.text('Body'), findsNothing);
      expect(changes, [true, false]);
    });

    testWidgets('stays open through the edit menu and the selection handles '
        'of a field in it', (tester) async {
      final changes = <bool>[];
      await tester.pumpWidget(
        _popover(
          TextField(
            label: 'Title',
            value: 'Quarterly report',
            onChanged: (_) {},
          ),
          changes: changes,
        ),
      );
      await _press(tester, find.text('Open'));
      final field = find.descendant(
        of: find.bySemanticsLabel('Title'),
        matching: find.byType(w.EditableText),
      );
      await tester.longPress(field);
      await tester.pumpAndSettle();
      expect(find.text('Select all'), findsOneWidget);
      await _press(tester, find.text('Select all'));
      expect(find.text('Body'), findsOneWidget);
      expect(changes, [true]);
      expect(
        tester.widget<w.EditableText>(field).controller.selection,
        const TextSelection(baseOffset: 0, extentOffset: 16),
      );
      // The handles of the selection are above the page too.
      final handle = find.byWidgetPredicate(
        (widget) =>
            widget is OverlayRegion && widget.child is w.GestureDetector,
      );
      expect(handle, findsNWidgets(2));
      await tester.drag(handle.first, const Offset(30, 0));
      await tester.pumpAndSettle();
      expect(find.text('Body'), findsOneWidget);
      expect(changes, [true]);
      expect(
        tester.widget<w.EditableText>(field).controller.selection,
        isNot(const TextSelection(baseOffset: 0, extentOffset: 16)),
      );
    });
  });

  group('the popover of a color picker with a pointer', () {
    w.Widget picker(List<String> events, List<String> presses) {
      var color = '#3366CC';
      return _page(
        w.StatefulBuilder(
          builder: (context, setState) => ColorPicker(
            label: 'Accent',
            value: color,
            onChanged: (hex) {
              events.add('change $hex');
              setState(() => color = hex);
            },
            onCommit: (hex) => events.add('commit $hex'),
          ),
        ),
        presses: presses,
      );
    }

    Finder field() => find.descendant(
      of: find.bySemanticsLabel('Hex color'),
      matching: find.byType(w.EditableText),
    );

    testWidgets('commits what was typed once as a press outside closes it', (
      tester,
    ) async {
      final events = <String>[], presses = <String>[];
      await tester.pumpWidget(picker(events, presses));
      await _press(tester, find.text('#3366CC'));
      await tester.enterText(field(), '#123');
      await tester.pump();
      await _press(tester, find.text('Elsewhere'));
      expect(field(), findsNothing);
      expect(events, ['change #112233', 'commit #112233']);
      expect(presses, ['elsewhere']);
    });

    testWidgets('commits what was typed once as a press on its control '
        'closes it', (tester) async {
      final events = <String>[];
      await tester.pumpWidget(picker(events, []));
      await _press(tester, find.text('#3366CC'));
      await tester.enterText(field(), '#123');
      await tester.pump();
      await _press(tester, find.text('#3366CC'));
      expect(field(), findsNothing);
      expect(events, ['change #112233', 'commit #112233']);
    });

    testWidgets('reports nothing as a press outside closes it over text '
        'that is not a color', (tester) async {
      final events = <String>[];
      await tester.pumpWidget(picker(events, []));
      await _press(tester, find.text('#3366CC'));
      await tester.enterText(field(), '#12');
      await tester.pump();
      await _press(tester, find.text('Elsewhere'));
      expect(field(), findsNothing);
      expect(events, isEmpty);
    });
  });

  // behavior: Dialog.staysOnPressOutside
  testWidgets('a press outside closes a dialog unless it is told to stay', (
    tester,
  ) async {
    for (final stays in [false, true]) {
      var closed = 0;
      await tester.pumpWidget(
        _page(
          key: w.ValueKey(stays),
          Dialog(
            open: true,
            title: 'Rename',
            dismissOnPressOutside: !stays,
            onClose: () => closed++,
            child: const w.Text('Inside'),
          ),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('Inside'));
      await tester.pumpAndSettle();
      expect(closed, 0);
      await tester.tapAt(const w.Offset(4, 4));
      await tester.pumpAndSettle();
      expect(closed, stays ? 0 : 1);
      if (stays) {
        // Back, which Escape is too, still closes it.
        await tester.binding.handlePopRoute();
        await tester.pumpAndSettle();
        expect(closed, 1);
      }
    }
  });
}
