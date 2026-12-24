import 'package:acme_ui/acme_ui.dart';
import 'package:acme_ui/src/sortable_list.dart' show reordered;
import 'package:flutter/gestures.dart' show PointerDeviceKind;
import 'package:flutter/semantics.dart' show CustomSemanticsAction;
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' as w show Text;
import 'package:flutter_test/flutter_test.dart';

Widget _host(
  Widget child, {
  Input input = Input.touch,
  TextDirection direction = TextDirection.ltr,
  MotionPreference? motion,
  Widget Function(Widget child)? page,
}) => WidgetsApp(
  color: defaultTheme.light.backgroundBase,
  pageRouteBuilder: <T>(settings, builder) => PageRouteBuilder<T>(
    settings: settings,
    pageBuilder: (context, _, _) => builder(context),
  ),
  // Around the navigator, for what is drawn over the page.
  builder: (_, navigator) => Directionality(
    textDirection: direction,
    child: AcmeTheme(
      input: input,
      motion: motion,
      brightness: Brightness.light,
      child: navigator!,
    ),
  ),
  home:
      page?.call(child) ??
      Align(
        alignment: Alignment.topCenter,
        child: SizedBox(width: 360, child: child),
      ),
);

/// The haptic feedback asked of the platform since the test began.
List<String?> _haptics(WidgetTester tester) {
  final heard = <String?>[];
  final messenger = tester.binding.defaultBinaryMessenger;
  messenger.setMockMethodCallHandler(SystemChannels.platform, (call) async {
    if (call.method == 'HapticFeedback.vibrate') {
      heard.add(call.arguments as String?);
    }
    return null;
  });
  addTearDown(
    () => messenger.setMockMethodCallHandler(SystemChannels.platform, null),
  );
  return heard;
}

/// Whether the focus is in what [finder] finds.
bool _hasFocus(Finder finder) {
  final at = FocusManager.instance.primaryFocus?.context as Element?;
  if (at == null) return false;
  final roots = finder.evaluate().toSet();
  var within = roots.contains(at);
  at.visitAncestorElements((element) {
    within = within || roots.contains(element);
    return !within;
  });
  return within;
}

Future<void> _key(WidgetTester tester, LogicalKeyboardKey key) async {
  await tester.sendKeyEvent(key);
  await tester.pumpAndSettle();
}

