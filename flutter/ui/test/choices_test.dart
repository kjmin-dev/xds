// The choice fields: options that are grouped or cannot be chosen, the control that takes a choice
// away, and a search the app does itself.
import 'package:acme_ui/acme_ui.dart';
import 'package:acme_ui/src/fields.dart' show FieldBox;
import 'package:acme_ui/src/menus.dart' show listedOptions;
import 'package:flutter/gestures.dart' show PointerDeviceKind;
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
    child: w.Column(
      children: [
        w.SizedBox(width: 320, child: child),
        const w.Spacer(),
        const w.Text('Elsewhere'),
      ],
    ),
  ),
);

// Given out of order: the options of a group are listed together, where its first one is.
const _places = [
  SelectOption(value: 'anywhere', label: 'Anywhere'),
  SelectOption(value: 'seoul', label: 'Seoul', group: 'Asia'),
  SelectOption(value: 'berlin', label: 'Berlin', group: 'Europe'),
  SelectOption(value: 'osaka', label: 'Osaka', group: 'Asia', disabled: true),
  SelectOption(value: 'busan', label: 'Busan', group: 'Asia'),
];

const _topics = [
  SelectOption(value: 'bug', label: 'Bug'),
  SelectOption(value: 'cafe', label: 'Café'),
  SelectOption(value: 'bugle', label: 'Bugle'),
];

/// What a list shows from top to bottom, of [texts].
List<String> _inOrder(WidgetTester tester, Iterable<String> texts) {
  final tops = {
    for (final text in texts)
      if (find.text(text).evaluate().isNotEmpty)
        text: tester.getTopLeft(find.text(text).last).dy,
  };
  return tops.keys.toList()..sort((a, b) => tops[a]!.compareTo(tops[b]!));
}

Future<void> _type(WidgetTester tester, String text) async {
  await tester.enterText(find.byType(w.EditableText).last, text);
  await tester.pumpAndSettle();
}

Future<void> _enter(WidgetTester tester) async {
  await tester.testTextInput.receiveAction(TextInputAction.done);
  await tester.pumpAndSettle();
}

Future<void> _key(WidgetTester tester, LogicalKeyboardKey key) async {
  await tester.sendKeyEvent(key);
  await tester.pumpAndSettle();
}

Future<void> _press(WidgetTester tester, Finder target, Input input) async {
  final gesture = await tester.startGesture(
    tester.getCenter(target),
    kind: input == Input.pointer
        ? PointerDeviceKind.mouse
        : PointerDeviceKind.touch,
  );
  await tester.pump(const Duration(milliseconds: 50));
  await gesture.up();
  await tester.pumpAndSettle();
}

/// Keeps a value as an app does, and builds its field from it.
class _Kept<V> extends w.StatefulWidget {
  const _Kept(this.start, this.field);
  final V? start;
  final w.Widget Function(V? value, w.ValueChanged<V?> set) field;
  @override
  w.State<_Kept<V>> createState() => _KeptState<V>();
}

class _KeptState<V> extends w.State<_Kept<V>> {
  late V? value = widget.start;
  @override
  w.Widget build(w.BuildContext context) =>
      widget.field(value, (next) => setState(() => value = next));
}

/// The control in the field "Plan" that takes its choice away.
Finder get _clear => find.bySemanticsLabel('Clear Plan');

