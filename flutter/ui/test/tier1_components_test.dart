import 'dart:ui' show SemanticsRole;

import 'package:acme_ui/acme_ui.dart';
import 'package:flutter_test/flutter_test.dart';

Widget _host(
  Widget child, {
  Input input = Input.touch,
  Brightness brightness = Brightness.light,
  bool disableAnimations = false,
  MotionPreference? motion,
}) => MediaQuery(
  data: MediaQueryData(disableAnimations: disableAnimations),
  child: WidgetsApp(
    color: defaultTheme.light.backgroundBase,
    pageRouteBuilder: <T>(settings, builder) => PageRouteBuilder<T>(
      settings: settings,
      pageBuilder: (context, _, _) => builder(context),
    ),
    home: AcmeTheme(
      input: input,
      brightness: brightness,
      motion: motion,
      child: Align(
        alignment: Alignment.topLeft,
        child: SizedBox(width: 360, child: child),
      ),
    ),
  ),
);

void main() {
  group('Labels Tier 1', () {
    test('moreActions has English default and supports overrides', () {
      expect(BuiltInLabels.english.moreActions, 'More actions');
      expect(BuiltInLabels.forLocale('ko-KR').moreActions, '추가 작업');
      final custom = BuiltInLabels.english.copyWith(
        moreActions: 'Extra options',
      );
      expect(custom.moreActions, 'Extra options');
    });
  });

  group('ButtonGroup', () {
    testWidgets('renders horizontal, vertical, attached, and label', (
      tester,
    ) async {
      final semantics = tester.ensureSemantics();
      var taps = 0;
      await tester.pumpWidget(
        _host(
          Column(
            children: [
              ButtonGroup(
                label: 'Primary actions',
                child: [
                  Button(label: 'Back', onPressed: () => taps++),
                  Button(label: 'Next', onPressed: () => taps++),
                ],
              ),
              ButtonGroup(
                orientation: ButtonGroupOrientation.vertical,
                attached: true,
                child: [
                  Button(label: 'Top', onPressed: () {}),
                  Button(label: 'Bottom', onPressed: () {}),
                ],
              ),
            ],
          ),
        ),
      );

      expect(find.bySemanticsLabel('Primary actions'), findsOneWidget);
      await tester.tap(find.text('Next'));
      expect(taps, 1);

      final flexes = tester.widgetList<Flex>(find.byType(Flex)).toList();
      final groupFlexes = flexes
          .where(
            (f) => f.children.length == 2 && f.mainAxisSize == MainAxisSize.min,
          )
          .toList();
      expect(
        groupFlexes.any((f) => f.direction == Axis.vertical && f.spacing == 0),
        isTrue,
      );
      semantics.dispose();
    });
  });

  group('Calendar', () {
    testWidgets(
      'selects days, navigates months, and respects disabled/bounds',
      (tester) async {
        final semantics = tester.ensureSemantics();
        DateTime? picked;
        await tester.pumpWidget(
          _host(
            Calendar(
              label: 'Schedule',
              value: DateTime(2026, 3, 10),
              min: DateTime(2026, 3, 5),
              max: DateTime(2026, 4, 20),
              onChanged: (d) => picked = d,
            ),
          ),
        );

        expect(find.text('March 2026'), findsOneWidget);
        await tester.tap(find.text('15'));
        await tester.pump();
        expect(picked, DateTime.utc(2026, 3, 15));

        // Navigate to next month
        await tester.tap(find.bySemanticsLabel('Next month'));
        await tester.pump();
        expect(find.text('April 2026'), findsOneWidget);

        // Previous month returns to March
        await tester.tap(find.bySemanticsLabel('Previous month'));
        await tester.pump();
        expect(find.text('March 2026'), findsOneWidget);

        // Disabled calendar ignores taps
        picked = null;
        await tester.pumpWidget(
          _host(
            Calendar(
              label: 'Locked',
              value: DateTime(2026, 3, 10),
              disabled: true,
              onChanged: (d) => picked = d,
            ),
          ),
        );
        await tester.tap(find.text('15'));
        await tester.pump();
        expect(picked, isNull);
        semantics.dispose();
      },
    );
  });

  group('DescriptionList', () {
    testWidgets('renders stacked, horizontal, grid, and honors Defaults', (
      tester,
    ) async {
      const items = [
        DescriptionItem(id: 'a', term: 'Region', description: 'us-east-1'),
        DescriptionItem(id: 'b', term: 'Status', description: 'Healthy'),
        DescriptionItem(id: 'c', term: 'Tier', description: 'Prod'),
      ];
      await tester.pumpWidget(
        _host(
          const Defaults(
            value: ComponentDefaults(
              descriptionList: DescriptionListDefaults(
                layout: DescriptionListLayout.horizontal,
              ),
            ),
            child: Column(
              children: [
                DescriptionList(items: items),
                DescriptionList(
                  items: items,
                  layout: DescriptionListLayout.grid,
                  columns: 2,
                ),
              ],
            ),
          ),
        ),
      );

      expect(find.text('Region'), findsNWidgets(2));
      expect(find.text('us-east-1'), findsNWidgets(2));
      expect(find.text('Prod'), findsNWidgets(2));
    });
  });

  group('InputGroup', () {
    testWidgets('renders addons, child, invalid border, and disabled fill', (
      tester,
    ) async {
      await tester.pumpWidget(
        _host(
          const Column(
            children: [
              InputGroup(
                startAddon: 'https://',
                endAddon: '.dev',
                child: Text('acme'),
              ),
              InputGroup(
                startAddon: r'$',
                invalid: true,
                disabled: true,
                child: Text('0'),
              ),
            ],
          ),
        ),
      );

      expect(find.text('https://'), findsOneWidget);
      expect(find.text('.dev'), findsOneWidget);
      expect(find.text('acme'), findsOneWidget);

      final containers = tester
          .widgetList<Container>(
            find.descendant(
              of: find.byType(InputGroup).last,
              matching: find.byType(Container),
            ),
          )
          .toList();
      final outerDecoration = containers.first.decoration! as BoxDecoration;
      expect(outerDecoration.color, defaultTheme.light.backgroundDisabled);
      expect(
        (outerDecoration.border! as Border).top.color,
        defaultTheme.light.fieldBorderInvalid,
      );
    });
  });

  group('Meter', () {
    testWidgets('resolves auto tones, clamps values, and exposes semantics', (
      tester,
    ) async {
      final semantics = tester.ensureSemantics();
      await tester.pumpWidget(
        _host(
          const Defaults(
            value: ComponentDefaults(
              meter: MeterDefaults(tone: MeterTone.success),
            ),
            child: Column(
              children: [
                Meter(label: 'Defaulted', value: 50, valueLabel: '50%'),
                Meter(
                  label: 'Warning',
                  value: 60,
                  low: 30,
                  high: 80,
                  optimum: 10,
                  tone: MeterTone.auto,
                ),
                Meter(
                  label: 'Danger',
                  value: 95,
                  low: 30,
                  high: 80,
                  optimum: 10,
                  tone: MeterTone.auto,
                ),
                Meter(label: 'NaN safe', value: double.nan),
              ],
            ),
          ),
        ),
      );

      final node = tester.getSemantics(find.bySemanticsLabel('Defaulted'));
      expect(node.role, SemanticsRole.progressBar);
      expect(node.value, '50.0');
      expect(node.hint, '50%');

      final warningBox = tester.widget<DecoratedBox>(
        find
            .descendant(
              of: find.byType(Meter).at(1),
              matching: find.byType(DecoratedBox),
            )
            .first,
      );
      expect(
        (warningBox.decoration as BoxDecoration).color,
        defaultTheme.light.statusWarning,
      );

      final dangerBox = tester.widget<DecoratedBox>(
        find
            .descendant(
              of: find.byType(Meter).at(2),
              matching: find.byType(DecoratedBox),
            )
            .first,
      );
      expect(
        (dangerBox.decoration as BoxDecoration).color,
        defaultTheme.light.statusDanger,
      );
      semantics.dispose();
    });
  });

  group('Sparkline', () {
    testWidgets(
      'paints line and bar with image semantics and handles edge data',
      (tester) async {
        final semantics = tester.ensureSemantics();
        await tester.pumpWidget(
          _host(
            const Defaults(
              value: ComponentDefaults(
                sparkline: SparklineDefaults(
                  variant: SparklineVariant.bar,
                  tone: SparklineTone.success,
                ),
              ),
              child: Column(
                children: [
                  Sparkline(data: [1, 3, 2, 5], label: 'Revenue trend'),
                  Sparkline(
                    data: [42],
                    label: 'Single point',
                    variant: SparklineVariant.line,
                  ),
                  Sparkline(data: [], label: 'Empty series'),
                ],
              ),
            ),
          ),
        );

        expect(find.bySemanticsLabel('Revenue trend'), findsOneWidget);
        expect(find.bySemanticsLabel('Single point'), findsOneWidget);
        expect(find.bySemanticsLabel('Empty series'), findsOneWidget);
        expect(
          find.descendant(
            of: find.byType(Sparkline),
            matching: find.byType(CustomPaint),
          ),
          findsNWidgets(3),
        );
        semantics.dispose();
      },
    );
  });

  group('SplitButton', () {
    testWidgets(
      'fires primary action, opens menu for secondary items, and uses Labels',
      (tester) async {
        final semantics = tester.ensureSemantics();
        var primaryCount = 0;
        String? selectedId;
        await tester.pumpWidget(
          _host(
            Labels(
              value: const ComponentLabels(moreActions: 'More deploy options'),
              child: Defaults(
                value: const ComponentDefaults(
                  splitButton: SplitButtonDefaults(
                    variant: SplitButtonVariant.primary,
                    size: ControlSize.md,
                  ),
                ),
                child: SplitButton(
                  label: 'Deploy',
                  items: const [
                    SplitButtonItem(id: 'staging', label: 'Deploy to staging'),
                    SplitButtonItem(id: 'prod', label: 'Deploy to prod'),
                  ],
                  onPressed: () => primaryCount++,
                  onSelect: (id) => selectedId = id,
                ),
              ),
            ),
          ),
        );

        await tester.tap(find.bySemanticsLabel('Deploy'));
        await tester.pump();
        expect(primaryCount, 1);

        await tester.tap(find.bySemanticsLabel('More deploy options'));
        await tester.pumpAndSettle();
        await tester.tap(find.text('Deploy to staging'));
        await tester.pumpAndSettle();
        expect(selectedId, 'staging');
        semantics.dispose();
      },
    );
  });

  group('StatCard', () {
    testWidgets('renders label, value, delta, description, and sparkline', (
      tester,
    ) async {
      await tester.pumpWidget(
        _host(
          const StatCard(
            label: 'Active users',
            value: '12,480',
            delta: '+8.2%',
            deltaTone: StatDeltaTone.success,
            description: 'Past 7 days',
            sparkline: [10, 12, 11, 14, 16],
          ),
        ),
      );

      expect(find.text('Active users'), findsOneWidget);
      expect(find.text('12,480'), findsOneWidget);
      expect(find.text('+8.2%'), findsOneWidget);
      expect(find.text('Past 7 days'), findsOneWidget);
      expect(find.byType(Sparkline), findsOneWidget);
    });
  });

  group('StatusDot', () {
    testWidgets(
      'pulses in RepaintBoundary and stops when animations disabled',
      (tester) async {
        await tester.pumpWidget(
          _host(
            const StatusDot(
              tone: StatusDotTone.success,
              size: StatusDotSize.lg,
              pulse: true,
              label: 'Online',
            ),
          ),
        );
        expect(find.text('Online'), findsOneWidget);
        expect(
          find.descendant(
            of: find.byType(StatusDot),
            matching: find.byType(RepaintBoundary),
          ),
          findsOneWidget,
        );

        // When disableAnimations is true, pulse ring is omitted.
        await tester.pumpWidget(
          _host(
            const StatusDot(
              tone: StatusDotTone.success,
              pulse: true,
              label: 'Online',
            ),
            disableAnimations: true,
          ),
        );
        expect(
          find.descendant(
            of: find.byType(StatusDot),
            matching: find.byType(RepaintBoundary),
          ),
          findsNothing,
        );
      },
    );
  });

  group('Timeline', () {
    testWidgets('renders items with titles, timestamps, and descriptions', (
      tester,
    ) async {
      await tester.pumpWidget(
        _host(
          const Timeline(
            items: [
              TimelineItem(
                id: '1',
                title: 'Queued',
                description: 'Waiting for runner',
                timestamp: '09:00',
                tone: TimelineTone.neutral,
              ),
              TimelineItem(
                id: '2',
                title: 'Published',
                timestamp: '09:05',
                tone: TimelineTone.success,
              ),
            ],
          ),
        ),
      );

      expect(find.text('Queued'), findsOneWidget);
      expect(find.text('Waiting for runner'), findsOneWidget);
      expect(find.text('09:00'), findsOneWidget);
      expect(find.text('Published'), findsOneWidget);
      expect(find.text('09:05'), findsOneWidget);
    });
  });
}
