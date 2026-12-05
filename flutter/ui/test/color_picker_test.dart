import 'package:acme_ui/acme_ui.dart';
import 'package:acme_ui/src/srgb.dart';
import 'package:flutter/services.dart'
    show LogicalKeyboardKey, TextCapitalization;
import 'package:flutter_test/flutter_test.dart';

const _start = '#3366CC';

/// A picker whose owner keeps the color, as the design preview's does, or one that keeps its own.
/// [events] takes every call of `onChanged` and `onCommit`, in order.
Widget _picker(
  List<String> events, {
  bool controlled = true,
  Input input = Input.touch,
}) {
  String? color = controlled ? _start : null;
  return WidgetsApp(
    color: defaultTheme.light.backgroundBase,
    pageRouteBuilder: <T>(settings, builder) => PageRouteBuilder<T>(
      settings: settings,
      pageBuilder: (context, _, _) => builder(context),
    ),
    home: AcmeTheme(
      input: input,
      brightness: Brightness.light,
      child: Align(
        alignment: Alignment.topLeft,
        child: StatefulBuilder(
          builder: (context, setState) => ColorPicker(
            label: 'Accent',
            value: color,
            swatches: const ['#abc'],
            onChanged: (hex) {
              events.add('change $hex');
              if (controlled) setState(() => color = hex);
            },
            onCommit: (hex) => events.add('commit $hex'),
          ),
        ),
      ),
    ),
  );
}

Future<void> _open(WidgetTester tester, {bool controlled = true}) async {
  await tester.tap(find.text(controlled ? _start : '#000000'));
  await tester.pumpAndSettle();
}

final _area = find.bySemanticsLabel('Color area');
final _hue = find.bySemanticsLabel('Hue');
final _field = find.byType(EditableText);

String _shown(WidgetTester tester) =>
    tester.widget<EditableText>(_field).controller.text;

/// The color under [point] of the area at [area], for a color of the hue of [from].
String _areaHex(Rect area, Offset point, {String from = _start}) => PickerHsv(
  PickerHsv.from(from).h,
  ((point.dx - area.left) / area.width).clamp(0, 1),
  1 - ((point.dy - area.top) / area.height).clamp(0, 1),
).hex();

