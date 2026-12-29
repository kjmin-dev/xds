import 'package:acme_ui/acme_ui.dart';
import 'package:flutter/widgets.dart' as w;
import 'package:flutter_test/flutter_test.dart';

/// An app on a phone, whose page the app may put in a [page] of its own.
w.Widget _app(
  w.Widget child, {
  w.Widget Function(w.Widget child) page = _bare,
}) => w.WidgetsApp(
  color: defaultTheme.light.backgroundBase,
  pageRouteBuilder: <T>(settings, builder) => w.PageRouteBuilder<T>(
    settings: settings,
    pageBuilder: (context, _, _) => builder(context),
  ),
  home: AcmeTheme(
    input: Input.touch,
    brightness: w.Brightness.light,
    child: page(child),
  ),
);

w.Widget _bare(w.Widget child) => child;

/// What a Scaffold does for its body: it ends above the keyboard and says that this is done.
w.Widget _resized(w.Widget child) => w.Builder(
  builder: (context) => w.Padding(
    padding: w.EdgeInsets.only(
      bottom: w.MediaQuery.viewInsetsOf(context).bottom,
    ),
    child: w.MediaQuery.removeViewInsets(
      context: context,
      removeBottom: true,
      child: child,
    ),
  ),
);

/// A navigator, and with it an overlay, inside such a page.
w.Widget _nested(w.Widget child) => _resized(
  w.Navigator(
    onGenerateRoute: (settings) =>
        w.PageRouteBuilder<void>(pageBuilder: (_, _, _) => child),
  ),
);

const _pages = {
  'on a bare page': _bare,
  'on a page that makes room for the keyboard': _resized,
  'in a navigator of such a page': _nested,
};

/// The size of a phone and the height of its keyboard, upright and on its side.
const _upright = (size: w.Size(390, 844), keyboard: 336.0);
const _sideways = (size: w.Size(844, 390), keyboard: 209.0);

void _screen(WidgetTester tester, w.Size size) {
  tester.view
    ..devicePixelRatio = 1
    ..physicalSize = size;
  addTearDown(tester.view.reset);
}

/// Brings the keyboard up as a phone does, a part of the way in each frame.
Future<void> _raise(WidgetTester tester, double height) async {
  for (var part = 1; part <= 4; part++) {
    tester.view.viewInsets = FakeViewPadding(bottom: height * part / 4);
    await tester.pump(const Duration(milliseconds: 16));
  }
  await tester.pumpAndSettle();
}

w.Widget _form({int fields = 4}) => w.Column(
  children: [
    for (var i = 0; i < fields; i++)
      TextField(label: 'Field $i', value: '', onChanged: (_) {}),
  ],
);

