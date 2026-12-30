// What a field can be told beside its value: that its text is only to be read, and to say when a
// change is over.
import 'package:acme_ui/acme_ui.dart';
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
    input: Input.touch,
    brightness: w.Brightness.light,
    child: w.Align(
      alignment: w.Alignment.topCenter,
      child: w.SizedBox(width: 320, child: child),
    ),
  ),
);

void main() {
  // behavior: TextField.keepsReadOnlyText
  // behavior: SearchField.keepsReadOnlyText
  testWidgets(
    'a read-only field takes the focus and a selection, and keeps its text',
    (tester) async {
      final semantics = tester.ensureSemantics();
      final changes = <String>[];
      await tester.pumpWidget(
        _host(
          w.Column(
            children: [
              TextField(
                label: 'Id',
                value: 'ws-7',
                readOnly: true,
                onChanged: changes.add,
              ),
              TextField(
                label: 'Notes',
                value: 'Long',
                multiline: true,
                readOnly: true,
                onChanged: changes.add,
              ),
              SearchField(
                label: 'Query',
                value: 'Ada',
                readOnly: true,
                onChanged: changes.add,
              ),
              TextField(label: 'Name', value: 'Ada', onChanged: changes.add),
            ],
          ),
        ),
      );
      // Nothing to empty it with.
      expect(find.bySemanticsLabel('Clear'), findsNothing);
      final fields = find.byType(w.EditableText);
      for (final (index, name) in ['Id', 'Notes', 'Query'].indexed) {
        expect(
          tester.getSemantics(fields.at(index)),
          isSemantics(label: name, isTextField: true, isReadOnly: true),
        );
        await tester.tap(fields.at(index));
        await tester.pumpAndSettle();
        final state = tester.state<w.EditableTextState>(fields.at(index));
        expect(state.widget.focusNode.hasFocus, isTrue, reason: name);
        // No keyboard comes up, and nothing is taken from one.
        expect(tester.testTextInput.hasAnyClients, isFalse, reason: name);
        await tester.longPressAt(
          tester.getTopLeft(fields.at(index)) + const w.Offset(4, 4),
        );
        await tester.pumpAndSettle();
        final value = state.textEditingValue;
        expect(value.selection.isCollapsed, isFalse, reason: name);
        await tester.sendKeyEvent(LogicalKeyboardKey.backspace);
        await tester.pumpAndSettle();
        expect(state.textEditingValue.text, value.text);
      }
      await tester.tap(fields.last);
      await tester.pumpAndSettle();
      expect(tester.testTextInput.hasAnyClients, isTrue);
      expect(changes, isEmpty);
      semantics.dispose();
    },
    // The platforms with an on-screen keyboard. On macOS a field that is read has a connection to
    // the text input too, which takes only the selection.
    variant: const TargetPlatformVariant({
      TargetPlatform.android,
      TargetPlatform.iOS,
    }),
  );

  // behavior: Slider.reportsEnd
  testWidgets(
    'a slider tells of the end of a change once, after its last value',
    (tester) async {
      final heard = <String>[];
      // The app gives back what it is told only later, so the slider has the old value till then.
      await tester.pumpWidget(
        _host(
          Slider(
            label: 'Volume',
            value: 50,
            onChanged: (value) => heard.add('to $value'),
            onChangeEnd: (value) => heard.add('end $value'),
          ),
        ),
      );
      final slider = find.byType(Slider);
      final middle = tester.getBottomLeft(slider) + const w.Offset(160, -12);
      final finger = await tester.startGesture(middle);
      for (var step = 0; step < 4; step++) {
        await finger.moveBy(const w.Offset(20, 0));
        await tester.pump();
      }
      expect(heard, isNotEmpty);
      expect(heard.where((event) => event.startsWith('end')), isEmpty);
      final last = heard.last, count = heard.length;
      await finger.up();
      await tester.pump();
      expect(heard, hasLength(count + 1));
      expect(heard.last, last.replaceFirst('to', 'end'));

      heard.clear();
      await tester.tapAt(middle + const w.Offset(80, 0));
      expect(heard, hasLength(2));
      expect(heard.last, heard.first.replaceFirst('to', 'end'));

      heard.clear();
      // Where the thumb is, a tap changes nothing.
      await tester.tapAt(middle);
      expect(heard, isEmpty);
    },
  );

  testWidgets(
    'the end comes after each key and step too, and as a slider is disabled in the middle',
    (tester) async {
      final semantics = tester.ensureSemantics();
      final heard = <String>[];
      var volume = 99.0;
      var price = const SliderRange(20, 80);
      var disabled = false;
      late w.StateSetter update;
      await tester.pumpWidget(
        _host(
          w.StatefulBuilder(
            builder: (_, setState) {
              update = setState;
              return w.Column(
                children: [
                  Slider(
                    label: 'Volume',
                    value: volume,
                    disabled: disabled,
                    onChanged: (value) {
                      setState(() => volume = value);
                      heard.add('to $value');
                    },
                    onChangeEnd: (value) => heard.add('end $value'),
                  ),
                  Slider.range(
                    label: 'Price',
                    values: price,
                    step: 10,
                    onValuesChanged: (bounds) {
                      setState(() => price = bounds);
                      heard.add('to ${bounds.start}-${bounds.end}');
                    },
                    onValuesChangeEnd: (bounds) =>
                        heard.add('end ${bounds.start}-${bounds.end}'),
                  ),
                ],
              );
            },
          ),
        ),
      );
      Future<void> key(LogicalKeyboardKey key) async {
        await tester.sendKeyEvent(key);
        await tester.pump();
      }

      await key(LogicalKeyboardKey.tab);
      await key(LogicalKeyboardKey.arrowRight);
      // It has nowhere to go any more.
      await key(LogicalKeyboardKey.arrowUp);
      expect(heard, ['to 100.0', 'end 100.0']);
      heard.clear();
      await key(LogicalKeyboardKey.tab);
      await key(LogicalKeyboardKey.arrowUp);
      expect(heard, ['to 30.0-80.0', 'end 30.0-80.0']);
      heard.clear();
      tester.semantics.decrease(find.semantics.byLabel('Price, End'));
      await tester.pump();
      expect(heard, ['to 30.0-70.0', 'end 30.0-70.0']);
      heard.clear();

      final range = find.byType(Slider).last;
      final start = tester.getBottomLeft(range) + const w.Offset(100, -12);
      final finger = await tester.startGesture(start);
      await finger.moveBy(const w.Offset(-30, 0));
      await tester.pump();
      await finger.moveBy(const w.Offset(-30, 0));
      await tester.pump();
      expect(heard.last, startsWith('to'));
      await finger.up();
      expect(heard.last, 'end ${price.start}-${price.end}');
      heard.clear();

      final first = tester.getBottomLeft(find.byType(Slider).first);
      final second = await tester.startGesture(
        first + const w.Offset(200, -12),
      );
      await second.moveBy(const w.Offset(-40, 0));
      await tester.pump();
      update(() => disabled = true);
      await tester.pumpAndSettle();
      expect(heard.last, 'end $volume');
      await second.up();
      expect(heard.where((event) => event.startsWith('end')), hasLength(1));
      semantics.dispose();
    },
  );
}
