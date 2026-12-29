import 'dart:ui' as ui show Paragraph;

import 'package:acme_ui/acme_ui.dart';
import 'package:acme_ui/src/chart_layout.dart';
import 'package:flutter/semantics.dart' show SemanticsNode;
import 'package:flutter_test/flutter_test.dart';

const _months = ['Jan', 'Feb', 'Mar', 'Apr'];
const _result = [
  ChartSeries(id: 'web', label: 'Web', data: [12, 18, -6, 0]),
  ChartSeries(id: 'app', label: 'App', data: [-8, 0, 5, 20], colorIndex: 5),
];
final _colors = defaultTheme.light;
final _axis = _colors.chartAxis;

Widget _host(
  Widget chart, {
  TextDirection direction = TextDirection.ltr,
  Locale locale = const Locale('en', 'US'),
}) => MediaQuery(
  data: const MediaQueryData(size: Size(800, 600)),
  child: Localizations(
    locale: locale,
    delegates: const [DefaultWidgetsLocalizations.delegate],
    child: Directionality(
      textDirection: direction,
      child: AcmeTheme(
        input: Input.touch,
        brightness: Brightness.light,
        child: Center(child: SizedBox(width: 400, child: chart)),
      ),
    ),
  ),
);

/// What a chart draws, as the canvas is told.
final class _Drawn {
  _Drawn(WidgetTester tester) {
    expect(
      find.descendant(
        of: find.byType(Chart),
        matching: find.byType(CustomPaint),
      ),
      paints..everything((method, arguments) {
        switch (method) {
          case #drawRRect:
            final [RRect bar, Paint paint] = arguments;
            bars.add((bar.outerRect, paint.color));
          case #drawParagraph:
            final [ui.Paragraph label, Offset at] = arguments;
            labels.add(at & Size(label.longestLine, label.height));
          case #drawLine:
            final [Offset from, Offset _, Paint paint] = arguments;
            lines.add((from.dy, paint.color));
          case #drawPath:
            final [Path path, Paint paint] = arguments;
            paths.add((path.getBounds(), path, paint));
        }
        return true;
      }),
    );
  }

  final bars = <(Rect, Color)>[];
  final labels = <Rect>[];
  final lines = <(double, Color)>[];
  final paths = <(Rect, Path, Paint)>[];

  double get zero =>
      lines.singleWhere((line) => line.$2.toARGB32() == _axis.toARGB32()).$1;

  /// Those of the categories, which are drawn after those of the ticks.
  List<double> get categories => [
    for (final label in labels.sublist(labels.length - _months.length))
      label.center.dx,
  ];
}

