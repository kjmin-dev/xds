import 'package:acme_ui/acme_ui.dart';
import 'package:flutter/gestures.dart' show PointerDeviceKind;
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' as w;
import 'package:flutter_test/flutter_test.dart';

w.Widget _host(w.Widget child) => w.WidgetsApp(
  color: defaultTheme.light.backgroundBase,
  pageRouteBuilder: <T>(settings, builder) => w.PageRouteBuilder<T>(
    settings: settings,
    pageBuilder: (context, _, _) => builder(context),
  ),
  home: AcmeTheme(
    input: Input.pointer,
    brightness: w.Brightness.light,
    child: w.Column(
      children: [
        w.SizedBox(width: 320, child: child),
        const w.Spacer(),
        const w.Text('Elsewhere'),
      ],
    ),
  ),
);

const _cities = [
  SelectOption(value: 'busan', label: 'Busan'),
  SelectOption(value: 'lisbon', label: 'Lisbon'),
  SelectOption(value: 'seoul', label: 'Seoul'),
  SelectOption(value: 'suwon', label: 'Suwon'),
];

/// Every platform a mouse is used on. A field loses the focus as a mouse goes down outside it on
/// each of them, while a finger leaves it alone on Android.
const _platforms = TargetPlatformVariant({
  TargetPlatform.android,
  TargetPlatform.linux,
  TargetPlatform.macOS,
  TargetPlatform.windows,
});

final _field = find.byType(w.EditableText);

w.EditableText _editable(WidgetTester tester) => tester.widget(_field);
String _text(WidgetTester tester) => _editable(tester).controller.text;
bool _focused(WidgetTester tester) => _editable(tester).focusNode.hasFocus;

/// A click as long as a person's: frames are drawn between the button going down and up.
Future<void> _click(WidgetTester tester, Finder target) async {
  final mouse = await tester.startGesture(
    tester.getCenter(target),
    kind: PointerDeviceKind.mouse,
  );
  for (var frame = 0; frame < 6; frame++) {
    await tester.pump(const Duration(milliseconds: 16));
  }
  await mouse.up();
  await tester.pumpAndSettle();
}

Future<void> _type(WidgetTester tester, String text) async {
  tester.testTextInput.enterText(text);
  await tester.pumpAndSettle();
}

/// Enter, which the platform's text input hands over as the field's action.
Future<void> _enter(WidgetTester tester) async {
  await tester.testTextInput.receiveAction(TextInputAction.done);
  await tester.pumpAndSettle();
}

/// A combobox of one, whose choice the app keeps. Returns what it holds now.
Future<String? Function()> _one(WidgetTester tester, {String? value}) async {
  await tester.pumpWidget(
    _host(
      w.StatefulBuilder(
        builder: (_, setState) => Combobox<String>(
          label: 'City',
          options: _cities,
          value: value,
          onChanged: (next) => setState(() => value = next),
        ),
      ),
    ),
  );
  await _click(tester, _field);
  return () => value;
}

Future<List<String> Function()> _several(WidgetTester tester) async {
  var values = <String>{};
  await tester.pumpWidget(
    _host(
      w.StatefulBuilder(
        builder: (_, setState) => Combobox<String>.multiple(
          label: 'Cities',
          options: _cities,
          values: values,
          onValuesChanged: (next) => setState(() => values = next),
        ),
      ),
    ),
  );
  await _click(tester, _field);
  return () => values.toList();
}

void main() {
  group('Combobox with a pointer', () {
    // behavior: Combobox.choosesOption
    testWidgets('chooses the option a mouse clicks, and keeps the focus', (
      tester,
    ) async {
      final chosen = await _one(tester);
      await _type(tester, 's');
      expect(find.text('Busan'), findsOneWidget);
      await _click(tester, find.text('Suwon'));
      expect(chosen(), 'suwon');
      expect(_text(tester), 'Suwon');
      expect(find.text('Seoul'), findsNothing);
      expect(_focused(tester), isTrue);
    }, variant: _platforms);

    testWidgets('chooses with Enter, and keeps the focus', (tester) async {
      final chosen = await _one(tester);
      await _type(tester, 'su');
      await _enter(tester);
      expect(chosen(), 'suwon');
      expect(_text(tester), 'Suwon');
      expect(find.text('Busan'), findsNothing);
      expect(_focused(tester), isTrue);
    }, variant: _platforms);

    testWidgets('of several stays open as a mouse clicks options', (
      tester,
    ) async {
      final chosen = await _several(tester);
      await _type(tester, 's');
      await _click(tester, find.text('Suwon'));
      expect(chosen(), ['suwon']);
      expect(find.text('Seoul'), findsOneWidget);
      await _click(tester, find.text('Seoul'));
      expect(chosen(), ['seoul', 'suwon']);
      // Its tag, and its row in the list that is still open.
      expect(find.text('Seoul'), findsNWidgets(2));
      expect(_text(tester), 's');
      expect(_focused(tester), isTrue);
    }, variant: _platforms);

    testWidgets('of several stays open as Enter toggles an option', (
      tester,
    ) async {
      final chosen = await _several(tester);
      await _type(tester, 'seo');
      await _enter(tester);
      expect(chosen(), ['seoul']);
      expect(find.text('Seoul'), findsNWidgets(2));
      expect(_focused(tester), isTrue);
      await _enter(tester);
      expect(chosen(), isEmpty);
      expect(find.text('Seoul'), findsOneWidget);
    }, variant: _platforms);

    testWidgets('closes on a click outside, and has the chosen label back', (
      tester,
    ) async {
      final chosen = await _one(tester, value: 'lisbon');
      await _type(tester, 's');
      expect(find.text('Seoul'), findsOneWidget);
      await _click(tester, find.text('Elsewhere'));
      expect(find.text('Seoul'), findsNothing);
      expect(chosen(), 'lisbon');
      expect(_text(tester), 'Lisbon');
      expect(_focused(tester), isFalse);
    }, variant: _platforms);

    // behavior: Combobox.closesListFirst
    testWidgets('closes its list with Escape, and leaves the next one to the '
        'dialog around it', (tester) async {
      var closes = 0;
      await tester.pumpWidget(
        _host(
          Dialog(
            open: true,
            title: 'Trip',
            onClose: () => closes++,
            child: Combobox<String>(
              label: 'City',
              options: _cities,
              onChanged: (_) {},
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      await _click(tester, _field);
      await _type(tester, 's');
      expect(find.text('Seoul'), findsOneWidget);
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(find.text('Seoul'), findsNothing);
      expect(closes, 0);
      expect(_focused(tester), isTrue);
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(closes, 1);
    });
  });
}
