import 'package:acme_ui/src/fields.dart';
import 'package:acme_ui/src/menus.dart';
import 'package:acme_ui/src/modals.dart';
import 'package:acme_ui/src/popover.dart';
import 'package:acme_ui/src/theme.dart';
import 'package:acme_ui/tokens.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' as w;
import 'package:flutter_test/flutter_test.dart';

w.Widget _host(w.Widget child, {Input input = Input.touch}) => w.WidgetsApp(
  color: defaultTheme.light.backgroundBase,
  pageRouteBuilder: <T>(settings, builder) => w.PageRouteBuilder<T>(
    settings: settings,
    pageBuilder: (context, _, _) => builder(context),
  ),
  home: AcmeTheme(
    input: input,
    brightness: w.Brightness.light,
    child: w.Center(child: child),
  ),
);

/// A field whose text the widget that opens the panel keeps, as an app's does: [accept] is what
/// the owner makes of an edit, and null keeps what it had without building again.
w.Widget _owned(
  w.Widget Function(w.Widget field) panel, {
  String? Function(String text)? accept,
  String initial = '',
  List<String>? heard,
}) {
  var value = initial;
  return _host(
    w.StatefulBuilder(
      builder: (context, setState) => panel(
        FieldInput(
          label: 'Name',
          value: value,
          rows: 1,
          disabled: false,
          autofocus: true,
          onChanged: (text) {
            heard?.add(text);
            final next = accept == null ? text : accept(text);
            if (next != null) setState(() => value = next);
          },
        ),
      ),
    ),
  );
}

w.Widget _sheet(w.Widget field) =>
    BottomSheet(open: true, onClose: () {}, title: 'Rename', child: field);

w.Widget _dialog(w.Widget field) =>
    Dialog(open: true, onClose: () {}, title: 'Rename', child: field);

/// A sheet opened from a sheet, as a Combobox in a touch Popover is: what is typed takes a frame
/// for each of the two to reach the field.
w.Widget _nested(w.Widget field) => BottomSheet(
  open: true,
  onClose: () {},
  title: 'Outer',
  child: BottomSheet(open: true, onClose: () {}, title: 'Inner', child: field),
);

w.TextEditingController _controller(WidgetTester tester) =>
    tester.widget<w.EditableText>(find.byType(w.EditableText)).controller;

String _state(WidgetTester tester) {
  final value = _controller(tester).value;
  return '${value.text}@${value.selection.baseOffset}';
}

/// What the keyboard does for a key: the whole text with the caret where it now is.
Future<void> _key(
  WidgetTester tester,
  String text,
  int caret, {
  TextRange composing = TextRange.empty,
}) async {
  tester.testTextInput.updateEditingValue(
    TextEditingValue(
      text: text,
      selection: TextSelection.collapsed(offset: caret),
      composing: composing,
    ),
  );
  await tester.idle();
}