void main() {
  test('a scale is of round steps, from zero and through it', () {
    ChartScale of(List<double> data) =>
        ChartScale.of([ChartSeries(id: '', label: '', data: data)]);
    expect(of([12, 18, -6, 20]).ticks, [-10, 0, 10, 20]);
    expect(of([42, 58, 86]).ticks, [0, 50, 100]);
    expect(of([-3, -12]).ticks, [-15, -10, -5, 0]);
    expect(of([0.1, 0.3]).ticks, [0, 0.1, 0.2, 0.3]);
    for (final none in [
      <double>[],
      [0.0, 0.0],
      [double.nan, double.infinity],
    ]) {
      expect(of(none).ticks, [0, 1]);
    }
  });

  // behavior: Chart.showsCloseValues
  testWidgets('draws a line of close values over them, and not from zero', (
    tester,
  ) async {
    ChartScale of(List<double> data, {bool line = true}) =>
        ChartScale.of([ChartSeries(id: '', label: '', data: data)], line: line);
    const close = [98.2, 98.6, 99.1, 98.9];
    expect(of(close).ticks, [98, 98.5, 99, 99.5]);
    expect(of(close, line: false).min, 0);
    expect(of([60, 100]).min, 0);
    expect(of([7, 7]).min, 0);
    expect(of([98.2, 98.201]).ticks, [98.2, 98.21]);
    await tester.pumpWidget(
      _host(
        const Chart(
          label: 'Uptime',
          variant: ChartVariant.line,
          series: [ChartSeries(id: 'a', label: 'A', data: close)],
          categories: _months,
        ),
      ),
    );
    final drawn = _Drawn(tester);
    expect(drawn.paths.last.$1.height, greaterThan(60));
    // No line at zero, which is not on this axis.
    expect(drawn.lines.map((line) => line.$2), isNot(contains(_axis)));
  });

  for (final direction in TextDirection.values) {
    // behavior: Chart.alignsLabels
    testWidgets('has each category under its bars and points '
        '(${direction.name})', (tester) async {
      await tester.pumpWidget(
        _host(
          const Chart(
            label: 'Result',
            variant: ChartVariant.bar,
            series: [
              ChartSeries(id: 'a', label: 'A', data: [1, 2, 3, 4]),
              ChartSeries(id: 'b', label: 'B', data: [4, 3, 2, 1]),
            ],
            categories: _months,
          ),
          direction: direction,
        ),
      );
      final bars = _Drawn(tester);
      for (var i = 0; i < 4; i++) {
        final group = bars.bars[i].$1.expandToInclude(bars.bars[i + 4].$1);
        expect(
          group.center.dx,
          moreOrLessEquals(bars.categories[i], epsilon: 0.5),
        );
      }
      final inOrder = bars.categories.toList()..sort();
      expect(
        bars.categories,
        direction == TextDirection.ltr ? inOrder : inOrder.reversed.toList(),
      );

      for (final variant in [ChartVariant.line, ChartVariant.area]) {
        await tester.pumpWidget(
          _host(
            Chart(
              label: 'Result',
              variant: variant,
              series: const [
                ChartSeries(id: 'a', label: 'A', data: [1, 2, 3, 4]),
              ],
              categories: _months,
            ),
            direction: direction,
          ),
        );
        final drawn = _Drawn(tester);
        final line = drawn.paths.last.$1;
        final ends = [drawn.categories.first, drawn.categories.last]..sort();
        expect(line.left, moreOrLessEquals(ends.first, epsilon: 0.5));
        expect(line.right, moreOrLessEquals(ends.last, epsilon: 0.5));
      }
    });
  }

  // behavior: Chart.drawsFromZero
  testWidgets('draws bars and areas from zero, down for a negative value and '
      'none for zero', (tester) async {
    await tester.pumpWidget(
      _host(
        const Chart(
          label: 'Result',
          variant: ChartVariant.bar,
          series: _result,
          categories: _months,
        ),
      ),
    );
    final drawn = _Drawn(tester);
    final values = [12, 18, -6, -8, 5, 20];
    expect(drawn.bars.length, values.length);
    final unit = (drawn.zero - drawn.bars.last.$1.top) / 20;
    for (final (index, value) in values.indexed) {
      final bar = drawn.bars[index].$1;
      expect(
        value > 0 ? bar.bottom : bar.top,
        moreOrLessEquals(drawn.zero, epsilon: 0.01),
      );
      expect(bar.height, moreOrLessEquals(value.abs() * unit, epsilon: 0.01));
    }
    // The color a series asks for.
    expect(drawn.bars.first.$2, isSameColorAs(_colors.chart1));
    expect(drawn.bars.last.$2, isSameColorAs(_colors.chart5));

    // All below zero, which is then at the top.
    await tester.pumpWidget(
      _host(
        const Chart(
          label: 'Result',
          variant: ChartVariant.area,
          series: [
            ChartSeries(id: 'a', label: 'A', data: [-5, -10, -5, -10]),
          ],
          categories: _months,
        ),
      ),
    );
    final below = _Drawn(tester);
    final area = below.paths.first;
    expect(area.$3.style, PaintingStyle.fill);
    expect(area.$1.top, moreOrLessEquals(below.zero, epsilon: 0.01));
    expect(area.$1.bottom, greaterThan(below.zero + 100));
    expect(area.$2.contains(Offset(area.$1.center.dx, below.zero + 5)), isTrue);
  });

  // behavior: Chart.readsValues
  testWidgets('reads every value with its series and category, in the app '
      'language', (tester) async {
    final semantics = tester.ensureSemantics();
    await tester.pumpWidget(
      _host(
        const Chart(
          label: 'Umsatz',
          variant: ChartVariant.bar,
          series: [
            ChartSeries(id: 'a', label: 'Web', data: [1234.5, -6]),
            ChartSeries(id: 'b', label: 'App', data: [0, double.nan, 7]),
          ],
          categories: ['Jan', 'Feb'],
        ),
        locale: const Locale('de', 'DE'),
      ),
    );
    // The drawing's own node is between the chart's and those of its places.
    late SemanticsNode drawing;
    tester.getSemantics(find.bySemanticsLabel('Umsatz')).visitChildren((node) {
      drawing = node;
      return true;
    });
    final read = <String>[];
    final places = <double>[];
    drawing.visitChildren((node) {
      read.add(node.label);
      places.add(
        MatrixUtils.transformRect(
          node.transform ?? Matrix4.identity(),
          node.rect,
        ).left,
      );
      return true;
    });
    // A place without a category is called by its number.
    expect(read, ['Jan, Web 1.234,5, App 0', 'Feb, Web -6', '3, App 7']);
    expect(places, [0, moreOrLessEquals(400 / 3), moreOrLessEquals(800 / 3)]);

    // A pie is read by its slices, and its legend is not read again.
    await tester.pumpWidget(
      _host(
        const Chart(
          label: 'Share',
          variant: ChartVariant.pie,
          series: [
            ChartSeries(id: 'a', label: 'Share', data: [42, 58]),
          ],
          categories: ['Web', 'iOS'],
        ),
      ),
    );
    expect(find.semantics.byLabel('Web, Share 42'), findsOne);
    expect(find.semantics.byLabel('iOS, Share 58'), findsOne);
    expect(find.semantics.byLabel('Web'), findsNothing);
    expect(find.text('Web'), findsOneWidget);
    semantics.dispose();
  });

  testWidgets('a bar list writes its numbers in the app language', (
    tester,
  ) async {
    await tester.pumpWidget(
      _host(
        const BarList(
          label: 'Pages',
          items: [BarListItem(id: 'a', label: 'Home', value: 1234.5)],
        ),
        locale: const Locale('de', 'DE'),
      ),
    );
    expect(find.text('1.234,5'), findsOneWidget);
  });

  testWidgets('leaves a gap where a value is no number', (tester) async {
    await tester.pumpWidget(
      _host(
        const Chart(
          label: 'Result',
          series: [
            ChartSeries(id: 'a', label: 'A', data: [1, 2, double.nan, 3, 4]),
          ],
        ),
      ),
    );
    expect(_Drawn(tester).paths.length, 2);
  });

  testWidgets('starts the colors of its slices at the one it asks for', (
    tester,
  ) async {
    await tester.pumpWidget(
      _host(
        const Chart(
          label: 'Share',
          variant: ChartVariant.donut,
          series: [
            ChartSeries(
              id: 'a',
              label: 'Share',
              data: [1, 0, 2, 3],
              colorIndex: 5,
            ),
          ],
        ),
      ),
    );
    final filled = [
      for (final (_, _, paint) in _Drawn(tester).paths)
        if (paint.style == PaintingStyle.fill) paint.color,
    ];
    // The second has no slice, and keeps its color from the third.
    expect(filled, [
      isSameColorAs(_colors.chart5),
      isSameColorAs(_colors.chart1),
      isSameColorAs(_colors.chart2),
    ]);
  });

  testWidgets('draws at any size, with any data', (tester) async {
    for (final variant in ChartVariant.values) {
      for (final data in [
        <double>[],
        [0.0],
        [5.0],
        [-5.0],
        [double.nan],
      ]) {
        for (final height in [1.0, 20.0, 200.0]) {
          await tester.pumpWidget(
            _host(
              Chart(
                label: 'Any',
                variant: variant,
                height: height,
                series: [ChartSeries(id: 'a', label: 'A', data: data)],
              ),
            ),
          );
          expect(tester.takeException(), isNull);
        }
      }
    }
    await tester.pumpWidget(_host(const Chart(label: 'None', series: [])));
    expect(tester.takeException(), isNull);
  });
}