void main() {
  for (final MapEntry(key: where, value: page) in _pages.entries) {
    // behavior: Dialog.staysAboveKeyboard
    testWidgets('a dialog $where is above the keyboard, with the focused field '
        'and the actions in sight', (tester) async {
      _screen(tester, _upright.size);
      await tester.pumpWidget(
        _app(
          Dialog(
            open: true,
            title: 'Address',
            onClose: () {},
            actions: [Button(label: 'Save', onPressed: () {})],
            child: _form(),
          ),
          page: page,
        ),
      );
      await tester.pumpAndSettle();
      final last = find.byType(w.EditableText).last;
      await tester.tap(last);
      await tester.pumpAndSettle();
      await _raise(tester, _upright.keyboard);
      final top = _upright.size.height - _upright.keyboard;
      expect(tester.getRect(find.text('Save')).bottom, lessThan(top));
      expect(tester.getRect(find.text('Address')).top, greaterThan(0));
      final field = tester.getRect(last);
      // Not under the actions either, which the body scrolls behind.
      expect(field.bottom, lessThan(tester.getRect(find.text('Save')).top));
      expect(
        field.top,
        greaterThan(tester.getRect(find.text('Address')).bottom),
      );
      // The room the keyboard leaves is used once: the dialog fills it.
      expect(tester.getRect(find.text('Save')).bottom, greaterThan(top - 80));
      await tester.tap(find.text('Save'));
      expect(tester.takeException(), isNull);

      tester.view.viewInsets = FakeViewPadding.zero;
      await tester.pumpAndSettle();
      final middle =
          (tester.getRect(find.text('Address')).top +
              tester.getRect(find.text('Save')).bottom) /
          2;
      expect(middle, closeTo(_upright.size.height / 2, 20));
    });

    // behavior: Toast.staysAboveKeyboard
    testWidgets('a toast $where is above the keyboard, and goes down with it', (
      tester,
    ) async {
      _screen(tester, _upright.size);
      await tester.pumpWidget(
        _app(
          Toast(
            open: true,
            message: 'Copied',
            duration: Duration.zero,
            onClose: () {},
          ),
          page: page,
        ),
      );
      await tester.pumpAndSettle();
      double bottom() => tester.getRect(find.text('Copied')).bottom;
      final low = bottom();
      expect(low, greaterThan(_upright.size.height - 60));
      await _raise(tester, _upright.keyboard);
      expect(bottom(), moreOrLessEquals(low - _upright.keyboard));
      tester.view.viewInsets = FakeViewPadding.zero;
      await tester.pumpAndSettle();
      expect(bottom(), low);
    });
  }

  w.Widget shell({
    w.Widget? tabBar,
    w.Widget? navigationRail,
    w.Widget? drawer,
    AppShellSizeClass sizeClass = AppShellSizeClass.auto,
  }) => AppShell(
    title: 'Notes',
    tabBar: tabBar,
    navigationRail: navigationRail,
    drawer: drawer,
    drawerOpen: drawer != null,
    sizeClass: sizeClass,
    child: w.Column(
      children: [
        w.Expanded(child: w.SingleChildScrollView(child: _form(fields: 8))),
        const Text('Saved'),
      ],
    ),
  );

  for (final MapEntry(key: where, value: page) in _pages.entries) {
    // behavior: AppShell.staysAboveKeyboard
    testWidgets('the content of a shell $where ends above the keyboard, which '
        'the tab bar stays under', (tester) async {
      _screen(tester, _upright.size);
      // The bar at the bottom of an iPhone, which the keyboard covers with the rest.
      tester.view
        ..viewPadding = const FakeViewPadding(bottom: 34)
        ..padding = const FakeViewPadding(bottom: 34);
      await tester.pumpWidget(
        _app(
          shell(tabBar: const w.SizedBox(height: 60, child: Text('Tabs'))),
          page: page,
        ),
      );
      await tester.pumpAndSettle();
      final tabs = tester.getRect(find.text('Tabs'));
      final low = tester.getRect(find.text('Saved')).bottom;
      expect(tabs.top, moreOrLessEquals(_upright.size.height - 34 - 60));
      expect(low, lessThanOrEqualTo(tabs.top));

      final last = find.byType(w.EditableText).last;
      await tester.ensureVisible(last);
      await tester.pumpAndSettle();
      await tester.tap(last);
      await tester.pumpAndSettle();
      tester.view.padding = FakeViewPadding.zero;
      await _raise(tester, _upright.keyboard);
      final top = _upright.size.height - _upright.keyboard;
      // Right above the keyboard, whose room is taken once.
      final end = tester.getRect(find.text('Saved')).bottom;
      expect(end, lessThanOrEqualTo(top));
      expect(end, greaterThan(top - 80));
      expect(tester.getRect(last).bottom, lessThan(end));
      expect(tester.getRect(last).top, greaterThan(0));
      expect(tester.takeException(), isNull);

      tester.view
        ..padding = const FakeViewPadding(bottom: 34)
        ..viewInsets = FakeViewPadding.zero;
      await tester.pumpAndSettle();
      expect(tester.getRect(find.text('Saved')).bottom, low);
      expect(tester.getRect(find.text('Tabs')), tabs);
    });
  }

  testWidgets('the tab bar of a shell does not move for a keyboard, which its '
      'content does not leave twice', (tester) async {
    _screen(tester, _upright.size);
    tester.view
      ..viewPadding = const FakeViewPadding(bottom: 34)
      ..padding = const FakeViewPadding(bottom: 34);
    late double inset;
    await tester.pumpWidget(
      _app(
        AppShell(
          tabBar: const w.SizedBox(height: 60, child: Text('Tabs')),
          child: w.Builder(
            builder: (context) {
              inset = w.MediaQuery.viewInsetsOf(context).bottom;
              return const w.Align(
                alignment: w.Alignment.bottomLeft,
                child: Text('End'),
              );
            },
          ),
        ),
      ),
    );
    final tabs = tester.getRect(find.text('Tabs'));
    final end = tester.getRect(find.text('End'));
    // As far as the tab bar reaches the keyboard covers nothing of the content.
    for (final (height, up) in [(20.0, 0.0), (94.0, 0.0), (194.0, 100.0)]) {
      tester.view
        ..padding = FakeViewPadding(bottom: height < 34 ? 34 - height : 0)
        ..viewInsets = FakeViewPadding(bottom: height);
      await tester.pump();
      expect(tester.getRect(find.text('Tabs')), tabs, reason: '$height');
      expect(
        tester.getRect(find.text('End')).bottom,
        moreOrLessEquals(end.bottom - up),
        reason: '$height',
      );
      expect(inset, 0);
    }
  });

  testWidgets('a shell keeps clear of what an app draws over its end, with a '
      'keyboard as without', (tester) async {
    _screen(tester, _upright.size);
    await tester.pumpWidget(
      _app(
        const AppShell(
          tabBar: w.SizedBox(height: 60, child: Text('Tabs')),
          child: w.Align(alignment: w.Alignment.bottomLeft, child: Text('End')),
        ),
        // A player over the bottom of every page, which the app gives as padding.
        page: (child) => w.Builder(
          builder: (context) => w.MediaQuery(
            data: w.MediaQuery.of(context)
                .copyWith(padding: const w.EdgeInsets.only(bottom: 80)),
            child: child,
          ),
        ),
      ),
    );
    final tabs = tester.getRect(find.text('Tabs'));
    expect(tabs.top, moreOrLessEquals(_upright.size.height - 80 - 60));
    await _raise(tester, _upright.keyboard);
    expect(tester.getRect(find.text('Tabs')), tabs);
    final end = tester.getRect(find.text('End')).bottom;
    final top = _upright.size.height - _upright.keyboard;
    expect(end, lessThanOrEqualTo(top));
    expect(end, greaterThan(top - 40));
  });

  testWidgets('beside a keyboard a rail keeps its height, and a drawer ends '
      'above it', (tester) async {
    _screen(tester, _sideways.size);
    await tester.pumpWidget(
      _app(
        shell(
          sizeClass: AppShellSizeClass.medium,
          navigationRail: w.Column(
            children: [
              for (var i = 0; i < 4; i++)
                w.SizedBox(height: 60, child: Text('Item $i')),
            ],
          ),
        ),
      ),
    );
    final rail = tester.getRect(find.text('Item 3'));
    await _raise(tester, _sideways.keyboard);
    final top = _sideways.size.height - _sideways.keyboard;
    expect(tester.takeException(), isNull);
    expect(tester.getRect(find.text('Item 3')), rail);
    expect(tester.getRect(find.text('Saved')).bottom, lessThanOrEqualTo(top));

    tester.view.viewInsets = FakeViewPadding.zero;
    await tester.pumpWidget(
      _app(
        shell(
          sizeClass: AppShellSizeClass.compact,
          drawer: w.Align(
            alignment: w.Alignment.bottomCenter,
            child: TextField(label: 'Project', value: '', onChanged: (_) {}),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    final field = find.byType(w.EditableText).last;
    expect(tester.getRect(field).bottom, greaterThan(top));
    await tester.tap(field);
    await _raise(tester, _sideways.keyboard);
    expect(tester.getRect(field).bottom, lessThan(top));
    expect(tester.getRect(field).top, greaterThan(0));
  });

  testWidgets('a dialog on a phone on its side scrolls to the focused field, '
      'and to its actions', (tester) async {
    _screen(tester, _sideways.size);
    var saved = 0;
    await tester.pumpWidget(
      _app(
        Dialog(
          open: true,
          title: 'Address',
          onClose: () {},
          actions: [Button(label: 'Save', onPressed: () => saved++)],
          child: _form(fields: 2),
        ),
      ),
    );
    await tester.pumpAndSettle();
    final last = find.byType(w.EditableText).last;
    await tester.ensureVisible(last);
    await tester.pumpAndSettle();
    await tester.tap(last);
    await tester.pumpAndSettle();
    await _raise(tester, _sideways.keyboard);
    expect(tester.takeException(), isNull);
    expect(tester.widget<w.EditableText>(last).focusNode.hasFocus, isTrue);
    final top = _sideways.size.height - _sideways.keyboard;
    expect(tester.getRect(last).bottom, lessThanOrEqualTo(top));
    expect(tester.getRect(last).top, greaterThanOrEqualTo(0));
    await tester.ensureVisible(find.text('Save'));
    await tester.pumpAndSettle();
    expect(tester.getRect(find.text('Save')).bottom, lessThan(top));
    await tester.tap(find.text('Save'));
    expect(saved, 1);
  });

  // behavior: AlertDialog.staysAboveKeyboard
  testWidgets('an alert dialog over a keyboard that is up is above it, and its '
      'text scrolls', (tester) async {
    _screen(tester, _upright.size);
    tester.view.viewInsets = FakeViewPadding(bottom: _upright.keyboard);
    var confirmed = 0;
    await tester.pumpWidget(
      _app(
        AlertDialog(
          open: true,
          title: 'Discard the draft?',
          description: List.filled(60, 'It cannot be brought back.').join(' '),
          onConfirm: () => confirmed++,
        ),
      ),
    );
    await tester.pumpAndSettle();
    final top = _upright.size.height - _upright.keyboard;
    expect(tester.getRect(find.text('Confirm')).bottom, lessThan(top));
    expect(tester.getRect(find.text('Discard the draft?')).top, greaterThan(0));
    await tester.tap(find.text('Confirm'));
    expect(confirmed, 1);
    final text = find.textContaining('It cannot be');
    final before = tester.getRect(text).top;
    // Where the text is in sight: its middle is behind the actions.
    await tester.dragFrom(const Offset(195, 250), const Offset(0, -60));
    await tester.pumpAndSettle();
    expect(tester.getRect(text).top, lessThan(before));
  });
}
