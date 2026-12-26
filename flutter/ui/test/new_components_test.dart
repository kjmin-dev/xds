import 'package:acme_ui/src/components.dart' as ui;
import 'package:acme_ui/tokens.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

Widget screen(Widget child) => WidgetsApp(
  color: defaultTheme.light.backgroundBase,
  pageRouteBuilder: <T>(settings, builder) => PageRouteBuilder<T>(
    settings: settings,
    pageBuilder: (context, first, second) => builder(context),
  ),
  home: ui.AcmeTheme(
    input: Input.touch,
    child: Align(
      alignment: Alignment.topLeft,
      child: SizedBox(width: 340, child: child),
    ),
  ),
);
void main() {
  testWidgets(
    'checkbox group reports stable order and disables individual choices',
    (tester) async {
      var values = <String>[];
      await tester.pumpWidget(
        screen(
          StatefulBuilder(
            builder: (_, setState) => ui.CheckboxGroup(
              label: 'Channels',
              options: const [
                ui.ChoiceOption('a', 'Alpha'),
                ui.ChoiceOption('b', 'Beta'),
                ui.ChoiceOption('c', 'Locked', disabled: true),
              ],
              values: values,
              onChanged: (next) => setState(() => values = next),
            ),
          ),
        ),
      );
      await tester.tap(find.text('Beta'));
      await tester.pump();
      await tester.tap(find.text('Alpha'));
      await tester.pump();
      expect(values, ['a', 'b']);
      await tester.tap(find.text('Locked'));
      await tester.pump();
      expect(values, ['a', 'b']);
    },
  );
  testWidgets('number input is localized, nullable and clamps at commit', (
    tester,
  ) async {
    double? value = 1.5;
    double? committed;
    await tester.pumpWidget(
      screen(
        StatefulBuilder(
          builder: (_, setState) => ui.NumberField(
            label: 'Quantity',
            value: value,
            onChanged: (next) => setState(() => value = next),
            onCommit: (next) => committed = next,
            min: 0,
            max: 3,
            step: .1,
            locale: 'de-DE',
          ),
        ),
      ),
    );
    expect(
      tester.widget<EditableText>(find.byType(EditableText)).controller.text,
      '1,5',
    );
    await tester.enterText(find.byType(EditableText), '8');
    await tester.pump();
    await tester.testTextInput.receiveAction(TextInputAction.done);
    await tester.pump();
    expect(value, 3);
    expect(committed, 3);
    await tester.enterText(find.byType(EditableText), '');
    await tester.pump();
    expect(value, isNull);
  });
  testWidgets(
    'number input syncs committed on external reset, strips fr-FR spaces and normalizes -0',
    (tester) async {
      double? value = 5;
      final commits = <double?>[];
      late StateSetter rebuild;
      await tester.pumpWidget(
        screen(
          StatefulBuilder(
            builder: (_, setState) {
              rebuild = setState;
              return ui.NumberField(
                label: 'Amount',
                value: value,
                onChanged: (next) => setState(() => value = next),
                onCommit: commits.add,
                locale: 'fr-FR',
              );
            },
          ),
        ),
      );
      await tester.enterText(find.byType(EditableText), '1 234,5');
      await tester.pump();
      await tester.testTextInput.receiveAction(TextInputAction.done);
      await tester.pump();
      expect(value, 1234.5);
      expect(commits, [1234.5]);
      // External reset should update committed so committing 1234.5 again fires onCommit.
      rebuild(() => value = 0);
      await tester.pump();
      expect(
        tester.widget<EditableText>(find.byType(EditableText)).controller.text,
        '0',
      );
      await tester.enterText(find.byType(EditableText), '1 234,5');
      await tester.pump();
      await tester.testTextInput.receiveAction(TextInputAction.done);
      await tester.pump();
      expect(commits, [1234.5, 1234.5]);
      await tester.enterText(find.byType(EditableText), '-0');
      await tester.pump();
      await tester.testTextInput.receiveAction(TextInputAction.done);
      await tester.pump();
      expect(value, 0.0);
      expect(value!.isNegative, isFalse);
    },
  );
  // behavior: NumberField.readsSeparators
  testWidgets('a separator of thousands counts only where it groups them', (
    tester,
  ) async {
    double? value;
    Future<double?> typed(String text, String locale) async {
      value = 1;
      await tester.pumpWidget(
        screen(
          StatefulBuilder(
            key: UniqueKey(),
            builder: (_, setState) => ui.NumberField(
              label: 'Amount',
              value: value,
              onChanged: (next) => setState(() => value = next),
              locale: locale,
            ),
          ),
        ),
      );
      await tester.enterText(find.byType(EditableText), text);
      await tester.pump();
      return value;
    }

    // What cannot be read leaves the value as it was.
    for (final text in ['1,5', '3,14', '1,2345', '1234,567', '1,,000']) {
      expect(await typed(text, 'en-US'), 1, reason: text);
    }
    expect(await typed('2.5', 'de-DE'), 1);
    expect(await typed('2,2.3', 'de-DE'), 1);
    expect(await typed('2 5', 'fr-FR'), 1);
    expect(await typed('1,500', 'en-US'), 1500);
    expect(await typed('-12,345,678.25', 'en-US'), -12345678.25);
    expect(await typed('1.234,5', 'de-DE'), 1234.5);
    // India groups by two above the thousands.
    expect(await typed('12,34,567', 'en-IN'), 1234567);
  });
  testWidgets('a controlled number owner can reject a change', (tester) async {
    await tester.pumpWidget(
      screen(ui.NumberField(label: 'Fixed', value: 2, onChanged: (_) {})),
    );
    await tester.enterText(find.byType(EditableText), '7');
    await tester.pump();
    await tester.pump();
    expect(
      tester.widget<EditableText>(find.byType(EditableText)).controller.text,
      '2',
    );
  });
  testWidgets('code paste preserves zeroes and completes once per edit', (
    tester,
  ) async {
    var code = '';
    var completed = 0;
    await tester.pumpWidget(
      screen(
        StatefulBuilder(
          builder: (_, setState) => ui.PinInput(
            label: 'Code',
            value: code,
            onChanged: (next) => setState(() => code = next),
            length: 4,
            onComplete: (_) => completed++,
          ),
        ),
      ),
    );
    await tester.enterText(find.byType(EditableText), '0a123');
    await tester.pump();
    expect(code, '0123');
    expect(completed, 1);
    await tester.pump();
    expect(completed, 1);
    expect(
      tester.widget<EditableText>(find.byType(EditableText)).autofillHints,
      contains(AutofillHints.oneTimeCode),
    );
  });
  testWidgets(
    'steps expose completion and keep disabled destinations inactive',
    (tester) async {
      String? requested;
      await tester.pumpWidget(
        screen(
          ui.Steps(
            label: 'Flow',
            steps: const [
              ui.StepItem(value: 'a', label: 'Account', completed: true),
              ui.StepItem(value: 'b', label: 'Delivery'),
              ui.StepItem(value: 'c', label: 'Locked', disabled: true),
            ],
            value: 'a',
            onChanged: (next) => requested = next,
          ),
        ),
      );
      expect(find.text('Completed'), findsOneWidget);
      await tester.tap(find.text('2'));
      await tester.pump();
      expect(requested, 'b');
      requested = null;
      await tester.tap(find.text('Delivery'));
      await tester.pump();
      expect(requested, 'b');
      await tester.tap(find.text('Locked'));
      await tester.pump();
      expect(requested, 'b');
    },
  );
  testWidgets('steps suppress completed label when step has an error', (
    tester,
  ) async {
    await tester.pumpWidget(
      screen(
        const ui.Steps(
          label: 'Flow',
          steps: [
            ui.StepItem(
              value: 'a',
              label: 'Payment',
              completed: true,
              error: 'Declined',
            ),
          ],
          value: 'a',
        ),
      ),
    );
    expect(find.text('Completed'), findsNothing);
    expect(find.text('Declined'), findsOneWidget);
  });
}