void main() {
  for (final (name, panel) in [
    ('a sheet', _sheet),
    ('a dialog', _dialog),
    ('a sheet opened from a sheet', _nested),
  ]) {
    group('a field in $name, whose text the owner of the panel keeps,', () {
      testWidgets('keeps the caret after each character typed', (tester) async {
        await tester.pumpWidget(_owned(panel));
        await tester.pumpAndSettle();
        const word = 'aus';
        for (var i = 1; i <= word.length; i++) {
          await _key(tester, word.substring(0, i), i);
          // Every frame on the way counts: the text must not go back for one of them either.
          for (var frame = 0; frame < 4; frame++) {
            await tester.pump();
            expect(_state(tester), '${word.substring(0, i)}@$i');
          }
        }
      });

      testWidgets('keeps the caret where a character went into the middle', (
        tester,
      ) async {
        await tester.pumpWidget(_owned(panel, initial: 'ausin'));
        await tester.pumpAndSettle();
        await _key(tester, 'austin', 4);
        for (var frame = 0; frame < 4; frame++) {
          await tester.pump();
          expect(_state(tester), 'austin@4');
        }
      });

      testWidgets('keeps the caret of a key that comes before the one before '
          'it is shown', (tester) async {
        await tester.pumpWidget(_owned(panel));
        await tester.pumpAndSettle();
        await _key(tester, 'a', 1);
        await tester.pump();
        await _key(tester, 'ab', 2);
        expect(_state(tester), 'ab@2');
        await tester.pump();
        expect(_state(tester), 'ab@2');
        await _key(tester, 'abc', 3);
        for (var frame = 0; frame < 4; frame++) {
          await tester.pump();
          expect(_state(tester), 'abc@3');
        }
      });

      testWidgets('keeps the range the keyboard is composing', (tester) async {
        await tester.pumpWidget(_owned(panel));
        await tester.pumpAndSettle();
        const composing = TextRange(start: 0, end: 1);
        await _key(tester, 'ㅎ', 1, composing: composing);
        await tester.pump();
        await _key(tester, '하', 1, composing: composing);
        for (var frame = 0; frame < 4; frame++) {
          await tester.pump();
          expect(_state(tester), '하@1');
          expect(_controller(tester).value.composing, composing);
        }
      });

      testWidgets('shows what the owner makes of an edit', (tester) async {
        await tester.pumpWidget(
          _owned(panel, accept: (text) => text.toUpperCase()),
        );
        await tester.pumpAndSettle();
        await _key(tester, 'a', 1);
        await tester.pumpAndSettle();
        expect(_state(tester), 'A@1');
        await _key(tester, 'Ab', 2);
        await tester.pumpAndSettle();
        expect(_state(tester), 'AB@2');
      });

      testWidgets('puts back the text of an owner that builds again without '
          'the edit', (tester) async {
        await tester.pumpWidget(
          _owned(
            panel,
            initial: '12',
            accept: (text) => text.replaceAll(RegExp(r'\D'), ''),
          ),
        );
        await tester.pumpAndSettle();
        await _key(tester, '12x', 3);
        await tester.pumpAndSettle();
        expect(_state(tester), '12@2');
      });

      testWidgets('puts back the text of an owner that does not build again', (
        tester,
      ) async {
        final heard = <String>[];
        await tester.pumpWidget(
          _owned(panel, initial: '12', accept: (_) => null, heard: heard),
        );
        await tester.pumpAndSettle();
        await _key(tester, '123', 3);
        await tester.pumpAndSettle();
        expect(heard, ['123']);
        expect(_state(tester), '12@2');
      });
    });
  }

  testWidgets('a field on the page puts back a rejected edit in the frame '
      'after it', (tester) async {
    await tester.pumpWidget(
      _owned((field) => field, initial: '12', accept: (_) => null),
    );
    await tester.pump();
    await _key(tester, '123', 3);
    await tester.pump();
    expect(_state(tester), '12@2');
  });

  group('the search field of a combobox in its sheet', () {
    const cities = [
      SelectOption(value: 'aus', label: 'Austin'),
      SelectOption(value: 'bos', label: 'Boston'),
      SelectOption(value: 'hou', label: 'Houston'),
    ];
    w.Widget combobox({bool inPopover = false}) {
      const field = Combobox<String>(
        label: 'City',
        placeholder: 'Pick a city',
        options: cities,
        onChanged: _ignore,
      );
      return _host(
        inPopover
            ? Popover(
                title: 'Where',
                open: true,
                onOpenChanged: (_) {},
                trigger: (show) => const w.SizedBox.shrink(),
                child: field,
              )
            : field,
      );
    }

    Future<void> open(WidgetTester tester) async {
      await tester.pumpAndSettle();
      await tester.tap(find.text('Pick a city'));
      await tester.pumpAndSettle();
      expect(find.byType(w.EditableText), findsOneWidget);
    }

    for (final inPopover in [false, true]) {
      final where = inPopover ? ' in a popover' : '';
      testWidgets('keeps the caret at the end as each character narrows the '
          'list$where', (tester) async {
        await tester.pumpWidget(combobox(inPopover: inPopover));
        await open(tester);
        const word = 'ust';
        for (var i = 1; i <= word.length; i++) {
          await _key(tester, word.substring(0, i), i);
          for (var frame = 0; frame < 4; frame++) {
            await tester.pump();
            expect(_state(tester), '${word.substring(0, i)}@$i');
          }
        }
        await tester.pumpAndSettle();
        expect(find.text('Austin'), findsOneWidget);
        expect(find.text('Houston'), findsOneWidget);
        expect(find.text('Boston'), findsNothing);
      });

      testWidgets('keeps the caret where a character went into the '
          'middle$where', (tester) async {
        await tester.pumpWidget(combobox(inPopover: inPopover));
        await open(tester);
        await _key(tester, 'bon', 3);
        await tester.pumpAndSettle();
        expect(find.text('Boston'), findsNothing);
        await _key(tester, 'bosn', 3);
        for (var frame = 0; frame < 4; frame++) {
          await tester.pump();
          expect(_state(tester), 'bosn@3');
        }
        await _key(tester, 'bostn', 4);
        await tester.pumpAndSettle();
        expect(_state(tester), 'bostn@4');
        await _key(tester, 'bosn', 3);
        await _key(tester, 'bos', 3);
        await tester.pumpAndSettle();
        expect(_state(tester), 'bos@3');
        expect(find.text('Boston'), findsOneWidget);
        expect(find.text('Austin'), findsNothing);
      });
    }
  });
}

void _ignore(Object? _) {}