void main() {
  test('a group is listed where its first option is', () {
    expect(
      [for (final option in listedOptions(_places)) option.value],
      ['anywhere', 'seoul', 'osaka', 'busan', 'berlin'],
    );
    final plain = _places.sublist(0, 1);
    expect(listedOptions(plain), same(plain));
  });

  for (final input in Input.values) {
    // behavior: Select.groupsOptions
    testWidgets(
      'a select lists the options of a group together, under a header '
      'with its name (${input.name})',
      (tester) async {
        final semantics = tester.ensureSemantics();
        await tester.pumpWidget(
          _host(
            Select<String>(
              label: 'Place',
              options: _places,
              onChanged: (_) {},
              defaultOpen: true,
            ),
            input: input,
          ),
        );
        await tester.pumpAndSettle();
        expect(
          _inOrder(tester, [
            'Europe',
            'Asia',
            for (final option in _places) option.label,
          ]),
          ['Anywhere', 'Asia', 'Seoul', 'Osaka', 'Busan', 'Europe', 'Berlin'],
        );
        for (final name in ['Asia', 'Europe']) {
          expect(
            tester.getSemantics(find.text(name)),
            isSemantics(label: name, isHeader: true),
          );
        }
        semantics.dispose();
      },
    );

    // behavior: Combobox.groupsOptions
    testWidgets('a combobox keeps the groups as typing narrows them '
        '(${input.name})', (tester) async {
      await tester.pumpWidget(
        _host(
          Combobox<String>(
            label: 'Office',
            options: _places,
            onChanged: (_) {},
            defaultOpen: true,
          ),
          input: input,
        ),
      );
      await tester.pumpAndSettle();
      await _type(tester, 'b');
      expect(
        _inOrder(tester, [
          'Asia',
          'Europe',
          for (final option in _places) option.label,
        ]),
        ['Europe', 'Berlin', 'Asia', 'Busan'],
      );
    });

    // behavior: Combobox.skipsDisabledOptions
    testWidgets('Enter takes the first match that can be chosen '
        '(${input.name})', (tester) async {
      final chosen = <String>[];
      await tester.pumpWidget(
        _host(
          Combobox<String>(
            label: 'Office',
            options: _places,
            onChanged: chosen.add,
            defaultOpen: true,
          ),
          input: input,
        ),
      );
      await tester.pumpAndSettle();
      await _type(tester, 'osa');
      await _press(tester, find.text('Osaka'), input);
      expect(find.text('Osaka'), findsOneWidget, reason: 'it stays open');
      expect(chosen, isEmpty);
      await _type(tester, 'sa');
      expect(_inOrder(tester, ['Busan', 'Osaka']), ['Osaka', 'Busan']);
      await _enter(tester);
      expect(chosen, ['busan']);
    });
  }

  // behavior: Select.skipsDisabledOptions
  testWidgets('a disabled option of a select is said to be so, passed over by '
      'the keys, and not chosen by a press', (tester) async {
    final semantics = tester.ensureSemantics();
    String? chosen;
    await tester.pumpWidget(
      _host(
        Select<String>(
          label: 'Place',
          options: _places,
          value: 'seoul',
          onChanged: (value) => chosen = value,
          defaultOpen: true,
        ),
        input: Input.pointer,
      ),
    );
    await tester.pumpAndSettle();
    expect(
      tester.getSemantics(find.text('Osaka')),
      isSemantics(label: 'Osaka', hasEnabledState: true, isEnabled: false),
    );
    await _press(tester, find.text('Osaka'), Input.pointer);
    expect(chosen, isNull);
    expect(find.text('Osaka'), findsOneWidget);
    await _key(tester, LogicalKeyboardKey.arrowDown);
    await _key(tester, LogicalKeyboardKey.enter);
    expect(chosen, 'busan');
    semantics.dispose();
  });

  testWidgets('the keys of a combobox pass over a disabled option', (
    tester,
  ) async {
    String? chosen;
    await tester.pumpWidget(
      _host(
        Combobox<String>(
          label: 'Office',
          options: _places,
          onChanged: (value) => chosen = value,
        ),
        input: Input.pointer,
      ),
    );
    await _type(tester, 'a');
    expect(_inOrder(tester, ['Anywhere', 'Osaka', 'Busan']), [
      'Anywhere',
      'Osaka',
      'Busan',
    ]);
    await _key(tester, LogicalKeyboardKey.arrowDown);
    await _enter(tester);
    expect(chosen, 'busan');
  });

  // behavior: RadioGroup.skipsDisabledOptions
  testWidgets('a disabled radio is said to be so, passed over by the keys, and '
      'not chosen by a press', (tester) async {
    final semantics = tester.ensureSemantics();
    final chosen = <String>[];
    await tester.pumpWidget(
      _host(
        _Kept<String>(
          'seoul',
          (value, set) => RadioGroup<String>(
            label: 'Destination',
            options: const [
              ChoiceOption('seoul', 'Seoul'),
              ChoiceOption('osaka', 'Osaka', disabled: true),
              ChoiceOption('busan', 'Busan'),
            ],
            value: value,
            onChanged: (next) {
              chosen.add(next);
              set(next);
            },
          ),
        ),
      ),
    );
    expect(
      tester.getSemantics(find.text('Osaka')),
      isSemantics(hasEnabledState: true, isEnabled: false),
    );
    await tester.tap(find.text('Osaka'));
    await tester.pumpAndSettle();
    expect(chosen, isEmpty);
    await _key(tester, LogicalKeyboardKey.tab);
    await _key(tester, LogicalKeyboardKey.arrowDown);
    expect(chosen, ['busan']);
    semantics.dispose();
  });

  final fields =
      <
        String,
        w.Widget Function(bool disabled, bool empty, w.VoidCallback onClear)
      >{
        // behavior: Select.clears
        'Select': (disabled, empty, onClear) => _Kept<String>(
          empty ? null : 'seoul',
          (value, set) => Select<String>(
            label: 'Plan',
            options: _places,
            value: value,
            onChanged: set,
            disabled: disabled,
            clearable: true,
            onClear: () {
              onClear();
              set(null);
            },
          ),
        ),
        // behavior: Combobox.clears
        'Combobox': (disabled, empty, onClear) => _Kept<String>(
          empty ? null : 'seoul',
          (value, set) => Combobox<String>(
            label: 'Plan',
            options: _places,
            value: value,
            onChanged: set,
            disabled: disabled,
            clearable: true,
            onClear: () {
              onClear();
              set(null);
            },
          ),
        ),
        // behavior: DatePicker.clears
        'DatePicker': (disabled, empty, onClear) => _Kept<DateTime>(
          empty ? null : DateTime(2026, 3, 10),
          (value, set) => DatePicker(
            label: 'Plan',
            value: value,
            onChanged: set,
            disabled: disabled,
            clearable: true,
            onClear: () {
              onClear();
              set(null);
            },
          ),
        ),
        // behavior: DateRangePicker.clears
        'DateRangePicker': (disabled, empty, onClear) => _Kept<DateRange>(
          empty
              ? null
              : DateRange(
                  start: DateTime(2026, 3, 10),
                  end: DateTime(2026, 3, 12),
                ),
          (value, set) => DateRangePicker(
            label: 'Plan',
            value: value,
            onChanged: set,
            disabled: disabled,
            clearable: true,
            onClear: () {
              onClear();
              set(null);
            },
          ),
        ),
        // behavior: TimePicker.clears
        'TimePicker': (disabled, empty, onClear) => _Kept<String>(
          empty ? null : '09:30',
          (value, set) => TimePicker(
            label: 'Plan',
            value: value,
            onChanged: set,
            disabled: disabled,
            clearable: true,
            onClear: () {
              onClear();
              set(null);
            },
          ),
        ),
      };

  for (final MapEntry(key: name, value: field) in fields.entries) {
    for (final input in Input.values) {
      testWidgets('the control of a $name takes the choice away, goes with it, '
          'and leaves the focus in the field (${input.name})', (tester) async {
        final semantics = tester.ensureSemantics();
        var cleared = 0;
        await tester.pumpWidget(
          _host(field(false, false, () => cleared++), input: input),
        );
        await tester.pumpAndSettle();
        expect(_clear, findsOneWidget);
        final theme = AcmeTheme.of(tester.element(_clear));
        expect(
          tester.getSize(_clear).shortestSide,
          greaterThanOrEqualTo(theme.sizes.targetMin),
        );
        await _press(tester, _clear, input);
        expect(cleared, 1);
        expect(_clear, findsNothing);
        // Only the choice goes: the field did not open.
        expect(
          find.byType(BottomSheet).evaluate().where((sheet) {
            return (sheet.widget as BottomSheet).open;
          }),
          isEmpty,
        );
        expect(find.text('Anywhere'), findsNothing);
        final focused = w.FocusManager.instance.primaryFocus?.context;
        expect(focused?.findAncestorWidgetOfExactType<w.Column>(), isNotNull);
        expect(
          tester.getRect(find.byWidget(focused!.widget)).center.dy,
          lessThan(100),
        );
        expect(tester.takeException(), isNull);
        semantics.dispose();
      });
    }

    testWidgets('a $name without a choice, or disabled, has no such control', (
      tester,
    ) async {
      final semantics = tester.ensureSemantics();
      for (final (disabled, empty) in [(true, false), (false, true)]) {
        await tester.pumpWidget(
          _host(
            w.KeyedSubtree(
              key: w.UniqueKey(),
              child: field(disabled, empty, () {}),
            ),
          ),
        );
        await tester.pumpAndSettle();
        expect(_clear, findsNothing);
      }
      semantics.dispose();
    });
  }

  for (final input in Input.values) {
    testWidgets('a field of several reports none, and then that it was cleared '
        '(${input.name})', (tester) async {
      final semantics = tester.ensureSemantics();
      final told = <Object>[];
      for (final field in [
        Select<String>.multiple(
          label: 'Plan',
          options: _places,
          values: const {'seoul', 'busan'},
          onValuesChanged: told.add,
          clearable: true,
          onClear: () => told.add('cleared'),
        ),
        Combobox<String>.multiple(
          label: 'Plan',
          options: _places,
          values: const {'seoul', 'busan'},
          onValuesChanged: told.add,
          clearable: true,
          onClear: () => told.add('cleared'),
        ),
      ]) {
        told.clear();
        await tester.pumpWidget(_host(field, input: input));
        await tester.pumpAndSettle();
        await _press(tester, _clear, input);
        expect(told, [<String>{}, 'cleared']);
      }
      semantics.dispose();
    });
  }

  testWidgets('clearing a select whose list is open closes the list', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    await tester.pumpWidget(
      _host(fields['Select']!(false, false, () {}), input: Input.pointer),
    );
    await _press(tester, find.text('Seoul'), Input.pointer);
    expect(find.text('Berlin'), findsOneWidget);
    await _press(tester, _clear, Input.pointer);
    expect(find.text('Berlin'), findsNothing);
    expect(_clear, findsNothing);
    semantics.dispose();
  });

  const people = [
    SelectOption(value: 'ada', label: 'Ada Lovelace'),
    SelectOption(value: 'adele', label: 'Adele Goldberg'),
    SelectOption(value: 'alan', label: 'Alan Turing'),
    SelectOption(value: 'grace', label: 'Grace Hopper'),
  ];

  for (final input in Input.values) {
    // behavior: Combobox.createsOption
    testWidgets('what is typed and names no option is made one by a press or '
        'Enter (${input.name})', (tester) async {
      final made = <String>[], chosen = <String>[];
      await tester.pumpWidget(
        _host(
          Combobox<String>(
            label: 'Label',
            options: _topics,
            value: 'cafe',
            onChanged: chosen.add,
            onCreate: made.add,
          ),
          input: input,
        ),
      );
      Future<void> search(String text) async {
        if (input == Input.touch) {
          await _press(tester, find.byType(FieldBox).first, input);
        }
        await _type(tester, text);
      }

      await search('bug');
      expect(find.text('Bugle'), findsOneWidget);
      expect(find.textContaining('Create'), findsNothing);
      await _type(tester, ' CAFE ');
      expect(find.textContaining('Create'), findsNothing);
      await _type(tester, ' bu ');
      expect(_inOrder(tester, ['Create "bu"', 'Bugle', 'Bug']), [
        'Bug',
        'Bugle',
        'Create "bu"',
      ]);
      await _press(tester, find.text('Create "bu"'), input);
      expect(made, ['bu']);
      // It chose nothing by itself, and the list went.
      expect(chosen, isEmpty);
      expect(find.text('Bugle'), findsNothing);
      expect(find.text('Café'), findsOneWidget);

      // With nothing else to choose, Enter creates it. Otherwise it is the last to reach.
      await search('Chore');
      expect(find.text('Create "Chore"'), findsOneWidget);
      await _enter(tester);
      expect(made, ['bu', 'Chore']);
      if (input == Input.touch) return;
      await search('bu');
      await _enter(tester);
      expect(chosen, ['bug']);
      await search('bu');
      await _key(tester, LogicalKeyboardKey.arrowUp);
      await _enter(tester);
      expect(made, ['bu', 'Chore', 'bu']);
      expect(chosen, ['bug']);
    });

    testWidgets('a combobox of several stays open on every option once one is '
        'made (${input.name})', (tester) async {
      final semantics = tester.ensureSemantics();
      var options = _topics, values = {'bug'};
      final told = <String>[];
      await tester.pumpWidget(
        _host(
          w.StatefulBuilder(
            builder: (_, setState) => Combobox<String>.multiple(
              label: 'Labels',
              options: options,
              values: values,
              onValuesChanged: (next) => setState(() => values = next),
              onQueryChanged: told.add,
              onCreate: (name) => setState(() {
                options = [...options, SelectOption(value: name, label: name)];
                values = {...values, name};
              }),
            ),
          ),
          input: input,
        ),
      );
      if (input == Input.touch) {
        await _press(tester, find.byType(FieldBox).first, input);
      }
      await _type(tester, 'Go ');
      // No box to check, as the options have.
      expect(
        tester.getSemantics(find.bySemanticsLabel('Create "Go"')),
        isSemantics(hasCheckedState: false, hasTapAction: true),
      );
      await _press(tester, find.text('Create "Go"'), input);
      expect(values, {'bug', 'Go'});
      expect(told, ['Go ', '']);
      expect(
        tester
            .widget<w.EditableText>(find.byType(w.EditableText).last)
            .controller
            .text,
        '',
      );
      expect(_inOrder(tester, ['Go', 'Bugle', 'Café', 'Bug']), [
        'Bug',
        'Café',
        'Bugle',
        'Go',
      ]);
      semantics.dispose();
    });

    testWidgets('an app that searches offers to create once its options are '
        'there (${input.name})', (tester) async {
      Future<void> show({required bool loading}) => tester.pumpWidget(
        _host(
          Combobox<String>(
            label: 'Owner',
            options: people.sublist(0, 2),
            onChanged: (_) {},
            filter: false,
            loading: loading,
            onCreate: (_) {},
          ),
          input: input,
        ),
      );
      await show(loading: true);
      if (input == Input.touch) {
        await _press(tester, find.byType(FieldBox), input);
      }
      await _type(tester, 'Grace');
      expect(find.text('Ada Lovelace'), findsOneWidget);
      expect(find.textContaining('Create'), findsNothing);
      await show(loading: false);
      await tester.pumpAndSettle();
      expect(find.text('Create "Grace"'), findsOneWidget);
    });

    // behavior: Combobox.leavesTheSearchToTheApp
    testWidgets('a combobox whose app searches lists its answer, says that it '
        'waits, and keeps the choice (${input.name})', (tester) async {
      final told = <String>[];
      var typed = '';
      String? owner;
      List<SelectOption<String>>? answer;
      late w.StateSetter update;
      await tester.pumpWidget(
        _host(
          w.StatefulBuilder(
            builder: (_, setState) {
              update = setState;
              return Combobox<String>(
                label: 'Owner',
                options: typed.isEmpty
                    ? people.sublist(2, 3)
                    : answer ?? const [],
                value: owner,
                onChanged: (value) => setState(() => owner = value),
                filter: false,
                loading: typed.isNotEmpty && answer == null,
                onQueryChanged: (query) {
                  told.add(query);
                  setState(() => typed = query);
                },
              );
            },
          ),
          input: input,
        ),
      );
      if (input == Input.touch) {
        await _press(tester, find.byType(FieldBox), input);
      }
      await _type(tester, 'math');
      expect(find.text('Loading'), findsOneWidget);
      update(() => answer = const []);
      await tester.pumpAndSettle();
      expect(find.text('Loading'), findsNothing);
      expect(find.text('No matches'), findsOneWidget);
      // Neither holds what is typed: the app may search more than their names. The first that
      // can be chosen is the one that Enter chooses, though it came later.
      update(
        () => answer = const [
          SelectOption(value: 'x', label: 'Left', disabled: true),
          SelectOption(value: 'ada', label: 'Ada Lovelace'),
          SelectOption(value: 'adele', label: 'Adele Goldberg'),
        ],
      );
      await tester.pumpAndSettle();
      expect(find.text('Adele Goldberg'), findsOneWidget);
      expect(told, ['math']);
      await _enter(tester);
      expect(owner, 'ada');
      // Closed, nothing is typed: the app lists one other person, and the field keeps its name.
      expect(told, ['math', '']);
      expect(find.text('Adele Goldberg'), findsNothing);
      expect(find.text('Ada Lovelace'), findsOneWidget);
    });

    testWidgets('the chosen ones of a combobox whose app searches stay, in the '
        'order they were chosen (${input.name})', (tester) async {
      final semantics = tester.ensureSemantics();
      var typed = '';
      var team = <String>{};
      await tester.pumpWidget(
        _host(
          w.StatefulBuilder(
            builder: (_, setState) => Combobox<String>.multiple(
              label: 'Team',
              options: [
                for (final person in people)
                  if (typed.isNotEmpty && person.value.startsWith(typed))
                    person,
              ],
              values: team,
              onValuesChanged: (values) => setState(() => team = values),
              filter: false,
              onQueryChanged: (query) => setState(() => typed = query),
            ),
          ),
          input: input,
        ),
      );
      if (input == Input.touch) {
        await _press(tester, find.byType(FieldBox), input);
      }
      for (final (text, name) in [
        ('gr', 'Grace Hopper'),
        ('ada', 'Ada Lovelace'),
        ('al', 'Alan Turing'),
      ]) {
        await _type(tester, text);
        await _press(tester, find.text(name).last, input);
      }
      expect(team.toList(), ['grace', 'ada', 'alan']);
      await _key(tester, LogicalKeyboardKey.escape);
      expect(typed, '');
      await _press(tester, find.bySemanticsLabel('Remove Ada Lovelace'), input);
      expect(team.toList(), ['grace', 'alan']);
      expect(find.text('Grace Hopper'), findsOneWidget);
      semantics.dispose();
    });

    testWidgets('a combobox tells that nothing is typed as it is disabled '
        '(${input.name})', (tester) async {
      final told = <String>[];
      w.Widget combobox({required bool disabled}) => _host(
        Combobox<String>(
          label: 'Owner',
          options: people,
          onChanged: (_) {},
          disabled: disabled,
          onQueryChanged: told.add,
          defaultOpen: true,
        ),
        input: input,
      );
      await tester.pumpWidget(combobox(disabled: false));
      await tester.pumpAndSettle();
      expect(told, isEmpty);
      await _type(tester, 'gr');
      await tester.pumpWidget(combobox(disabled: true));
      await tester.pumpAndSettle();
      expect(told, ['gr', '']);
    });
  }

  testWidgets('after Escape the list opens on every option again, and Enter '
      'in the closed one chooses nothing', (tester) async {
    final told = <String>[], chosen = <String>[];
    await tester.pumpWidget(
      _host(
        Combobox<String>(
          label: 'Owner',
          options: people,
          onChanged: chosen.add,
          onQueryChanged: told.add,
        ),
        input: Input.pointer,
      ),
    );
    await _type(tester, 'gr');
    await _key(tester, LogicalKeyboardKey.escape);
    expect(told, ['gr', '']);
    await _enter(tester);
    expect(chosen, isEmpty);
    await _key(tester, LogicalKeyboardKey.arrowDown);
    expect(find.text('Alan Turing'), findsOneWidget);
  });
}