void main() {
  test('each kind of haptic feedback is one of its own', () async {
    final binding = TestWidgetsFlutterBinding.ensureInitialized();
    final heard = <Object?>[];
    binding.defaultBinaryMessenger.setMockMethodCallHandler(
      SystemChannels.platform,
      (call) async {
        heard.add(call.arguments);
        return null;
      },
    );
    for (final kind in AcmeHaptic.values) {
      await triggerAcmeHaptic(kind);
    }
    binding.defaultBinaryMessenger.setMockMethodCallHandler(
      SystemChannels.platform,
      null,
    );
    expect(heard, [
      'HapticFeedbackType.selectionClick',
      'HapticFeedbackType.lightImpact',
      'HapticFeedbackType.successNotification',
    ]);
  });

  group('AppShell', () {
    // behavior: AppShell.adaptsToWidth
    testWidgets('shows the navigation its own width has room for, and keeps '
        'its content', (tester) async {
      final reported = <AppShellSizeClass>[];
      var width = 400.0;
      var sizeClass = AppShellSizeClass.auto;
      late StateSetter update;
      tester.view.physicalSize = const Size(1200, 800);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      await tester.pumpWidget(
        _host(
          const SizedBox(),
          page: (_) => StatefulBuilder(
            builder: (context, setState) {
              update = setState;
              return Align(
                alignment: Alignment.topLeft,
                child: SizedBox(
                  width: width,
                  child: AppShell(
                    title: 'Shell',
                    sizeClass: sizeClass,
                    onSizeClassChanged: reported.add,
                    sidebar: const Text('Sidebar'),
                    navigationRail: const Text('Rail'),
                    tabBar: const Text('Tabs'),
                    child: const _Counter(),
                  ),
                ),
              );
            },
          ),
        ),
      );
      await tester.pump();
      void shows(String name) {
        for (final other in ['Sidebar', 'Rail', 'Tabs']) {
          expect(
            find.text(other),
            other == name ? findsOneWidget : findsNothing,
            reason: '$other at $width, $sizeClass',
          );
        }
      }

      shows('Tabs');
      await tester.tap(find.byType(_Counter));
      await tester.pump();
      for (final (next, name) in [
        (599.0, 'Tabs'),
        (600.0, 'Rail'),
        (839.0, 'Rail'),
        (840.0, 'Sidebar'),
        (1100.0, 'Sidebar'),
        (700.0, 'Rail'),
      ]) {
        update(() => width = next);
        await tester.pump();
        shows(name);
        expect(find.text('Count 1'), findsOneWidget);
      }
      expect(reported, [
        AppShellSizeClass.compact,
        AppShellSizeClass.medium,
        AppShellSizeClass.expanded,
        AppShellSizeClass.medium,
      ]);
      // The app's own word wins over the width.
      update(() => sizeClass = AppShellSizeClass.compact);
      await tester.pump();
      shows('Tabs');
      expect(reported.last, AppShellSizeClass.compact);
      expect(find.text('Count 1'), findsOneWidget);
    });

    testWidgets('takes the other navigation where it has only one', (
      tester,
    ) async {
      for (final (size, sidebar, rail, tabs, shown) in [
        (AppShellSizeClass.medium, true, false, false, 'Sidebar'),
        (AppShellSizeClass.expanded, false, true, false, 'Rail'),
        (AppShellSizeClass.expanded, false, false, true, 'Tabs'),
      ]) {
        await tester.pumpWidget(
          _host(
            AppShell(
              sizeClass: size,
              sidebar: sidebar ? const Text('Sidebar') : null,
              navigationRail: rail ? const Text('Rail') : null,
              tabBar: tabs ? const Text('Tabs') : null,
              child: const Text('Content'),
            ),
          ),
        );
        expect(find.text(shown), findsOneWidget);
      }
    });

    // behavior: AppShell.drawerIsModal
    testWidgets('has a drawer that takes the focus, keeps it and gives it '
        'back', (tester) async {
      var open = false;
      late StateSetter update;
      await tester.pumpWidget(
        _host(
          StatefulBuilder(
            builder: (context, setState) {
              update = setState;
              return AppShell(
                title: 'Shell',
                // No tab bar and no drawer: the sidebar goes in it.
                sidebar: Column(
                  children: [
                    Button(label: 'First', onPressed: () {}),
                    Button(label: 'Last', onPressed: () {}),
                  ],
                ),
                drawerOpen: open,
                onDrawerOpenChanged: (next) => setState(() => open = next),
                child: Button(label: 'Page', onPressed: () {}),
              );
            },
          ),
          input: Input.pointer,
        ),
      );
      final opener = find.bySemanticsLabel('Navigation');
      final drawer = find.ancestor(
        of: find.text('First'),
        matching: find.byType(Column),
      );
      await tester.pump();
      expect(find.text('First'), findsNothing);
      for (final close in [
        () => _key(tester, LogicalKeyboardKey.escape),
        () async {
          await tester.binding.handlePopRoute();
          await tester.pumpAndSettle();
        },
        () async {
          await tester.tapAt(const Offset(700, 300));
          await tester.pumpAndSettle();
        },
      ]) {
        await _key(tester, LogicalKeyboardKey.tab);
        if (!_hasFocus(opener)) await _key(tester, LogicalKeyboardKey.tab);
        expect(_hasFocus(opener), isTrue);
        await _key(tester, LogicalKeyboardKey.enter);
        expect(open, isTrue);
        expect(find.text('First'), findsOneWidget);
        // Around and around, never on the page.
        for (var i = 0; i < 5; i++) {
          await _key(tester, LogicalKeyboardKey.tab);
          expect(_hasFocus(drawer), isTrue);
        }
        await close();
        expect(open, isFalse);
        expect(find.text('First'), findsNothing);
        expect(_hasFocus(opener), isTrue);
        FocusManager.instance.primaryFocus!.unfocus();
        await tester.pump();
      }
      update(() {});
    });

    testWidgets('keeps clear of the edges of the screen, on the side reading '
        'starts', (tester) async {
      tester.view.padding = const FakeViewPadding(top: 120, bottom: 90);
      addTearDown(tester.view.reset);
      await tester.pumpWidget(
        _host(
          const AppShell(
            tabBar: SizedBox(height: 40, child: Text('Tabs')),
            drawer: Text('Drawer'),
            drawerOpen: true,
            child: Text('Content'),
          ),
          page: (child) => child,
          direction: TextDirection.rtl,
        ),
      );
      await tester.pumpAndSettle();
      expect(tester.getRect(find.text('Content')).top, greaterThan(40));
      expect(tester.getRect(find.text('Tabs')).bottom, lessThanOrEqualTo(570));
      final drawer = tester.getRect(find.text('Drawer'));
      expect(drawer.top, greaterThan(40));
      expect(drawer.right, greaterThan(770));
    });
  });

  group('Tour', () {
    const steps = [
      TourStep(id: 'a', title: 'One', description: 'First', target: 'a'),
      TourStep(id: 'b', title: 'Two', description: 'Second', target: 'b'),
      TourStep(id: 'c', title: 'Three', description: 'Third', target: 'gone'),
      TourStep(id: 'd', title: 'Four', description: 'Fourth'),
    ];
    Finder card(String title) => find
        .ancestor(of: find.text(title), matching: find.byType(Container))
        .first;

    // behavior: Tour.pointsAtTarget
    testWidgets('puts the card beside its target, on the side with room, on '
        'the screen', (tester) async {
      var step = 0;
      var above = 0.0;
      late StateSetter update;
      final scroll = ScrollController();
      addTearDown(scroll.dispose);
      await tester.pumpWidget(
        _host(
          StatefulBuilder(
            builder: (context, setState) {
              update = setState;
              return SingleChildScrollView(
                controller: scroll,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    SizedBox(height: above),
                    const TourTarget(
                      name: 'a',
                      child: SizedBox(width: 50, height: 40),
                    ),
                    const SizedBox(height: 1500),
                    const TourTarget(
                      name: 'b',
                      child: SizedBox(width: 50, height: 40),
                    ),
                    Tour(
                      open: true,
                      steps: steps,
                      currentStep: step,
                      onStepChanged: (next) => setState(() => step = next),
                    ),
                    const SizedBox(height: 300),
                  ],
                ),
              );
            },
          ),
          page: (child) => child,
        ),
      );
      await tester.pumpAndSettle();
      Rect target(String name) => tester.getRect(
        find.byWidgetPredicate((w) => w is TourTarget && w.name == name),
      );
      const screen = Rect.fromLTWH(0, 0, 800, 600);
      void onScreen(Rect rect) {
        expect(screen.contains(rect.topLeft), isTrue, reason: '$rect');
        expect(screen.contains(rect.bottomRight), isTrue, reason: '$rect');
      }

      // Under a target at the top of the screen.
      expect(scroll.offset, 0);
      expect(tester.getRect(card('One')).top, greaterThan(target('a').bottom));
      expect(
        tester.getRect(card('One')).top - target('a').bottom,
        lessThan(20),
      );
      onScreen(tester.getRect(card('One')));

      // Over it as the page moves it to the bottom.
      update(() => above = 540);
      await tester.pumpAndSettle();
      expect(tester.getRect(card('One')).bottom, lessThan(target('a').top));
      expect(
        target('a').top - tester.getRect(card('One')).bottom,
        lessThan(20),
      );

      // One out of sight is scrolled into view first.
      await tester.tap(find.text('Next'));
      await tester.pumpAndSettle();
      expect(step, 1);
      expect(scroll.offset, greaterThan(1000));
      onScreen(target('b'));
      onScreen(tester.getRect(card('Two')));
      expect(tester.getRect(card('Two')).overlaps(target('b')), isFalse);

      // The window is made smaller under it.
      tester.view.physicalSize = const Size(900, 1200);
      addTearDown(tester.view.reset);
      await tester.pumpAndSettle();
      final small = tester.getRect(card('Two'));
      expect(small.left, greaterThanOrEqualTo(0));
      expect(small.right, lessThanOrEqualTo(300));
      expect(small.overlaps(target('b')), isFalse);
      tester.view.reset();
      await tester.pumpAndSettle();

      // Without its target, or any, it is in the middle.
      for (final title in ['Three', 'Four']) {
        await tester.tap(find.text('Next'));
        await tester.pumpAndSettle();
        expect(
          tester.getRect(card(title)).center,
          within(distance: 1, from: screen.center),
        );
      }
    });

    // behavior: Tour.movesFocus
    testWidgets('has the focus while it is open, and gives it back', (
      tester,
    ) async {
      var open = false, step = 0;
      final done = <String>[];
      await tester.pumpWidget(
        _host(
          StatefulBuilder(
            builder: (context, setState) => Column(
              children: [
                TourTarget(
                  name: 'a',
                  child: Button(
                    label: 'Start',
                    onPressed: () => setState(() {
                      open = true;
                      step = 0;
                    }),
                  ),
                ),
                Button(label: 'Behind', onPressed: () => done.add('behind')),
                Tour(
                  open: open,
                  steps: steps,
                  currentStep: step,
                  onStepChanged: (next) => setState(() => step = next),
                  onOpenChanged: (next) => setState(() => open = next),
                  onComplete: () => done.add('complete'),
                ),
              ],
            ),
          ),
          input: Input.pointer,
        ),
      );
      final start = find.widgetWithText(Button, 'Start');
      bool onCard() => FocusManager.instance.primaryFocus?.debugLabel == 'Tour';
      await _key(tester, LogicalKeyboardKey.tab);
      await _key(tester, LogicalKeyboardKey.enter);
      expect(open, isTrue);
      expect(onCard(), isTrue);
      for (var i = 0; i < 5; i++) {
        await _key(tester, LogicalKeyboardKey.tab);
        expect(onCard() || _hasFocus(card('One')), isTrue);
      }
      // The page under it takes no press, the lit target included.
      await tester.tap(find.text('Behind'), warnIfMissed: false);
      await tester.tap(start, warnIfMissed: false);
      expect(done, isEmpty);
      // To the card again with the next step, not left on the button.
      await tester.tap(find.text('Next'));
      await tester.pumpAndSettle();
      expect(step, 1);
      expect(onCard(), isTrue);
      await _key(tester, LogicalKeyboardKey.escape);
      expect(open, isFalse);
      expect(_hasFocus(start), isTrue);

      // Back skips it too, and the last step finishes it.
      await _key(tester, LogicalKeyboardKey.enter);
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(open, isFalse);
      expect(done, isEmpty);
      await _key(tester, LogicalKeyboardKey.enter);
      for (var i = 0; i < 3; i++) {
        await tester.tap(find.text('Next'));
        await tester.pumpAndSettle();
      }
      await tester.tap(find.text('Finish'));
      await tester.pumpAndSettle();
      expect(done, ['complete']);
      expect(open, isFalse);
    });

    testWidgets('says its progress in the app language', (tester) async {
      final semantics = tester.ensureSemantics();
      await tester.pumpWidget(
        _host(
          const Labels(
            value: ComponentLabels(stepProgress: '{length}단계 중 {index}단계'),
            child: Tour(open: true, steps: steps, currentStep: 1),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.bySemanticsLabel('Two, 4단계 중 2단계'), findsOneWidget);
      expect(find.text('2 / 4'), findsOneWidget);
      semantics.dispose();
    });
  });

  testWidgets('a form wizard says its step and which can be left out', (
    tester,
  ) async {
    await tester.pumpWidget(
      _host(
        const Labels(
          value: ComponentLabels(
            stepProgress: '{length}단계 중 {index}단계',
            optional: '선택',
            next: '다음',
          ),
          child: FormWizard(
            label: 'Wizard',
            currentStep: 0,
            steps: [
              FormWizardStep(id: 'a', title: 'A'),
              FormWizardStep(id: 'b', title: 'B', optional: true),
              FormWizardStep(
                id: 'c',
                title: 'C',
                description: 'About C',
                optional: true,
              ),
            ],
          ),
        ),
      ),
    );
    for (final text in ['3단계 중 1단계', '선택', 'About C · 선택', '다음']) {
      expect(find.text(text), findsOneWidget);
    }
  });

  /// Whether the focused control draws the ring every button has.
  bool ringed(WidgetTester tester) => find
      .descendant(
        of: find.byElementPredicate(
          (element) => element == FocusManager.instance.primaryFocus?.context,
        ),
        matching: find.byWidgetPredicate(
          (widget) =>
              widget is DecoratedBox &&
              widget.position == DecorationPosition.foreground &&
              widget.decoration is BoxDecoration &&
              (widget.decoration as BoxDecoration).border?.top.color ==
                  defaultTheme.light.borderFocus,
        ),
      )
      .evaluate()
      .isNotEmpty;

  testWidgets('a floating button is pressed with the keyboard, and so are its '
      'actions', (tester) async {
    var open = false, pressed = 0;
    final acted = <String>[];
    Widget buttons() => _host(
      StatefulBuilder(
        builder: (context, setState) => Column(
          children: [
            Fab(icon: IconName.plus, label: 'New', onPressed: () => pressed++),
            Fab(
              icon: IconName.plus,
              label: 'More',
              open: open,
              actions: const [
                FabAction(id: 'a', label: 'Note', icon: IconName.pin),
                FabAction(id: 'b', label: 'Folder', icon: IconName.folder),
              ],
              onOpenChanged: (next) => setState(() => open = next),
              onAction: acted.add,
            ),
          ],
        ),
      ),
      input: Input.pointer,
    );
    await tester.pumpWidget(buttons());
    final more = find.bySemanticsLabel('More');
    await _key(tester, LogicalKeyboardKey.tab);
    expect(ringed(tester), isTrue);
    await _key(tester, LogicalKeyboardKey.enter);
    await _key(tester, LogicalKeyboardKey.space);
    expect(pressed, 2);

    await _key(tester, LogicalKeyboardKey.tab);
    expect(_hasFocus(more), isTrue);
    expect(ringed(tester), isTrue);
    await _key(tester, LogicalKeyboardKey.space);
    expect(open, isTrue);
    await _key(tester, LogicalKeyboardKey.tab);
    expect(_hasFocus(find.bySemanticsLabel('Note')), isTrue);
    expect(ringed(tester), isTrue);
    await _key(tester, LogicalKeyboardKey.tab);
    await _key(tester, LogicalKeyboardKey.enter);
    expect(acted, ['b']);
    expect(open, isFalse);
    // Back to the button, as the action is gone.
    expect(_hasFocus(more), isTrue);
    await _key(tester, LogicalKeyboardKey.enter);
    await _key(tester, LogicalKeyboardKey.tab);
    await _key(tester, LogicalKeyboardKey.escape);
    expect(open, isFalse);
    expect(_hasFocus(more), isTrue);
    expect(acted, ['b']);

    // Opened with a mouse and reached backward, the button has not had the focus before.
    await tester.pumpWidget(const SizedBox());
    await tester.pumpWidget(buttons());
    await tester.tap(more, kind: PointerDeviceKind.mouse);
    await tester.pumpAndSettle();
    await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
    await _key(tester, LogicalKeyboardKey.tab);
    await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
    expect(_hasFocus(find.bySemanticsLabel('Folder')), isTrue);
    await _key(tester, LogicalKeyboardKey.escape);
    expect(open, isFalse);
    expect(_hasFocus(more), isTrue);
  });

  testWidgets('a native select is opened and chosen from with the keyboard', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    var value = 'a';
    Widget select() => _host(
      StatefulBuilder(
        builder: (context, setState) => NativeSelect(
          label: 'Region',
          value: value,
          options: const [
            NativeSelectOption(value: 'a', label: 'Asia'),
            NativeSelectOption(value: 'b', label: 'Europe', disabled: true),
            NativeSelectOption(value: 'c', label: 'Africa'),
          ],
          onChanged: (next) => setState(() => value = next),
        ),
      ),
      input: Input.pointer,
    );
    await tester.pumpWidget(select());
    final field = find.bySemanticsLabel('Region');
    await _key(tester, LogicalKeyboardKey.tab);
    expect(_hasFocus(field), isTrue);
    expect(ringed(tester), isTrue);
    expect(
      tester.getSemantics(field),
      isSemantics(value: 'Asia', isButton: true, isExpanded: false),
    );
    await _key(tester, LogicalKeyboardKey.enter);
    expect(find.text('Africa'), findsOneWidget);
    await _key(tester, LogicalKeyboardKey.tab);
    expect(ringed(tester), isTrue);
    // Past the disabled one.
    await _key(tester, LogicalKeyboardKey.tab);
    await _key(tester, LogicalKeyboardKey.space);
    expect(value, 'c');
    expect(find.text('Europe'), findsNothing);
    expect(_hasFocus(field), isTrue);
    await _key(tester, LogicalKeyboardKey.space);
    await _key(tester, LogicalKeyboardKey.tab);
    await _key(tester, LogicalKeyboardKey.escape);
    expect(find.text('Europe'), findsNothing);
    expect(_hasFocus(field), isTrue);
    expect(value, 'c');

    // Opened with a mouse and reached backward, the field has not had the focus before.
    await tester.pumpWidget(const SizedBox());
    await tester.pumpWidget(select());
    await tester.tap(find.text('Africa'), kind: PointerDeviceKind.mouse);
    await tester.pumpAndSettle();
    await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
    await _key(tester, LogicalKeyboardKey.tab);
    await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
    expect(_hasFocus(field), isFalse);
    await _key(tester, LogicalKeyboardKey.enter);
    expect(find.text('Europe'), findsNothing);
    expect(_hasFocus(field), isTrue);
    semantics.dispose();
  });

  group('Lightbox', () {
    const items = [
      LightboxItem(id: 'a', alt: 'A', caption: 'First'),
      LightboxItem(id: 'b', alt: 'B', caption: 'Second'),
      LightboxItem(id: 'c', alt: 'C', caption: 'Third'),
    ];
    for (final direction in TextDirection.values) {
      // behavior: Lightbox.navigates
      testWidgets('moves between its items and stops at the ends '
          '(${direction.name})', (tester) async {
        var index = 0;
        final asked = <int>[];
        await tester.pumpWidget(
          _host(
            StatefulBuilder(
              builder: (context, setState) => Lightbox(
                open: true,
                items: items,
                index: index,
                onIndexChanged: (next) {
                  asked.add(next);
                  setState(() => index = next);
                },
              ),
            ),
            direction: direction,
          ),
        );
        await tester.pumpAndSettle();
        final next = find.bySemanticsLabel('Next slide');
        final previous = find.bySemanticsLabel('Previous slide');
        final ltr = direction == TextDirection.ltr;
        final forward = ltr
            ? LogicalKeyboardKey.arrowRight
            : LogicalKeyboardKey.arrowLeft;
        final back = ltr
            ? LogicalKeyboardKey.arrowLeft
            : LogicalKeyboardKey.arrowRight;

        await tester.tap(previous, warnIfMissed: false);
        await _key(tester, back);
        expect(asked, isEmpty);
        await tester.tap(next);
        await tester.pumpAndSettle();
        expect(find.text('Second'), findsOneWidget);
        await _key(tester, forward);
        expect(find.text('Third'), findsOneWidget);
        await tester.tap(next, warnIfMissed: false);
        await _key(tester, forward);
        expect(asked, [1, 2]);
        await _key(tester, back);
        await tester.tap(previous);
        await tester.pumpAndSettle();
        expect(asked, [1, 2, 1, 0]);

        // A finger turns the page the way it goes.
        await tester.fling(
          find.byType(Lightbox).first.evaluate().isEmpty
              ? find.text('First')
              : find.bySemanticsLabel('A').last,
          Offset(ltr ? -200 : 200, 0),
          1000,
        );
        await tester.pumpAndSettle();
        expect(asked.last, 1);
      });
    }

    testWidgets('has the focus, zooms, closes with Escape and gives the '
        'focus back', (tester) async {
      var open = false;
      await tester.pumpWidget(
        _host(
          StatefulBuilder(
            builder: (context, setState) => Column(
              children: [
                Button(
                  label: 'Open',
                  onPressed: () => setState(() => open = true),
                ),
                Lightbox(
                  open: open,
                  items: items,
                  onOpenChanged: (next) => setState(() => open = next),
                ),
              ],
            ),
          ),
          input: Input.pointer,
        ),
      );
      final opener = find.widgetWithText(Button, 'Open');
      await _key(tester, LogicalKeyboardKey.tab);
      await _key(tester, LogicalKeyboardKey.enter);
      expect(find.text('1 / 3'), findsOneWidget);
      for (var i = 0; i < 8; i++) {
        await _key(tester, LogicalKeyboardKey.tab);
        expect(_hasFocus(opener), isFalse);
      }
      await tester.tap(find.text('Zoom'));
      await tester.pumpAndSettle();
      expect(find.byType(InteractiveViewer), findsOneWidget);
      await _key(tester, LogicalKeyboardKey.escape);
      expect(open, isFalse);
      expect(find.text('1 / 3'), findsNothing);
      expect(_hasFocus(opener), isTrue);
    });
  });

  group('SwipeableRow', () {
    Widget row(List<String> acted) => SwipeableRow(
      label: 'Message',
      leadingActions: const [SwipeAction(id: 'pin', label: 'Pin')],
      trailingActions: const [
        SwipeAction(id: 'archive', label: 'Archive'),
        SwipeAction(
          id: 'delete',
          label: 'Delete',
          icon: IconName.trash,
          tone: SwipeActionTone.danger,
        ),
      ],
      onAction: acted.add,
      child: const SizedBox(height: 40, child: Text('Content')),
    );
    for (final direction in TextDirection.values) {
      // behavior: SwipeableRow.followsFinger
      testWidgets('moves with the finger and opens past half its actions '
          '(${direction.name})', (tester) async {
        final heard = _haptics(tester), acted = <String>[];
        await tester.pumpWidget(_host(row(acted), direction: direction));
        final content = find.text('Content');
        final home = tester.getTopLeft(content).dx;
        // Toward the trailing actions.
        final way = direction == TextDirection.ltr ? -1.0 : 1.0;
        double moved() => (tester.getTopLeft(content).dx - home) * way;
        final width =
            (tester.getSize(find.text('Archive', skipOffstage: false)).width +
                tester
                    .getSize(find.text('Delete', skipOffstage: false))
                    .width) +
            80;

        Future<TestGesture> drag(double by) async {
          final finger = await tester.startGesture(tester.getCenter(content));
          // The first move is what tells a swipe from a press.
          await finger.moveBy(Offset(20 * way, 0));
          await finger.moveBy(Offset((by - 20) * way, 0));
          await tester.pump();
          return finger;
        }

        // Under the finger, and back where it was when let go early.
        var finger = await drag(50);
        final slack = 50 - moved();
        expect(slack, inInclusiveRange(0, 20));
        await finger.moveBy(Offset(10 * way, 0));
        await tester.pump();
        expect(moved(), moreOrLessEquals(60 - slack, epsilon: 0.5));
        expect(heard, isEmpty);
        await tester.pump(const Duration(milliseconds: 200));
        await finger.up();
        await tester.pumpAndSettle();
        expect(moved(), moreOrLessEquals(0));

        // Past half it stays open, on its actions exactly.
        finger = await drag(width * 0.8);
        expect(heard, ['HapticFeedbackType.lightImpact']);
        await tester.pump(const Duration(milliseconds: 200));
        await finger.up();
        await tester.pumpAndSettle();
        final open = moved();
        expect(open, greaterThan(100));
        final delete = tester.getRect(find.text('Delete'));
        expect(
          tester.getRect(find.byType(SwipeableRow)).contains(delete.center),
          isTrue,
        );

        // An action, and the row closes.
        await tester.tap(find.text('Delete'));
        await tester.pumpAndSettle();
        expect(acted, ['delete']);
        expect(moved(), moreOrLessEquals(0));

        // A flick is enough, either way.
        await tester.fling(content, Offset(60 * way, 0), 1200);
        await tester.pumpAndSettle();
        expect(moved(), moreOrLessEquals(open));
        await tester.flingFrom(
          tester.getRect(find.byType(SwipeableRow)).center,
          Offset(-60 * way, 0),
          1200,
        );
        await tester.pumpAndSettle();
        expect(moved(), moreOrLessEquals(0));

        // The other side has the leading action; a press on the row closes it.
        await tester.flingFrom(
          tester.getRect(find.byType(SwipeableRow)).center,
          Offset(-60 * way, 0),
          1200,
        );
        await tester.pumpAndSettle();
        expect(moved(), lessThan(-30));
        await tester.tapAt(tester.getRect(find.byType(SwipeableRow)).center);
        await tester.pumpAndSettle();
        expect(moved(), moreOrLessEquals(0));
        expect(acted, ['delete']);
      });
    }

    // behavior: SwipeableRow.offersActionsWithoutSwipe
    testWidgets('gives assistive technology every action of the closed row', (
      tester,
    ) async {
      final semantics = tester.ensureSemantics();
      final acted = <String>[];
      await tester.pumpWidget(_host(row(acted)));
      final node = find.semantics.byLabel(RegExp('^Message'));
      for (final label in ['Pin', 'Archive', 'Delete']) {
        tester.semantics.customAction(
          node,
          CustomSemanticsAction(label: label),
        );
      }
      expect(acted, ['pin', 'archive', 'delete']);
      // Not twice: those behind the row are out of reach until it is open.
      expect(find.semantics.byLabel('Delete'), findsNothing);
      semantics.dispose();
    });

    testWidgets('leaves a vertical drag to the page', (tester) async {
      final scroll = ScrollController();
      addTearDown(scroll.dispose);
      await tester.pumpWidget(
        _host(
          SingleChildScrollView(
            controller: scroll,
            child: Column(children: [row([]), const SizedBox(height: 2000)]),
          ),
        ),
      );
      await tester.drag(find.text('Content'), const Offset(10, -200));
      await tester.pumpAndSettle();
      expect(scroll.offset, greaterThan(100));
    });
  });

  group('WheelPicker', () {
    const options = [
      WheelOption(value: 'a', label: 'Alpha'),
      WheelOption(value: 'b', label: 'Beta'),
      WheelOption(value: 'c', label: 'Gamma', disabled: true),
      WheelOption(value: 'd', label: 'Delta'),
      WheelOption(value: 'e', label: 'Epsilon'),
      WheelOption(value: 'f', label: 'Zeta', disabled: true),
    ];
    String middle(WidgetTester tester) {
      final center = tester.getCenter(find.byType(ListWheelScrollView)).dy;
      return find
          .descendant(
            of: find.byType(ListWheelScrollView),
            matching: find.byType(w.Text),
          )
          .evaluate()
          .map((element) => element.widget as w.Text)
          .firstWhere(
            (text) =>
                (tester.getCenter(find.byWidget(text)).dy - center).abs() < 1,
          )
          .data!;
    }

    Widget wheel(
      List<String> reported, {
      String value = 'a',
      bool keeps = false,
      void Function(StateSetter update, void Function(String) set)? app,
    }) => _host(
      StatefulBuilder(
        builder: (context, setState) {
          app?.call(setState, (next) => value = next);
          return WheelPicker(
            label: 'Letter',
            options: options,
            value: value,
            onChanged: (next) {
              reported.add(next);
              if (!keeps) setState(() => value = next);
            },
          );
        },
      ),
    );
    final extent = defaultTheme.touch.listRowCompact;

    // behavior: WheelPicker.settlesOnOption
    testWidgets('turns under the finger, passes over a disabled option and '
        'reports once', (tester) async {
      final heard = _haptics(tester), reported = <String>[];
      await tester.pumpWidget(wheel(reported));
      expect(middle(tester), 'Alpha');
      final wheelAt = find.byType(ListWheelScrollView);

      // Slowly, to somewhere between two options.
      final finger = await tester.startGesture(tester.getCenter(wheelAt));
      await finger.moveBy(const Offset(0, -20));
      for (var i = 0; i < 10; i++) {
        await finger.moveBy(Offset(0, -extent * 0.12));
        await tester.pump(const Duration(milliseconds: 40));
      }
      // Held there it is no choice yet.
      await tester.pump(const Duration(seconds: 1));
      expect(reported, isEmpty);
      await finger.up();
      await tester.pumpAndSettle();
      expect(middle(tester), 'Beta');
      expect(reported, ['b']);
      expect(heard, contains('HapticFeedbackType.selectionClick'));

      // Onto the disabled one: on to the next the way it turns, and the same going back.
      await tester.timedDrag(
        wheelAt,
        Offset(0, -extent * 1.1),
        const Duration(seconds: 1),
      );
      await tester.pumpAndSettle();
      expect(middle(tester), 'Delta');
      expect(reported, ['b', 'd']);
      await tester.timedDrag(
        wheelAt,
        Offset(0, extent * 1.1),
        const Duration(seconds: 1),
      );
      await tester.pumpAndSettle();
      expect(middle(tester), 'Beta');
      expect(reported, ['b', 'd', 'b']);

      // Flung past the end, whose last option is disabled too.
      await tester.fling(wheelAt, const Offset(0, -200), 4000);
      await tester.pumpAndSettle();
      expect(middle(tester), 'Epsilon');
      expect(reported, ['b', 'd', 'b', 'e']);

      // A finger that stops the turning wheel between two options has chosen none.
      final let = await tester.startGesture(tester.getCenter(wheelAt));
      await let.moveBy(const Offset(0, 20));
      for (var i = 0; i < 10; i++) {
        await let.moveBy(Offset(0, extent * 0.07));
        await tester.pump(const Duration(milliseconds: 40));
      }
      await tester.pump(const Duration(milliseconds: 200));
      await let.up();
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 16));
      final hold = await tester.startGesture(tester.getCenter(wheelAt));
      await tester.pump(const Duration(seconds: 1));
      final offset = tester
          .widget<ListWheelScrollView>(wheelAt)
          .controller!
          .offset;
      expect((offset / extent - 3).abs(), inInclusiveRange(0.05, 0.45));
      expect(reported.length, 4);
      await hold.up();
      await tester.pumpAndSettle();
      expect(middle(tester), 'Delta');
      expect(reported, ['b', 'd', 'b', 'e', 'd']);

      // A press on an option turns to it.
      await tester.tap(find.text('Epsilon'));
      await tester.pumpAndSettle();
      expect(middle(tester), 'Epsilon');
      expect(reported.last, 'e');
    });

    // behavior: WheelPicker.followsValue
    testWidgets(
      'turns to the value the app changes, and back to one it keeps',
      (tester) async {
        final reported = <String>[];
        late StateSetter update;
        late void Function(String) set;
        await tester.pumpWidget(
          wheel(
            reported,
            keeps: true,
            app: (setState, setValue) {
              update = setState;
              set = setValue;
            },
          ),
        );
        update(() => set('e'));
        await tester.pumpAndSettle();
        expect(middle(tester), 'Epsilon');
        expect(reported, isEmpty);
        // The app keeps its value.
        await tester.timedDrag(
          find.byType(ListWheelScrollView),
          Offset(0, extent * 1.1),
          const Duration(seconds: 1),
        );
        await tester.pumpAndSettle();
        expect(reported, ['d']);
        expect(middle(tester), 'Epsilon');
      },
    );

    testWidgets('gives a larger text the room it needs, and settles as before', (
      tester,
    ) async {
      final reported = <String>[];
      final app = wheel(reported, value: 'b');
      Future<void> show(double scale) async {
        await tester.pumpWidget(
          MediaQuery(
            data: MediaQueryData(textScaler: TextScaler.linear(scale)),
            child: app,
          ),
        );
        await tester.pumpAndSettle();
      }

      final wheelAt = find.byType(ListWheelScrollView);
      double row() => tester.getSize(wheelAt).height / 5;
      await show(1);
      expect(row(), extent);
      expect(middle(tester), 'Beta');
      // The option stays in the middle as the text grows, and is not reported.
      await show(3);
      expect(
        row(),
        greaterThanOrEqualTo(tester.getSize(find.text('Beta')).height),
      );
      expect(row(), greaterThan(extent));
      expect(middle(tester), 'Beta');
      expect(reported, isEmpty);
      await tester.timedDrag(
        wheelAt,
        Offset(0, row() * 1.1),
        const Duration(seconds: 1),
      );
      await tester.pumpAndSettle();
      expect(middle(tester), 'Alpha');
      expect(reported, ['a']);
    });

    testWidgets('is adjusted by assistive technology and the arrow keys', (
      tester,
    ) async {
      final semantics = tester.ensureSemantics();
      final reported = <String>[];
      await tester.pumpWidget(wheel(reported, value: 'b'));
      final node = find.semantics.byLabel('Letter');
      expect(
        node.evaluate().single,
        isSemantics(
          value: 'Beta',
          increasedValue: 'Delta',
          decreasedValue: 'Alpha',
          hasIncreaseAction: true,
          hasDecreaseAction: true,
        ),
      );
      tester.semantics.increase(node);
      await tester.pumpAndSettle();
      expect(reported, ['d']);
      expect(middle(tester), 'Delta');
      await _key(tester, LogicalKeyboardKey.tab);
      await _key(tester, LogicalKeyboardKey.arrowDown);
      await _key(tester, LogicalKeyboardKey.arrowDown);
      await _key(tester, LogicalKeyboardKey.arrowUp);
      expect(reported, ['d', 'e', 'd']);
      semantics.dispose();
    });
  });

  testWidgets('nothing moves by itself with reduced motion', (tester) async {
    var letter = 'a';
    late StateSetter update;
    await tester.pumpWidget(
      _host(
        StatefulBuilder(
          builder: (context, setState) {
            update = setState;
            return Column(
              children: [
                const SwipeableRow(
                  label: 'Message',
                  trailingActions: [SwipeAction(id: 'a', label: 'Archive')],
                  child: Text('Content'),
                ),
                WheelPicker(
                  label: 'Letter',
                  value: letter,
                  options: const [
                    WheelOption(value: 'a', label: 'Alpha'),
                    WheelOption(value: 'b', label: 'Beta'),
                    WheelOption(value: 'c', label: 'Gamma'),
                  ],
                ),
              ],
            );
          },
        ),
        motion: MotionPreference.reduced,
      ),
    );
    final closed = tester.getTopLeft(find.text('Content')).dx;
    await tester.fling(find.text('Content'), const Offset(-60, 0), 1200);
    await tester.pump();
    final open = tester.getTopLeft(find.text('Content')).dx;
    expect(open, lessThan(closed - 60));
    update(() => letter = 'c');
    await tester.pump();
    await tester.pump();
    final turned = tester.getCenter(find.text('Gamma')).dy;
    expect(tester.hasRunningAnimations, isFalse);
    await tester.pump(const Duration(seconds: 1));
    expect(tester.getTopLeft(find.text('Content')).dx, open);
    expect(tester.getCenter(find.text('Gamma')).dy, turned);
  });

  group('PullToRefresh', () {
    for (final (kind, physics) in [
      ('held at its top', const ClampingScrollPhysics()),
      ('that gives way', const BouncingScrollPhysics()),
    ]) {
      // behavior: PullToRefresh.refreshesPastThreshold
      testWidgets('refreshes once past the threshold, over a list $kind', (
        tester,
      ) async {
        final heard = _haptics(tester);
        final scroll = ScrollController();
        addTearDown(scroll.dispose);
        var times = 0;
        await tester.pumpWidget(
          _host(
            SizedBox(
              height: 400,
              child: PullToRefresh(
                refreshing: false,
                onRefresh: () => times++,
                child: ListView.builder(
                  controller: scroll,
                  physics: physics,
                  itemExtent: 50,
                  itemCount: 100,
                  itemBuilder: (_, index) => Text('Row $index'),
                ),
              ),
            ),
          ),
        );
        Future<void> pull(double by, {double back = 0}) async {
          final finger = await tester.startGesture(const Offset(400, 100));
          await finger.moveBy(const Offset(0, 25));
          for (var i = 0; i < 10; i++) {
            await finger.moveBy(Offset(0, (by - 25) / 10));
            await tester.pump(const Duration(milliseconds: 20));
          }
          if (back > 0) await finger.moveBy(Offset(0, -back));
          await tester.pump();
          expect(times, 0, reason: 'only on release');
          await tester.pump(const Duration(milliseconds: 200));
          await finger.up();
          await tester.pumpAndSettle();
        }

        await pull(60);
        expect(times, 0);
        // Past it and back again.
        await pull(140, back: 120);
        expect(times, 0);
        // Further down it scrolls, up to the top and past it.
        scroll.jumpTo(50);
        await pull(200);
        expect(times, 0);
        scroll.jumpTo(0);
        heard.clear();
        await pull(160);
        expect(times, 1);
        expect(heard, ['HapticFeedbackType.lightImpact']);
      });
    }

    testWidgets('pulls a content that does not scroll, in a page that does', (
      tester,
    ) async {
      final scroll = ScrollController();
      addTearDown(scroll.dispose);
      var times = 0;
      await tester.pumpWidget(
        _host(
          ListView(
            controller: scroll,
            children: [
              PullToRefresh(
                refreshing: false,
                onRefresh: () => times++,
                child: const SizedBox(height: 300, child: Text('Content')),
              ),
              const SizedBox(height: 2000),
            ],
          ),
        ),
      );
      await tester.dragFrom(const Offset(400, 100), const Offset(0, 150));
      await tester.pumpAndSettle();
      expect(times, 1);
      // Up is the page's, and so is down until it is at its top.
      await tester.dragFrom(const Offset(400, 200), const Offset(0, -150));
      await tester.pumpAndSettle();
      final down = scroll.offset;
      expect(down, greaterThan(80));
      await tester.dragFrom(const Offset(400, 50), const Offset(0, 100));
      await tester.pumpAndSettle();
      expect(times, 1);
      expect(scroll.offset, lessThan(down));
    });

    testWidgets('shows and says that it refreshes, and is an action', (
      tester,
    ) async {
      final semantics = tester.ensureSemantics();
      var times = 0;
      Widget content({required bool refreshing}) => _host(
        PullToRefresh(
          refreshing: refreshing,
          label: '새로 고침',
          onRefresh: () => times++,
          child: const SizedBox(height: 300, child: Text('Content')),
        ),
      );
      await tester.pumpWidget(content(refreshing: false));
      expect(find.byType(Spinner), findsNothing);
      tester.semantics.customAction(
        find.semantics.byPredicate(
          (node) =>
              node.getSemanticsData().customSemanticsActionIds?.isNotEmpty ??
              false,
        ),
        const CustomSemanticsAction(label: '새로 고침'),
      );
      expect(times, 1);
      await tester.pumpWidget(content(refreshing: true));
      await tester.pump(const Duration(seconds: 1));
      expect(
        tester.getSemantics(find.bySemanticsLabel('새로 고침')),
        isSemantics(isLiveRegion: true),
      );
      // Nothing more is asked for while it does.
      await tester.dragFrom(const Offset(400, 100), const Offset(0, 200));
      await tester.pump(const Duration(seconds: 1));
      expect(times, 1);
      await tester.pumpWidget(content(refreshing: false));
      await tester.pumpAndSettle();
      expect(find.byType(Spinner), findsNothing);
      semantics.dispose();
    });
  });

  group('SortableList', () {
    List<SortableListItem> items(List<String> ids) => [
      for (final id in ids)
        SortableListItem(
          id: id,
          label: 'Item $id',
          // Rows of different heights.
          description: id == 'b' ? 'With a line under it' : null,
          disabled: id == 'x',
        ),
    ];

    test('a disabled item keeps its place, and the others go around it', () {
      final list = items(['a', 'x', 'b', 'c']);
      expect(reordered(list, 'a', 1), ['b', 'x', 'a', 'c']);
      expect(reordered(list, 'c', 0), ['c', 'x', 'a', 'b']);
      expect(reordered(list, 'b', 9), ['a', 'x', 'c', 'b']);
    });

    late List<String> ids;
    Widget list(
      List<List<String>> reported, {
      List<String> from = const ['a', 'b', 'c', 'x', 'd'],
      Widget Function(Widget child)? page,
      bool keeps = false,
    }) {
      ids = from;
      return _host(
        StatefulBuilder(
          builder: (context, setState) => SortableList(
            label: 'Items',
            items: items(ids),
            onReorder: (next) {
              reported.add(next);
              if (!keeps) setState(() => ids = next);
            },
          ),
        ),
        page: page,
      );
    }

    Finder handle(String id) => find.descendant(
      of: find.byKey(ValueKey(id)),
      matching: find.byWidgetPredicate(
        (widget) => widget is Icon && widget.name == IconName.gripVertical,
      ),
    );
    double top(WidgetTester tester, String id) =>
        tester.getTopLeft(find.byKey(ValueKey(id))).dy;

    // behavior: SortableList.dragsToReorder
    testWidgets('drags a row among the others by its handle and reports the '
        'order once', (tester) async {
      final reported = <List<String>>[];
      await tester.pumpWidget(list(reported));
      final places = {for (final id in ids) id: top(tester, id)};
      final finger = await tester.startGesture(tester.getCenter(handle('a')));
      await finger.moveBy(const Offset(0, 20));
      await finger.moveBy(Offset(0, places['c']! - places['a']! - 20));
      await tester.pumpAndSettle();
      // The row is under the finger, the ones it passed made room, and nothing is said yet.
      final lifted = tester.getTopLeft(find.text('Item a').last).dy;
      expect(
        lifted - places['c']!,
        moreOrLessEquals(
          tester.getTopLeft(find.text('Item a').first).dy - places['a']!,
          epsilon: 1,
        ),
      );
      expect(tester.getTopLeft(find.text('Item b')).dy, lessThan(places['b']!));
      expect(reported, isEmpty);
      await finger.up();
      await tester.pumpAndSettle();
      expect(reported, [
        ['b', 'c', 'a', 'x', 'd'],
      ]);
      expect(find.text('Item a'), findsOneWidget);

      // Past the disabled row, which stays where it is.
      final still = top(tester, 'x');
      final again = await tester.startGesture(tester.getCenter(handle('d')));
      await again.moveBy(const Offset(0, -20));
      await again.moveBy(const Offset(0, -900));
      await tester.pumpAndSettle();
      await again.up();
      await tester.pumpAndSettle();
      expect(reported.last, ['d', 'b', 'c', 'x', 'a']);
      expect(top(tester, 'x'), moreOrLessEquals(still, epsilon: 1));

      // Not by a disabled row, nor by the row itself.
      await tester.drag(handle('x'), const Offset(0, -100));
      await tester.drag(find.text('Item b'), const Offset(0, 100));
      await tester.pumpAndSettle();
      expect(reported.length, 2);
    });

    // behavior: SortableList.dragsToReorder
    testWidgets('puts the row back on Escape and when the gesture is '
        'cancelled', (tester) async {
      final reported = <List<String>>[];
      await tester.pumpWidget(list(reported));
      for (final cancel in [
        (TestGesture _) => tester.sendKeyEvent(LogicalKeyboardKey.escape),
        (TestGesture finger) => finger.cancel(),
      ]) {
        final finger = await tester.startGesture(tester.getCenter(handle('a')));
        await finger.moveBy(const Offset(0, 20));
        await finger.moveBy(const Offset(0, 150));
        await tester.pumpAndSettle();
        await cancel(finger);
        await tester.pumpAndSettle();
        await finger.up().catchError((Object _) {});
        await tester.pumpAndSettle();
        expect(reported, isEmpty);
        expect(find.text('Item a'), findsOneWidget);
        expect(top(tester, 'a'), 0);
      }
    });

    testWidgets('scrolls the page as a row is dragged to its edge', (
      tester,
    ) async {
      final reported = <List<String>>[];
      final scroll = ScrollController();
      addTearDown(scroll.dispose);
      await tester.pumpWidget(
        list(
          reported,
          from: [for (var i = 0; i < 40; i++) '$i'],
          page: (child) =>
              SingleChildScrollView(controller: scroll, child: child),
        ),
      );
      final finger = await tester.startGesture(tester.getCenter(handle('0')));
      await finger.moveBy(const Offset(0, 20));
      await finger.moveBy(const Offset(0, 545));
      for (var i = 0; i < 100; i++) {
        await tester.pump(const Duration(milliseconds: 16));
      }
      expect(scroll.offset, greaterThan(300));
      await finger.up();
      await tester.pumpAndSettle();
      // As far as the page went, not only the finger.
      expect(reported.single.indexOf('0'), greaterThan(12));
    });

    // behavior: SortableList.movesWithButtons
    testWidgets('moves a row with its buttons and leaves the focus with it', (
      tester,
    ) async {
      final semantics = tester.ensureSemantics();
      final reported = <List<String>>[];
      await tester.pumpWidget(list(reported));
      for (final id in ['a', 'b', 'c', 'd']) {
        expect(find.bySemanticsLabel('Move up, Item $id'), findsOneWidget);
        expect(find.bySemanticsLabel('Move down, Item $id'), findsOneWidget);
      }
      final down = find.bySemanticsLabel('Move down, Item b');
      // Backward, so that the other button of the row has not had the focus before.
      await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
      while (!_hasFocus(down)) {
        await _key(tester, LogicalKeyboardKey.tab);
      }
      await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
      await _key(tester, LogicalKeyboardKey.enter);
      expect(reported.last, ['a', 'c', 'b', 'x', 'd']);
      expect(_hasFocus(down), isTrue);
      // Over the disabled row to the end, where the other button takes the focus.
      await _key(tester, LogicalKeyboardKey.enter);
      expect(reported.last, ['a', 'c', 'd', 'x', 'b']);
      expect(_hasFocus(find.bySemanticsLabel('Move up, Item b')), isTrue);
      await _key(tester, LogicalKeyboardKey.enter);
      expect(reported.last, ['a', 'c', 'b', 'x', 'd']);
      semantics.dispose();
    });

    testWidgets('is dragged with a mouse too', (tester) async {
      final reported = <List<String>>[];
      await tester.pumpWidget(list(reported));
      final mouse = await tester.startGesture(
        tester.getCenter(handle('c')),
        kind: PointerDeviceKind.mouse,
      );
      await mouse.moveBy(const Offset(0, -10));
      await mouse.moveBy(const Offset(0, -300));
      await tester.pumpAndSettle();
      await mouse.up();
      await tester.pumpAndSettle();
      expect(reported.single.first, 'c');
    });
  });
}

/// A content with a state of its own.
class _Counter extends StatefulWidget {
  const _Counter();
  @override
  State<_Counter> createState() => _CounterState();
}

class _CounterState extends State<_Counter> {
  int _count = 0;
  @override
  Widget build(BuildContext context) => GestureDetector(
    onTap: () => setState(() => _count++),
    child: Text('Count $_count'),
  );
}
