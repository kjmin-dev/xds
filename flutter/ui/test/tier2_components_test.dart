import 'dart:async';

import 'package:acme_ui/acme_ui.dart';
import 'package:acme_ui/src/preview/specimen.dart';
import 'package:acme_ui/src/slider.dart' show snapSlider;
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

Widget _host(
  Widget child, {
  Input input = Input.touch,
  Brightness brightness = Brightness.light,
}) => WidgetsApp(
  color: defaultTheme.light.backgroundBase,
  pageRouteBuilder: <T>(settings, builder) => PageRouteBuilder<T>(
    settings: settings,
    pageBuilder: (context, _, _) => builder(context),
  ),
  home: AcmeTheme(
    input: input,
    brightness: brightness,
    child: Align(
      alignment: Alignment.topLeft,
      child: SizedBox(width: 360, child: child),
    ),
  ),
);

void main() {
  group('Labels Tier 2', () {
    test('english defaults, copyWith, equality, and formatRemoveItem', () {
      const english = BuiltInLabels.english;
      expect(english.browseFiles, 'Choose files');
      expect(english.dropFiles, 'Drop files here');
      expect(english.removeItem, 'Remove {name}');
      expect(english.formatRemoveItem('report.pdf'), 'Remove report.pdf');

      final custom = english.copyWith(
        browseFiles: '파일 선택',
        removeItem: '{name} 제거',
      );
      expect(custom.browseFiles, '파일 선택');
      expect(custom.dropFiles, 'Drop files here');
      expect(custom.formatRemoveItem('a.png'), 'a.png 제거');
      expect(custom, isNot(english));
      expect(
        custom,
        english.copyWith(browseFiles: '파일 선택', removeItem: '{name} 제거'),
      );
      expect(
        custom.hashCode,
        english
            .copyWith(browseFiles: '파일 선택', removeItem: '{name} 제거')
            .hashCode,
      );

      const c1 = ComponentLabels(browseFiles: 'Pick', removeItem: 'Del {name}');
      final c2 = const ComponentLabels(browseFiles: 'Pick')
          .copyWith(removeItem: 'Del {name}');
      expect(c1, c2);
      expect(c1.hashCode, c2.hashCode);
    });
  });

  group('ProgressRing', () {
    testWidgets('clamps value, renders sizes, defaults, and showValue layout', (
      tester,
    ) async {
      final semantics = tester.ensureSemantics();
      await tester.pumpWidget(
        _host(
          Defaults(
            value: const ComponentDefaults(
              progressRing: ProgressRingDefaults(size: ProgressRingSize.lg),
            ),
            child: const Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                ProgressRing(
                  value: 0.684,
                  label: 'Defaulted ring',
                  showValue: true,
                ),
                ProgressRing(
                  value: 0.35,
                  label: 'Small ring',
                  size: ProgressRingSize.sm,
                  showValue: true,
                ),
                ProgressRing(value: -0.5, label: 'Underflow'),
                ProgressRing(value: 2.0, label: 'Overflow'),
                ProgressRing(value: double.nan, label: 'NaN'),
              ],
            ),
          ),
        ),
      );

      expect(
        tester.getSemantics(find.bySemanticsLabel('Defaulted ring')).value,
        '68%',
      );
      expect(
        tester.getSemantics(find.bySemanticsLabel('Small ring')).value,
        '35%',
      );
      expect(
        tester.getSemantics(find.bySemanticsLabel('Underflow')).value,
        '0%',
      );
      expect(
        tester.getSemantics(find.bySemanticsLabel('Overflow')).value,
        '100%',
      );
      expect(tester.getSemantics(find.bySemanticsLabel('NaN')).value, '0%');

      expect(find.text('68%'), findsOneWidget);
      expect(find.text('35%'), findsOneWidget);

      // Defaulted lg ring uses progressRingLg diameter with value centered inside.
      final defaultedRing = find.byWidgetPredicate(
        (w) => w is ProgressRing && w.label == 'Defaulted ring',
      );
      expect(
        tester.getSize(defaultedRing),
        Size.square(defaultTheme.touch.progressRingLg),
      );
      expect(
        tester.getCenter(find.text('68%')).dx,
        moreOrLessEquals(tester.getCenter(defaultedRing).dx),
      );

      // Small ring places value inline beside the ring.
      final smallPaint = find.descendant(
        of: find.byWidgetPredicate(
          (w) => w is ProgressRing && w.label == 'Small ring',
        ),
        matching: find.byType(CustomPaint),
      );
      expect(
        tester.getTopLeft(find.text('35%')).dx,
        greaterThan(tester.getTopRight(smallPaint).dx),
      );

      semantics.dispose();
    });
  });

  group('ToggleGroup', () {
    testWidgets('single-select toggles and deselects, multi-select orders', (
      tester,
    ) async {
      var single = <String>['a'];
      var multi = <String>[];
      await tester.pumpWidget(
        _host(
          StatefulBuilder(
            builder: (_, setState) => Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                ToggleGroup<String>(
                  label: 'Alignment',
                  options: const [
                    ToggleGroupOption(value: 'a', label: 'Left'),
                    ToggleGroupOption(value: 'b', label: 'Center'),
                    ToggleGroupOption(
                      value: 'c',
                      label: 'Locked',
                      disabled: true,
                    ),
                  ],
                  values: single,
                  onChanged: (next) => setState(() => single = next),
                ),
                ToggleGroup<String>(
                  label: 'Format',
                  multiple: true,
                  options: const [
                    ToggleGroupOption(
                      value: 'bold',
                      label: 'Bold',
                      icon: IconName.star,
                    ),
                    ToggleGroupOption(
                      value: 'italic',
                      label: 'Italic',
                      icon: IconName.bookmark,
                    ),
                    ToggleGroupOption(
                      value: 'pin',
                      label: 'Pin',
                      icon: IconName.pin,
                      iconOnly: true,
                    ),
                  ],
                  values: multi,
                  onChanged: (next) => setState(() => multi = next),
                ),
              ],
            ),
          ),
        ),
      );

      // Single-select: deselect active item, select another, ignore disabled.
      await tester.tap(find.text('Left'));
      await tester.pump();
      expect(single, isEmpty);

      await tester.tap(find.text('Center'));
      await tester.pump();
      expect(single, ['b']);

      await tester.tap(find.text('Locked'));
      await tester.pump();
      expect(single, ['b']);

      // Icon-only item renders no text widget but keeps its accessible label.
      expect(find.text('Pin'), findsNothing);
      expect(find.bySemanticsLabel('Pin'), findsOneWidget);

      // Multi-select: report in options order regardless of tap order.
      await tester.tap(find.bySemanticsLabel('Pin'));
      await tester.pump();
      await tester.tap(find.text('Bold'));
      await tester.pump();
      expect(multi, ['bold', 'pin']);

      await tester.tap(find.text('Bold'));
      await tester.pump();
      expect(multi, ['pin']);
    });

    testWidgets('roving arrow keys skip disabled items and honor Defaults', (
      tester,
    ) async {
      var values = <String>[];
      await tester.pumpWidget(
        _host(
          Defaults(
            value: const ComponentDefaults(
              toggleGroup: ToggleGroupDefaults(size: ControlSize.lg),
            ),
            child: StatefulBuilder(
              builder: (_, setState) => ToggleGroup<String>(
                label: 'Tools',
                options: const [
                  ToggleGroupOption(value: 'one', label: 'One'),
                  ToggleGroupOption(value: 'two', label: 'Two', disabled: true),
                  ToggleGroupOption(value: 'three', label: 'Three'),
                ],
                values: values,
                onChanged: (next) => setState(() => values = next),
              ),
            ),
          ),
          input: Input.pointer,
        ),
      );

      expect(
        tester.getSize(find.bySemanticsLabel('One')).height,
        defaultTheme.pointer.controlLg,
      );

      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pump();
      expect(values, ['three']);

      await tester.sendKeyEvent(LogicalKeyboardKey.home);
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pump();
      expect(values, ['one']);
    });

    testWidgets('roving Tab enters on one button and skips sibling buttons', (
      tester,
    ) async {
      var values = <String>['b'];
      var beforePressed = 0, afterPressed = 0;
      await tester.pumpWidget(
        _host(
          StatefulBuilder(
            builder: (_, setState) => Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Button(label: 'Before', onPressed: () => beforePressed++),
                ToggleGroup<String>(
                  label: 'Align',
                  options: const [
                    ToggleGroupOption(value: 'a', label: 'Left'),
                    ToggleGroupOption(value: 'b', label: 'Center'),
                    ToggleGroupOption(value: 'c', label: 'Right'),
                  ],
                  values: values,
                  onChanged: (next) => setState(() => values = next),
                ),
                Button(label: 'After', onPressed: () => afterPressed++),
              ],
            ),
          ),
          input: Input.pointer,
        ),
      );

      // Tab -> Before.
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pump();
      expect(beforePressed, 1);

      // Next Tab enters ToggleGroup on the selected button ('Center'), skipping 'Left'.
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
      await tester.pump();
      // Now on 'Right'; pressing Tab skips siblings and lands directly on 'After'.
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pump();
      expect(afterPressed, 1);

      // Shift+Tab from 'After' re-enters ToggleGroup on selected 'Center',
      // and another Shift+Tab skips 'Left' straight back to 'Before'.
      await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
      await tester.pump();
      // Enter toggles off 'Center' (confirming focus landed on 'Center').
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pump();
      expect(values, isEmpty);

      await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pump();
      expect(beforePressed, 2);
    });
  });

  group('FileUpload', () {
    test('formatFileSize formats bytes cleanly', () {
      expect(formatFileSize(-10), '0 B');
      expect(formatFileSize(0), '0 B');
      expect(formatFileSize(512), '512 B');
      expect(formatFileSize(1024), '1 KB');
      expect(formatFileSize(1536), '1.5 KB');
      expect(formatFileSize(1024 * 1024), '1 MB');
      expect(formatFileSize(2500000), '2.4 MB');
      expect(formatFileSize(1024 * 1024 * 1024), '1 GB');
    });

    testWidgets('picks, validates accept/maxFileSize/maxFiles, and removes', (
      tester,
    ) async {
      var files = <UploadFile>[
        const UploadFile(name: 'existing.pdf', size: 2048),
      ];
      await tester.pumpWidget(
        _host(
          Labels(
            value: const ComponentLabels(
              browseFiles: 'Add documents',
              removeItem: 'Delete {name}',
            ),
            child: StatefulBuilder(
              builder: (_, setState) => FileUpload(
                label: 'Documents',
                files: files,
                accept: '.pdf, image/*',
                multiple: true,
                maxFiles: 2,
                maxFileSize: 5000,
                description: 'PDF or images',
                onPick: () async => const [
                  UploadFile(
                    name: 'ignored.txt',
                    size: 100,
                    type: 'text/plain',
                  ),
                  UploadFile(
                    name: 'too-big.pdf',
                    size: 9000,
                    type: 'application/pdf',
                  ),
                  UploadFile(name: 'photo.png', size: 1536, type: 'image/png'),
                  UploadFile(
                    name: 'overflow.pdf',
                    size: 512,
                    type: 'application/pdf',
                  ),
                ],
                onChanged: (next) => setState(() => files = next),
              ),
            ),
          ),
        ),
      );

      expect(find.text('Add documents'), findsOneWidget);
      expect(find.text('existing.pdf'), findsOneWidget);
      expect(find.text('2 KB'), findsOneWidget);

      await tester.tap(find.text('Add documents'));
      await tester.pumpAndSettle();

      // Only photo.png passes accept + maxFileSize and fits within maxFiles: 2.
      expect(files.map((f) => f.name).toList(), ['existing.pdf', 'photo.png']);
      expect(find.text('1.5 KB'), findsOneWidget);

      await tester.tap(find.bySemanticsLabel('Delete existing.pdf'));
      await tester.pump();
      expect(files.map((f) => f.name).toList(), ['photo.png']);
    });

    testWidgets('degrades cleanly without onPick and replaces in single mode', (
      tester,
    ) async {
      await tester.pumpWidget(
        _host(
          const FileUpload(
            label: 'Avatar',
            files: [],
            error: 'File is required',
          ),
        ),
      );
      await tester.tap(find.text('Choose files'));
      await tester.pump();
      expect(tester.takeException(), isNull);
      expect(find.text('File is required'), findsOneWidget);

      var files = <UploadFile>[const UploadFile(name: 'old.pdf', size: 100)];
      await tester.pumpWidget(
        _host(
          StatefulBuilder(
            builder: (_, setState) => FileUpload(
              label: 'Resume',
              files: files,
              onPick: () async => const [
                UploadFile(name: 'new1.pdf', size: 200),
                UploadFile(name: 'new2.pdf', size: 300),
              ],
              onChanged: (next) => setState(() => files = next),
            ),
          ),
        ),
      );
      await tester.tap(find.text('Choose files'));
      await tester.pumpAndSettle();
      expect(files.map((f) => f.name).toList(), ['new1.pdf']);
    });

    testWidgets(
      'avoids duplicate label semantics, infers MIME from extension, skips unchanged or disabled async picks',
      (tester) async {
        final semantics = tester.ensureSemantics();
        var disabled = false;
        var changes = 0;
        var files = <UploadFile>[
          const UploadFile(name: 'existing.pdf', size: 100),
        ];
        late StateSetter update;
        Completer<List<UploadFile>?>? pending;

        await tester.pumpWidget(
          _host(
            StatefulBuilder(
              builder: (_, setState) {
                update = setState;
                return FileUpload(
                  label: 'Attachments',
                  files: files,
                  accept: 'image/*',
                  multiple: true,
                  maxFiles: 2,
                  disabled: disabled,
                  onPick: () {
                    pending = Completer<List<UploadFile>?>();
                    return pending!.future;
                  },
                  onChanged: (next) {
                    changes++;
                    setState(() => files = next);
                  },
                );
              },
            ),
          ),
        );

        // Label is exposed only once in semantics (not duplicated on outer wrapper + FieldFrame).
        expect(find.semantics.byLabel(RegExp(r'^Attachments$')), findsOne);

        // Infers image/png from filename extension when UploadFile.type is null.
        await tester.tap(find.text('Choose files'));
        await tester.pump();
        pending!.complete(const [
          UploadFile(name: 'notes.txt', size: 50),
          UploadFile(name: 'photo.png', size: 200),
        ]);
        await tester.pumpAndSettle();
        expect(changes, 1);
        expect(files.map((f) => f.name).toList(), [
          'existing.pdf',
          'photo.png',
        ]);

        // Already at maxFiles: picking more produces an identical list and does not call onChanged.
        await tester.tap(find.text('Choose files'));
        await tester.pump();
        pending!.complete(const [UploadFile(name: 'extra.jpg', size: 200)]);
        await tester.pumpAndSettle();
        expect(changes, 1);
        expect(files.map((f) => f.name).toList(), [
          'existing.pdf',
          'photo.png',
        ]);

        // Disabling while onPick is pending ignores the resolved files.
        update(() => files = const []);
        await tester.pump();
        await tester.tap(find.text('Choose files'));
        await tester.pump();
        update(() => disabled = true);
        await tester.pump();
        pending!.complete(const [UploadFile(name: 'late.png', size: 200)]);
        await tester.pumpAndSettle();
        expect(changes, 1);
        expect(files, isEmpty);

        semantics.dispose();
      },
    );
  });

  group('NavigationRail', () {
    testWidgets('renders solid/glass, header/footer, and selects items', (
      tester,
    ) async {
      final semantics = tester.ensureSemantics();
      var current = 'home';
      await tester.pumpWidget(
        _host(
          Align(
            alignment: AlignmentDirectional.topStart,
            child: SizedBox(
              height: 360,
              child: StatefulBuilder(
                builder: (_, setState) => NavigationRail<String>(
                  label: 'Main rail',
                  header: const Text('H'),
                  footer: const Text('F'),
                  items: const [
                    NavigationRailItem(
                      value: 'home',
                      label: 'Home',
                      icon: IconName.house,
                    ),
                    NavigationRailItem(
                      value: 'search',
                      label: 'Search',
                      icon: IconName.search,
                    ),
                  ],
                  value: current,
                  onChanged: (next) => setState(() => current = next),
                ),
              ),
            ),
          ),
        ),
      );

      expect(
        tester.getSize(find.byType(NavigationRail<String>)).width,
        defaultTheme.touch.sidebarRail,
      );
      expect(find.text('H'), findsOneWidget);
      expect(find.text('F'), findsOneWidget);
      expect(find.bySemanticsLabel('Main rail'), findsOneWidget);
      expect(
        tester.getSemantics(find.bySemanticsLabel('Home')),
        isSemantics(isSelected: true, label: 'Home'),
      );

      await tester.tap(find.bySemanticsLabel('Search'));
      await tester.pump();
      expect(current, 'search');

      // Glass surface and unbounded vertical layout both render without error.
      await tester.pumpWidget(
        _host(
          SingleChildScrollView(
            child: NavigationRail<String>(
              surface: Surface.glass,
              items: const [
                NavigationRailItem(
                  value: 'home',
                  label: 'Home',
                  icon: IconName.house,
                ),
              ],
              value: 'home',
              onChanged: (_) {},
            ),
          ),
        ),
      );
      await tester.pump();
      expect(tester.takeException(), isNull);
      semantics.dispose();
    });
  });

  group('TextField secure', () {
    testWidgets('obscures single-line text only when secure is true', (
      tester,
    ) async {
      await tester.pumpWidget(
        _host(
          Column(
            children: [
              TextField(
                label: 'Password',
                value: 'secret',
                secure: true,
                onChanged: (_) {},
              ),
              TextField(
                label: 'Multiline',
                value: 'secret',
                secure: true,
                multiline: true,
                onChanged: (_) {},
              ),
            ],
          ),
        ),
      );
      final fields = tester
          .widgetList<EditableText>(find.byType(EditableText))
          .toList();
      expect(fields[0].obscureText, isTrue);
      expect(fields[0].autocorrect, isFalse);
      expect(fields[1].obscureText, isFalse);
      expect(fields[1].autocorrect, isTrue);
      expect(fields[1].enableSuggestions, isTrue);
    });
  });

  group('Slider.range', () {
    test('SliderRange equality and toString', () {
      const a = SliderRange(10, 50);
      const b = SliderRange(10, 50);
      const c = SliderRange(20, 50);
      expect(a, b);
      expect(a.hashCode, b.hashCode);
      expect(a, isNot(c));
      expect(a.toString(), 'SliderRange(10.0, 50.0)');
    });

    testWidgets(
      'formats range, exposes start/end semantics, adjusts via keys and drag without crossing',
      (tester) async {
        final semantics = tester.ensureSemantics();
        var range = const SliderRange(20, 80);
        await tester.pumpWidget(
          _host(
            StatefulBuilder(
              builder: (_, setState) => Slider.range(
                label: 'Price',
                values: range,
                min: 0,
                max: 100,
                step: 10,
                showValue: true,
                onValuesChanged: (next) => setState(() => range = next),
              ),
            ),
          ),
        );

        expect(find.text('20 – 80'), findsOneWidget);
        final startNode = tester.getSemantics(
          find.bySemanticsLabel('Price, Start'),
        );
        final endNode = tester.getSemantics(
          find.bySemanticsLabel('Price, End'),
        );
        expect(startNode.value, '20');
        expect(endNode.value, '80');

        // Focus start thumb via Tab and increase with arrowRight; End clamps at upper bound.
        await tester.sendKeyEvent(LogicalKeyboardKey.tab);
        await tester.pump();
        await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
        await tester.pump();
        expect(range, const SliderRange(30, 80));

        await tester.sendKeyEvent(LogicalKeyboardKey.end);
        await tester.pump();
        expect(range, const SliderRange(80, 80));

        // Further right does not cross upper thumb.
        await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
        await tester.pump();
        expect(range, const SliderRange(80, 80));

        // Reset via Home, then tap near upper edge to move end thumb.
        await tester.sendKeyEvent(LogicalKeyboardKey.home);
        await tester.pump();
        expect(range, const SliderRange(0, 80));

        final slider = find.byType(Slider);
        final topLeft = tester.getTopLeft(slider);
        final size = tester.getSize(slider);
        await tester.tapAt(topLeft + Offset(size.width - 1, size.height - 12));
        await tester.pump();
        expect(range, const SliderRange(0, 100));

        semantics.dispose();
      },
    );

    test('snapSlider guards non-finite inputs', () {
      expect(snapSlider(double.nan, 10, 100, 5), 10);
      expect(snapSlider(double.infinity, 10, 100, 5), 10);
      expect(snapSlider(double.negativeInfinity, 10, 100, 5), 10);
    });

    testWidgets(
      'single and range sliders guard NaN and Infinity without throwing',
      (tester) async {
        await tester.pumpWidget(
          _host(
            Column(
              children: [
                Slider(
                  label: 'Single NaN',
                  value: double.nan,
                  min: 10,
                  max: 90,
                  showValue: true,
                  onChanged: (_) {},
                ),
                Slider(
                  label: 'Single Inf',
                  value: double.infinity,
                  min: 10,
                  max: 90,
                  showValue: true,
                  onChanged: (_) {},
                ),
                Slider.range(
                  label: 'Range NaN',
                  values: const SliderRange(double.nan, double.nan),
                  min: 10,
                  max: 90,
                  showValue: true,
                  onValuesChanged: (_) {},
                ),
                Slider.range(
                  label: 'Range Inf',
                  values: const SliderRange(
                    double.negativeInfinity,
                    double.infinity,
                  ),
                  min: 10,
                  max: 90,
                  showValue: true,
                  onValuesChanged: (_) {},
                ),
              ],
            ),
          ),
        );
        await tester.pump();
        expect(tester.takeException(), isNull);
        expect(find.text('10'), findsNWidgets(2));
        expect(find.text('10 – 90'), findsNWidgets(2));
      },
    );

    testWidgets(
      'overlapped mid-track thumbs (50, 50) drag left for start and right for end',
      (tester) async {
        var range = const SliderRange(50, 50);
        late StateSetter update;
        await tester.pumpWidget(
          _host(
            StatefulBuilder(
              builder: (_, setState) {
                update = setState;
                return Slider.range(
                  label: 'Bounds',
                  values: range,
                  min: 0,
                  max: 100,
                  step: 10,
                  onValuesChanged: (next) => setState(() => range = next),
                );
              },
            ),
          ),
        );

        final track = find.descendant(
          of: find.byType(Slider),
          matching: find.byType(GestureDetector),
        );
        final center = tester.getCenter(track);

        // Dragging left from exact overlap (50, 50) moves start thumb down.
        final leftDrag = await tester.startGesture(center);
        await leftDrag.moveBy(const Offset(-24, 0));
        await tester.pump();
        await leftDrag.moveBy(const Offset(-70, 0));
        await tester.pump();
        await leftDrag.up();
        await tester.pump();
        expect(range.start, lessThan(50));
        expect(range.end, 50);

        // Reset to (50, 50); dragging right moves end thumb up.
        update(() => range = const SliderRange(50, 50));
        await tester.pump();
        final rightDrag = await tester.startGesture(center);
        await rightDrag.moveBy(const Offset(24, 0));
        await tester.pump();
        await rightDrag.moveBy(const Offset(70, 0));
        await tester.pump();
        await rightDrag.up();
        await tester.pump();
        expect(range.start, 50);
        expect(range.end, greaterThan(50));
      },
    );
  });

  group('Combobox.multiple', () {
    for (final input in Input.values) {
      testWidgets(
        'renders removable tags, toggles items keeping list open (${input.name})',
        (tester) async {
          var selected = {'seoul', 'lisbon'};
          await tester.pumpWidget(
            _host(
              StatefulBuilder(
                builder: (_, setState) => Combobox<String>.multiple(
                  label: 'Cities',
                  placeholder: 'Search cities',
                  defaultOpen: true,
                  options: const [
                    SelectOption(value: 'busan', label: 'Busan'),
                    SelectOption(value: 'lisbon', label: 'Lisbon'),
                    SelectOption(value: 'osaka', label: 'Osaka'),
                    SelectOption(value: 'seoul', label: 'Seoul'),
                  ],
                  values: selected,
                  onValuesChanged: (next) => setState(() => selected = next),
                ),
              ),
              input: input,
            ),
          );
          await tester.pumpAndSettle();

          // Tags carry removeItem semantic labels.
          expect(find.bySemanticsLabel('Remove Lisbon'), findsOneWidget);
          expect(find.bySemanticsLabel('Remove Seoul'), findsOneWidget);

          // Tapping an option in the open list toggles it and keeps the list open.
          await tester.tap(find.text('Busan'));
          await tester.pumpAndSettle();
          expect(selected.toList(), ['busan', 'lisbon', 'seoul']);
          expect(find.text('Osaka'), findsOneWidget);

          // On touch, close the modal sheet to interact with the closed field's tags.
          if (input == Input.touch) {
            await tester.binding.handlePopRoute();
            await tester.pumpAndSettle();
          }

          // Removing a tag meets targetMin and updates values without opening the sheet.
          final removeLisbon = find.bySemanticsLabel('Remove Lisbon');
          final minTarget = input == Input.touch
              ? defaultTheme.touch.targetMin
              : defaultTheme.pointer.targetMin;
          final removeSize = tester.getSize(removeLisbon);
          expect(removeSize.width, greaterThanOrEqualTo(minTarget));
          expect(removeSize.height, greaterThanOrEqualTo(minTarget));
          await tester.tapAt(
            tester.getCenter(removeLisbon) + Offset(minTarget / 2 - 2, 0),
          );
          await tester.pumpAndSettle();
          expect(selected.toList(), ['busan', 'seoul']);
          if (input == Input.touch) {
            expect(find.text('Osaka'), findsNothing);
          }
        },
      );

      testWidgets(
        'disabling an open Combobox closes it without throwing (${input.name})',
        (tester) async {
          var disabled = false;
          late StateSetter update;
          await tester.pumpWidget(
            _host(
              StatefulBuilder(
                builder: (_, setState) {
                  update = setState;
                  return Combobox<String>(
                    label: 'City',
                    placeholder: 'Search cities',
                    defaultOpen: true,
                    disabled: disabled,
                    options: const [
                      SelectOption(value: 'lisbon', label: 'Lisbon'),
                      SelectOption(value: 'seoul', label: 'Seoul'),
                    ],
                    onChanged: (_) {},
                  );
                },
              ),
              input: input,
            ),
          );
          await tester.pumpAndSettle();
          expect(find.text('Seoul'), findsOneWidget);

          update(() => disabled = true);
          await tester.pumpAndSettle();
          expect(tester.takeException(), isNull);
          expect(find.text('Seoul'), findsNothing);

          // Re-enabling keeps the combobox closed.
          update(() => disabled = false);
          await tester.pumpAndSettle();
          expect(tester.takeException(), isNull);
          expect(find.text('Seoul'), findsNothing);
        },
      );
    }
  });

  group('Tier 2 specimens', () {
    for (final mode in Brightness.values) {
      testWidgets('render cleanly in ${mode.name} mode', (tester) async {
        for (final name in const [
          'FileUpload',
          'NavigationRail',
          'ProgressRing',
          'ToggleGroup',
          'Slider',
          'Combobox',
          'TextField',
        ]) {
          await tester.pumpWidget(
            _host(
              SingleChildScrollView(child: ComponentSpecimen(name)),
              brightness: mode,
            ),
          );
          await tester.pump();
          expect(
            tester.takeException(),
            isNull,
            reason: '$name (${mode.name})',
          );
        }
      });
    }
  });
}
