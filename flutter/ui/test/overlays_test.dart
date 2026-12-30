import 'package:flutter/gestures.dart' show kSecondaryButton;
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' as w;
import 'package:flutter_test/flutter_test.dart';
import 'package:acme_ui/src/calendars.dart';
import 'package:acme_ui/src/button.dart';
import 'package:acme_ui/src/diacritics.dart';
import 'package:acme_ui/src/glass.dart';
import 'package:acme_ui/src/menus.dart';
import 'package:acme_ui/src/modals.dart';
import 'package:acme_ui/src/navigation.dart';
import 'package:acme_ui/src/popover.dart';
import 'package:acme_ui/src/theme.dart';
import 'package:acme_ui/src/toast_queue.dart';
import 'package:acme_ui/tokens.dart';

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

Finder _day(String iso) => find.byKey(w.ValueKey(iso));

void main() {
  testWidgets(
    'TalkBack can focus and activate the range sheet Done control by itself',
    (tester) async {
      var value = DateRange(
        start: DateTime(2026, 3, 17),
        end: DateTime(2026, 3, 20),
      );
      await tester.pumpWidget(
        _host(
          w.StatefulBuilder(
            builder: (context, update) => DateRangePicker(
              label: 'Stay',
              value: value,
              onChanged: (next) => update(() => value = next),
              min: DateTime(2026, 3, 1),
              max: DateTime(2026, 4, 20),
              defaultOpen: true,
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      final done = find.semantics.byLabel(RegExp(r'^Done$'));
      expect(done, findsOne);
      expect(
        done.evaluate().single.rect.height,
        lessThanOrEqualTo(defaultTheme.touch.controlMd),
      );
      tester.semantics.tap(done);
      await tester.pumpAndSettle();
      expect(done, findsNothing);
    },
  );
  testWidgets('dialog actions retain individual semantic names and bounds', (
    tester,
  ) async {
    var open = true, deleted = false;
    await tester.pumpWidget(
      _host(
        w.StatefulBuilder(
          builder: (context, update) => Dialog(
            open: open,
            title: 'Delete report',
            description: 'This removes the report.',
            onClose: () => update(() => open = false),
            actions: [
              Button(
                label: 'Cancel',
                onPressed: () => update(() => open = false),
              ),
              Button(
                label: 'Delete',
                onPressed: () => update(() {
                  deleted = true;
                  open = false;
                }),
              ),
            ],
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    final cancel = find.semantics.byLabel(RegExp(r'^Cancel$')),
        action = find.semantics.byLabel(RegExp(r'^Delete$'));
    expect(cancel, findsOne);
    expect(action, findsOne);
    expect(
      action.evaluate().single.rect.height,
      lessThanOrEqualTo(defaultTheme.touch.controlMd),
    );
    tester.semantics.tap(action);
    await tester.pumpAndSettle();
    expect(deleted, isTrue);
  });
  testWidgets(
    'only the glass sheet reads the backdrop above covered navigation',
    (tester) async {
      var open = false, surface = Surface.glass;
      await tester.pumpWidget(
        _host(
          GlassTestSettings(
            allowed: true,
            child: GlassScene(
              child: w.StatefulBuilder(
                builder: (context, update) => w.Stack(
                  children: [
                    const w.Align(
                      alignment: w.Alignment.topCenter,
                      child: TopBar(
                        title: 'Collections',
                        surface: Surface.glass,
                      ),
                    ),
                    const w.Align(
                      alignment: w.Alignment.bottomCenter,
                      child: _PreviewTab(),
                    ),
                    w.Center(
                      child: w.Column(
                        mainAxisSize: w.MainAxisSize.min,
                        children: [
                          for (final material in Surface.values)
                            w.GestureDetector(
                              onTap: () => update(() {
                                open = true;
                                surface = material;
                              }),
                              child: w.Text('Open ${material.name}'),
                            ),
                        ],
                      ),
                    ),
                    BottomSheet(
                      open: open,
                      surface: surface,
                      title: 'Details',
                      child: const w.Text('Items'),
                      onClose: () => update(() => open = false),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      );
      Finder filters(bool sheet) => find.descendant(
        of: find.byWidgetPredicate((w) => w is GlassPanel && w.sheet == sheet),
        matching: find.byType(w.BackdropFilter),
      );
      await tester.pumpAndSettle();
      expect(filters(false), findsNWidgets(2));
      await tester.tap(find.text('Open glass'));
      await tester.pumpAndSettle();
      expect(filters(false), findsNothing);
      expect(filters(true), findsOneWidget);
      expect(find.text('Collections'), findsOneWidget);
      await tester.binding.handlePopRoute();
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 60));
      expect(filters(true), findsOneWidget);
      expect(filters(false), findsNothing);
      await tester.pumpAndSettle();
      expect(filters(false), findsNWidgets(2));
      expect(filters(true), findsNothing);
      await tester.tap(find.text('Open solid'));
      await tester.pumpAndSettle();
      expect(filters(false), findsNWidgets(2));
      expect(filters(true), findsNothing);
    },
  );
  testWidgets('tab bar exposes only named tabs beside other controls', (
    tester,
  ) async {
    String current = 'home';
    await tester.pumpWidget(
      _host(
        w.StatefulBuilder(
          builder: (context, refresh) => w.Column(
            children: [
              const w.Text('Other content'),
              TabBar(
                items: const [
                  TabBarItem(
                    value: 'home',
                    label: 'Home',
                    icon: IconName.house,
                  ),
                  TabBarItem(
                    value: 'search',
                    label: 'Search',
                    icon: IconName.search,
                  ),
                ],
                value: current,
                onChanged: (next) => refresh(() => current = next),
              ),
            ],
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.bySemanticsLabel('Search'));
    await tester.pumpAndSettle();
    expect(current, 'search');
    expect(tester.takeException(), isNull);
  });
  testWidgets(
    'a bounded date field opens on its value and closes after choosing',
    (tester) async {
      DateTime? chosen;
      await tester.pumpWidget(
        _host(
          DatePicker(
            label: 'Due',
            value: DateTime(2028, 2, 15),
            min: DateTime(2028, 2, 1),
            max: DateTime(2028, 3, 2),
            onChanged: (day) => chosen = day,
          ),
        ),
      );
      await tester.tap(find.text('Feb 15, 2028'));
      await tester.pumpAndSettle();
      expect(find.text('February 2028'), findsOneWidget);
      final next = find.semantics.byLabel(RegExp(r'^Next month$'));
      expect(next, findsOne);
      expect(
        next.evaluate().single.rect.height,
        lessThanOrEqualTo(defaultTheme.touch.targetMin),
      );
      tester.semantics.tap(next);
      await tester.pumpAndSettle();
      await tester.tap(_day('2028-03-03'));
      await tester.pumpAndSettle();
      expect(chosen, isNull);
      await tester.tap(_day('2028-03-02'));
      await tester.pumpAndSettle();
      expect(chosen, DateTime.utc(2028, 3, 2));
      expect(find.text('March 2028'), findsNothing);
    },
  );

  // behavior: DateRangePicker.countsDaysFromTheStart
  // behavior: DateRangePicker.restartsBeforeTheStart
  testWidgets(
    'range restarts, length bounds, commit, discard draft and re-open',
    (tester) async {
      DateRange? chosen;
      var commits = 0;
      await tester.pumpWidget(
        _host(
          w.StatefulBuilder(
            builder: (context, setState) => DateRangePicker(
              label: 'Stay',
              placeholder: 'Choose dates',
              startLabel: 'Check-in',
              endLabel: 'Check-out',
              defaultOpen: true,
              value: chosen,
              min: DateTime(2026, 3, 1),
              max: DateTime(2026, 3, 31),
              minLength: 2,
              maxLength: 4,
              onChanged: (range) => setState(() {
                chosen = range;
                commits++;
              }),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(_day('2026-03-10'));
      await tester.pumpAndSettle();
      await tester.tap(_day('2026-03-09'));
      await tester.pumpAndSettle();
      await tester.tap(_day('2026-03-10'));
      await tester.pumpAndSettle();
      await tester.tap(_day('2026-03-14'));
      await tester.pumpAndSettle();
      expect(commits, 0);
      await tester.tap(_day('2026-03-12'));
      await tester.pumpAndSettle();
      expect(
        chosen,
        DateRange(
          start: DateTime.utc(2026, 3, 9),
          end: DateTime.utc(2026, 3, 12),
        ),
      );
      expect(commits, 1);
      await tester.tap(_day('2026-03-17'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Done'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Mar 9, 2026 – Mar 12, 2026'));
      await tester.pumpAndSettle();
      await tester.tap(_day('2026-03-19'));
      await tester.pumpAndSettle();
      expect(commits, 1);
      await tester.tap(_day('2026-03-21'));
      await tester.pumpAndSettle();
      expect(commits, 2);
    },
  );

  group('a day that is unavailable', () {
    bool isBooked(DateTime day) => day == DateTime.utc(2026, 3, 18);
    Future<void> tap(WidgetTester tester, String day) async {
      await tester.tap(_day(day));
      await tester.pumpAndSettle();
    }

    bool isEnabled(WidgetTester tester, String day) =>
        tester.widget<w.Semantics>(_day(day)).properties.enabled!;
    Future<void> focus(WidgetTester tester, String day) async {
      tester
          .widget<w.FocusableActionDetector>(
            find.descendant(
              of: _day(day),
              matching: find.byType(w.FocusableActionDetector),
            ),
          )
          .focusNode!
          .requestFocus();
      await tester.pump();
    }

    // behavior: Calendar.keepsUnavailableDays
    // behavior: DatePicker.keepsUnavailableDays
    for (final (name, build) in [
      (
        'Calendar',
        (w.ValueChanged<DateTime> choose) => Calendar(
          label: 'Due',
          value: DateTime(2026, 3, 17),
          isDateUnavailable: isBooked,
          onChanged: choose,
        ),
      ),
      (
        'DatePicker',
        (w.ValueChanged<DateTime> choose) => DatePicker(
          label: 'Due',
          defaultOpen: true,
          value: DateTime(2026, 3, 17),
          isDateUnavailable: isBooked,
          onChanged: choose,
        ),
      ),
    ]) {
      testWidgets('is chosen in a $name by neither a press nor a key', (
        tester,
      ) async {
        final chosen = <DateTime>[];
        await tester.pumpWidget(_host(build(chosen.add)));
        await tester.pumpAndSettle();
        expect(isEnabled(tester, '2026-03-18'), isFalse);
        expect(isEnabled(tester, '2026-03-19'), isTrue);
        await tap(tester, '2026-03-18');
        expect(chosen, isEmpty);
        // The keys pass over it, that way or back.
        await focus(tester, '2026-03-19');
        await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
        await tester.pumpAndSettle();
        await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
        await tester.pumpAndSettle();
        await tester.sendKeyEvent(LogicalKeyboardKey.enter);
        await tester.pumpAndSettle();
        expect(chosen, [DateTime.utc(2026, 3, 19)]);
      });
    }

    // behavior: DateRangePicker.keepsUnavailableDays
    testWidgets('is held by no range', (tester) async {
      final chosen = <DateRange>[];
      await tester.pumpWidget(
        _host(
          DateRangePicker(
            label: 'Stay',
            defaultOpen: true,
            min: DateTime(2026, 3, 1),
            max: DateTime(2026, 3, 31),
            isDateUnavailable: isBooked,
            onChanged: chosen.add,
          ),
        ),
      );
      await tester.pumpAndSettle();
      List<bool> enabled(List<int> days) => [
        for (final day in days)
          isEnabled(tester, '2026-03-${'$day'.padLeft(2, '0')}'),
      ];
      expect(enabled([17, 18, 19]), [true, false, true]);
      await tap(tester, '2026-03-18');
      await tap(tester, '2026-03-16');
      expect(enabled([12, 17, 18, 19, 31]), [true, true, false, false, false]);
      await tap(tester, '2026-03-20');
      expect(chosen, isEmpty);
      // Nor do the keys go past it.
      await focus(tester, '2026-03-17');
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      await tester.pumpAndSettle();
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pumpAndSettle();
      expect(chosen, [
        DateRange(
          start: DateTime.utc(2026, 3, 16),
          end: DateTime.utc(2026, 3, 17),
        ),
      ]);
    });
  });

  // behavior: DateRangePicker.opensOnTheStart
  testWidgets('a far date opens without laying out a century of months', (
    tester,
  ) async {
    await tester.pumpWidget(
      _host(
        DateRangePicker(
          label: 'Trip',
          defaultOpen: true,
          value: DateRange(
            start: DateTime.utc(9999, 12, 1),
            end: DateTime.utc(9999, 12, 1),
          ),
          min: DateTime.utc(1),
          max: DateTime.utc(9999, 12, 31),
          onChanged: (_) {},
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(_day('9999-12-01'), findsOneWidget);
    expect(_day('0001-01-01'), findsNothing);
  });

  testWidgets('select changes immediately and ignores disabled options', (
    tester,
  ) async {
    String? chosen;
    await tester.pumpWidget(
      _host(
        Select(
          label: 'Team',
          defaultOpen: true,
          options: const [
            SelectOption(value: 'red', label: 'Red', disabled: true),
            SelectOption(value: 'blue', label: 'Blue'),
          ],
          onChanged: (s) => chosen = s,
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('Red'));
    await tester.pumpAndSettle();
    expect(chosen, isNull);
    await tester.tap(find.text('Blue'));
    await tester.pumpAndSettle();
    expect(chosen, 'blue');
    expect(find.text('Blue'), findsNothing);
  });

  for (final input in Input.values) {
    testWidgets('a select of several keeps its list open and reports the '
        'options in their order (${input.name})', (tester) async {
      var chosen = {'thu', 'mon'};
      await tester.pumpWidget(
        _host(
          w.StatefulBuilder(
            builder: (context, refresh) => Select<String>.multiple(
              label: 'Reminder days',
              defaultOpen: true,
              options: const [
                SelectOption(value: 'mon', label: 'Monday'),
                SelectOption(value: 'tue', label: 'Tuesday'),
                SelectOption(value: 'thu', label: 'Thursday'),
              ],
              values: chosen,
              onValuesChanged: (values) => refresh(() => chosen = values),
            ),
          ),
          input: input,
        ),
      );
      await tester.pumpAndSettle();
      // The field, in the options' order, whatever order the app gave them in.
      expect(find.text('Monday, Thursday'), findsOneWidget);
      await tester.tap(find.text('Tuesday'));
      await tester.pumpAndSettle();
      expect(chosen.toList(), ['mon', 'tue', 'thu']);
      expect(
        find.text('Tuesday'),
        findsOneWidget,
        reason: 'the list stays open',
      );
      await tester.tap(find.text('Monday').last);
      await tester.pumpAndSettle();
      expect(chosen.toList(), ['tue', 'thu']);
      expect(find.text('Tuesday, Thursday'), findsOneWidget);
    });
  }

  test('a combobox offers the options that hold what was typed, those that '
      'start with it first, without case or accents', () {
    final cities = [
      for (final city in ['Seoul', 'São Paulo', 'Busan', 'Lisbon', 'Osaka'])
        SelectOption(value: city, label: city),
    ];
    List<String> labels(String query) => [
      for (final option in matchOptions(cities, query)) option.label,
    ];
    expect(foldText('  São   Paulo '), 'sao paulo');
    expect(foldText('Phở'), 'pho');
    expect(foldText('Đà Nẵng'), 'da nang');
    expect(foldText('Αθήνα'), 'αθηνα');
    expect(foldText('Ёлка'), 'елка');
    expect(foldText('Łódź'), 'lodz');
    expect(foldText('Cafe\u0301'), 'cafe');
    expect(labels(''), labels('   '));
    expect(labels('').length, 5);
    expect(labels('sa'), ['São Paulo', 'Busan', 'Osaka']);
    expect(labels('SAO p'), ['São Paulo']);
    expect(labels('tokyo'), isEmpty);
  });

  for (final input in Input.values) {
    testWidgets('a combobox narrows its options to what was typed and chooses '
        'the first (${input.name})', (tester) async {
      String? chosen = 'lisbon';
      await tester.pumpWidget(
        _host(
          w.StatefulBuilder(
            builder: (context, refresh) => w.SizedBox(
              width: 320,
              child: Combobox<String>(
                label: 'City',
                options: const [
                  SelectOption(value: 'busan', label: 'Busan'),
                  SelectOption(value: 'lisbon', label: 'Lisbon'),
                  SelectOption(value: 'osaka', label: 'Osaka'),
                  SelectOption(value: 'sao-paulo', label: 'São Paulo'),
                ],
                value: chosen,
                onChanged: (value) => refresh(() => chosen = value),
              ),
            ),
          ),
          input: input,
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Lisbon'), findsOneWidget);
      if (input == Input.touch) {
        // The field opens a sheet with a search field that has the focus.
        await tester.tap(find.text('Lisbon'));
        await tester.pumpAndSettle();
      }
      await tester.enterText(find.byType(w.EditableText).last, 'sa');
      await tester.pumpAndSettle();
      expect(find.text('São Paulo'), findsOneWidget);
      expect(find.text('Busan'), findsOneWidget);
      // Only the closed field behind the sheet shows it.
      expect(
        find.text('Lisbon'),
        input == Input.touch ? findsOneWidget : findsNothing,
      );
      await tester.testTextInput.receiveAction(TextInputAction.done);
      await tester.pumpAndSettle();
      expect(chosen, 'sao-paulo');
      // Nothing matches, and the list says so.
      if (input == Input.touch) {
        await tester.tap(find.text('São Paulo'));
        await tester.pumpAndSettle();
      }
      await tester.enterText(find.byType(w.EditableText).last, 'tokyo');
      await tester.pumpAndSettle();
      expect(find.text('No matches'), findsOneWidget);
    });
  }

  testWidgets('drag and system back dismiss the owning sheet once', (
    tester,
  ) async {
    var closes = 0;
    var open = true;
    await tester.pumpWidget(
      _host(
        w.StatefulBuilder(
          builder: (context, setState) => w.Column(
            children: [
              w.GestureDetector(
                onTap: () => setState(() => open = true),
                child: const w.Text('Show'),
              ),
              BottomSheet(
                open: open,
                onClose: () => setState(() {
                  open = false;
                  closes++;
                }),
                title: 'Share',
                child: const w.Text('Sheet content'),
              ),
            ],
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.drag(find.text('Share'), const w.Offset(0, 150));
    await tester.pumpAndSettle();
    expect(closes, 1);
    await tester.tap(find.text('Show'));
    await tester.pumpAndSettle();
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(closes, 2);
  });

  testWidgets(
    'the glass preview follows live native low-power and contrast settings',
    (tester) async {
      const channel = EventChannel('acme.ui/glass');
      late MockStreamHandlerEventSink events;
      int listened = 0, cancelled = 0;
      final messenger = tester.binding.defaultBinaryMessenger;
      messenger.setMockStreamHandler(
        channel,
        MockStreamHandler.inline(
          onListen: (_, sink) {
            events = sink;
            listened++;
            sink.success(true);
          },
          onCancel: (_) {
            cancelled++;
          },
        ),
      );
      await tester.pumpWidget(
        _host(
          const GlassScene(
            child: GlassPreviewOverride(
              blur: true,
              child: TopBar(title: 'Glass', surface: Surface.glass),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(listened, 1);
      expect(find.byType(w.BackdropFilter), findsOneWidget);
      events.success(false);
      await tester.pumpAndSettle();
      expect(find.byType(w.BackdropFilter), findsNothing);
      events.success(true);
      await tester.pumpAndSettle();
      expect(find.byType(w.BackdropFilter), findsOneWidget);
      await tester.pumpWidget(const w.SizedBox.shrink());
      await tester.pump();
      expect(cancelled, 1);
      messenger.setMockStreamHandler(channel, null);
    },
  );
  testWidgets(
    'toast action closes once without taking focus or starting a timeout',
    (tester) async {
      var actions = 0, closes = 0, open = true;
      await tester.pumpWidget(
        _host(
          w.StatefulBuilder(
            builder: (context, refresh) => Toast(
              open: open,
              message: 'Report saved',
              duration: Duration.zero,
              onClose: () => refresh(() {
                open = false;
                closes++;
              }),
              action: ToastAction(
                label: 'Undo',
                onPressed: () {
                  actions++;
                },
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('Undo'));
      await tester.pumpAndSettle();
      expect((actions, closes), (1, 1));
      expect(find.text('Report saved'), findsNothing);
    },
  );
  group('toast queue', () {
    List<QueuedToast> add(List<String> messages) => messages.fold(
      const [],
      (queue, message) => queueToast(
        queue,
        QueuedToast(id: '${queue.length}$message', message: message),
      ),
    );

    test('a toast joins the end, and the same message as the last to wait '
        'takes its place', () {
      expect(add(['Archived', 'Moved']).map((t) => t.message), [
        'Archived',
        'Moved',
      ]);
      final saved = add(['Saved', 'Saved', 'Saved', 'Saved']);
      expect(saved.map((t) => t.id), ['0Saved', '2Saved']);
    });

    test('no more than a few wait, and the oldest makes way', () {
      final toasts = add(['One', 'Two', 'Three', 'Four', 'Five']);
      expect(toasts.length, 1 + toastQueueWaiting);
      expect(toasts.map((t) => t.message), ['One', 'Three', 'Four', 'Five']);
    });

    test('a queue closes the toast the app took out, then waits', () {
      final toasts = add(['Archived', 'Moved']);
      expect(toastQueueStep(const [], null), ToastQueueStep.idle);
      expect(toastQueueStep(toasts, null), ToastQueueStep.wait);
      expect(toastQueueStep(toasts, toasts[0].id), ToastQueueStep.keep);
      expect(
        toastQueueStep(toasts.sublist(1), toasts[0].id),
        ToastQueueStep.close,
      );
    });

    testWidgets('it shows the toasts one at a time, in order', (tester) async {
      var toasts = [
        const QueuedToast(id: 1, message: 'Archived'),
        const QueuedToast(id: 2, message: 'Moved'),
      ];
      final closed = <Object>[];
      await tester.pumpWidget(
        _host(
          w.StatefulBuilder(
            builder: (context, refresh) => ToastQueue(
              toasts: toasts,
              onClose: (id) => refresh(() {
                closed.add(id);
                toasts = [
                  for (final toast in toasts)
                    if (toast.id != id) toast,
                ];
              }),
            ),
          ),
        ),
      );
      await tester.pump(const Duration(milliseconds: 250));
      await tester.pumpAndSettle();
      expect(find.text('Archived'), findsOneWidget);
      expect(find.text('Moved'), findsNothing);
      await tester.pump(const Duration(seconds: 5));
      await tester.pumpAndSettle();
      expect(closed, [1]);
      expect(find.text('Archived'), findsNothing);
      await tester.pump(const Duration(milliseconds: 250));
      await tester.pumpAndSettle();
      expect(find.text('Moved'), findsOneWidget);
      await tester.pump(const Duration(seconds: 5));
      await tester.pumpAndSettle();
      expect(closed, [1, 2]);
      expect(find.text('Moved'), findsNothing);
    });
  });
  testWidgets('context menu opens only after a long press on touch', (
    tester,
  ) async {
    var selected = false;
    await tester.pumpWidget(
      _host(
        Menu(
          label: 'File actions',
          triggerMode: MenuTriggerMode.context,
          trigger: (show) => Button(label: 'Report', onPressed: show),
          items: [
            MenuItem(
              label: 'Rename',
              shortcut: 'F2',
              onSelected: () => selected = true,
            ),
          ],
        ),
        input: Input.touch,
      ),
    );
    await tester.tap(find.text('Report'));
    await tester.pumpAndSettle();
    expect(find.text('Rename'), findsNothing);
    await tester.longPress(find.text('Report'));
    await tester.pumpAndSettle();
    expect(find.text('Rename'), findsOneWidget);
    expect(find.text('F2'), findsNothing);
    await tester.tap(find.text('Rename'));
    await tester.pumpAndSettle();
    expect(selected, isTrue);
    expect(find.text('Rename'), findsNothing);
  });
  group('a context menu', () {
    w.Widget region(List<String> chosen, {Input input = Input.pointer}) =>
        _host(
          Menu(
            label: 'File actions',
            triggerMode: MenuTriggerMode.context,
            trigger: (show) => Button(label: 'Report', onPressed: show),
            items: [
              MenuItem(label: 'Rename', onSelected: () => chosen.add('rename')),
              MenuItem(label: 'Delete', onSelected: () => chosen.add('delete')),
            ],
          ),
          input: input,
        );
    w.FocusNode? focused() => w.FocusManager.instance.primaryFocus;
    // The button's own node; the region's is the one around it.
    w.FocusNode button(WidgetTester tester) =>
        w.Focus.of(tester.element(find.text('Report')));
    Future<void> shiftF10(WidgetTester tester) async {
      await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
      await tester.sendKeyEvent(LogicalKeyboardKey.f10);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
    }

    testWidgets('opens on the secondary button of a pointer and not on the '
        'main one, with the focus in the menu', (tester) async {
      final chosen = <String>[];
      await tester.pumpWidget(region(chosen));
      await tester.tap(find.text('Report'));
      await tester.pumpAndSettle();
      expect(find.text('Rename'), findsNothing);
      await tester.tap(find.text('Report'), buttons: kSecondaryButton);
      await tester.pumpAndSettle();
      expect(find.text('Rename'), findsOneWidget);
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pumpAndSettle();
      expect(chosen, ['delete']);
      expect(find.text('Rename'), findsNothing);
    });

    testWidgets('opens on Shift+F10 with the focus on the region, moves the '
        'focus into the menu and gives it back as an item is chosen', (
      tester,
    ) async {
      final chosen = <String>[];
      await tester.pumpWidget(region(chosen));
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
      final node = focused()!;
      expect(node, isNot(button(tester)));
      expect(button(tester).ancestors, contains(node));
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.sendKeyEvent(LogicalKeyboardKey.f10);
      await tester.pumpAndSettle();
      expect(find.text('Rename'), findsNothing);
      await shiftF10(tester);
      await tester.pumpAndSettle();
      expect(find.text('Rename'), findsOneWidget);
      expect(focused(), w.Focus.of(tester.element(find.text('Rename'))));
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pumpAndSettle();
      expect(chosen, ['rename']);
      expect(find.text('Rename'), findsNothing);
      expect(focused(), node);
    });

    testWidgets('opens on the ContextMenu key with the focus on a control in '
        'the region, and gives the focus back to it on Escape', (tester) async {
      final chosen = <String>[];
      await tester.pumpWidget(region(chosen));
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
      expect(focused(), button(tester));
      await tester.sendKeyEvent(LogicalKeyboardKey.contextMenu);
      await tester.pumpAndSettle();
      expect(find.text('Rename'), findsOneWidget);
      expect(focused(), w.Focus.of(tester.element(find.text('Rename'))));
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(find.text('Rename'), findsNothing);
      expect(chosen, isEmpty);
      expect(focused(), button(tester));
    });

    testWidgets('stays closed on Shift+F10 with Control, and with the focus '
        'outside the region', (tester) async {
      await tester.pumpWidget(region([]));
      await shiftF10(tester);
      await tester.sendKeyEvent(LogicalKeyboardKey.contextMenu);
      await tester.pumpAndSettle();
      expect(find.text('Rename'), findsNothing);
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
      await tester.sendKeyDownEvent(LogicalKeyboardKey.controlLeft);
      await shiftF10(tester);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.controlLeft);
      await tester.pumpAndSettle();
      expect(find.text('Rename'), findsNothing);
    });

    testWidgets('opens its sheet on the ContextMenu key of a keyboard beside '
        'a touch screen, and gives the focus back as the sheet closes', (
      tester,
    ) async {
      await tester.pumpWidget(region([], input: Input.touch));
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
      final node = focused();
      await tester.sendKeyEvent(LogicalKeyboardKey.contextMenu);
      await tester.pumpAndSettle();
      expect(find.text('Rename'), findsOneWidget);
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(find.text('Rename'), findsNothing);
      expect(focused(), node);
    });
  });
  testWidgets('pointer menu anchors to the trigger and closes on Escape', (
    tester,
  ) async {
    await tester.pumpWidget(
      _host(
        Menu(
          label: 'Actions',
          trigger: (show) =>
              w.GestureDetector(onTap: show, child: const w.Text('Open menu')),
          items: [MenuItem(label: 'Rename', onSelected: () {})],
        ),
        input: Input.pointer,
      ),
    );
    await tester.tap(find.text('Open menu'));
    await tester.pumpAndSettle();
    expect(find.text('Rename'), findsOneWidget);
    expect(find.bySemanticsLabel('Close'), findsNothing);
    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    await tester.pumpAndSettle();
    expect(find.text('Rename'), findsNothing);
  });
  testWidgets(
    'a pointer popover opens beside its trigger, and Escape and its close button close it',
    (tester) async {
      var open = false;
      final changes = <bool>[];
      await tester.pumpWidget(
        _host(
          w.StatefulBuilder(
            builder: (context, setState) => Popover(
              title: 'Share the report',
              open: open,
              onOpenChanged: (next) {
                changes.add(next);
                setState(() => open = next);
              },
              trigger: (show) =>
                  w.GestureDetector(onTap: show, child: const w.Text('Share')),
              child: const w.Text('Anyone with the link can read it.'),
            ),
          ),
          input: Input.pointer,
        ),
      );
      await tester.tap(find.text('Share'));
      await tester.pumpAndSettle();
      expect(find.text('Anyone with the link can read it.'), findsOneWidget);
      // Beside the trigger, not a sheet.
      expect(
        tester.getTopLeft(find.text('Share the report')).dy,
        greaterThan(tester.getBottomLeft(find.text('Share')).dy),
      );
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(find.text('Anyone with the link can read it.'), findsNothing);
      await tester.tap(find.text('Share'));
      await tester.pumpAndSettle();
      await tester.tap(find.bySemanticsLabel('Close'));
      await tester.pumpAndSettle();
      expect(find.text('Anyone with the link can read it.'), findsNothing);
      expect(changes, [true, false, true, false]);
    },
  );
  testWidgets('a touch popover is a sheet titled with its title', (
    tester,
  ) async {
    var open = false;
    await tester.pumpWidget(
      _host(
        w.StatefulBuilder(
          builder: (context, setState) => Popover(
            title: 'Due dates',
            open: open,
            onOpenChanged: (next) => setState(() => open = next),
            trigger: (show) =>
                w.GestureDetector(onTap: show, child: const w.Text('About')),
            child: const w.Text('A report is due on Friday.'),
          ),
        ),
        input: Input.touch,
      ),
    );
    await tester.tap(find.text('About'));
    await tester.pumpAndSettle();
    expect(find.text('Due dates'), findsOneWidget);
    expect(find.text('A report is due on Friday.'), findsOneWidget);
  });
  testWidgets(
    'navigation follows the glass tier; native accessibility wins over the preview',
    (tester) async {
      w.Widget bar(bool contrast) => _host(
        w.MediaQuery(
          data: w.MediaQueryData(highContrast: contrast),
          child: const GlassTestSettings(
            allowed: true,
            child: GlassScene(
              child: GlassPreviewOverride(
                blur: true,
                child: TopBar(title: 'Collections', surface: Surface.glass),
              ),
            ),
          ),
        ),
      );
      await tester.pumpWidget(bar(false));
      await tester.pump();
      expect(find.byType(w.BackdropFilter), findsOneWidget);
      await tester.pumpWidget(bar(true));
      await tester.pump();
      expect(find.byType(w.BackdropFilter), findsNothing);
    },
  );

  testWidgets(
    'bottom sheet reverses drag back to zero before scrolling inner content',
    (tester) async {
      var open = true;
      await tester.pumpWidget(
        _host(
          w.StatefulBuilder(
            builder: (context, setState) => BottomSheet(
              open: open,
              onClose: () => setState(() => open = false),
              title: 'Scrollable sheet',
              child: w.Column(
                children: [
                  for (var i = 0; i < 30; i++)
                    w.SizedBox(height: 40, child: w.Text('Row $i')),
                ],
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      final row0 = find.text('Row 0');
      final initialY = tester.getTopLeft(row0).dy;
      final scrollable = find.byType(w.Scrollable);
      final state = tester.state<w.ScrollableState>(scrollable);
      expect(state.position.pixels, 0);

      final gesture = await tester.startGesture(tester.getCenter(row0));
      // Cross touch slop so the scrollable wins the gesture arena, then drag down past top.
      await gesture.moveBy(const w.Offset(0, 24));
      await tester.pump();
      await gesture.moveBy(const w.Offset(0, 60));
      await tester.pump();
      expect(tester.getTopLeft(row0).dy, greaterThan(initialY + 40));
      expect(state.position.pixels, 0);

      // Reverse upward without lifting finger: sheet returns toward 0 without scrolling inner content.
      await gesture.moveBy(const w.Offset(0, -40));
      await tester.pump();
      expect(state.position.pixels, 0);
      expect(tester.getTopLeft(row0).dy, lessThan(initialY + 30));

      // Continue upward past drag == 0: now inner content scrolls.
      await gesture.moveBy(const w.Offset(0, -60));
      await tester.pump();
      expect(state.position.pixels, greaterThan(0));

      await gesture.up();
      await tester.pumpAndSettle();
      expect(open, isTrue);
    },
  );

  testWidgets('dialog forwards custom closeLabel to its modal barrier', (
    tester,
  ) async {
    await tester.pumpWidget(
      _host(
        Dialog(
          open: true,
          title: 'Notice',
          closeLabel: 'Dismiss notice',
          onClose: () {},
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.bySemanticsLabel('Dismiss notice'), findsOneWidget);
  });

  testWidgets(
    'disabling an open touch select clears its sheet state so re-enabling stays closed',
    (tester) async {
      var disabled = false;
      late w.StateSetter update;
      await tester.pumpWidget(
        _host(
          w.StatefulBuilder(
            builder: (context, setState) {
              update = setState;
              return Select<String>(
                label: 'Team',
                placeholder: 'Choose team',
                disabled: disabled,
                options: const [
                  SelectOption(
                    value: 'red',
                    label: 'Red',
                    description: 'Unavailable',
                    disabled: true,
                  ),
                  SelectOption(value: 'blue', label: 'Blue'),
                ],
                onChanged: (_) {},
              );
            },
          ),
        ),
      );
      await tester.tap(find.text('Choose team'));
      await tester.pumpAndSettle();
      expect(find.text('Blue'), findsOneWidget);
      expect(
        tester.widget<w.Text>(find.text('Unavailable')).style?.color,
        defaultTheme.light.menuTextDisabled,
      );

      update(() => disabled = true);
      await tester.pumpAndSettle();
      expect(find.text('Blue'), findsNothing);

      update(() => disabled = false);
      await tester.pumpAndSettle();
      expect(find.text('Blue'), findsNothing);
    },
  );

  testWidgets(
    'pointer menu and select support initial focus and Up/Down/Home/End/Enter navigation',
    (tester) async {
      String? pickedMenu;
      await tester.pumpWidget(
        _host(
          Menu(
            label: 'Actions',
            trigger: (show) =>
                w.GestureDetector(onTap: show, child: const w.Text('Open')),
            items: [
              MenuItem(
                label: 'Disabled',
                disabled: true,
                onSelected: () => pickedMenu = 'disabled',
              ),
              MenuItem(label: 'First', onSelected: () => pickedMenu = 'first'),
              const MenuItem.separator(),
              MenuItem(
                label: 'Second',
                selected: true,
                onSelected: () => pickedMenu = 'second',
              ),
              MenuItem(label: 'Third', onSelected: () => pickedMenu = 'third'),
            ],
          ),
          input: Input.pointer,
        ),
      );
      await tester.tap(find.text('Open'));
      await tester.pumpAndSettle();
      // Initial focus lands on the selected enabled item ('Second').
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      await tester.pump();
      // Now on 'Third'; ArrowDown wraps to 'First' (skipping 'Disabled').
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.end);
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.home);
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pumpAndSettle();
      expect(pickedMenu, 'first');
      expect(find.text('Third'), findsNothing);

      String? pickedSelect;
      await tester.pumpWidget(
        _host(
          Select<String>(
            label: 'Color',
            placeholder: 'Pick color',
            options: const [
              SelectOption(value: 'red', label: 'Red', disabled: true),
              SelectOption(value: 'blue', label: 'Blue'),
              SelectOption(value: 'green', label: 'Green'),
            ],
            onChanged: (v) => pickedSelect = v,
          ),
          input: Input.pointer,
        ),
      );
      await tester.tap(find.text('Pick color'));
      await tester.pumpAndSettle();
      // Initial focus lands on first enabled ('Blue'); ArrowDown moves to 'Green'.
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pumpAndSettle();
      expect(pickedSelect, 'green');
    },
  );

  testWidgets(
    'calendars guard min > max and unrecognized locales without throwing',
    (tester) async {
      await tester.pumpWidget(
        _host(
          w.Column(
            children: [
              DatePicker(
                label: 'Inverted single',
                defaultOpen: true,
                min: DateTime(2026, 6, 1),
                max: DateTime(2026, 3, 1),
                onChanged: (_) {},
              ),
            ],
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);

      await tester.pumpWidget(
        _host(
          DateRangePicker(
            label: 'Inverted range',
            defaultOpen: true,
            min: DateTime(2026, 6, 1),
            max: DateTime(2026, 3, 1),
            onChanged: (_) {},
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);

      // Unrecognized locale and missing Localizations ancestor both fall back cleanly.
      await tester.pumpWidget(
        w.Directionality(
          textDirection: w.TextDirection.ltr,
          child: w.MediaQuery(
            data: const w.MediaQueryData(),
            child: AcmeTheme(
              child: w.Localizations(
                locale: const w.Locale('zz', 'ZZ'),
                delegates: const [w.DefaultWidgetsLocalizations.delegate],
                child: DatePicker(
                  label: 'Unknown locale',
                  value: DateTime(2026, 3, 10),
                  onChanged: (_) {},
                ),
              ),
            ),
          ),
        ),
      );
      await tester.pump();
      expect(tester.takeException(), isNull);
      expect(find.text('Mar 10, 2026'), findsOneWidget);
    },
  );

  testWidgets(
    'date picker and range picker grids support keyboard navigation and live range summary',
    (tester) async {
      DateTime? picked;
      await tester.pumpWidget(
        _host(
          DatePicker(
            label: 'Schedule',
            defaultOpen: true,
            value: DateTime(2026, 3, 15),
            onChanged: (d) => picked = d,
          ),
        ),
      );
      await tester.pumpAndSettle();
      // Focus March 15 directly, then navigate via keyboard.
      final day15 = tester.widget<w.FocusableActionDetector>(
        find.descendant(
          of: _day('2026-03-15'),
          matching: find.byType(w.FocusableActionDetector),
        ),
      );
      day15.focusNode!.requestFocus();
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      await tester.pump();
      // Now on 2026-03-23; PageDown -> 2026-04-23.
      await tester.sendKeyEvent(LogicalKeyboardKey.pageDown);
      await tester.pumpAndSettle();
      expect(find.text('April 2026'), findsOneWidget);
      // Shift+PageDown -> 2027-04-23.
      await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
      await tester.sendKeyEvent(LogicalKeyboardKey.pageDown);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
      await tester.pumpAndSettle();
      expect(find.text('April 2027'), findsOneWidget);
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pumpAndSettle();
      expect(picked, DateTime.utc(2027, 4, 23));

      DateRange? range;
      await tester.pumpWidget(
        _host(
          w.StatefulBuilder(
            builder: (context, setState) => DateRangePicker(
              label: 'Trip',
              defaultOpen: true,
              value: range,
              min: DateTime(2026, 3, 1),
              max: DateTime(2026, 4, 30),
              onChanged: (r) => setState(() => range = r),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      final liveSummary = find.byWidgetPredicate(
        (widget) =>
            widget is w.Semantics && widget.properties.liveRegion == true,
      );
      expect(liveSummary, findsWidgets);
      final day10 = tester.widget<w.FocusableActionDetector>(
        find.descendant(
          of: _day('2026-04-10'),
          matching: find.byType(w.FocusableActionDetector),
        ),
      );
      day10.focusNode!.requestFocus();
      await tester.pump();
      // PageUp moves across months into March 2026 in the scrolling range sheet.
      await tester.sendKeyEvent(LogicalKeyboardKey.pageUp);
      await tester.pumpAndSettle();
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pumpAndSettle();
      expect(
        range,
        DateRange(
          start: DateTime.utc(2026, 3, 10),
          end: DateTime.utc(2026, 3, 12),
        ),
      );
    },
  );
}

class _PreviewTab extends w.StatelessWidget {
  const _PreviewTab();
  @override
  w.Widget build(w.BuildContext context) => TabBar(
    items: const [
      TabBarItem(value: 'home', label: 'Home', icon: IconName.house),
    ],
    value: 'home',
    onChanged: (_) {},
    surface: Surface.glass,
  );
}
