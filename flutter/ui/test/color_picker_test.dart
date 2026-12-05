import 'package:acme_ui/acme_ui.dart';
import 'package:acme_ui/src/srgb.dart';
import 'package:flutter_test/flutter_test.dart';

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
  testWidgets('touch sheet chooses a swatch and restores invalid hex input', (
    tester,
  ) async {
    final changes = <String>[], commits = <String>[];
    await tester.pumpWidget(
      WidgetsApp(
        color: defaultTheme.light.backgroundBase,
        pageRouteBuilder: <T>(settings, builder) => PageRouteBuilder<T>(
          settings: settings,
          pageBuilder: (context, _, _) => builder(context),
        ),
        home: AcmeTheme(
          input: Input.touch,
          brightness: Brightness.light,
          child: ColorPicker(
            label: 'Accent',
            value: null,
            swatches: const ['#abc'],
            onChanged: changes.add,
            onCommit: commits.add,
          ),
        ),
      ),
    );
    await tester.tap(find.text('#000000'));
    await tester.pumpAndSettle();
    await tester.tap(find.bySemanticsLabel('#AABBCC'));
    await tester.pumpAndSettle();
    expect(changes, ['#AABBCC']);
    expect(commits, ['#AABBCC']);
    await tester.enterText(find.byType(EditableText), '#bad-input');
    await tester.testTextInput.receiveAction(TextInputAction.done);
    await tester.pumpAndSettle();
    expect(
      tester.widget<EditableText>(find.byType(EditableText)).controller.text,
      '#AABBCC',
    );
  });
}