void main() {
  test('opaque sRGB vectors', () {
    for (final hex in [
      '#000000',
      '#FFFFFF',
      '#FF0000',
      '#00FF00',
      '#0000FF',
      '#808080',
      '#12ABEF',
    ]) {
      expect(PickerHsv.from(hex).hex(), hex);
    }
    expect(normalizedHex(' #aB0 '), '#AABB00');
    expect(normalizedHex('#1234'), isNull);
    expect(normalizedHex('#GG8800'), isNull);
    expect(const PickerHsv(double.infinity, double.nan, 2).hex(), '#FFFFFF');
    expect(const PickerHsv(-120, 1, 1).hex(), '#0000FF');
  });

  group('a drag in the touch sheet', () {
    for (final (name, delta) in const [
      ('down', Offset(0, 80)),
      ('up', Offset(0, -32)),
      ('sideways', Offset(80, 0)),
      ('diagonal', Offset(60, 60)),
    ]) {
      testWidgets('$name in the area changes the color at every step, commits '
          'once on release and leaves the sheet where it is', (tester) async {
        final events = <String>[];
        await tester.pumpWidget(_picker(events));
        await _open(tester);
        final area = tester.getRect(_area);
        final points = [
          for (var i = 0; i <= 4; i++)
            area.topLeft + const Offset(40, 40) + delta * (i / 4),
        ];
        final gesture = await tester.startGesture(points.first);
        await tester.pump();
        for (final point in points.skip(1)) {
          await gesture.moveTo(point);
          await tester.pump();
          // Neither dragged down with the finger nor scrolled under it.
          expect(tester.getRect(_area), area);
        }
        final colors = [for (final point in points) _areaHex(area, point)];
        expect(colors.toSet(), hasLength(5));
        expect(events, [for (final hex in colors) 'change $hex']);
        await gesture.up();
        await tester.pumpAndSettle();
        expect(events, [
          for (final hex in colors) 'change $hex',
          'commit ${colors.last}',
        ]);
        expect(tester.getRect(_area), area);
      });
    }

    testWidgets('that is not quite level on the hue track changes the hue, '
        'not the sheet', (tester) async {
      final events = <String>[];
      await tester.pumpWidget(_picker(events));
      await _open(tester);
      final area = tester.getRect(_area), track = tester.getRect(_hue);
      final model = PickerHsv.from(_start);
      final points = [
        for (var i = 0; i <= 4; i++)
          track.centerLeft +
              const Offset(40, 0) +
              const Offset(10, 20) * i.toDouble(),
      ];
      final gesture = await tester.startGesture(points.first);
      await tester.pump();
      for (final point in points.skip(1)) {
        await gesture.moveTo(point);
        await tester.pump();
        expect(tester.getRect(_area), area);
      }
      await gesture.up();
      await tester.pumpAndSettle();
      final colors = [
        for (final point in points)
          PickerHsv(
            (point.dx - track.left) / track.width * 360,
            model.s,
            model.v,
          ).hex(),
      ];
      expect(colors.toSet(), hasLength(5));
      expect(events, [
        for (final hex in colors) 'change $hex',
        'commit ${colors.last}',
      ]);
    });

    testWidgets('a tap in the area changes the color and commits it once', (
      tester,
    ) async {
      final events = <String>[];
      await tester.pumpWidget(_picker(events));
      await _open(tester);
      final area = tester.getRect(_area);
      final point = area.topLeft + const Offset(100, 30);
      await tester.tapAt(point);
      await tester.pumpAndSettle();
      final hex = _areaHex(area, point);
      expect(events, ['change $hex', 'commit $hex']);
    });

    testWidgets('on the title still closes the sheet, without a color', (
      tester,
    ) async {
      final events = <String>[];
      await tester.pumpWidget(_picker(events));
      await _open(tester);
      // The sheet's title is over the picker's label.
      await tester.drag(find.text('Accent').last, const Offset(0, 200));
      await tester.pumpAndSettle();
      expect(_area, findsNothing);
      expect(events, isEmpty);
    });

    testWidgets('outside the controls still scrolls a sheet too tall for the '
        'screen, and one in the area does not', (tester) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(390, 420);
      addTearDown(tester.view.reset);
      final events = <String>[];
      await tester.pumpWidget(_picker(events));
      await _open(tester);
      final before = tester.getRect(_area);
      await tester.drag(find.text('Hex color'), const Offset(0, -60));
      await tester.pumpAndSettle();
      final scrolled = tester.getRect(_area);
      expect(scrolled.top, lessThan(before.top));
      expect(events, isEmpty);

      final from = scrolled.bottomLeft + const Offset(40, -20);
      final gesture = await tester.startGesture(from);
      await gesture.moveBy(const Offset(0, 30));
      await tester.pump();
      expect(tester.getRect(_area), scrolled);
      await gesture.up();
      await tester.pumpAndSettle();
      expect(tester.getRect(_area), scrolled);
      // Past the area's lower edge is its darkest row.
      expect(events, [
        'change ${_areaHex(scrolled, from)}',
        'change ${_areaHex(scrolled, from + const Offset(0, 30))}',
        'commit ${_areaHex(scrolled, from + const Offset(0, 30))}',
      ]);
    });
  });

  group('the hex field', () {
    testWidgets('takes the focus on a tap, with handles and an edit menu and '
        'without corrections', (tester) async {
      await tester.pumpWidget(_picker([]));
      await _open(tester);
      await tester.tap(_field);
      await tester.pump();
      final field = tester.widget<EditableText>(_field);
      expect(field.focusNode.hasFocus, isTrue);
      expect(field.autocorrect, isFalse);
      expect(field.enableSuggestions, isFalse);
      expect(field.textCapitalization, TextCapitalization.none);
      expect(field.showSelectionHandles, isTrue);
      expect(field.selectionControls, isNotNull);
      expect(field.contextMenuBuilder, isNotNull);
    });

    for (final controlled in [true, false]) {
      final own = controlled ? 'an owner' : 'the picker';
      final start = controlled ? _start : '#000000';

      testWidgets('with the focus shows a swatch chosen after it and does not '
          'bring the old color back as the sheet closes, when $own keeps the '
          'color', (tester) async {
        final events = <String>[];
        await tester.pumpWidget(_picker(events, controlled: controlled));
        await _open(tester, controlled: controlled);
        await tester.showKeyboard(_field);
        await tester.pump();
        await tester.tap(find.bySemanticsLabel('#AABBCC'));
        await tester.pumpAndSettle();
        expect(events, ['change #AABBCC', 'commit #AABBCC']);
        expect(_shown(tester), '#AABBCC');
        await tester.binding.handlePopRoute();
        await tester.pumpAndSettle();
        expect(_field, findsNothing);
        expect(events, ['change #AABBCC', 'commit #AABBCC']);
        expect(find.text('#AABBCC'), findsOneWidget);
      });

      testWidgets('with the focus shows a color chosen in the area after it '
          'and does not bring the old one back, when $own keeps the color', (
        tester,
      ) async {
        final events = <String>[];
        await tester.pumpWidget(_picker(events, controlled: controlled));
        await _open(tester, controlled: controlled);
        await tester.showKeyboard(_field);
        await tester.pump();
        final area = tester.getRect(_area);
        final point = area.topLeft + const Offset(100, 30);
        await tester.tapAt(point);
        await tester.pumpAndSettle();
        final hex = _areaHex(area, point, from: start);
        expect(events, ['change $hex', 'commit $hex']);
        expect(_shown(tester), hex);
        await tester.binding.handlePopRoute();
        await tester.pumpAndSettle();
        expect(events, ['change $hex', 'commit $hex']);
      });

      testWidgets('commits what was typed once when it is submitted, when '
          '$own keeps the color', (tester) async {
        final events = <String>[];
        await tester.pumpWidget(_picker(events, controlled: controlled));
        await _open(tester, controlled: controlled);
        await tester.enterText(_field, ' 123 ');
        await tester.pump();
        expect(events, isEmpty);
        await tester.testTextInput.receiveAction(TextInputAction.done);
        await tester.pumpAndSettle();
        expect(events, ['change #112233', 'commit #112233']);
        expect(_shown(tester), '#112233');
        await tester.binding.handlePopRoute();
        await tester.pumpAndSettle();
        expect(events, ['change #112233', 'commit #112233']);
      });

      testWidgets('commits what was typed once as the sheet closes, when '
          '$own keeps the color', (tester) async {
        final events = <String>[];
        await tester.pumpWidget(_picker(events, controlled: controlled));
        await _open(tester, controlled: controlled);
        await tester.enterText(_field, '#a1b2c3');
        await tester.pump();
        await tester.binding.handlePopRoute();
        await tester.pumpAndSettle();
        expect(events, ['change #A1B2C3', 'commit #A1B2C3']);
        expect(find.text('#A1B2C3'), findsOneWidget);
      });

      testWidgets('drops what was typed for a color chosen elsewhere, when '
          '$own keeps the color', (tester) async {
        final events = <String>[];
        await tester.pumpWidget(_picker(events, controlled: controlled));
        await _open(tester, controlled: controlled);
        await tester.enterText(_field, '#112233');
        await tester.pump();
        await tester.tap(find.bySemanticsLabel('#AABBCC'));
        await tester.pumpAndSettle();
        expect(events, ['change #AABBCC', 'commit #AABBCC']);
        expect(_shown(tester), '#AABBCC');
        await tester.binding.handlePopRoute();
        await tester.pumpAndSettle();
        expect(events, ['change #AABBCC', 'commit #AABBCC']);
      });

      testWidgets('puts the color back over text that is not one, and reports '
          'nothing, when $own keeps the color', (tester) async {
        final events = <String>[];
        await tester.pumpWidget(_picker(events, controlled: controlled));
        await _open(tester, controlled: controlled);
        await tester.enterText(_field, '#bad-input');
        await tester.pump();
        expect(_shown(tester), '#bad-input');
        await tester.testTextInput.receiveAction(TextInputAction.done);
        await tester.pumpAndSettle();
        expect(_shown(tester), start);
        await tester.enterText(_field, '#12');
        await tester.pump();
        await tester.binding.handlePopRoute();
        await tester.pumpAndSettle();
        expect(events, isEmpty);
        expect(find.text(start), findsOneWidget);
      });

      testWidgets('reports nothing when it had the focus and nothing was '
          'typed, or the same color was, when $own keeps the color', (
        tester,
      ) async {
        final events = <String>[];
        await tester.pumpWidget(_picker(events, controlled: controlled));
        await _open(tester, controlled: controlled);
        await tester.showKeyboard(_field);
        await tester.pump();
        await tester.testTextInput.receiveAction(TextInputAction.done);
        await tester.pumpAndSettle();
        await tester.enterText(_field, start.toLowerCase());
        await tester.pump();
        await tester.testTextInput.receiveAction(TextInputAction.done);
        await tester.pumpAndSettle();
        expect(_shown(tester), start);
        await tester.showKeyboard(_field);
        await tester.pump();
        await tester.binding.handlePopRoute();
        await tester.pumpAndSettle();
        expect(events, isEmpty);
      });
    }

    testWidgets('keeps what is typed in the sheet as it is typed', (
      tester,
    ) async {
      await tester.pumpWidget(_picker([]));
      await _open(tester);
      await tester.showKeyboard(_field);
      final controller = tester.widget<EditableText>(_field).controller;
      final seen = <String>[];
      controller.addListener(() => seen.add(controller.text));
      // Longer than the color it replaces, so a caret put back by the old text would show.
      await tester.enterText(_field, '#11223344');
      await tester.pump();
      await tester.pump();
      await tester.pump();
      expect(seen.toSet(), {'#11223344'});
      expect(controller.selection, const TextSelection.collapsed(offset: 9));
    });

    testWidgets('commits what was typed once as Escape closes the popover of '
        'a pointer', (tester) async {
      final events = <String>[];
      await tester.pumpWidget(_picker(events, input: Input.pointer));
      await _open(tester);
      await tester.enterText(_field, '#123');
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(_field, findsNothing);
      expect(events, ['change #112233', 'commit #112233']);
    });
  });

  testWidgets('both thumbs have a light line inside a dark one, so that one '
      'of them shows on any color', (tester) async {
    await tester.pumpWidget(_picker([]));
    await _open(tester);
    final colors = defaultTheme.light;
    for (final control in [_area, _hue]) {
      final borders = [
        for (final box in tester.widgetList<DecoratedBox>(
          find.descendant(of: control, matching: find.byType(DecoratedBox)),
        ))
          if (box.decoration case BoxDecoration(
            shape: BoxShape.circle,
            :final Border border,
          ))
            (border.top.color, border.top.width, border.top.strokeAlign),
      ];
      expect(borders, [
        (colors.colorPickerThumbDark, 1.0, BorderSide.strokeAlignOutside),
        (colors.colorPickerThumbLight, 1.0, BorderSide.strokeAlignInside),
      ]);
    }
  });
}
