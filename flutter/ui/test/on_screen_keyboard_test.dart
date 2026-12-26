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
