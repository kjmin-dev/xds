import 'package:acme_ui/src/button.dart';
import 'package:acme_ui/src/menus.dart';
import 'package:acme_ui/src/theme.dart';
import 'package:acme_ui/tokens.dart';
import 'package:flutter/gestures.dart' show PointerDeviceKind;
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' as w;
import 'package:flutter_test/flutter_test.dart';

const _right = LogicalKeyboardKey.arrowRight;
const _left = LogicalKeyboardKey.arrowLeft;
const _down = LogicalKeyboardKey.arrowDown;
const _enter = LogicalKeyboardKey.enter;
const _escape = LogicalKeyboardKey.escape;

/// The items of an item of a Menu: beside its row with a pointer, in the same sheet on touch.
void main() {
  final chosen = <String>[];
  setUp(chosen.clear);

  MenuItem act(String label, {bool disabled = false}) => MenuItem(
    label: label,
    disabled: disabled,
    onSelected: () => chosen.add(label),
  );

  w.Widget host({
    Input input = Input.pointer,
    w.TextDirection direction = w.TextDirection.ltr,
    w.Alignment at = w.Alignment.topLeft,
    List<MenuItem>? items,
  }) => w.WidgetsApp(
    color: defaultTheme.light.backgroundBase,
    pageRouteBuilder: <T>(settings, builder) => w.PageRouteBuilder<T>(
      settings: settings,
      pageBuilder: (context, _, _) => builder(context),
    ),
    builder: (_, child) =>
        w.Directionality(textDirection: direction, child: child!),
    home: AcmeTheme(
      input: input,
      brightness: w.Brightness.light,
      motion: MotionPreference.reduced,
      child: w.Align(
        alignment: at,
        child: Menu(
          label: 'Report',
          trigger: (show) => Button(label: 'Actions', onPressed: show),
          items:
              items ??
              [
                act('Rename'),
                const MenuItem.separator(),
                MenuItem.submenu(
                  label: 'Share',
                  items: [
                    act('Locked', disabled: true),
                    act('Copy the link'),
                    MenuItem.submenu(
                      label: 'Send to',
                      items: [act('The team'), act('Everyone')],
                    ),
                  ],
                ),
                MenuItem.submenu(
                  label: 'Export',
                  disabled: true,
                  items: [act('PDF')],
                ),
                act('Delete'),
              ],
        ),
      ),
    ),
  );

  Future<void> press(WidgetTester tester, List<LogicalKeyboardKey> keys) async {
    for (final key in keys) {
      await tester.sendKeyEvent(key);
      await tester.pumpAndSettle();
    }
  }

  Future<void> openWithKeys(WidgetTester tester) =>
      press(tester, [LogicalKeyboardKey.tab, _enter]);

  bool isOn(WidgetTester tester, String row) =>
      w.Focus.of(tester.element(find.text(row))).hasPrimaryFocus;

  // The row, and not the text in it.
  w.Rect rowOf(WidgetTester tester, String row) => tester.getRect(
    find
        .ancestor(of: find.text(row), matching: find.byType(w.GestureDetector))
        .first,
  );

  // behavior: Menu.opensSubmenus
  testWidgets('the keys open the menu of a row on its first enabled item', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    await tester.pumpWidget(host());
    await openWithKeys(tester);
    expect(isOn(tester, 'Rename'), isTrue);
    await press(tester, [_down]);
    for (final key in [_right, _enter, LogicalKeyboardKey.space]) {
      expect(isOn(tester, 'Share'), isTrue);
      expect(
        tester.getSemantics(find.text('Share')),
        isSemantics(hasExpandedState: true, isExpanded: false),
      );
      await press(tester, [key]);
      expect(isOn(tester, 'Copy the link'), isTrue);
      expect(
        tester.getSemantics(find.text('Share')),
        isSemantics(hasExpandedState: true, isExpanded: true),
      );
      await press(tester, [_left]);
      expect(find.text('Copy the link'), findsNothing);
    }
    // The disabled one is passed over, and one that acts has nothing to open.
    await press(tester, [_down]);
    expect(isOn(tester, 'Delete'), isTrue);
    await press(tester, [_right]);
    expect(isOn(tester, 'Delete'), isTrue);
    expect(chosen, isEmpty);
    semantics.dispose();
  });

  // behavior: Menu.leavesSubmenus
  testWidgets('Escape and the arrow back close the innermost menu alone', (
    tester,
  ) async {
    await tester.pumpWidget(host());
    await openWithKeys(tester);
    for (final key in [_escape, _left]) {
      await press(tester, [LogicalKeyboardKey.home, _down, _right, _down]);
      await press(tester, [_right]);
      expect(isOn(tester, 'The team'), isTrue);
      await press(tester, [key]);
      expect(find.text('The team'), findsNothing);
      expect(isOn(tester, 'Send to'), isTrue);
      await press(tester, [key]);
      expect(find.text('Copy the link'), findsNothing);
      expect(isOn(tester, 'Share'), isTrue);
    }
    await press(tester, [_left]);
    expect(isOn(tester, 'Share'), isTrue);
    await press(tester, [_escape]);
    expect(find.text('Share'), findsNothing);
    expect(isOn(tester, 'Actions'), isTrue);
    expect(chosen, isEmpty);
  });

  // behavior: Menu.choosesInSubmenu
  testWidgets('a choice in a submenu runs and closes every menu', (
    tester,
  ) async {
    await tester.pumpWidget(host());
    await openWithKeys(tester);
    await press(tester, [_down, _enter, _down, _enter, _down, _enter]);
    expect(chosen, ['Everyone']);
    expect(find.text('Rename'), findsNothing);
    expect(isOn(tester, 'Actions'), isTrue);

    for (final row in ['Actions', 'Share', 'Copy the link']) {
      await tester.tap(find.text(row));
      await tester.pumpAndSettle();
    }
    expect(chosen, ['Everyone', 'Copy the link']);
    expect(find.text('Rename'), findsNothing);
  });

  group('a pointer', () {
    late TestGesture mouse;
    Future<void> show(WidgetTester tester) async {
      await tester.pumpWidget(host());
      mouse = await tester.createGesture(kind: PointerDeviceKind.mouse);
      await mouse.addPointer(location: const w.Offset(700, 500));
      addTearDown(mouse.removePointer);
      await tester.tap(find.text('Actions'));
      await tester.pumpAndSettle();
    }

    Future<void> move(WidgetTester tester, w.Offset to, int wait) async {
      await mouse.moveTo(to);
      await tester.pump(Duration(milliseconds: wait));
      await tester.pump();
    }

    testWidgets('opens the menu of the row it rests on and closes it on '
        'another', (tester) async {
      await show(tester);
      await move(tester, rowOf(tester, 'Share').center, 100);
      expect(find.text('Copy the link'), findsNothing);
      await tester.pump(const Duration(milliseconds: 150));
      expect(find.text('Copy the link'), findsOneWidget);
      await move(tester, rowOf(tester, 'Send to').center, 250);
      expect(find.text('Everyone'), findsOneWidget);
      // The keys go into the menu it opened.
      await press(tester, [_right]);
      expect(isOn(tester, 'The team'), isTrue);
      await move(tester, rowOf(tester, 'Everyone').center, 500);
      expect(find.text('Everyone'), findsOneWidget);
      await move(tester, rowOf(tester, 'Rename').center, 500);
      expect(find.text('Copy the link'), findsNothing);
      expect(find.text('Rename'), findsOneWidget);
      // A press opens it at once, and another leaves it open.
      await mouse.moveTo(rowOf(tester, 'Share').center);
      for (var i = 0; i < 2; i++) {
        await mouse.down(rowOf(tester, 'Share').center);
        await mouse.up();
        await tester.pump();
        expect(find.text('Copy the link'), findsOneWidget);
      }
      expect(chosen, isEmpty);
      await tester.pumpAndSettle(const Duration(seconds: 1));
    });

    testWidgets('crosses the rows on its way to the submenu', (tester) async {
      await show(tester);
      final share = rowOf(tester, 'Share'), export = rowOf(tester, 'Export');
      await move(tester, share.center, 250);
      await move(tester, share.bottomRight - const w.Offset(40, 2), 50);
      for (var step = 1; step <= 3; step++) {
        await move(
          tester,
          export.topRight + w.Offset(step * 4 - 40, step.toDouble()),
          200,
        );
        expect(find.text('Send to'), findsOneWidget);
      }
      await move(tester, rowOf(tester, 'Send to').center, 600);
      expect(find.text('Everyone'), findsOneWidget);
      // Straight down is no way to it.
      final delete = rowOf(tester, 'Delete');
      await move(tester, share.bottomLeft + const w.Offset(20, -2), 50);
      await move(tester, delete.topLeft + const w.Offset(20, 2), 20);
      await move(tester, delete.topLeft + const w.Offset(18, 4), 20);
      expect(find.text('Send to'), findsNothing);
    });

    testWidgets('closes every menu with a press outside', (tester) async {
      await show(tester);
      await tester.tap(find.text('Share'));
      await tester.pumpAndSettle();
      expect(find.text('Send to'), findsOneWidget);
      await tester.tapAt(const w.Offset(700, 500));
      await tester.pumpAndSettle();
      expect(find.text('Rename'), findsNothing);
      expect(find.text('Send to'), findsNothing);
      expect(chosen, isEmpty);
    });
  });

  for (final (name, direction, at, keys, onRight) in [
    ('after it', w.TextDirection.ltr, w.Alignment.topLeft, [_right], true),
    ('before it', w.TextDirection.ltr, w.Alignment.topRight, [_right], false),
    // Mirrored: the key that points to where it opens is Left.
    (
      'after it, mirrored',
      w.TextDirection.rtl,
      w.Alignment.topRight,
      [_right, _left],
      false,
    ),
    (
      'before it, mirrored',
      w.TextDirection.rtl,
      w.Alignment.topLeft,
      [_left],
      true,
    ),
  ]) {
    testWidgets('a submenu is at the height of its row, $name', (tester) async {
      await tester.pumpWidget(host(direction: direction, at: at));
      await openWithKeys(tester);
      await press(tester, [_down, ...keys]);
      expect(isOn(tester, 'Copy the link'), isTrue);
      final row = rowOf(tester, 'Share'), item = rowOf(tester, 'Locked');
      expect(item.top, moreOrLessEquals(row.top, epsilon: 0.5));
      if (onRight) {
        expect(item.left, greaterThanOrEqualTo(row.right));
      } else {
        expect(item.right, lessThanOrEqualTo(row.left));
      }
      expect(item.left, greaterThanOrEqualTo(0));
      expect(item.right, lessThanOrEqualTo(800));
    });
  }

  group('on touch', () {
    final focused = <int>[];
    setUp(() {
      focused.clear();
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockDecodedMessageHandler<Object?>(SystemChannels.accessibility, (
            message,
          ) async {
            if (message case {'type': 'focus', 'nodeId': final int node}) {
              focused.add(node);
            }
            return null;
          });
    });
    tearDown(() {
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockDecodedMessageHandler<Object?>(
            SystemChannels.accessibility,
            null,
          );
    });

    Future<void> tap(WidgetTester tester, String text) async {
      await tester.tap(find.text(text));
      await tester.pumpAndSettle();
    }

    testWidgets('the sheet shows the items of a row in place of its own, and '
        'Back goes back first', (tester) async {
      final semantics = tester.ensureSemantics();
      int node(String label) =>
          tester.getSemantics(find.bySemanticsLabel(label)).id;
      await tester.pumpWidget(host(input: Input.touch));
      await tap(tester, 'Actions');
      expect(find.text('Back'), findsNothing);
      await tap(tester, 'Export');
      expect(find.text('PDF'), findsNothing);
      await tap(tester, 'Share');
      expect(find.text('Rename'), findsNothing);
      expect(find.text('Report'), findsNothing);
      expect(
        tester.getSemantics(find.text('Share')),
        isSemantics(label: 'Share', isHeader: true),
      );
      // A screen reader goes on from the title.
      expect(focused, [tester.getSemantics(find.text('Share')).id]);
      await tap(tester, 'Send to');
      expect(find.text('Everyone'), findsOneWidget);
      focused.clear();

      await tap(tester, 'Back');
      expect(find.text('Copy the link'), findsOneWidget);
      expect(focused, [node('Send to')]);
      expect(isOn(tester, 'Send to'), isTrue);
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(find.text('Rename'), findsOneWidget);
      expect(find.text('Back'), findsNothing);
      expect(focused.last, node('Share'));
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(find.text('Rename'), findsNothing);
      expect(chosen, isEmpty);

      // It opens on its first items again.
      await tap(tester, 'Actions');
      await tap(tester, 'Share');
      await tap(tester, 'Copy the link');
      expect(chosen, ['Copy the link']);
      expect(find.text('Copy the link'), findsNothing);
      await tap(tester, 'Actions');
      expect(find.text('Rename'), findsOneWidget);
      semantics.dispose();
    });

    testWidgets('Escape goes back, and a press outside or a drag closes the '
        'sheet from any of its menus', (tester) async {
      await tester.pumpWidget(host(input: Input.touch));
      await tap(tester, 'Actions');
      await tap(tester, 'Share');
      await press(tester, [_escape]);
      expect(find.text('Rename'), findsOneWidget);
      await tap(tester, 'Share');
      await tester.tapAt(const w.Offset(400, 20));
      await tester.pumpAndSettle();
      expect(find.text('Copy the link'), findsNothing);
      expect(find.text('Rename'), findsNothing);

      await tap(tester, 'Actions');
      await tap(tester, 'Share');
      await tester.fling(
        find.text('Copy the link'),
        const w.Offset(0, 300),
        2000,
      );
      await tester.pumpAndSettle();
      expect(find.text('Copy the link'), findsNothing);
      expect(find.text('Rename'), findsNothing);
    });

    testWidgets('a long sheet comes back to the row it went in from', (
      tester,
    ) async {
      await tester.pumpWidget(
        host(
          input: Input.touch,
          items: [
            for (var i = 0; i < 80; i++) act('Row $i'),
            MenuItem.submenu(label: 'More', items: [act('PDF')]),
            for (var i = 80; i < 100; i++) act('Row $i'),
          ],
        ),
      );
      await tap(tester, 'Actions');
      await tester.scrollUntilVisible(
        find.text('More'),
        400,
        scrollable: find.byType(w.Scrollable).last,
      );
      await tester.pumpAndSettle();
      await tap(tester, 'More');
      expect(find.text('PDF'), findsOneWidget);
      await tap(tester, 'Back');
      expect(find.text('More').hitTestable(), findsOneWidget);
      expect(isOn(tester, 'More'), isTrue);
    });
  });
}
