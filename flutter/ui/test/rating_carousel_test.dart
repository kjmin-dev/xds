import 'package:acme_ui/acme_ui.dart';
import 'package:flutter_test/flutter_test.dart';

Widget host(Widget child, {TextDirection direction = TextDirection.ltr}) =>
    WidgetsApp(
      color: defaultTheme.light.backgroundBase,
      pageRouteBuilder: <T>(settings, builder) => PageRouteBuilder<T>(
        settings: settings,
        pageBuilder: (context, _, _) => builder(context),
      ),
      home: AcmeTheme(
        input: Input.touch,
        brightness: Brightness.light,
        child: Directionality(
          textDirection: direction,
          child: Align(
            alignment: Alignment.topLeft,
            child: SizedBox(width: 360, child: child),
          ),
        ),
      ),
    );
void main() {
  for (final direction in TextDirection.values) {
    testWidgets('half star on the leading side in $direction', (tester) async {
      final changes = <double>[];
      await tester.pumpWidget(
        host(
          Rating(label: 'Review', allowHalf: true, onChanged: changes.add),
          direction: direction,
        ),
      );
      final stars = find.descendant(
        of: find.byType(Rating),
        matching: find.byType(GestureDetector),
      );
      final rect = tester.getRect(stars.first);
      await tester.tapAt(
        Offset(
          direction == TextDirection.ltr ? rect.left + 2 : rect.right - 2,
          rect.center.dy,
        ),
      );
      await tester.pump();
      expect(changes, [0.5]);
    });
  }
  testWidgets('a screen reader hears whole stars without a decimal and half '
      'stars with one', (tester) async {
    final handle = tester.ensureSemantics();
    for (final (value, half, said, more, less) in const [
      (3.0, false, '3 / 5', '4 / 5', '2 / 5'),
      (2.5, true, '2.5 / 5', '3 / 5', '2 / 5'),
      (0.0, true, '0 / 5', '0.5 / 5', null),
      (5.0, false, '5 / 5', null, '4 / 5'),
    ]) {
      await tester.pumpWidget(
        host(
          Rating(
            label: 'Review',
            value: value,
            allowHalf: half,
            onChanged: (_) {},
          ),
        ),
      );
      final data = tester
          .getSemantics(find.bySemanticsLabel('Review').last)
          .getSemanticsData();
      expect(data.value, said);
      expect(data.increasedValue, more ?? '');
      expect(data.decreasedValue, less ?? '');
    }
    handle.dispose();
  });
  testWidgets('a controlled carousel reports taps and native swipes once', (
    tester,
  ) async {
    final changes = <int>[];
    var page = 0;
    await tester.pumpWidget(
      host(
        StatefulBuilder(
          builder: (context, setState) => Carousel(
            label: 'Reports',
            index: page,
            loop: true,
            onIndexChanged: (next) {
              changes.add(next);
              setState(() => page = next);
            },
            items: const [
              CarouselItem(
                id: 'a',
                label: 'First',
                content: Text('Design review'),
              ),
              CarouselItem(
                id: 'b',
                label: 'Second',
                content: Text('Release notes'),
              ),
            ],
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.bySemanticsLabel('Previous slide'));
    await tester.pumpAndSettle();
    expect(changes, [1]);
    await tester.drag(find.byType(PageView), const Offset(-300, 0));
    await tester.pumpAndSettle();
    expect(changes, [1, 0]);
  });
}
